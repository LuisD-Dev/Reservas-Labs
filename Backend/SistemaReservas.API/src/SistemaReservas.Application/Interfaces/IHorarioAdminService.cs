using SistemaReservas.Domain.DTO;

namespace SistemaReservas.Application.Interfaces
{
    public interface IHorarioAdminService
    {
        Task<ResultadoHorarioAdmin> ListarAsync(int laboratorioId, DateOnly? fecha);
        Task<ResultadoHorarioAdmin> CrearAsync(int laboratorioId, HorarioAdminRequest? request);
        Task<ResultadoHorarioAdmin> ActualizarAsync(int laboratorioId, int horarioId, HorarioAdminRequest? request);
    }
}
