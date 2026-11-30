using SistemaReservas.Domain.DTO;

namespace SistemaReservas.Infrastructure.Interfaces
{
    public record ConfirmacionCorreoReserva(
        string Destinatario,
        int ReservaId,
        string Laboratorio,
        DateOnly Fecha,
        TimeSpan HoraInicio,
        TimeSpan HoraFin);

    public interface ICorreoReservaService
    {
        Task<EstadoCorreoReserva> EnviarConfirmacionAsync(
            ConfirmacionCorreoReserva confirmacion,
            CancellationToken cancellationToken = default);
    }
}
