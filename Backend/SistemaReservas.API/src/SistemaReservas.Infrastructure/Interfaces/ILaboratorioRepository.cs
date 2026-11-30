using SistemaReservas.Domain.Entities;

namespace SistemaReservas.Infrastructure.Interfaces
{
    public enum EstadoCreacionLaboratorioPersistencia
    {
        Creado,
        Duplicado,
        OcupadoTemporalmente
    }

    // NFR2 - Separar acceso a datos: consultas sobre la tabla Laboratorios (HU2).
    public interface ILaboratorioRepository
    {
        // Crea el laboratorio de forma atómica. Devuelve false si ya existe
        // la misma combinación de nombre y ubicación, sin distinguir casing.
        Task<EstadoCreacionLaboratorioPersistencia>
            CrearSiNoExisteAsync(Laboratorio laboratorio);

        // Devuelve todos los laboratorios ordenados por nombre.
        Task<List<Laboratorio>> ObtenerTodosAsync(bool soloHabilitados = false);

        Task<Laboratorio?> ObtenerPorIdAsync(int id);

        Task GuardarCambiosAsync();
    }
}
