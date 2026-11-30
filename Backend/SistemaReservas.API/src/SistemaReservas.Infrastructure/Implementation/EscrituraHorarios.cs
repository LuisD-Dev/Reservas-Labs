using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using SistemaReservas.Infrastructure.Data;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Infrastructure.Implementation
{
    public class EscrituraHorarios(AppDbContext contexto) : IEscrituraHorarios
    {
        public async Task<T> EjecutarAsync<T>(int laboratorioId, Func<Task<T>> operacion, Func<T> laboratorioOcupado)
        {
            try
            {
                await using var transaccion = await contexto.Database.BeginTransactionAsync(IsolationLevel.Serializable);
                if (contexto.Database.IsSqlServer())
                {
                    // La edición de horarios y el registro de reservas usan el mismo candado en SQL Server.
                    var recurso = FormattableString.Invariant($"reservas-lab:horarios:{laboratorioId}");
                    await contexto.Database.ExecuteSqlInterpolatedAsync($"""
                        DECLARE @resultado int;
                        EXEC @resultado = sys.sp_getapplock @Resource = {recurso},
                            @LockMode = N'Exclusive', @LockOwner = N'Transaction', @LockTimeout = 5000;
                        IF @resultado IN (-1, -2, -3)
                            THROW 51001, N'El horario está ocupado temporalmente.', 1;
                        IF @resultado < 0
                            THROW 51002, N'No se pudo iniciar la operación del horario.', 1;
                        """);
                }

                var resultado = await operacion();
                await transaccion.CommitAsync();
                return resultado;
            }
            catch (SqlException ex) when (EsConflictoTemporal(ex))
            {
                return laboratorioOcupado();
            }
            catch (DbUpdateException ex) when (ex.InnerException is SqlException sql && EsConflictoTemporal(sql))
            {
                return laboratorioOcupado();
            }
        }

        private static bool EsConflictoTemporal(SqlException ex) => ex.Number is 51001 or 1205 or 1222;
    }
}
