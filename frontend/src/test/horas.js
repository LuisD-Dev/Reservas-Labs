import { screen } from '@testing-library/react';

// Elige una hora en el selector de 12 horas: elegirHora(user, 'Hora inicial', '9:00 a. m.').
export async function elegirHora(user, etiqueta, texto) {
    const partes = /^(\d{1,2}):(\d{2}) (a\. m\.|p\. m\.)$/.exec(texto);
    if (!partes) throw new Error(`Hora inválida en la prueba: ${texto}`);
    const [, hora, minuto, periodo] = partes;
    await user.selectOptions(screen.getByRole('combobox', { name: `${etiqueta}: hora` }), hora);
    await user.selectOptions(screen.getByRole('combobox', { name: `${etiqueta}: minutos` }), minuto);
    await user.selectOptions(screen.getByRole('combobox', { name: `${etiqueta}: a. m. o p. m.` }),
        periodo === 'a. m.' ? 'AM' : 'PM');
}
