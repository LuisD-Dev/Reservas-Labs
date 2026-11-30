using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using SistemaReservas.API.Controllers;
using SistemaReservas.Application.Interfaces;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Rules;

namespace SistemaReservas.Tests.Controllers
{
    public class AdminUsuariosControllerTests
    {
        private readonly IUsuarioAdministracionService _servicio =
            Substitute.For<IUsuarioAdministracionService>();

        private AdminUsuariosController Controller() =>
            new(_servicio);

        private static JsonElement Cuerpo(IActionResult respuesta)
        {
            var objeto = Assert.IsAssignableFrom<ObjectResult>(respuesta);
            return JsonDocument.Parse(
                    JsonSerializer.Serialize(
                        objeto.Value,
                        new JsonSerializerOptions(
                            JsonSerializerDefaults.Web)))
                .RootElement;
        }

        [Fact]
        public void Controlador_UsaRutaPostYExigeAdministrador()
        {
            var tipo = typeof(AdminUsuariosController);
            var accion = tipo.GetMethod(
                nameof(AdminUsuariosController.CrearUsuario))!;

            Assert.Equal(
                "api/admin/usuarios",
                tipo.GetCustomAttribute<RouteAttribute>()!.Template);
            Assert.Equal(
                ReglasRoles.Administrador,
                tipo.GetCustomAttribute<AuthorizeAttribute>()!.Roles);
            Assert.Single(
                accion.GetCustomAttributes<HttpPostAttribute>());
            Assert.Empty(
                tipo.GetCustomAttributes<AllowAnonymousAttribute>());
            Assert.Empty(
                accion.GetCustomAttributes<AllowAnonymousAttribute>());
        }

        [Fact]
        public void Solicitud_NoPermiteRecibirRolNiDatosDeIdentidad()
        {
            var propiedades = typeof(CrearUsuarioRequest)
                .GetProperties()
                .Select(propiedad => propiedad.Name)
                .Order();

            Assert.Equal(
                new[] { "Nombre", "Password", "Username" },
                propiedades);
        }

        [Fact]
        public async Task CrearUsuario_Exitoso_Devuelve201SinPasswordNiHash()
        {
            _servicio
                .CrearAsync(Arg.Any<CrearUsuarioRequest>())
                .Returns(new ResultadoCrearUsuario(
                    EstadoCreacionUsuario.Exitoso,
                    new Dictionary<string, string>(),
                    new UsuarioCreadoResponse(
                        15,
                        "nuevo",
                        "Nuevo Usuario",
                        ReglasRoles.Usuario)));

            var respuesta = await Controller().CrearUsuario(
                new CrearUsuarioRequest(
                    "nuevo",
                    "Nuevo Usuario",
                    "secreto8"));

            var creado = Assert.IsType<ObjectResult>(respuesta);
            Assert.Equal(StatusCodes.Status201Created, creado.StatusCode);
            var cuerpo = Cuerpo(respuesta);
            Assert.Equal(
                new[] { "id", "nombre", "rol", "username" },
                cuerpo.EnumerateObject()
                    .Select(propiedad => propiedad.Name)
                    .Order());
            Assert.Equal(15, cuerpo.GetProperty("id").GetInt32());
            Assert.Equal(
                ReglasRoles.Usuario,
                cuerpo.GetProperty("rol").GetString());
            Assert.False(cuerpo.TryGetProperty("password", out _));
            Assert.False(cuerpo.TryGetProperty("passwordHash", out _));
        }

        [Fact]
        public async Task CrearUsuario_DatosInvalidos_Devuelve400ConErrores()
        {
            _servicio
                .CrearAsync(Arg.Any<CrearUsuarioRequest>())
                .Returns(new ResultadoCrearUsuario(
                    EstadoCreacionUsuario.DatosInvalidos,
                    new Dictionary<string, string>
                    {
                        ["password"] = "Contraseña inválida."
                    }));

            var respuesta = await Controller().CrearUsuario(
                new CrearUsuarioRequest("nuevo", "Nombre", "corta"));

            var invalido = Assert.IsType<BadRequestObjectResult>(
                respuesta);
            Assert.Equal(400, invalido.StatusCode);
            Assert.Equal(
                "Contraseña inválida.",
                Cuerpo(respuesta)
                    .GetProperty("errores")
                    .GetProperty("password")
                    .GetString());
        }

        [Fact]
        public async Task CrearUsuario_UsernameDuplicado_Devuelve409ConErrorUtil()
        {
            _servicio
                .CrearAsync(Arg.Any<CrearUsuarioRequest>())
                .Returns(new ResultadoCrearUsuario(
                    EstadoCreacionUsuario.UsernameDuplicado,
                    new Dictionary<string, string>
                    {
                        ["username"] = "Ya existe un usuario con ese nombre de usuario."
                    }));

            var respuesta = await Controller().CrearUsuario(
                new CrearUsuarioRequest(
                    "existente",
                    "Nombre",
                    "secreto8"));

            var conflicto = Assert.IsType<ConflictObjectResult>(
                respuesta);
            Assert.Equal(409, conflicto.StatusCode);
            var cuerpo = Cuerpo(respuesta);
            Assert.Contains(
                "ya está registrado",
                cuerpo.GetProperty("mensaje").GetString());
            Assert.Contains(
                "Ya existe",
                cuerpo.GetProperty("errores")
                    .GetProperty("username")
                    .GetString());
        }
    }
}
