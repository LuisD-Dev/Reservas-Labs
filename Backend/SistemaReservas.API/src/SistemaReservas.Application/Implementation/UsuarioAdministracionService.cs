using SistemaReservas.Application.Interfaces;
using SistemaReservas.Domain.DTO;
using SistemaReservas.Domain.Entities;
using SistemaReservas.Domain.Rules;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Application.Implementation
{
    public class UsuarioAdministracionService
        : IUsuarioAdministracionService
    {
        private const string MensajeUsernameDuplicado =
            "Ya existe un usuario con ese nombre de usuario.";

        private readonly IUsuarioRepository _usuarioRepository;
        private readonly IPasswordHashService _passwordHashService;

        public UsuarioAdministracionService(
            IUsuarioRepository usuarioRepository,
            IPasswordHashService passwordHashService)
        {
            _usuarioRepository = usuarioRepository;
            _passwordHashService = passwordHashService;
        }

        public async Task<ResultadoCrearUsuario> CrearAsync(
            CrearUsuarioRequest? request)
        {
            var username = request?.Username?.Trim();
            var nombre = request?.Nombre?.Trim();
            var password = request?.Password;

            var errores = ReglasUsuario.ValidarCreacion(
                username,
                nombre,
                password);

            if (errores.Count > 0)
            {
                return new ResultadoCrearUsuario(
                    EstadoCreacionUsuario.DatosInvalidos,
                    errores);
            }

            if (await _usuarioRepository
                    .ObtenerPorUsernameAsync(username!) is not null)
            {
                return UsernameDuplicado();
            }

            var usuario = new Usuario
            {
                Username = username!,
                Nombre = nombre!,
                PasswordHash =
                    _passwordHashService.HashPassword(password!),
                Rol = ReglasRoles.Usuario,
                IntentosFallidos = 0,
                BloqueadoHasta = null
            };

            if (!await _usuarioRepository.CrearAsync(usuario))
            {
                return UsernameDuplicado();
            }

            return new ResultadoCrearUsuario(
                EstadoCreacionUsuario.Exitoso,
                new Dictionary<string, string>(),
                new UsuarioCreadoResponse(
                    usuario.Id,
                    usuario.Username,
                    usuario.Nombre,
                    usuario.Rol));
        }

        private static ResultadoCrearUsuario UsernameDuplicado()
        {
            return new ResultadoCrearUsuario(
                EstadoCreacionUsuario.UsernameDuplicado,
                new Dictionary<string, string>
                {
                    ["username"] = MensajeUsernameDuplicado
                });
        }
    }
}
