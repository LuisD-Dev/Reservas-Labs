using SistemaReservas.Domain.Rules;

namespace SistemaReservas.Tests.Reglas
{
    public class ReglasLaboratorioTests
    {
        [Fact]
        public void ValidarCreacion_SinDatos_DevuelveErroresPorCampo()
        {
            var errores =
                ReglasLaboratorio.ValidarCreacion(null, "   ", null);

            Assert.Equal(3, errores.Count);
            Assert.Contains("nombre", errores.Keys);
            Assert.Contains("ubicacion", errores.Keys);
            Assert.Contains("capacidad", errores.Keys);
        }

        [Theory]
        [InlineData(0)]
        [InlineData(-1)]
        public void ValidarCreacion_CapacidadNoPositiva_DevuelveError(
            int capacidad)
        {
            var errores = ReglasLaboratorio.ValidarCreacion(
                "Laboratorio",
                "Edificio A",
                capacidad);

            Assert.Equal(
                "La capacidad debe ser un número entero mayor que cero.",
                Assert.Single(errores).Value);
        }

        [Fact]
        public void ValidarCreacion_LimitesPermitidos_NoDevuelveErrores()
        {
            var errores = ReglasLaboratorio.ValidarCreacion(
                new string('n', 100),
                new string('u', 150),
                1);

            Assert.Empty(errores);
        }

        [Fact]
        public void ValidarCreacion_TextosExcedidos_DevuelveErrores()
        {
            var errores = ReglasLaboratorio.ValidarCreacion(
                new string('n', 101),
                new string('u', 151),
                30);

            Assert.Equal(2, errores.Count);
            Assert.Contains("100", errores["nombre"]);
            Assert.Contains("150", errores["ubicacion"]);
        }
    }
}
