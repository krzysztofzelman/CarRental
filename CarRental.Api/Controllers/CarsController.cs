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
    }
}