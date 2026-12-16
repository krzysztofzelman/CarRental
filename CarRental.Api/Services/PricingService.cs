using CarRental.Api.Models;
namespace CarRental.Api.Services
{
    public class PricingService
    {
        public decimal dailyPrice { get; set; }
        public int days { get; set; }

        public int lateDays { get; set; }

        public decimal CalculatePrice()
        {
            return dailyPrice * days;
        }

        public decimal CalculateDeposit()
        {
            return CalculatePrice() * 0.20m;
        }

        public decimal CalculateInitialPayment()
        {
            return CalculatePrice() + CalculateDeposit();
        }

        public decimal CalculateLateFee()
        {
            return dailyPrice * lateDays * 2;
        }

        public decimal CalculateFinalPrice()
        {
            return CalculatePrice() + CalculateLateFee();
        }

        public decimal CalculatePriceForCar (Car car, int rentalDays)
        {
            return car.DailyPrice * rentalDays;
        }
    }
}