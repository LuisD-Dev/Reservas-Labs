using Microsoft.Extensions.Time.Testing;
using SistemaReservas.Application.Implementation;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Infrastructure.Data;
using SistemaReservas.Infrastructure.Implementation;
using SistemaReservas.Tests.Infraestructura;

namespace SistemaReservas.Tests.Services
{
    public class HorarioAdminServiceTests
    {
        private static readonly DateOnly Hoy = new(2031, 1, 7);
        private static readonly DateOnly Fecha = Hoy.AddDays(1);

        [Fact]
        public async Task Listar_DevuelveSoloElDiaYElLaboratorioInclusoSiEstaFueraDeServicio()
        {
            using var baseDatos = new BaseDatosEnMemoria();
            await using var contexto = baseDatos.CrearContexto();
            var laboratorio = await CrearLaboratorio(contexto, "Redes", "Fuera de servicio");
            var otro = await CrearLaboratorio(contexto, "Software", "Habilitado");
            contexto.Disponibilidades.AddRange(
                Horario(laboratorio.Id, Fecha, 13, 15, "No disponible"),
                Horario(laboratorio.Id, Fecha, 8, 12),
                Horario(laboratorio.Id, Fecha.AddDays(1), 16, 18),
                Horario(otro.Id, Fecha, 10, 12));
            await contexto.SaveChangesAsync();

            var resultado = await CrearServicio(contexto).ListarAsync(laboratorio.Id, Fecha);

            Assert.Equal(EstadoOperacionHorario.Exitosa, resultado.Estado);
            Assert.Collection(resultado.Horarios!,
                h => Assert.Equal((Fecha, TimeSpan.FromHours(8), "Disponible"), (h.Fecha, h.HoraInicio, h.Estado)),
                h => Assert.Equal((Fecha, TimeSpan.FromHours(13), "No disponible"), (h.Fecha, h.HoraInicio, h.Estado)));
        }

        [Fact]
        public async Task Crear_AdmiteVentanaDeMasDeCuatroHorasYHorarioContiguoPeroNoTraslape()
        {
            using var baseDatos = new BaseDatosEnMemoria();
            await using var contexto = baseDatos.CrearContexto();
            var laboratorio = await CrearLaboratorio(contexto, "Redes", "Habilitado");
            var servicio = CrearServicio(contexto);

            var primero = await servicio.CrearAsync(laboratorio.Id, Solicitud(Fecha, 7, 12));
            var contiguo = await servicio.CrearAsync(laboratorio.Id, Solicitud(Fecha, 12, 21, "No disponible"));
            var traslapado = await servicio.CrearAsync(laboratorio.Id, Solicitud(Fecha, 11, 13));

            Assert.Equal(EstadoOperacionHorario.Exitosa, primero.Estado);
            Assert.True(primero.Horario!.Id > 0);
            Assert.Equal(EstadoOperacionHorario.Exitosa, contiguo.Estado);
            Assert.Equal(EstadoOperacionHorario.Conflicto, traslapado.Estado);
            Assert.Equal(2, (await servicio.ListarAsync(laboratorio.Id, Fecha)).Horarios!.Count);
        }

        [Theory]
        [InlineData(1, 8, 12, "Disponible")]
        [InlineData(0, 8, 10, "Disponible")]
        [InlineData(0, 8, 12, "No disponible")]
        public async Task Actualizar_ProtegeReservaActiva(int desplazamiento, int inicio, int fin, string estado)
        {
            using var baseDatos = new BaseDatosEnMemoria();
            await using var contexto = baseDatos.CrearContexto();
            var laboratorio = await CrearLaboratorio(contexto, "Redes", "Habilitado");
            var horario = Horario(laboratorio.Id, Fecha, 8, 12);
            contexto.Disponibilidades.Add(horario);
            var usuario = new Usuario
            {
                Nombre = "Usuario de pruebas", Username = "usuario-pruebas", PasswordHash = "test", Rol = "Usuario"
            };
            contexto.Usuarios.Add(usuario);
            await contexto.SaveChangesAsync();
            contexto.Reservas.Add(new Reserva
            {
                UsuarioId = usuario.Id, LaboratorioId = laboratorio.Id, Fecha = horario.Fecha,
                HoraInicio = TimeSpan.FromHours(10), HoraFin = TimeSpan.FromHours(11), Estado = "Activa"
            });
            await contexto.SaveChangesAsync();

            var resultado = await CrearServicio(contexto).ActualizarAsync(
                laboratorio.Id, horario.Id, Solicitud(Fecha.AddDays(desplazamiento), inicio, fin, estado));

            Assert.Equal(EstadoOperacionHorario.Conflicto, resultado.Estado);
            Assert.Contains("reserva activa", resultado.Mensaje);
            await using var contextoConsulta = baseDatos.CrearContexto();
            var persisted = await new HorarioAdminRepository(contextoConsulta).ObtenerAsync(laboratorio.Id, horario.Id);
            Assert.NotNull(persisted);
            Assert.Equal((Fecha, TimeSpan.FromHours(12), "Disponible"),
                (DateOnly.FromDateTime(persisted.Fecha), persisted.HoraFin, persisted.Estado));
            var activas = await new ReservaRepository(contextoConsulta)
                .ObtenerActivasPorLaboratorioYFechaAsync(laboratorio.Id, horario.Fecha);
            Assert.Single(activas);
        }

