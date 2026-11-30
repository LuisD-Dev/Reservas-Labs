namespace SistemaReservas.Domain.Rules
{
    public static class ReglasLaboratorio
    {
        public const int NombreMaximo = 100;
        public const int UbicacionMaxima = 150;

        public static Dictionary<string, string> ValidarCreacion(
            string? nombre,
            string? ubicacion,
            int? capacidad)
        {
            var errores = new Dictionary<string, string>();

            if (string.IsNullOrWhiteSpace(nombre))
            {
                errores["nombre"] =
                    "Ingresa el nombre del laboratorio.";
            }
            else if (nombre.Length > NombreMaximo)
            {
                errores["nombre"] =
                    $"El nombre no puede superar {NombreMaximo} caracteres.";
            }

            if (string.IsNullOrWhiteSpace(ubicacion))
            {
                errores["ubicacion"] =
                    "Ingresa la ubicación del laboratorio.";
            }
            else if (ubicacion.Length > UbicacionMaxima)
            {
                errores["ubicacion"] =
                    $"La ubicación no puede superar {UbicacionMaxima} caracteres.";
            }

            if (capacidad is null || capacidad <= 0)
            {
                errores["capacidad"] =
                    "La capacidad debe ser un número entero mayor que cero.";
            }

            return errores;
        }
    }
}
