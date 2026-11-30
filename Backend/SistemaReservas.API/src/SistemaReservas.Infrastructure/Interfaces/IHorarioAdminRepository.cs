using SistemaReservas.Domain.Entities;

namespace SistemaReservas.Infrastructure.Interfaces
{
    public interface IHorarioAdminRepository
    {
        Task<List<Disponibilidad>> ObtenerDelDiaAsync(int laboratorioId, DateTime fecha);
        Task<Disponibilidad?> ObtenerAsync(int laboratorioId, int horarioId);
        Task CrearAsync(Disponibilidad horario);
        Task GuardarCambiosAsync();
    }
}
