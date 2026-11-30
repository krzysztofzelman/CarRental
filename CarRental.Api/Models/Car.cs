namespace CarRental.Api.Models
{
    public class Car
    {
        public int Id { get; set; }
        public string Brand { get; set; } = "";
        public string Model { get; set; } = "";
        public decimal DailyPrice { get; set; }
        public bool IsAvailable { get; set; } = true;
    }
}
