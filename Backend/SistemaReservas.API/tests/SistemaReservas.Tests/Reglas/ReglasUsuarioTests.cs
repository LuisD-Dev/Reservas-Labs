using SistemaReservas.Domain.Rules;

namespace SistemaReservas.Tests.Reglas
{
    public class ReglasUsuarioTests
    {
        [Fact]
        public void ValidarCreacion_SinDatos_DevuelveErroresPorCampo()
        {
            var errores =
                ReglasUsuario.ValidarCreacion(null, "   ", "");

            Assert.Equal(3, errores.Count);
            Assert.Contains("username", errores.Keys);
            Assert.Contains("nombre", errores.Keys);
            Assert.Contains("password", errores.Keys);
        }

        [Theory]
        [InlineData(50, 100, 8)]
        [InlineData(1, 1, 100)]
        public void ValidarCreacion_LimitesPermitidos_NoDevuelveErrores(
            int longitudUsername,
            int longitudNombre,
            int longitudPassword)
        {
            var errores = ReglasUsuario.ValidarCreacion(
                new string('u', longitudUsername),
                new string('n', longitudNombre),
                new string('p', longitudPassword));

            Assert.Empty(errores);
        }

        [Fact]
        public void ValidarCreacion_LimitesExcedidos_DevuelveErroresPorCampo()
        {
            var errores = ReglasUsuario.ValidarCreacion(
                new string('u', 51),
                new string('n', 101),
                new string('p', 101));

            Assert.Equal(3, errores.Count);
            Assert.Contains("50", errores["username"]);
            Assert.Contains("100", errores["nombre"]);
            Assert.Contains("100", errores["password"]);
        }

        [Fact]
        public void ValidarCreacion_PasswordMenorAOcho_DevuelveError()
        {
            var errores = ReglasUsuario.ValidarCreacion(
                "nuevo",
                "Nueva Persona",
                "1234567");

            Assert.Equal(
                "La contraseña debe tener entre 8 y 100 caracteres.",
                Assert.Single(errores).Value);
        }
    }
}
