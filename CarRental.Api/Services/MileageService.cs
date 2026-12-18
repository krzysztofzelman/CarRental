namespace CarRental.Api.Services
{
    public class MileageService
    {
        public int CalculateKilometerLimit(int rentalDays)
        {
            int dailyLimit = 200;
            return dailyLimit * rentalDays;
        }

        public decimal CalculateExtraKilometers(decimal drivenKilometers, int rentalDays)
        {
            return drivenKilometers - CalculateKilometerLimit(rentalDays);
        }
    }
}