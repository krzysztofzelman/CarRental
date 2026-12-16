namespace CarRental.Api.Services
{
    public class StockService
    {
        public decimal CalculateStockValue(int quantity, decimal unitPrice)
        {
            return quantity * unitPrice;
        }
    }
}