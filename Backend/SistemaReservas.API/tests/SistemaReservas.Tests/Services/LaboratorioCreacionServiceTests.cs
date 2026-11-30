using MapsterMapper;
using NSubstitute;
using SistemaReservas.Application.Implementation;
using SistemaReservas.Application.Mapper;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Domain.Rules;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Tests.Services
{
    public class LaboratorioCreacionServiceTests
    {
        private readonly ILaboratorioRepository _repositorio =
            Substitute.For<ILaboratorioRepository>();

        private LaboratorioService Servicio() =>
            new(
                _repositorio,
                new Mapper(MapsterConfig.RegisterMaps()));

        [Fact]
        public async Task CrearAsync_DatosValidos_CreaHabilitadoYDevuelveDto()
        {
            Laboratorio? guardado = null;
            _repositorio
                .CrearSiNoExisteAsync(Arg.Any<Laboratorio>())
                .Returns(llamada =>
                {
                    guardado = llamada.Arg<Laboratorio>();
                    guardado.Id = 25;
                    return EstadoCreacionLaboratorioPersistencia.Creado;
                });

            var resultado = await Servicio().CrearAsync(
                new CrearLaboratorioRequest(
                    " Laboratorio de Redes ",
                    " Edificio B ",
                    30));

            Assert.Equal(
                EstadoCreacionLaboratorio.Exitoso,
                resultado.Estado);
            Assert.Empty(resultado.Errores);
            Assert.Equal(
                new LaboratorioResponse(
                    25,
                    "Laboratorio de Redes",
                    "Edificio B",
                    30,
                    ReglasEstadoLaboratorio.Habilitado),
                resultado.Laboratorio);
            Assert.NotNull(guardado);
            Assert.Equal(
                ReglasEstadoLaboratorio.Habilitado,
                guardado.Estado);
            Assert.Empty(guardado.Disponibilidades);
        }

        [Fact]
        public async Task CrearAsync_DatosInvalidos_NoUsaRepositorio()
        {
            var resultado = await Servicio().CrearAsync(
                new CrearLaboratorioRequest("", "", 0));

            Assert.Equal(
                EstadoCreacionLaboratorio.DatosInvalidos,
                resultado.Estado);
            Assert.Equal(3, resultado.Errores.Count);
            Assert.Null(resultado.Laboratorio);
            await _repositorio.DidNotReceive()
                .CrearSiNoExisteAsync(Arg.Any<Laboratorio>());
        }

        [Fact]
        public async Task CrearAsync_Duplicado_DevuelveErroresDeNombreYUbicacion()
        {
            _repositorio
                .CrearSiNoExisteAsync(Arg.Any<Laboratorio>())
                .Returns(
                    EstadoCreacionLaboratorioPersistencia.Duplicado);

            var resultado = await Servicio().CrearAsync(
                new CrearLaboratorioRequest(
                    "Laboratorio de Redes",
                    "Edificio B",
                    30));

            Assert.Equal(
                EstadoCreacionLaboratorio.Duplicado,
                resultado.Estado);
            Assert.Equal(2, resultado.Errores.Count);
            Assert.Contains("nombre", resultado.Errores.Keys);
            Assert.Contains("ubicacion", resultado.Errores.Keys);
            Assert.Null(resultado.Laboratorio);
        }

        [Fact]
        public async Task CrearAsync_SolicitudNula_DevuelveTresErrores()
        {
            var resultado = await Servicio().CrearAsync(null);

            Assert.Equal(
                EstadoCreacionLaboratorio.DatosInvalidos,
                resultado.Estado);
            Assert.Equal(3, resultado.Errores.Count);
        }

        [Fact]
        public async Task CrearAsync_CatalogoOcupado_DevuelveErrorReintentable()
        {
            _repositorio
                .CrearSiNoExisteAsync(Arg.Any<Laboratorio>())
                .Returns(
                    EstadoCreacionLaboratorioPersistencia
                        .OcupadoTemporalmente);

            var resultado = await Servicio().CrearAsync(
                new CrearLaboratorioRequest(
                    "Laboratorio de Redes",
                    "Edificio B",
                    30));

            Assert.Equal(
                EstadoCreacionLaboratorio.OcupadoTemporalmente,
                resultado.Estado);
            Assert.Contains(
                "Intenta de nuevo",
                resultado.Errores["general"]);
        }
    }
}
