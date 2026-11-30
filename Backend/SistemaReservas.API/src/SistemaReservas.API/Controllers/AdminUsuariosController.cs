using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SistemaReservas.Application.Interfaces;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Rules;

namespace SistemaReservas.API.Controllers
{
    [ApiController]
    [Route("api/admin/usuarios")]
    [Authorize(Roles = ReglasRoles.Administrador)]
    public class AdminUsuariosController : ControllerBase
    {
        private readonly IUsuarioAdministracionService
            _usuarioService;

        public AdminUsuariosController(
            IUsuarioAdministracionService usuarioService)
        {
            _usuarioService = usuarioService;
        }

        [HttpPost]
        public async Task<IActionResult> CrearUsuario(
            [FromBody] CrearUsuarioRequest? request)
        {
            var resultado =
                await _usuarioService.CrearAsync(request);

            return resultado.Estado switch
            {
                EstadoCreacionUsuario.DatosInvalidos =>
                    BadRequest(new
                    {
                        mensaje = "Revisa los datos del usuario.",
                        errores = resultado.Errores
                    }),

                EstadoCreacionUsuario.UsernameDuplicado =>
                    Conflict(new
                    {
                        mensaje =
                            "No fue posible crear el usuario porque el nombre de usuario ya está registrado.",
                        errores = resultado.Errores
                    }),

                _ => StatusCode(
                    StatusCodes.Status201Created,
                    resultado.Usuario)
            };
        }
    }
}
