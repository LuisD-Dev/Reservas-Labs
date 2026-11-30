using System.Globalization;
using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Configuration;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Rules;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Infrastructure.Implementation
{
    public class CorreoReservaService(IConfiguration configuracion) : ICorreoReservaService
    {
        private static readonly TimeSpan TiempoMaximoEnvio = TimeSpan.FromSeconds(10);

        public async Task<EstadoCorreoReserva> EnviarConfirmacionAsync(
            ConfirmacionCorreoReserva confirmacion,
            CancellationToken cancellationToken = default)
        {
            if (!ReglasCorreo.EsDireccionValida(confirmacion.Destinatario))
                return EstadoCorreoReserva.DestinatarioInvalido;

            var opciones = configuracion.GetSection("CorreoReservas");
            var modo = opciones["Modo"]?.Trim();
            var guardarLocalmente = string.Equals(modo, "Pickup", StringComparison.OrdinalIgnoreCase);
            if (!guardarLocalmente && !string.Equals(modo, "Smtp", StringComparison.OrdinalIgnoreCase))
                return EstadoCorreoReserva.SinConfigurar;

            var remitente = opciones["Remitente"] ?? (guardarLocalmente ? "reservas@reservas.test" : null);
            if (!ReglasCorreo.EsDireccionValida(remitente))
                return EstadoCorreoReserva.SinConfigurar;

            try
            {
                using var cliente = guardarLocalmente ? CrearPickup(opciones) : CrearSmtp(opciones);
                if (cliente is null)
                    return EstadoCorreoReserva.SinConfigurar;

                using var mensaje = CrearMensaje(confirmacion, remitente!);
                using var tiempoLimite = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                tiempoLimite.CancelAfter(TiempoMaximoEnvio);
                await cliente.SendMailAsync(mensaje, tiempoLimite.Token);

                return guardarLocalmente ? EstadoCorreoReserva.GuardadoLocalmente : EstadoCorreoReserva.Enviado;
            }
            catch (Exception ex) when (ex is SmtpException or IOException or UnauthorizedAccessException
                or ArgumentException or InvalidOperationException or OperationCanceledException)
            {
                return EstadoCorreoReserva.Error;
            }
        }

        private static SmtpClient? CrearPickup(IConfiguration opciones)
        {
            var directorio = opciones["Directorio"];
            if (string.IsNullOrWhiteSpace(directorio))
                return null;

            return new SmtpClient
            {
                DeliveryMethod = SmtpDeliveryMethod.SpecifiedPickupDirectory,
                PickupDirectoryLocation = Directory.CreateDirectory(directorio).FullName,
                EnableSsl = false
            };
        }

        private static SmtpClient? CrearSmtp(IConfiguration opciones)
        {
            var host = opciones["Host"]?.Trim();
            if (string.IsNullOrWhiteSpace(host) ||
                !int.TryParse(opciones["Puerto"] ?? "587", NumberStyles.None, CultureInfo.InvariantCulture, out var puerto) ||
                puerto is < 1 or > 65535)
                return null;

            if (!bool.TryParse(opciones["UsarStartTls"] ?? "true", out var usarStartTls))
                return null;

            var usuario = opciones["Usuario"];
            var clave = opciones["Clave"];
            var tieneUsuario = !string.IsNullOrWhiteSpace(usuario);
            var tieneClave = !string.IsNullOrEmpty(clave);
            if (tieneUsuario != tieneClave || (tieneUsuario && !usarStartTls))
                return null;

            return new SmtpClient(host, puerto)
            {
                EnableSsl = usarStartTls,
                UseDefaultCredentials = false,
                Credentials = tieneUsuario ? new NetworkCredential(usuario, clave) : null
            };
        }

        private static MailMessage CrearMensaje(ConfirmacionCorreoReserva confirmacion, string remitente)
        {
            var fecha = confirmacion.Fecha.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);
            var inicio = confirmacion.HoraInicio.ToString(@"hh\:mm", CultureInfo.InvariantCulture);
            var fin = confirmacion.HoraFin.ToString(@"hh\:mm", CultureInfo.InvariantCulture);

            return new MailMessage(remitente.Trim(), confirmacion.Destinatario.Trim())
            {
                Subject = $"Confirmación de reserva #{confirmacion.ReservaId}",
                Body = $"""
                    Tu reserva de laboratorio fue registrada.

                    Referencia: #{confirmacion.ReservaId}
                    Laboratorio: {confirmacion.Laboratorio}
                    Fecha: {fecha}
                    Horario: {inicio} a {fin}
                    """,
                SubjectEncoding = Encoding.UTF8,
                BodyEncoding = Encoding.UTF8,
                IsBodyHtml = false
            };
        }
    }
}
