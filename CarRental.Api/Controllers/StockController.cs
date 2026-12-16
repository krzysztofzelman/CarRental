using Microsoft.AspNetCore.Mvc;
using CarRental.Api.Services;

namespace CarRental.Api.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class StockController : ControllerBase
    {
        [HttpGet("value")]
        public decimal GetStockValue(int quantity, decimal unitPrice)
        {
            StockService stock = new StockService();
            return stock.CalculateStockValue(quantity, unitPrice);
        }
    }
}