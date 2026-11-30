import { formatearHora12 } from "./hora12.js";

export function hoyComoTexto() {
    const hoy = new Date();
    const mes = String(hoy.getMonth() + 1).padStart(2, "0");
    const dia = String(hoy.getDate()).padStart(2, "0");
    return `${hoy.getFullYear()}-${mes}-${dia}`;
}

// AB#69 y AB#70: mismos valores que ReglasReserva del backend. Los mensajes muestran las
// horas en formato de 12 horas (a. m. / p. m.); el backend sigue trabajando en 24 horas.
export const HORA_APERTURA = "07:00";
export const HORA_CIERRE = "21:00";
export const DURACION_MAXIMA_MINUTOS = 240;
export const MENSAJE_FUERA_DE_HORARIO =
    `La reserva debe estar dentro del horario de funcionamiento (${formatearHora12(HORA_APERTURA)} a ${formatearHora12(HORA_CIERRE)}).`;
export const MENSAJE_DURACION_EXCEDIDA =
    `La reserva no puede durar más de ${DURACION_MAXIMA_MINUTOS / 60} horas.`;

const aMinutos = (hora) => {
    const [horas, minutos] = hora.split(":").map(Number);
    return horas * 60 + minutos;
};

// Revisa el rango de horas ya elegido: orden, horario de funcionamiento y duración máxima.
// Devuelve el mensaje del primer problema, o "" si el rango es válido o está incompleto.
export function diagnosticarRango(horaInicio, horaFin) {
    if (!horaInicio || !horaFin) return "";
    if (horaFin <= horaInicio) return "La hora final debe ser mayor que la hora inicial.";
    const inicio = aMinutos(horaInicio);
    const fin = aMinutos(horaFin);
    if (inicio < aMinutos(HORA_APERTURA) || fin > aMinutos(HORA_CIERRE)) return MENSAJE_FUERA_DE_HORARIO;
    if (fin - inicio > DURACION_MAXIMA_MINUTOS) return MENSAJE_DURACION_EXCEDIDA;
    return "";
}

// AB#62, AB#67, AB#68, AB#69 y AB#70: campos obligatorios, orden de horas, fecha,
// horario de funcionamiento y duración máxima.
export function validarSolicitud({ laboratorioId, fecha, horaInicio, horaFin }, hoy = hoyComoTexto(), mensajeFecha = "Ingresa la fecha de la reserva.") {
    const errores = {};
    if (!laboratorioId) errores.laboratorioId = "Selecciona un laboratorio.";
    if (!fecha) errores.fecha = mensajeFecha;
    else if (fecha < hoy) errores.fecha = "La fecha no puede ser anterior a hoy.";
    if (!horaInicio) errores.horaInicio = "Ingresa la hora inicial.";
    if (!horaFin) errores.horaFin = "Ingresa la hora final.";
    const problemaDeRango = diagnosticarRango(horaInicio, horaFin);
    if (problemaDeRango) errores.horaFin = problemaDeRango;
    return errores;
}
