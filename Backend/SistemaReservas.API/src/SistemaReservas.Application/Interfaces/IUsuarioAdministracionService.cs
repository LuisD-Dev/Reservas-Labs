using SistemaReservas.Domain.DTO;

namespace SistemaReservas.Application.Interfaces
{
    public interface IUsuarioAdministracionService
    {
        Task<ResultadoCrearUsuario> CrearAsync(
            CrearUsuarioRequest? request);
    }
}
