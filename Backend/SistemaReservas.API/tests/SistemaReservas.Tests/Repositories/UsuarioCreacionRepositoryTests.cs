using Microsoft.EntityFrameworkCore;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Infrastructure.Implementation;
using SistemaReservas.Tests.Infraestructura;

namespace SistemaReservas.Tests.Repositories
{
    public sealed class UsuarioCreacionRepositoryTests : IDisposable
    {
        private readonly BaseDatosEnMemoria _baseDatos = new();

        public void Dispose()
        {
            _baseDatos.Dispose();
        }

        private static Usuario Usuario(
            string username,
            string rol = "Usuario") =>
            new()
            {
                Username = username,
                Nombre = "Usuario Nuevo",
                PasswordHash = "hash-seguro",
                Rol = rol
            };

        [Fact]
        public async Task CrearAsync_UsuarioValido_LoPersiste()
        {
            var usuario = Usuario("nuevo");

            using (var contexto = _baseDatos.CrearContexto())
            {
                var repositorio = new UsuarioRepository(contexto);
                Assert.True(await repositorio.CrearAsync(usuario));
            }

            using var lectura = _baseDatos.CrearContexto();
            var persistido = await lectura.Usuarios
                .AsNoTracking()
                .SingleAsync(u => u.Username == "nuevo");
            Assert.True(persistido.Id > 0);
            Assert.Equal("Usuario", persistido.Rol);
            Assert.Equal("hash-seguro", persistido.PasswordHash);
        }

        [Fact]
        public async Task CrearAsync_UsernameDuplicado_DevuelveFalseYContextoSigueUtilizable()
        {
            using (var inicial = _baseDatos.CrearContexto())
            {
                Assert.True(
                    await new UsuarioRepository(inicial)
                        .CrearAsync(Usuario("repetido")));
            }

            using var contexto = _baseDatos.CrearContexto();
            var repositorio = new UsuarioRepository(contexto);

            Assert.False(
                await repositorio.CrearAsync(Usuario("repetido")));
            Assert.True(
                await repositorio.CrearAsync(Usuario("distinto")));
        }

        [Fact]
        public async Task CrearAsync_ErrorNoRelacionadoConUsername_PropagaExcepcion()
        {
            using var contexto = _baseDatos.CrearContexto();
            var repositorio = new UsuarioRepository(contexto);

            await Assert.ThrowsAsync<DbUpdateException>(
                () => repositorio.CrearAsync(
                    Usuario("rol-invalido", "Invitado")));
        }
    }
}
