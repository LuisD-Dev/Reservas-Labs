using System.Data;
using Microsoft.Data.SqlClient;
using SistemaReservas.Domain.Rules;
using SistemaReservas.Infrastructure.Interfaces;
using Microsoft.EntityFrameworkCore;
using SistemaReservas.Infrastructure.Data;
using SistemaReservas.Domain.Entities;

namespace SistemaReservas.Infrastructure.Implementation
{
    // NFR2 - Separar acceso a datos: implementación con EF Core.
    public class LaboratorioRepository : ILaboratorioRepository
    {
        private readonly AppDbContext _context;

        public LaboratorioRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<EstadoCreacionLaboratorioPersistencia>
            CrearSiNoExisteAsync(
            Laboratorio laboratorio)
        {
            try
            {
                await using var transaccion =
                    await _context.Database.BeginTransactionAsync(
                        IsolationLevel.Serializable);

                if (_context.Database.IsSqlServer())
                {
                    // Un solo candado precede todas las lecturas del catálogo.
                    // Evita deadlocks entre altas de claves diferentes cuando
                    // ambas transacciones serializables terminan insertando.
                    const string recurso = "reservas-lab:alta";

                    await _context.Database.ExecuteSqlInterpolatedAsync($"""
                        DECLARE @resultado int;
                        EXEC @resultado = sys.sp_getapplock
                            @Resource = {recurso},
                            @LockMode = N'Exclusive',
                            @LockOwner = N'Transaction',
                            @LockTimeout = 10000;
                        IF @resultado < 0
                            THROW 51003, N'El catálogo de laboratorios está ocupado temporalmente.', 1;
                        """);
                }

                // La comparación se hace deliberadamente en memoria para mantener
                // OrdinalIgnoreCase tanto con SQL Server como con SQLite en pruebas.
                var clavesExistentes = await _context.Laboratorios
                    .AsNoTracking()
                    .Select(laboratorioExistente => new
                    {
                        laboratorioExistente.Nombre,
                        laboratorioExistente.Ubicacion
                    })
                    .ToListAsync();

                var duplicado = clavesExistentes.Any(
                    laboratorioExistente =>
                        string.Equals(
                            laboratorioExistente.Nombre.Trim(),
                            laboratorio.Nombre,
                            StringComparison.OrdinalIgnoreCase) &&
                        string.Equals(
                            laboratorioExistente.Ubicacion.Trim(),
                            laboratorio.Ubicacion,
                            StringComparison.OrdinalIgnoreCase));

                if (duplicado)
                {
                    await transaccion.CommitAsync();
                    return EstadoCreacionLaboratorioPersistencia.Duplicado;
                }

                _context.Laboratorios.Add(laboratorio);
                await _context.SaveChangesAsync();
                await transaccion.CommitAsync();

                return EstadoCreacionLaboratorioPersistencia.Creado;
            }
            catch (SqlException excepcion)
                when (EsConflictoTemporal(excepcion))
            {
                return EstadoCreacionLaboratorioPersistencia
                    .OcupadoTemporalmente;
            }
            catch (DbUpdateException excepcion)
                when (excepcion.InnerException is SqlException sql &&
                      EsConflictoTemporal(sql))
            {
                return EstadoCreacionLaboratorioPersistencia
                    .OcupadoTemporalmente;
            }
        }

        public async Task<List<Laboratorio>> ObtenerTodosAsync(bool soloHabilitados = false)
        {
            return await _context.Laboratorios
                .AsNoTracking()
                .Where(l => !soloHabilitados || l.Estado == ReglasEstadoLaboratorio.Habilitado)
                .OrderBy(l => l.Nombre)
                .ToListAsync();
        }

        public Task<Laboratorio?> ObtenerPorIdAsync(int id)
        {
            return _context.Laboratorios.SingleOrDefaultAsync(l => l.Id == id);
        }

        public async Task GuardarCambiosAsync()
        {
            await _context.SaveChangesAsync();
        }

        private static bool EsConflictoTemporal(
            SqlException excepcion) =>
            excepcion.Number is 51003 or 1205 or 1222;
    }
}
