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
                return NotFound();
            }
            return Ok(car);
        }

        [HttpPost]
        public void AddCar(Car car)
        {
            _context.Cars.Add(car);
            _context.SaveChanges();
        }

        [HttpDelete("{id}")]
        public ActionResult DeleteCar(int id)
        {
            var car = _context.Cars.Find(id);
            if (car == null)
            {
                return NotFound();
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
                return NotFound();
            }
            car.Brand = updatedCar.Brand;
            _context.SaveChanges();
            return Ok(car);
        }
    }
}