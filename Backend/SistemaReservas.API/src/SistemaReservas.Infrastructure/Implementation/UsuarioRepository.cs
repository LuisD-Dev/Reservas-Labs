using SistemaReservas.Infrastructure.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;
using SistemaReservas.Infrastructure.Data;
using SistemaReservas.Domain.Entities;

namespace SistemaReservas.Infrastructure.Implementation
{
    // NFR2 - Separar acceso a datos: implementación con EF Core.
    public class UsuarioRepository : IUsuarioRepository
    {
        private readonly AppDbContext _context;

        public UsuarioRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<bool> CrearAsync(Usuario usuario)
        {
            _context.Usuarios.Add(usuario);

            try
            {
                await _context.SaveChangesAsync();
                return true;
            }
            catch (DbUpdateException excepcion)
                when (EsUsernameDuplicado(excepcion))
            {
                // Permite que el mismo contexto continúe utilizable después
                // de que el índice único resuelva una carrera de altas.
                _context.Entry(usuario).State = EntityState.Detached;
                return false;
            }
        }

        public async Task<Usuario?> ObtenerPorUsernameAsync(string username)
        {
            return await _context.Usuarios
                .AsNoTracking()
                .SingleOrDefaultAsync(u => u.Username == username);
        }

        // HU1 - #20 El incremento se hace en la base de datos con un solo UPDATE
        // (IntentosFallidos = IntentosFallidos + 1), así dos intentos simultáneos
        // no se pisan. Después se lee el valor actualizado.
        public async Task<int> RegistrarIntentoFallidoAsync(int usuarioId)
        {
            var filas = await _context.Usuarios
                .Where(u => u.Id == usuarioId)
                .ExecuteUpdateAsync(s => s.SetProperty(u => u.IntentosFallidos, u => u.IntentosFallidos + 1));

            if (filas == 0)
            {
                throw new InvalidOperationException($"Usuario {usuarioId} no encontrado.");
            }

            return await _context.Usuarios
                .AsNoTracking()
                .Where(u => u.Id == usuarioId)
                .Select(u => u.IntentosFallidos)
                .SingleAsync();
        }

        // Un solo UPDATE en la base de datos, igual que el incremento: no depende
        // de que el usuario esté (o no) cargado en el contexto de EF.
        public async Task ReiniciarIntentosAsync(int usuarioId)
        {
            var filas = await _context.Usuarios
                .Where(u => u.Id == usuarioId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(u => u.IntentosFallidos, 0)
                    .SetProperty(u => u.BloqueadoHasta, (DateTime?)null));

            if (filas == 0)
            {
                throw new InvalidOperationException($"Usuario {usuarioId} no encontrado.");
            }
        }

        // HU1 - #21 Un solo UPDATE: guarda hasta cuándo queda bloqueado y reinicia
        // el contador para que, al vencer el bloqueo, tenga otros 5 intentos.
        public async Task BloquearAsync(int usuarioId, DateTime bloqueadoHasta)
        {
            var filas = await _context.Usuarios
                .Where(u => u.Id == usuarioId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(u => u.BloqueadoHasta, (DateTime?)bloqueadoHasta)
                    .SetProperty(u => u.IntentosFallidos, 0));

            if (filas == 0)
            {
                throw new InvalidOperationException($"Usuario {usuarioId} no encontrado.");
            }
        }

        private static bool EsUsernameDuplicado(
            DbUpdateException excepcion)
        {
            if (excepcion.InnerException is SqlException
                {
                    Number: 2601 or 2627
                })
            {
                // Usuarios solo tiene un índice único adicional a su PK:
                // IX_Usuarios_Username. El Id es generado por la base de datos.
                return true;
            }

            // Las pruebas de repositorio usan SQLite; no se referencia su
            // proveedor desde Infrastructure para conservar el grafo actual.
            var detalle =
                $"{excepcion.Message} {excepcion.InnerException?.Message}";

            return detalle.Contains(
                       "IX_Usuarios_Username",
                       StringComparison.OrdinalIgnoreCase) ||
                   detalle.Contains(
                       "Usuarios.Username",
                       StringComparison.OrdinalIgnoreCase);
        }
    }
}
