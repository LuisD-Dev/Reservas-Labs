using Microsoft.EntityFrameworkCore;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Infrastructure.Implementation;
using SistemaReservas.Infrastructure.Interfaces;
using SistemaReservas.Tests.Infraestructura;

namespace SistemaReservas.Tests.Repositories
{
    public sealed class LaboratorioCreacionRepositoryTests : IDisposable
    {
        private readonly BaseDatosEnMemoria _baseDatos = new();

        public void Dispose()
        {
            _baseDatos.Dispose();
        }

        private static Laboratorio Laboratorio(
            string nombre,
            string ubicacion) =>
            new()
            {
                Nombre = nombre,
                Ubicacion = ubicacion,
                Capacidad = 30,
                Estado = "Habilitado"
            };

        [Fact]
        public async Task CrearSiNoExisteAsync_Valido_PersisteSinHorarios()
        {
            var laboratorio = Laboratorio(
                "Laboratorio de Redes",
                "Edificio B");

            using (var contexto = _baseDatos.CrearContexto())
            {
                Assert.Equal(
                    EstadoCreacionLaboratorioPersistencia.Creado,
                    await new LaboratorioRepository(contexto)
                        .CrearSiNoExisteAsync(laboratorio));
            }

            using var lectura = _baseDatos.CrearContexto();
            var persistido = await lectura.Laboratorios
                .AsNoTracking()
                .SingleAsync();
            Assert.True(persistido.Id > 0);
            Assert.Equal("Habilitado", persistido.Estado);
            Assert.Empty(await lectura.Disponibilidades.ToListAsync());
        }

        [Fact]
        public async Task CrearSiNoExisteAsync_MismaClaveConOtroCasing_DevuelveFalse()
        {
            using var contexto = _baseDatos.CrearContexto();
            var repositorio = new LaboratorioRepository(contexto);

            Assert.Equal(
                EstadoCreacionLaboratorioPersistencia.Creado,
                await repositorio.CrearSiNoExisteAsync(
                    Laboratorio("Laboratorio de Redes", "Edificio B")));
            Assert.Equal(
                EstadoCreacionLaboratorioPersistencia.Duplicado,
                await repositorio.CrearSiNoExisteAsync(
                    Laboratorio("LABORATORIO DE REDES", "edificio b")));
            Assert.Single(await contexto.Laboratorios.ToListAsync());
        }

        [Fact]
        public async Task CrearSiNoExisteAsync_MismoNombreOtraUbicacion_PermiteAmbos()
        {
            using var contexto = _baseDatos.CrearContexto();
            var repositorio = new LaboratorioRepository(contexto);

            Assert.Equal(
                EstadoCreacionLaboratorioPersistencia.Creado,
                await repositorio.CrearSiNoExisteAsync(
                    Laboratorio("Laboratorio de Redes", "Edificio A")));
            Assert.Equal(
                EstadoCreacionLaboratorioPersistencia.Creado,
                await repositorio.CrearSiNoExisteAsync(
                    Laboratorio("Laboratorio de Redes", "Edificio B")));
            Assert.Equal(2, await contexto.Laboratorios.CountAsync());
        }
    }
}
