using System.Net.Mail;

namespace SistemaReservas.Domain.Rules
{
    public static class ReglasCorreo
    {
        public static bool EsDireccionValida(string? direccion)
        {
            var correo = direccion?.Trim();

            return correo is { Length: > 0 and <= 254 }
                && !direccion!.Any(char.IsControl)
                && MailAddress.TryCreate(correo, out var parsed)
                && parsed.Address == correo
                && parsed.DisplayName.Length == 0;
        }
    }
}
