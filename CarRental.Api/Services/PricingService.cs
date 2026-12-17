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
        public decimal CalculateDiscount(int rentalDays)
        {
            if (rentalDays >= 15)
            {
                return 0.15m;
            }
            else if (rentalDays >= 8)
            {
                return 0.10m;
            }
            else if (rentalDays >= 4)
            {
                return 0.05m;
            }
            else
            {
                return 0m;
            }
        }
        public decimal CalculateDiscountAmount()
        {
            return CalculatePrice() * CalculateDiscount(days);
        }

         public decimal CalculatePriceAfterDiscount()
        {
            return CalculatePrice() - CalculateDiscountAmount();
        }

        public decimal CalculateFinalPriceAfterDiscount()
        {
            return CalculatePriceAfterDiscount() + CalculateLateFee();
        }


    }
}