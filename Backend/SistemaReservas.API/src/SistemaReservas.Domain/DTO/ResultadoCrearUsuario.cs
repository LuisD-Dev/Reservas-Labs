namespace SistemaReservas.Domain.DTO
{
    public enum EstadoCreacionUsuario
    {
        Exitoso,
        DatosInvalidos,
        UsernameDuplicado
    }

    public record ResultadoCrearUsuario(
        EstadoCreacionUsuario Estado,
        Dictionary<string, string> Errores,
        UsuarioCreadoResponse? Usuario = null);
}
