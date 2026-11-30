using SistemaReservas.Application.Interfaces;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Domain.Rules;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Application.Implementation
{
    public class HorarioAdminService(
        IHorarioAdminRepository horarios,
        ILaboratorioRepository laboratorios,
        IReservaRepository reservas,
        IEscrituraHorarios escritura,
        TimeProvider reloj) : IHorarioAdminService
    {
        private const string Disponible = ReglasDisponibilidad.EstadoHorarioDisponible;
        private const string NoDisponible = "No disponible";

        public async Task<ResultadoHorarioAdmin> ListarAsync(int laboratorioId, DateOnly? fecha)
        {
            var errores = new Dictionary<string, string>();
            if (laboratorioId <= 0) errores["laboratorioId"] = "Selecciona un laboratorio.";
            if (fecha is null) errores["fecha"] = "Selecciona la fecha de consulta.";
            if (errores.Count > 0) return new(EstadoOperacionHorario.DatosInvalidos, Errores: errores);

            if (await laboratorios.ObtenerPorIdAsync(laboratorioId) is null)
                return new(EstadoOperacionHorario.NoEncontrado, "El laboratorio no existe.");

            var delDia = await horarios.ObtenerDelDiaAsync(laboratorioId, fecha!.Value.ToDateTime(TimeOnly.MinValue));
            return new(EstadoOperacionHorario.Exitosa, Horarios: delDia.Select(Mapear).ToList());
        }

        public Task<ResultadoHorarioAdmin> CrearAsync(int laboratorioId, HorarioAdminRequest? request) =>
            GuardarAsync(laboratorioId, null, request);

        public Task<ResultadoHorarioAdmin> ActualizarAsync(int laboratorioId, int horarioId, HorarioAdminRequest? request) =>
            GuardarAsync(laboratorioId, horarioId, request);

        private async Task<ResultadoHorarioAdmin> GuardarAsync(
            int laboratorioId, int? horarioId, HorarioAdminRequest? request)
        {
            var errores = Validar(laboratorioId, horarioId, request);
            if (errores.Count > 0) return new(EstadoOperacionHorario.DatosInvalidos, Errores: errores);

            var nuevo = new Disponibilidad
            {
                LaboratorioId = laboratorioId,
                Fecha = request!.Fecha!.Value.ToDateTime(TimeOnly.MinValue),
                HoraInicio = request.HoraInicio!.Value,
                HoraFin = request.HoraFin!.Value,
                Estado = request.Estado!
            };
            return await escritura.EjecutarAsync(laboratorioId,
                () => PersistirAsync(nuevo, horarioId),
                () => new(EstadoOperacionHorario.Conflicto, "El laboratorio está siendo modificado. Intenta de nuevo."));
        }

        private async Task<ResultadoHorarioAdmin> PersistirAsync(Disponibilidad nuevo, int? horarioId)
        {
            var laboratorioId = nuevo.LaboratorioId;
            if (await laboratorios.ObtenerPorIdAsync(laboratorioId) is null)
                return new(EstadoOperacionHorario.NoEncontrado, "El laboratorio no existe.");

            Disponibilidad? anterior = null;
            if (horarioId is int id)
            {
                anterior = await horarios.ObtenerAsync(laboratorioId, id);
                if (anterior is null)
                    return new(EstadoOperacionHorario.NoEncontrado, "El horario no existe en este laboratorio.");
                if (DateOnly.FromDateTime(anterior.Fecha) < Hoy)
                    return new(EstadoOperacionHorario.Conflicto, "Los horarios de fechas pasadas no se pueden modificar.");
            }

            var otrosDelDia = (await horarios.ObtenerDelDiaAsync(laboratorioId, nuevo.Fecha))
                .Where(h => h.Id != horarioId).ToList();

            if (otrosDelDia.Any(h => Traslapa(nuevo, h.HoraInicio, h.HoraFin)))
                return new(EstadoOperacionHorario.Conflicto, "El horario se traslapa con otro registrado para este laboratorio.");

            var activasDestino = await reservas.ObtenerActivasPorLaboratorioYFechaAsync(laboratorioId, nuevo.Fecha);
            if (activasDestino.Any(r => (Traslapa(nuevo, r.HoraInicio, r.HoraFin)
                        || (anterior is not null && anterior.Fecha == nuevo.Fecha && Cubre(anterior, r)))
                    && !Cubre(nuevo, r) && !otrosDelDia.Any(h => Cubre(h, r))))
                return ConflictoConReserva();

            if (anterior is not null && anterior.Fecha != nuevo.Fecha)
            {
                var otrosAnterior = await horarios.ObtenerDelDiaAsync(laboratorioId, anterior.Fecha);
                var activasOrigen = await reservas.ObtenerActivasPorLaboratorioYFechaAsync(laboratorioId, anterior.Fecha);
                if (activasOrigen.Any(r => Cubre(anterior, r)
                        && !otrosAnterior.Any(h => h.Id != horarioId && Cubre(h, r))))
                    return ConflictoConReserva();
            }

            if (anterior is null)
            {
                await horarios.CrearAsync(nuevo);
                return new(EstadoOperacionHorario.Exitosa, Horario: Mapear(nuevo));
            }

            anterior.Fecha = nuevo.Fecha;
            anterior.HoraInicio = nuevo.HoraInicio;
            anterior.HoraFin = nuevo.HoraFin;
            anterior.Estado = nuevo.Estado;
            await horarios.GuardarCambiosAsync();
            return new(EstadoOperacionHorario.Exitosa, Horario: Mapear(anterior));
        }

        private Dictionary<string, string> Validar(int laboratorioId, int? horarioId, HorarioAdminRequest? request)
        {
            var errores = ReglasReserva.ValidarCamposObligatorios(
                laboratorioId, request?.Fecha, request?.HoraInicio, request?.HoraFin);
            if (horarioId <= 0) errores["horarioId"] = "Selecciona un horario.";
            if (request?.Fecha is not DateOnly fecha)
                errores["fecha"] = "Ingresa la fecha del horario.";
            else if (fecha < Hoy)
                errores["fecha"] = ReglasReserva.MensajeFechaPasada;
            if (ReglasReserva.ValidarHoraFinalizacion(request?.HoraInicio, request?.HoraFin) is { } errorFin)
                errores["horaFin"] = errorFin;
            if (!errores.ContainsKey("horaInicio") && !errores.ContainsKey("horaFin")
                && ReglasReserva.ValidarHorarioFuncionamiento(request?.HoraInicio, request?.HoraFin) is not null)
                errores["horaFin"] = "El horario debe estar entre las 7:00 a. m. y las 9:00 p. m.";
            if (request?.Estado is not (Disponible or NoDisponible))
                errores["estado"] = "El estado debe ser Disponible o No disponible.";
            return errores;
        }

        private DateOnly Hoy => DateOnly.FromDateTime(reloj.GetLocalNow().DateTime);

        private static ResultadoHorarioAdmin ConflictoConReserva() =>
            new(EstadoOperacionHorario.Conflicto, "El cambio dejaría sin horario disponible a una reserva activa.");

        private static bool Traslapa(Disponibilidad horario, TimeSpan inicio, TimeSpan fin) =>
            ReglasTraslape.HayTraslape(horario.HoraInicio, horario.HoraFin, inicio, fin);

        private static bool Cubre(Disponibilidad horario, Reserva reserva) =>
            ReglasDisponibilidad.CubreRango(horario, reserva.HoraInicio, reserva.HoraFin);

        private static HorarioDisponibilidadResponse Mapear(Disponibilidad horario) =>
            new(horario.Id, DateOnly.FromDateTime(horario.Fecha), horario.HoraInicio, horario.HoraFin, horario.Estado);
    }
}
