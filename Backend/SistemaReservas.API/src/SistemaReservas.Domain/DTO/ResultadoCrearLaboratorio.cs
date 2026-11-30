namespace SistemaReservas.Domain.DTO
{
    public enum EstadoCreacionLaboratorio
    {
        Exitoso,
        DatosInvalidos,
        Duplicado,
        OcupadoTemporalmente
    }

    public record ResultadoCrearLaboratorio(
        EstadoCreacionLaboratorio Estado,
        Dictionary<string, string> Errores,
        LaboratorioResponse? Laboratorio = null);
}
