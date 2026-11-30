import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import Dashboard from './Dashboard';
import { apiFetch } from '../services/api';
import { laboratorios, reservasGestion, respuesta } from '../test/fixtures';

test('Usuario ve sus módulos y puede cerrar sesión', async () => {
    const user = userEvent.setup();
    const onCerrarSesion = vi.fn();
    window.history.replaceState({ vista: 'horarios' }, '', '/#/admin/horarios');
    render(<Dashboard usuario={{ nombre: 'Ana', rol: 'Usuario' }} onCerrarSesion={onCerrarSesion} />);
    expect(screen.getByRole('button', { name: /^Laboratorios/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /^Mis Reservas/ })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /^Gestión de Reservas/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Reportes/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Usuarios/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Horarios de Laboratorios/ })).not.toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(apiFetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(onCerrarSesion).toHaveBeenCalledTimes(1);
});

test('Administrador ve Gestión de Reservas y Reportes habilitados', () => {
    render(<Dashboard usuario={{ nombre: 'Admin', rol: 'Administrador' }} />);
    expect(screen.getByRole('button', { name: /^Laboratorios/ })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /^Mis Reservas/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Usuarios/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /^Horarios de Laboratorios/ })).toBeEnabled();

    const gestion = screen.getByRole('button', { name: /^Gestión de Reservas/ });
    expect(gestion).toBeEnabled();
    expect(within(gestion).queryByText('Próximamente')).not.toBeInTheDocument();

    const reportes = screen.getByRole('button', { name: /^Reportes y Estadísticas/ });
    expect(reportes).toBeEnabled();
    expect(within(reportes).queryByText('Próximamente')).not.toBeInTheDocument();
});

test('Administrador abre Gestión de Reservas y vuelve al inicio', async () => {
    const user = userEvent.setup();
    apiFetch.mockResolvedValue(respuesta(reservasGestion()));
    render(<Dashboard usuario={{ nombre: 'Admin', rol: 'Administrador' }} />);
    await user.click(screen.getByRole('button', { name: /^Gestión de Reservas/ }));
    expect(await screen.findByRole('heading', { name: 'Gestión de reservas' })).toBeInTheDocument();
    expect(window.history.state.vista).toBe('gestion-reservas');
    expect(await screen.findByRole('table', { name: 'Reservas' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volver' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Bienvenido, Admin' })).toBeInTheDocument());
    expect(window.history.state.vista).toBeNull();
});

test('Administrador consulta el reporte, se recupera de un error y filtra por laboratorio y fecha', async () => {
    const user = userEvent.setup();
    const [software, redes] = reservasGestion();
    apiFetch.mockResolvedValueOnce(respuesta(null, 500)).mockResolvedValueOnce(respuesta([
        { ...software, fecha: '2026-11-27' },
        { ...redes, fecha: '2026-11-28' },
        { ...redes, id: 13, fecha: '2026-11-29', estado: 'Activa' },
    ]));

    render(<Dashboard usuario={{ nombre: 'Admin', rol: 'Administrador' }} />);
    await user.click(screen.getByRole('button', { name: /^Reportes y Estadísticas/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar las reservas del reporte');
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));

    const tabla = await screen.findByRole('table', { name: 'Reservas por laboratorio' });
    expect(apiFetch).toHaveBeenCalledWith('/api/reservas', expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(within(tabla).getByRole('row', { name: 'Redes 2 1 1' })).toBeInTheDocument();
    expect(within(tabla).getByRole('row', { name: 'Software 1 1 0' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Laboratorio'), '9');
    expect(within(tabla).queryByRole('rowheader', { name: 'Software' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-29' } });
    expect(within(tabla).getByRole('row', { name: 'Redes 1 1 0' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-11-28' } });
    expect(screen.getByRole('alert')).toHaveTextContent('La fecha inicial debe ser anterior o igual a la final.');

    await user.click(screen.getByRole('button', { name: 'Volver' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Bienvenido, Admin' })).toBeInTheDocument());
});

test('navega a laboratorios y restaura el inicio mediante popstate', async () => {
    const user = userEvent.setup();
    apiFetch.mockResolvedValue(respuesta(laboratorios));
    render(<Dashboard usuario={{ nombre: 'Ana', rol: 'Usuario' }} />);
    await user.click(screen.getByRole('button', { name: /^Laboratorios/ }));
    expect(await screen.findByRole('heading', { name: 'Laboratorios OBLD' })).toBeInTheDocument();
    expect(window.history.state.vista).toBe('laboratorios');
    await user.click(screen.getByRole('button', { name: 'Volver al inicio' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Bienvenido, Ana' })).toBeInTheDocument());
    expect(window.history.state.vista).toBeNull();
});
