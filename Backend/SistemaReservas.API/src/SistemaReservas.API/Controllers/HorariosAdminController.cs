using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SistemaReservas.Application.Interfaces;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Rules;

namespace SistemaReservas.API.Controllers
{
    [ApiController]
    [Route("api/admin/laboratorios/{laboratorioId:int}/horarios")]
    [Authorize(Roles = ReglasRoles.Administrador)]
    public class HorariosAdminController(IHorarioAdminService horarios) : ControllerBase
    {
        [HttpGet]
        public async Task<IActionResult> Listar(int laboratorioId, [FromQuery] DateOnly? fecha) =>
            Responder(await horarios.ListarAsync(laboratorioId, fecha));

        [HttpPost]
        public async Task<IActionResult> Crear(int laboratorioId, HorarioAdminRequest request)
        {
            var resultado = await horarios.CrearAsync(laboratorioId, request);
            if (resultado.Estado != EstadoOperacionHorario.Exitosa)
                return Responder(resultado);

            return StatusCode(StatusCodes.Status201Created, resultado.Horario);
        }

        [HttpPut("{horarioId:int}")]
        public async Task<IActionResult> Actualizar(int laboratorioId, int horarioId, HorarioAdminRequest request) =>
            Responder(await horarios.ActualizarAsync(laboratorioId, horarioId, request));

        private IActionResult Responder(ResultadoHorarioAdmin resultado) => resultado.Estado switch
        {
            EstadoOperacionHorario.DatosInvalidos => BadRequest(new { errores = resultado.Errores }),
            EstadoOperacionHorario.NoEncontrado => NotFound(new { mensaje = resultado.Mensaje }),
            EstadoOperacionHorario.Conflicto => Conflict(new { mensaje = resultado.Mensaje }),
            _ when resultado.Horario is not null => Ok(resultado.Horario),
            _ => Ok(resultado.Horarios)
        };
    }
}
