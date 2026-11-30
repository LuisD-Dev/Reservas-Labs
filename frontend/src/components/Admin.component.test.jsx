import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import Dashboard from './Dashboard';
import { apiFetch } from '../services/api';
import { fechaFutura, laboratorios, respuesta } from '../test/fixtures';
import { elegirHora } from '../test/horas';

const administrador = { nombre: 'Admin', rol: 'Administrador' };

test('crea una cuenta Usuario desde un enlace directo y muestra el conflicto de nombre', async () => {
    const user = userEvent.setup();
    const cuenta = { username: 'ana.prueba', nombre: 'Ana de prueba', rol: 'Usuario', id: 21 };
    apiFetch.mockResolvedValueOnce(respuesta({
        mensaje: 'Revisa el nombre de usuario.',
        errores: { Username: ['Ese usuario ya existe.'] },
    }, 409)).mockResolvedValueOnce(respuesta(cuenta, 201));

    window.history.replaceState(null, '', '/#/admin/usuarios');
    render(<Dashboard usuario={administrador} />);
    expect(screen.getByRole('heading', { name: 'Usuarios' })).toBeInTheDocument();
    const crear = screen.getByRole('button', { name: 'Crear usuario' });
    await user.click(crear);
    expect(screen.getByText('La contraseña debe tener entre 8 y 100 caracteres.')).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Nombre completo'), 'Ana de prueba');
    await user.type(screen.getByLabelText('Nombre de usuario'), 'ana.usado');
    const password = screen.getByLabelText('Contraseña');
    await user.type(password, 'Clave-local-42');
    await user.click(crear);
    expect(await screen.findByText('Ese usuario ya existe.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre de usuario')).toHaveAttribute('aria-invalid', 'true');

    await user.clear(screen.getByLabelText('Nombre de usuario'));
    await user.type(screen.getByLabelText('Nombre de usuario'), cuenta.username);
    await user.click(crear);
    expect(await screen.findByRole('status')).toHaveTextContent('Cuenta creada para Ana de prueba (ana.prueba).');
    const [ruta, solicitud] = apiFetch.mock.calls.at(-1);
    expect(ruta).toBe('/api/admin/usuarios');
    expect(solicitud.method).toBe('POST');
    expect(JSON.parse(solicitud.body)).toEqual({ username: cuenta.username, nombre: cuenta.nombre, password: 'Clave-local-42' });
    expect(password).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Volver' }));
    expect(screen.getByRole('heading', { name: 'Bienvenido, Admin' })).toBeInTheDocument();
    expect(window.location.hash).toBe('');
});

test('configura un horario, muestra un conflicto de reservas activas y permite editar tras corregir', async () => {
    const user = userEvent.setup();
    const fecha = fechaFutura();
    const rutaHorarios = '/api/admin/laboratorios/7/horarios';
    const datos = { fecha, horaInicio: '07:00:00', horaFin: '13:00:00', estado: 'Disponible' };
    let horarios = [];
    let intentosEditar = 0;
    apiFetch.mockImplementation(async (ruta, solicitud) => {
        if (ruta === '/api/laboratorios') return respuesta(laboratorios);
        if (ruta === `${rutaHorarios}?fecha=${fecha}`) return respuesta(horarios);
        if (ruta === rutaHorarios && solicitud.method === 'POST') {
            horarios = [{ id: 21, ...datos }];
            return respuesta(horarios[0], 201);
        }
        if (ruta === `${rutaHorarios}/21` && solicitud.method === 'PUT') {
            intentosEditar += 1;
            if (intentosEditar === 1) return respuesta({ mensaje: 'El cambio afectaría reservas activas.' }, 409);
            horarios = [{ id: 21, ...JSON.parse(solicitud.body) }];
            return respuesta(horarios[0]);
        }
        throw new Error('Petición no prevista');
    });

    render(<Dashboard usuario={administrador} />);
    await user.click(screen.getByRole('button', { name: /^Horarios de Laboratorios/ }));
    expect(window.location.hash).toBe('#/admin/horarios');
    const selector = await screen.findByRole('combobox', { name: 'Laboratorio' });
    expect(within(selector).getByRole('option', { name: 'Redes (fuera de servicio)' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Fecha a consultar'), { target: { value: fecha } });
    await user.selectOptions(selector, '7');
    await user.click(await screen.findByRole('button', { name: 'Agregar horario' }));
    await elegirHora(user, 'Hora inicial', '7:00 a. m.');
    await elegirHora(user, 'Hora final', '1:00 p. m.');
    await user.click(screen.getByRole('button', { name: 'Guardar horario' }));
    let tabla = await screen.findByRole('table', { name: 'Horarios configurados' });
    expect(within(tabla).getByText('Disponible')).toBeInTheDocument();
    const solicitud = apiFetch.mock.calls.find(([ruta, opciones]) => ruta === rutaHorarios && opciones.method === 'POST')[1];
    expect(JSON.parse(solicitud.body)).toEqual(datos);

    await user.click(within(tabla).getByRole('button', { name: /^Editar horario/ }));
    await user.selectOptions(screen.getByLabelText('Estado'), 'No disponible');
    await user.click(screen.getByRole('button', { name: 'Guardar horario' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('El cambio afectaría reservas activas.');
    expect(within(tabla).getByText('Disponible')).toBeInTheDocument();
    await elegirHora(user, 'Hora final', '12:17 p. m.');
    await user.click(screen.getByRole('button', { name: 'Guardar horario' }));
    await waitFor(() => expect(screen.getByText(/^Horario actualizado/)).toBeInTheDocument());
    tabla = await screen.findByRole('table', { name: 'Horarios configurados' });
    expect(within(tabla).getByText('7:00 a. m. – 12:17 p. m.')).toBeInTheDocument();
    expect(within(tabla).getByText('No disponible')).toBeInTheDocument();
});
