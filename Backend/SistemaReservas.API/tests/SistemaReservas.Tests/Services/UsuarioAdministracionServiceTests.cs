using NSubstitute;
using SistemaReservas.Application.Implementation;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Domain.Rules;
using SistemaReservas.Infrastructure.Implementation;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Tests.Services
{
    public class UsuarioAdministracionServiceTests
    {
        private readonly IUsuarioRepository _repositorio =
            Substitute.For<IUsuarioRepository>();

        private readonly PasswordHashService _passwordHashService =
            new();

        private UsuarioAdministracionService CrearServicio() =>
            new(_repositorio, _passwordHashService);

        [Fact]
        public async Task CrearAsync_DatosValidos_CreaUsuarioRegularCompatibleConLogin()
        {
            Usuario? guardado = null;
            _repositorio
                .CrearAsync(Arg.Any<Usuario>())
                .Returns(llamada =>
                {
                    guardado = llamada.Arg<Usuario>();
                    guardado.Id = 42;
                    return true;
                });

            var resultado = await CrearServicio().CrearAsync(
                new CrearUsuarioRequest(
                    " nueva.usuario ",
                    " Nueva Persona ",
                    "secreto8"));

            Assert.Equal(EstadoCreacionUsuario.Exitoso, resultado.Estado);
            Assert.Empty(resultado.Errores);
            Assert.Equal(
                new UsuarioCreadoResponse(
                    42,
                    "nueva.usuario",
                    "Nueva Persona",
                    ReglasRoles.Usuario),
                resultado.Usuario);

            Assert.NotNull(guardado);
            Assert.Equal(ReglasRoles.Usuario, guardado.Rol);
            Assert.Equal(0, guardado.IntentosFallidos);
            Assert.Null(guardado.BloqueadoHasta);
            Assert.NotEqual("secreto8", guardado.PasswordHash);
            Assert.True(
                _passwordHashService.VerifyPassword(
                    guardado,
                    "secreto8"));
        }

        [Fact]
        public async Task CrearAsync_DatosInvalidos_NoConsultaNiGuarda()
        {
            var resultado = await CrearServicio().CrearAsync(
                new CrearUsuarioRequest("", "", "corta"));

            Assert.Equal(
                EstadoCreacionUsuario.DatosInvalidos,
                resultado.Estado);
            Assert.Equal(3, resultado.Errores.Count);
            Assert.Null(resultado.Usuario);
            await _repositorio.DidNotReceive()
                .ObtenerPorUsernameAsync(Arg.Any<string>());
            await _repositorio.DidNotReceive()
                .CrearAsync(Arg.Any<Usuario>());
        }

        [Fact]
        public async Task CrearAsync_UsernameExistente_DevuelveDuplicadoSinGuardar()
        {
            _repositorio
                .ObtenerPorUsernameAsync("existente")
                .Returns(new Usuario
                {
                    Id = 1,
                    Username = "existente"
                });

            var resultado = await CrearServicio().CrearAsync(
                new CrearUsuarioRequest(
                    "existente",
                    "Otra Persona",
                    "secreto8"));

            Assert.Equal(
                EstadoCreacionUsuario.UsernameDuplicado,
                resultado.Estado);
            Assert.Contains("username", resultado.Errores.Keys);
            await _repositorio.DidNotReceive()
                .CrearAsync(Arg.Any<Usuario>());
        }

        [Fact]
        public async Task CrearAsync_ColisionDelIndiceUnico_DevuelveDuplicado()
        {
            _repositorio
                .CrearAsync(Arg.Any<Usuario>())
                .Returns(false);

            var resultado = await CrearServicio().CrearAsync(
                new CrearUsuarioRequest(
                    "simultaneo",
                    "Usuario Simultaneo",
                    "secreto8"));

            Assert.Equal(
                EstadoCreacionUsuario.UsernameDuplicado,
                resultado.Estado);
            Assert.Equal(
                "Ya existe un usuario con ese nombre de usuario.",
                resultado.Errores["username"]);
            Assert.Null(resultado.Usuario);
        }

        [Fact]
        public async Task CrearAsync_SolicitudNula_DevuelveTresErrores()
        {
            var resultado = await CrearServicio().CrearAsync(null);

            Assert.Equal(
                EstadoCreacionUsuario.DatosInvalidos,
                resultado.Estado);
            Assert.Equal(3, resultado.Errores.Count);
        }
    }
}
