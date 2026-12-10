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
            return _context.Cars.ToList();
        }

        [HttpGet("{id}")]
        public ActionResult<Car> GetById(int id)
        {
            var car = _context.Cars.Find(id);
            if (car == null)
            {
                return NotFound($"Car not found {id}.");
            }
            return Ok(car);
        }

        [HttpPost]
        public ActionResult AddCar(Car car)
        {
            if (car.DailyPrice <= 0)
            {
                return BadRequest("Price ccannot be negatigve.");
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
                return NotFound($"Car with ID {id} updated.");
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
    }
}