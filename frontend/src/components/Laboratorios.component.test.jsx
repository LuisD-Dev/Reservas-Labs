import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import Laboratorios from './Laboratorios';
import Dashboard from './Dashboard';
import { apiFetch } from '../services/api';
import { laboratorios, respuesta } from '../test/fixtures';

test('carga laboratorios y filtra por ubicación', async () => {
    const user = userEvent.setup();
    apiFetch.mockResolvedValue(respuesta(laboratorios));
    render(<Laboratorios />);
    expect(await screen.findByRole('heading', { name: 'Software' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Redes' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Agregar laboratorio' })).not.toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith('/api/laboratorios', expect.objectContaining({ signal: expect.any(AbortSignal) }));
    await user.type(screen.getByRole('searchbox', { name: 'Buscar laboratorio' }), 'Edificio B');
    expect(screen.queryByRole('heading', { name: 'Software' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Redes' })).toBeInTheDocument();
});

test('el administrador crea un laboratorio, ve su tarjeta sin recargar y abre sus horarios', async () => {
    const user = userEvent.setup();
    const nuevo = { id: 34, nombre: 'Electrónica', ubicacion: 'Edificio C', capacidad: 18, estado: 'Habilitado' };
    let catalogo = laboratorios;
    let intentos = 0;
    apiFetch.mockImplementation(async (ruta, opciones = {}) => {
        if (ruta === '/api/laboratorios' && opciones.method === 'POST') {
            intentos += 1;
            if (intentos === 1) return respuesta({ errores: { Capacidad: ['El servidor rechazó la capacidad.'] } }, 400);
            if (intentos === 2) return respuesta({ mensaje: 'Ya hay un laboratorio con ese nombre.' }, 409);
            catalogo = [...catalogo, nuevo];
            return respuesta(nuevo, 201);
        }
        if (ruta === '/api/laboratorios') return respuesta(catalogo);
        if (ruta.startsWith('/api/admin/laboratorios/34/horarios?fecha=')) return respuesta([]);
        throw new Error('Petición no prevista');
    });

    render(<Dashboard usuario={{ nombre: 'Admin', rol: 'Administrador' }} />);
    await user.click(screen.getByRole('button', { name: /^Laboratorios/ }));
    await user.click(await screen.findByRole('button', { name: 'Agregar laboratorio' }));
    const crear = screen.getByRole('button', { name: 'Crear laboratorio' });
    const capacidad = screen.getByRole('spinbutton', { name: 'Capacidad (personas)' });
    expect(screen.getByLabelText('Nombre del laboratorio')).toHaveFocus();
    await user.type(screen.getByLabelText('Nombre del laboratorio'), '  Electrónica  ');
    await user.type(screen.getByLabelText('Ubicación'), ' Edificio C ');
    await user.type(capacidad, '1.5');
    await user.click(crear);
    expect(screen.getByText('Ingresa una capacidad entera mayor que cero.')).toBeInTheDocument();
    expect(intentos).toBe(0);

    await user.clear(capacidad);
    await user.type(capacidad, '18');
    await user.click(crear);
    expect(await screen.findByText('El servidor rechazó la capacidad.')).toBeInTheDocument();
    expect(capacidad).toHaveAttribute('aria-invalid', 'true');
    await user.click(crear);
    expect(await screen.findByRole('alert')).toHaveTextContent('Ya hay un laboratorio con ese nombre.');
    await user.click(crear);

    const titulo = await screen.findByRole('heading', { name: 'Electrónica' });
    const tarjeta = within(titulo.closest('article'));
    expect(tarjeta.getByText('Habilitado')).toBeInTheDocument();
    expect(tarjeta.getByText('18 personas')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Agrega un horario para que pueda reservarse.');
    const altas = apiFetch.mock.calls.filter(([ruta, opciones]) => ruta === '/api/laboratorios' && opciones.method === 'POST');
    expect(JSON.parse(altas.at(-1)[1].body)).toEqual({ nombre: nuevo.nombre, ubicacion: nuevo.ubicacion, capacidad: nuevo.capacidad });
    expect(apiFetch.mock.calls.filter(([ruta, opciones]) => ruta === '/api/laboratorios' && !opciones.method)).toHaveLength(1);

    const configurar = screen.getByRole('button', { name: 'Configurar horarios de Electrónica' });
    expect(configurar).toHaveFocus();
    await user.click(configurar);
    expect(window.location.hash).toBe('#/admin/horarios');
    expect(await screen.findByRole('combobox', { name: 'Laboratorio' })).toHaveValue('34');
    expect(await screen.findByText('No hay horarios configurados para esta fecha.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Volver' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Electrónica' })).toBeInTheDocument());
});

test('consultar disponibilidad entrega el laboratorio elegido y la lista', async () => {
    const user = userEvent.setup();
    const navegar = vi.fn();
    apiFetch.mockResolvedValue(respuesta(laboratorios));
    render(<Laboratorios onConsultarDisponibilidad={navegar} />);
    const botones = await screen.findAllByRole('button', { name: 'Consultar disponibilidad' });
    expect(botones).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Redes' })).toBeInTheDocument();
    await user.click(botones[0]);
    expect(navegar).toHaveBeenCalledExactlyOnceWith(7, [laboratorios[0]]);
});

test('un fallo de red se muestra como alerta y permite reintentar', async () => {
    const user = userEvent.setup();
    apiFetch.mockRejectedValueOnce(new Error('sin conexión')).mockResolvedValue(respuesta(laboratorios));
    render(<Laboratorios />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar con el servidor.');
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Software' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
