namespace SistemaReservas.Infrastructure.Interfaces
{
    public interface IEscrituraHorarios
    {
        Task<T> EjecutarAsync<T>(int laboratorioId, Func<Task<T>> operacion, Func<T> laboratorioOcupado);
    }
}
