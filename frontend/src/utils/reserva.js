import { validarSolicitud } from "./validacionHorario.js";
import { convertirHorasEnTexto, formatearRango12 } from "./hora12.js";
export { HORA_APERTURA, HORA_CIERRE, DURACION_MAXIMA_MINUTOS,
    MENSAJE_FUERA_DE_HORARIO, MENSAJE_DURACION_EXCEDIDA } from "./validacionHorario.js";

export function validarReserva(datos, hoy) {
    return validarSolicitud(datos, hoy);
}

export function crearCuerpoReserva({ laboratorioId, fecha, horaInicio, horaFin, correo }) {
    const conSegundos = (hora) => hora.length === 5 ? `${hora}:00` : hora;
    return {
        laboratorioId: Number(laboratorioId), fecha,
        horaInicio: conSegundos(horaInicio), horaFin: conSegundos(horaFin),
        ...(correo?.trim() ? { correo: correo.trim() } : {}),
    };
}

export function errorCorreoReserva(campo) {
    if (!campo.value.trim()) return "Ingresa el correo de confirmación.";
    if (!campo.validity.valid) return "Ingresa un correo electrónico válido.";
    return "";
}

export function mensajeCorreoReserva(estado) {
    switch (estado) {
        case "Enviado":
            return "Se envió el correo de confirmación.";
        case "GuardadoLocalmente":
            return "La confirmación se guardó en el buzón local de pruebas.";
        case "SinConfigurar":
            return "El envío de correo está pendiente de configuración.";
        case "DestinatarioInvalido":
        case "Error":
            return "Falló el envío del correo de confirmación.";
        default:
            return "";
    }
}

export function mensajeErrorReserva(status, datos) {
    if (!status) return "No se pudo conectar con el servidor. Verifica tu conexión e intenta de nuevo.";
    if (status === 401) return "Tu sesión venció. Inicia sesión de nuevo.";
    if (status === 403) return "Tu usuario no tiene permiso para registrar reservas.";
    if (status === 400) {
        const detalles = datos?.errores ?? datos?.errors;
        const mensajes = (Array.isArray(detalles) ? detalles : Object.values(detalles ?? {}))
            .flat().filter((mensaje) => typeof mensaje === "string");
        // El servidor redacta sus mensajes con horas de 24 horas; se muestran en 12 horas.
        return convertirHorasEnTexto(mensajes.length ? mensajes.join(" ")
            : datos?.mensaje || datos?.detail || datos?.title || "Revisa los datos de la reserva.");
    }
    return "No se pudo registrar la reserva. Intenta de nuevo.";
}


// AB#66: texto de confirmación tras registrar la reserva.
export function mensajeConfirmacionReserva(reserva, nombreLaboratorio) {
    const base = "Reserva registrada correctamente.";
    if (!reserva) return base;
    const detalle = [
        nombreLaboratorio ? `Laboratorio: ${nombreLaboratorio}` : null,
        reserva.fecha ? `Fecha: ${reserva.fecha}` : null,
        reserva.horaInicio && reserva.horaFin
            ? `Horario: ${formatearRango12(reserva.horaInicio, reserva.horaFin)}` : null,
    ].filter(Boolean);
    if (!detalle.length) return base;
    const texto = detalle.join(", ");
    // "a. m." / "p. m." ya terminan en punto: no se agrega otro.
    return `${base} ${texto}${texto.endsWith(".") ? "" : "."}`;
}
