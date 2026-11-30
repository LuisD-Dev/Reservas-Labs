namespace SistemaReservas.Domain.DTO
{
    public record CrearUsuarioRequest(
        string? Username,
        string? Nombre,
        string? Password);
}
