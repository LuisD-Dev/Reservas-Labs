namespace SistemaReservas.Domain.DTO
{
    public record CrearLaboratorioRequest(
        string? Nombre,
        string? Ubicacion,
        int? Capacidad);
}
