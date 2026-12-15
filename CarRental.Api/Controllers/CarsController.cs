using Microsoft.AspNetCore.Mvc;
using CarRental.Api.Models;
using CarRental.Api.Data;

namespace CarRental.Api.Controllers
{
    [ApiController]
    [Route("[controller]")]
    public class CarsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public CarsController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public IEnumerable<Car> Get()
        {
            return _context.Cars
                .OrderBy(car => car.Id)
                .Take(10)
                .ToList();
        }

        [HttpGet("statistics")]
        public ActionResult GetStatistics()
        {
            int totalCars = _context.Cars.Count();

            return Ok(totalCars);
        }

        [HttpGet("{id}")]
        public ActionResult<Car> GetById(int id)
        {
            var car = _context.Cars.Find(id);
            if (car == null)
            {
                return NotFound($"Car with ID {id} not found.");
            }
            return Ok(car);
        }

        [HttpGet("search")]
        public ActionResult Search(string brand)
        {
            var cars = _context.Cars
                .Where(car => car.Brand == brand)
                .ToList()
                .OrderByDescending(car => car.DailyPrice)
                .ToList();

            return Ok(cars);
        }

        [HttpPost]
        public ActionResult AddCar(Car car)
        {
            if (car.DailyPrice <= 0)
            {
                return BadRequest("Price must be greater than zero.");
            }

            _context.Cars.Add(car);
            _context.SaveChanges();
            return Ok(car);
        }

        [HttpDelete("{id}")]
        public ActionResult DeleteCar(int id)
        {
            var car = _context.Cars.Find(id);
            if (car == null)
            {
                return NotFound($"Car with ID {id} not found.");
            }

            _context.Cars.Remove(car);
            _context.SaveChanges();
            return Ok(car);
        }
        [HttpPut("{id}")]
        public ActionResult UpdateCar(int id, Car updatedCar)
        {
            var car = _context.Cars.Find(id);
            if (car == null)
            {
                return NotFound($"Car with ID {id} not found.");
            }
            if (updatedCar.DailyPrice <= 0)
            {
                return BadRequest("Price must be greater than zero.");
            }
            car.Brand = updatedCar.Brand;
            car.Model = updatedCar.Model;
            car.DailyPrice = updatedCar.DailyPrice;
            car.IsAvailable = updatedCar.IsAvailable;
            _context.SaveChanges();
            return Ok(car);
        }
        [HttpGet("by-price")]
        public ActionResult SearchByPrice(decimal maxPrice)
        {
            var cars = _context.Cars
                .Where(car => car.DailyPrice <= maxPrice)
                .ToList();

            return Ok(cars);
        }



    }
}