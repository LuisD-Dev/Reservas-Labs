import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import CampoHora from './CampoHora';
import AvisoHorario from './AvisoHorario';
import { elegirHora } from '../test/horas';

function Contenedor({ inicial = '', alCambiar }) {
    const [valor, setValor] = useState(inicial);
    return <CampoHora id="h" etiqueta="Hora inicial" valor={valor}
        onChange={(nuevo) => { setValor(nuevo); alCambiar?.(nuevo); }} />;
}

test('CampoHora no emite valor hasta tener hora, minutos y a. m./p. m.', async () => {
    const user = userEvent.setup();
    const alCambiar = vi.fn();
    render(<Contenedor alCambiar={alCambiar} />);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Hora inicial: hora' }), '9');
    expect(alCambiar).toHaveBeenLastCalledWith('');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Hora inicial: minutos' }), '30');
    expect(alCambiar).toHaveBeenLastCalledWith('');
    const periodo = screen.getByRole('combobox', { name: 'Hora inicial: a. m. o p. m.' });
    expect(periodo).toHaveValue('');
    expect(Array.from(periodo.options).filter((opcion) => !opcion.disabled).map((opcion) => opcion.text)).toEqual(['AM', 'PM']);
    await user.selectOptions(periodo, 'PM');
    expect(alCambiar).toHaveBeenLastCalledWith('21:30');
});

test('CampoHora convierte 12 a. m. y 12 p. m. a formato de 24 horas', async () => {
    const user = userEvent.setup();
    const alCambiar = vi.fn();
    render(<Contenedor alCambiar={alCambiar} />);
    await elegirHora(user, 'Hora inicial', '12:00 a. m.');
    expect(alCambiar).toHaveBeenLastCalledWith('00:00');
    await elegirHora(user, 'Hora inicial', '12:00 p. m.');
    expect(alCambiar).toHaveBeenLastCalledWith('12:00');
});

test('CampoHora muestra en 12 horas un valor recibido en 24 horas y su error', () => {
    render(<CampoHora id="h" etiqueta="Hora final" valor="15:05" onChange={() => {}} error="Dato inválido" />);
    expect(screen.getByRole('combobox', { name: 'Hora final: hora' })).toHaveValue('3');
    expect(screen.getByRole('combobox', { name: 'Hora final: minutos' })).toHaveValue('05');
    expect(screen.getByRole('combobox', { name: 'Hora final: a. m. o p. m.' })).toHaveValue('PM');
    expect(screen.getByRole('alert')).toHaveTextContent('Dato inválido');
});

test('AvisoHorario informa el horario de atención en 12 horas sin advertencia si el rango es válido', () => {
    render(<AvisoHorario horaInicio="09:00" horaFin="11:00" />);
    expect(screen.getByRole('note')).toHaveTextContent('Horario de atención: 7:00 a. m. a 9:00 p. m.');
    expect(screen.getByRole('note')).toHaveTextContent('Duración máxima por reserva: 4 horas.');
    expect(screen.queryByText(/Advertencia/)).not.toBeInTheDocument();
});

test('AvisoHorario advierte si el rango está fuera de horario, es muy largo o está invertido', () => {
    const { rerender } = render(<AvisoHorario horaInicio="06:00" horaFin="08:00" />);
    expect(screen.getByText(/Advertencia/).parentElement).toHaveTextContent('7:00 a. m. a 9:00 p. m.');
    rerender(<AvisoHorario horaInicio="08:00" horaFin="13:00" />);
    expect(screen.getByText(/Advertencia/).parentElement).toHaveTextContent('no puede durar más de 4 horas');
    rerender(<AvisoHorario horaInicio="10:00" horaFin="09:00" />);
    expect(screen.getByText(/Advertencia/).parentElement).toHaveTextContent('La hora final debe ser mayor');
    rerender(<AvisoHorario horaInicio="10:00" horaFin="09:00" ocultarAdvertencia />);
    expect(screen.queryByText(/Advertencia/)).not.toBeInTheDocument();
});
