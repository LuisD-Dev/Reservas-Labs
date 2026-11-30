using Microsoft.EntityFrameworkCore;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Infrastructure.Data;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Infrastructure.Implementation
{
    public class HorarioAdminRepository(AppDbContext context) : IHorarioAdminRepository
    {
        public Task<List<Disponibilidad>> ObtenerDelDiaAsync(int laboratorioId, DateTime fecha) =>
            context.Disponibilidades.AsNoTracking()
                .Where(h => h.LaboratorioId == laboratorioId && h.Fecha == fecha)
                .OrderBy(h => h.HoraInicio).ThenBy(h => h.Id)
                .ToListAsync();

        public Task<Disponibilidad?> ObtenerAsync(int laboratorioId, int horarioId) =>
            context.Disponibilidades.SingleOrDefaultAsync(h => h.LaboratorioId == laboratorioId && h.Id == horarioId);

        public async Task CrearAsync(Disponibilidad horario)
        {
            context.Disponibilidades.Add(horario);
            await context.SaveChangesAsync();
        }

        public async Task GuardarCambiosAsync()
        {
            await context.SaveChangesAsync();
        }
    }
}
