namespace SistemaReservas.Domain.DTO
{
    public record UsuarioCreadoResponse(
        int Id,
        string Username,
        string Nombre,
        string Rol);
}
