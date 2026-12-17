using CarRental.Api.Data;
using CarRental.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace CarRental.Api.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class PricingController : ControllerBase
    {
        private readonly AppDbContext _context;

        public PricingController(AppDbContext context)
        {
            _context = context;
        }

        [HttpPost]
        public ActionResult<PricingResponse> CalculatePrice(PricingRequest request)
        {
            if (request.DailyPrice <= 0 || request.Days <= 0 || request.LateDays < 0)
            {
                return BadRequest("Daily price and rental days must be positive. Late days cannot be negative.");
            }

            var pricing = new PricingService
            {
                dailyPrice = request.DailyPrice,
                days = request.Days,
                lateDays = request.LateDays
            };

            try
            {
                return Ok(new PricingResponse(
                    Price: pricing.CalculatePrice(),
                    Deposit: pricing.CalculateDeposit(),
                    InitialPayment: pricing.CalculateInitialPayment(),
                    LateFee: pricing.CalculateLateFee(),
                    FinalPrice: pricing.CalculateFinalPriceAfterDiscount(),
                    DiscountPercentage: pricing.CalculateDiscount(request.Days) * 100m,
                    DiscountAmount: pricing.CalculateDiscountAmount(),
                    PriceAfterDiscount: pricing.CalculatePriceAfterDiscount()));
            }
            catch (OverflowException)
            {
                return BadRequest("The calculated amount is too large.");
            }
        }
    }

    public record PricingRequest(decimal DailyPrice, int Days, int LateDays = 0);

    public record PricingResponse(
        decimal Price,
        decimal Deposit,
        decimal InitialPayment,
        decimal LateFee,
        decimal FinalPrice,
        decimal DiscountPercentage,
        decimal DiscountAmount,
        decimal PriceAfterDiscount);
}