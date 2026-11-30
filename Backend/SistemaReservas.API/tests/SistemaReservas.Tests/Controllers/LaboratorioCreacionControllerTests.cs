using System.Reflection;
using System.Text.Json;
using MapsterMapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NSubstitute;
using SistemaReservas.API.Controllers;
using SistemaReservas.Application.Implementation;
using SistemaReservas.Application.Mapper;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Domain.Rules;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Tests.Controllers
{
    public class LaboratorioCreacionControllerTests
    {
        private readonly ILaboratorioRepository _repositorio =
            Substitute.For<ILaboratorioRepository>();

        private LaboratoriosController Controller() =>
            new(new LaboratorioService(
                _repositorio,
                new Mapper(MapsterConfig.RegisterMaps())));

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
        public void Accion_UsaPostYExigeAdministrador()
        {
            var tipo = typeof(LaboratoriosController);
            var accion = tipo.GetMethod(
                nameof(LaboratoriosController.CrearLaboratorio))!;

            Assert.Equal(
                "api/[controller]",
                tipo.GetCustomAttribute<RouteAttribute>()!.Template);
            Assert.Single(
                accion.GetCustomAttributes<HttpPostAttribute>());
            var autorizacion = Assert.Single(
                accion.GetCustomAttributes<AuthorizeAttribute>());
            Assert.Equal(
                ReglasRoles.Administrador,
                autorizacion.Roles);
            Assert.DoesNotContain(
                ReglasRoles.Usuario,
                autorizacion.Roles!.Split(','));
            Assert.Empty(
                accion.GetCustomAttributes<AllowAnonymousAttribute>());
        }

        [Fact]
        public async Task CrearLaboratorio_Exitoso_Devuelve201ConDtoPublico()
        {
            _repositorio
                .CrearSiNoExisteAsync(Arg.Any<Laboratorio>())
                .Returns(llamada =>
                {
                    llamada.Arg<Laboratorio>().Id = 12;
                    return EstadoCreacionLaboratorioPersistencia.Creado;
                });

            var respuesta = await Controller().CrearLaboratorio(
                new CrearLaboratorioRequest(
                    "Laboratorio de Redes",
                    "Edificio B",
                    30));

            var creado = Assert.IsType<ObjectResult>(respuesta);
            Assert.Equal(StatusCodes.Status201Created, creado.StatusCode);
            var cuerpo = Cuerpo(respuesta);
            Assert.Equal(
                new[]
                {
                    "capacidad",
                    "estado",
                    "id",
                    "nombre",
                    "ubicacion"
                },
                cuerpo.EnumerateObject()
                    .Select(propiedad => propiedad.Name)
                    .Order());
            Assert.Equal(12, cuerpo.GetProperty("id").GetInt32());
            Assert.Equal(
                ReglasEstadoLaboratorio.Habilitado,
                cuerpo.GetProperty("estado").GetString());
        }

        [Fact]
        public async Task CrearLaboratorio_DatosInvalidos_Devuelve400ConErrores()
        {
            var respuesta = await Controller().CrearLaboratorio(
                new CrearLaboratorioRequest("", "", 0));

            var invalido = Assert.IsType<BadRequestObjectResult>(
                respuesta);
            Assert.Equal(400, invalido.StatusCode);
            var errores = Cuerpo(respuesta).GetProperty("errores");
            Assert.True(errores.TryGetProperty("nombre", out _));
            Assert.True(errores.TryGetProperty("ubicacion", out _));
            Assert.True(errores.TryGetProperty("capacidad", out _));
        }

        [Fact]
        public async Task CrearLaboratorio_Duplicado_Devuelve409ConErrorUtil()
        {
            _repositorio
                .CrearSiNoExisteAsync(Arg.Any<Laboratorio>())
                .Returns(
                    EstadoCreacionLaboratorioPersistencia.Duplicado);

            var respuesta = await Controller().CrearLaboratorio(
                new CrearLaboratorioRequest(
                    "Laboratorio de Redes",
                    "Edificio B",
                    30));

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
                    .GetProperty("nombre")
                    .GetString());
        }

        [Fact]
        public async Task CrearLaboratorio_CatalogoOcupado_Devuelve409Reintentable()
        {
            _repositorio
                .CrearSiNoExisteAsync(Arg.Any<Laboratorio>())
                .Returns(
                    EstadoCreacionLaboratorioPersistencia
                        .OcupadoTemporalmente);

            var respuesta = await Controller().CrearLaboratorio(
                new CrearLaboratorioRequest(
                    "Laboratorio de Redes",
                    "Edificio B",
                    30));

            var conflicto = Assert.IsType<ConflictObjectResult>(respuesta);
            Assert.Equal(409, conflicto.StatusCode);
            Assert.Contains(
                "ocupado temporalmente",
                Cuerpo(respuesta).GetProperty("mensaje").GetString());
        }
    }
}
