namespace SistemaReservas.Domain.DTO
{
    public record HorarioAdminRequest(DateOnly? Fecha, TimeSpan? HoraInicio, TimeSpan? HoraFin, string? Estado);

    public enum EstadoOperacionHorario
    {
        Exitosa,
        DatosInvalidos,
        NoEncontrado,
        Conflicto
    }

    public record ResultadoHorarioAdmin(
        EstadoOperacionHorario Estado,
        string? Mensaje = null,
        Dictionary<string, string>? Errores = null,
        HorarioDisponibilidadResponse? Horario = null,
        IReadOnlyList<HorarioDisponibilidadResponse>? Horarios = null);
}
