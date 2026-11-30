using MapsterMapper;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Application.Interfaces;
using SistemaReservas.Infrastructure.Interfaces;
using SistemaReservas.Domain.Rules;

namespace SistemaReservas.Application.Implementation
{
    public class LaboratorioService : ILaboratorioService
    {
        private readonly IMapper _mapper;
        private readonly ILaboratorioRepository _laboratorioRepository;

        // NFR2 - Separar acceso a datos: el acceso a Laboratorios está en ILaboratorioRepository.
        public LaboratorioService(ILaboratorioRepository laboratorioRepository, IMapper mapper)
        {
            _mapper = mapper;
            _laboratorioRepository = laboratorioRepository;
        }

        public async Task<ResultadoCrearLaboratorio> CrearAsync(
            CrearLaboratorioRequest? request)
        {
            var nombre = request?.Nombre?.Trim();
            var ubicacion = request?.Ubicacion?.Trim();

            var errores = ReglasLaboratorio.ValidarCreacion(
                nombre,
                ubicacion,
                request?.Capacidad);

            if (errores.Count > 0)
            {
                return new ResultadoCrearLaboratorio(
                    EstadoCreacionLaboratorio.DatosInvalidos,
                    errores);
            }

            var laboratorio = new Domain.Entities.Laboratorio
            {
                Nombre = nombre!,
                Ubicacion = ubicacion!,
                Capacidad = request!.Capacidad!.Value,
                Estado = ReglasEstadoLaboratorio.Habilitado
            };

            var estadoPersistencia = await _laboratorioRepository
                .CrearSiNoExisteAsync(laboratorio);

            if (estadoPersistencia ==
                EstadoCreacionLaboratorioPersistencia.Duplicado)
            {
                const string mensaje =
                    "Ya existe un laboratorio con ese nombre en la ubicación indicada.";

                return new ResultadoCrearLaboratorio(
                    EstadoCreacionLaboratorio.Duplicado,
                    new Dictionary<string, string>
                    {
                        ["nombre"] = mensaje,
                        ["ubicacion"] = mensaje
                    });
            }

            if (estadoPersistencia ==
                EstadoCreacionLaboratorioPersistencia
                    .OcupadoTemporalmente)
            {
                return new ResultadoCrearLaboratorio(
                    EstadoCreacionLaboratorio.OcupadoTemporalmente,
                    new Dictionary<string, string>
                    {
                        ["general"] =
                            "El catálogo de laboratorios está siendo actualizado. Intenta de nuevo."
                    });
            }

            return new ResultadoCrearLaboratorio(
                EstadoCreacionLaboratorio.Exitoso,
                new Dictionary<string, string>(),
                _mapper.Map<LaboratorioResponse>(laboratorio));
        }

        public async Task<IReadOnlyList<LaboratorioResponse>> ObtenerLaboratoriosAsync(bool soloHabilitados = false)
        {
            return _mapper.Map<List<LaboratorioResponse>>(await _laboratorioRepository.ObtenerTodosAsync(soloHabilitados));
        }

        public async Task<ResultadoActualizarEstadoLaboratorio> ActualizarEstadoAsync(int id, string? estado)
        {
            if (id <= 0)
                return new(EstadoActualizacionLaboratorio.DatosInvalidos, "El identificador del laboratorio debe ser mayor que cero.");

            if (!ReglasEstadoLaboratorio.EsEstadoValido(estado))
                return new(EstadoActualizacionLaboratorio.DatosInvalidos, "El estado debe ser Habilitado o Fuera de servicio.");

            var laboratorio = await _laboratorioRepository.ObtenerPorIdAsync(id);
            if (laboratorio is null)
                return new(EstadoActualizacionLaboratorio.NoEncontrado, "El laboratorio no existe.");

            laboratorio.Estado = estado!;
            await _laboratorioRepository.GuardarCambiosAsync();

            return new(EstadoActualizacionLaboratorio.Exitosa,
                "Estado del laboratorio actualizado correctamente.",
                _mapper.Map<LaboratorioResponse>(laboratorio));
        }
    }
}
