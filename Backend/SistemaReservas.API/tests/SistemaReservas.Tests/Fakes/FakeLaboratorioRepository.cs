using SistemaReservas.Domain.Entities;
using SistemaReservas.Infrastructure.Interfaces;

namespace SistemaReservas.Tests.Fakes
{
    // NFR2 - Doble de prueba de ILaboratorioRepository: devuelve una lista fija.
    public class FakeLaboratorioRepository : ILaboratorioRepository
    {
        private readonly List<Laboratorio> _laboratorios;

        public FakeLaboratorioRepository(List<Laboratorio> laboratorios)
        {
            _laboratorios = laboratorios;
        }

        public Task<EstadoCreacionLaboratorioPersistencia>
            CrearSiNoExisteAsync(
            Laboratorio laboratorio)
        {
            var duplicado = _laboratorios.Any(existente =>
                string.Equals(
                    existente.Nombre,
                    laboratorio.Nombre,
                    StringComparison.OrdinalIgnoreCase) &&
                string.Equals(
                    existente.Ubicacion,
                    laboratorio.Ubicacion,
                    StringComparison.OrdinalIgnoreCase));

            if (duplicado)
            {
                return Task.FromResult(
                    EstadoCreacionLaboratorioPersistencia.Duplicado);
            }

            if (laboratorio.Id == 0)
            {
                laboratorio.Id = _laboratorios.Count == 0
                    ? 1
                    : _laboratorios.Max(l => l.Id) + 1;
            }

            _laboratorios.Add(laboratorio);
            return Task.FromResult(
                EstadoCreacionLaboratorioPersistencia.Creado);
        }

        public Task<List<Laboratorio>> ObtenerTodosAsync(bool soloHabilitados = false)
        {
            return Task.FromResult(soloHabilitados
                ? _laboratorios.Where(l => l.Estado == SistemaReservas.Domain.Rules.ReglasEstadoLaboratorio.Habilitado).ToList()
                : _laboratorios);
        }

        public Task<Laboratorio?> ObtenerPorIdAsync(int id)
        {
            return Task.FromResult(_laboratorios.SingleOrDefault(l => l.Id == id));
        }

        public Task GuardarCambiosAsync() => Task.CompletedTask;
    }
}