        [Fact]
        public async Task Actualizar_SoloCambiaHorarioDelLaboratorioCorrectoYRespetaFechasHistoricas()
        {
            using var baseDatos = new BaseDatosEnMemoria();
            await using var contexto = baseDatos.CrearContexto();
            var laboratorio = await CrearLaboratorio(contexto, "Redes", "Habilitado");
            var otro = await CrearLaboratorio(contexto, "Software", "Habilitado");
            var futuro = Horario(laboratorio.Id, Fecha, 8, 12);
            var historico = Horario(laboratorio.Id, Hoy.AddDays(-1), 8, 12);
            contexto.Disponibilidades.AddRange(futuro, historico);
            await contexto.SaveChangesAsync();
            var servicio = CrearServicio(contexto);

            var incorrecto = await servicio.ActualizarAsync(otro.Id, futuro.Id, Solicitud(Fecha, 8, 12));
            var retroactivo = await servicio.ActualizarAsync(laboratorio.Id, historico.Id, Solicitud(Fecha, 13, 17));
            var actualizado = await servicio.ActualizarAsync(laboratorio.Id, futuro.Id, Solicitud(Fecha, 13, 17, "No disponible"));

            Assert.Equal(EstadoOperacionHorario.NoEncontrado, incorrecto.Estado);
            Assert.Equal(EstadoOperacionHorario.Conflicto, retroactivo.Estado);
            Assert.Equal(EstadoOperacionHorario.Exitosa, actualizado.Estado);
            Assert.Equal(futuro.Id, actualizado.Horario!.Id);
            Assert.Equal("No disponible", actualizado.Horario.Estado);
            Assert.Equal(TimeSpan.FromHours(13), actualizado.Horario.HoraInicio);
        }

        [Fact]
        public async Task Crear_RechazaFechaPasadaEstadoNoCanonicoYHorarioFueraDeLaJornada()
        {
            using var baseDatos = new BaseDatosEnMemoria();
            await using var contexto = baseDatos.CrearContexto();
            var resultado = await CrearServicio(contexto).CrearAsync(
                1, Solicitud(Hoy.AddDays(-1), 6, 22, "disponible"));

            Assert.Equal(EstadoOperacionHorario.DatosInvalidos, resultado.Estado);
            Assert.Equal(new[] { "estado", "fecha", "horaFin" }, resultado.Errores!.Keys.Order());
        }

        private static HorarioAdminService CrearServicio(AppDbContext contexto)
        {
            var reloj = new FakeTimeProvider(new DateTimeOffset(2031, 1, 7, 12, 0, 0, TimeSpan.Zero));
            reloj.SetLocalTimeZone(TimeZoneInfo.Utc);
            return new HorarioAdminService(new HorarioAdminRepository(contexto), new LaboratorioRepository(contexto),
                new ReservaRepository(contexto), new EscrituraHorarios(contexto), reloj);
        }

        private static async Task<Laboratorio> CrearLaboratorio(AppDbContext contexto, string nombre, string estado)
        {
            var laboratorio = new Laboratorio { Nombre = nombre, Ubicacion = "Edificio A", Capacidad = 20, Estado = estado };
            contexto.Laboratorios.Add(laboratorio);
            await contexto.SaveChangesAsync();
            return laboratorio;
        }

        private static Disponibilidad Horario(int laboratorioId, DateOnly fecha, int inicio, int fin,
            string estado = "Disponible") =>
            new()
            {
                LaboratorioId = laboratorioId, Fecha = fecha.ToDateTime(TimeOnly.MinValue),
                HoraInicio = TimeSpan.FromHours(inicio), HoraFin = TimeSpan.FromHours(fin), Estado = estado
            };

        private static HorarioAdminRequest Solicitud(DateOnly fecha, int inicio, int fin, string estado = "Disponible") =>
            new(fecha, TimeSpan.FromHours(inicio), TimeSpan.FromHours(fin), estado);
    }
}
