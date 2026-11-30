namespace SistemaReservas.Domain.Rules
{
    public static class ReglasUsuario
    {
        public const int UsernameMaximo = 50;
        public const int NombreMaximo = 100;
        public const int PasswordMinimo = 8;
        public const int PasswordMaximo = 100;

        public static Dictionary<string, string> ValidarCreacion(
            string? username,
            string? nombre,
            string? password)
        {
            var errores = new Dictionary<string, string>();

            if (string.IsNullOrWhiteSpace(username))
            {
                errores["username"] =
                    "Ingresa el nombre de usuario.";
            }
            else if (username.Length > UsernameMaximo)
            {
                errores["username"] =
                    $"El nombre de usuario no puede superar {UsernameMaximo} caracteres.";
            }

            if (string.IsNullOrWhiteSpace(nombre))
            {
                errores["nombre"] =
                    "Ingresa el nombre de la persona.";
            }
            else if (nombre.Length > NombreMaximo)
            {
                errores["nombre"] =
                    $"El nombre no puede superar {NombreMaximo} caracteres.";
            }

            if (string.IsNullOrWhiteSpace(password))
            {
                errores["password"] =
                    "Ingresa una contraseña.";
            }
            else if (password.Length < PasswordMinimo ||
                     password.Length > PasswordMaximo)
            {
                errores["password"] =
                    $"La contraseña debe tener entre {PasswordMinimo} y {PasswordMaximo} caracteres.";
            }

            return errores;
        }
    }
}
