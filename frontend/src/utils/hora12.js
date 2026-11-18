// Presentación de horas en formato de 12 horas (a. m. / p. m.).
// El contrato con el backend no cambia: las horas se envían y reciben como HH:mm:ss de 24 horas.

export const PERIODO_AM = "AM";
export const PERIODO_PM = "PM";

const ETIQUETA_PERIODO = { [PERIODO_AM]: "a. m.", [PERIODO_PM]: "p. m." };
const PATRON_HORA = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

// "HH:mm" o "HH:mm:ss" -> { h, m } en 24 horas, o null si no es una hora válida.
function leerHora24(hora) {
    const coincidencia = PATRON_HORA.exec(String(hora ?? "").trim());
    if (!coincidencia) return null;
    const h = Number(coincidencia[1]);
    const m = Number(coincidencia[2]);
    return h > 23 || m > 59 ? null : { h, m };
}

const aHora12 = (h) => (h % 12 === 0 ? 12 : h % 12);

// "09:00:00" -> "9:00 a. m." · "13:30" -> "1:30 p. m." · "00:00" -> "12:00 a. m." · "12:00" -> "12:00 p. m."
// Si el texto no es una hora válida se devuelve tal cual, para no ocultar datos inesperados.
export function formatearHora12(hora) {
    const partes = leerHora24(hora);
    if (!partes) return String(hora ?? "");
    const periodo = ETIQUETA_PERIODO[partes.h < 12 ? PERIODO_AM : PERIODO_PM];
    return `${aHora12(partes.h)}:${String(partes.m).padStart(2, "0")} ${periodo}`;
}

// "09:00:00", "10:30:00" -> "9:00 a. m. – 10:30 a. m."
export function formatearRango12(inicio, fin) {
    return `${formatearHora12(inicio)} – ${formatearHora12(fin)}`;
}

// Hora de 24 horas dentro de un texto: "07:00", "7:00" o "21:00:00". No toca las que ya
// llevan a. m. / p. m., así que aplicarla dos veces da el mismo resultado.
const HORA_EN_TEXTO = /(?<![\d:])([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(?![\d:])(?!\s*[ap]\.?\s?m\b)/gi;

// Convierte las horas de un mensaje, por ejemplo los que redacta el servidor:
// "El horario de 08:00 a 10:00 está libre." -> "El horario de 8:00 a. m. a 10:00 a. m. está libre."
export function convertirHorasEnTexto(texto) {
    if (typeof texto !== "string") return texto;
    return texto.replace(HORA_EN_TEXTO, (_, h, m) => formatearHora12(`${h}:${m}`));
}

// "15:05" -> { hora: "3", minuto: "05", periodo: "PM" }. Si no es válida, todo vacío.
export function dividirHora24(valor) {
    const partes = leerHora24(valor);
    if (!partes) return { hora: "", minuto: "", periodo: "" };
    return {
        hora: String(aHora12(partes.h)),
        minuto: String(partes.m).padStart(2, "0"),
        periodo: partes.h < 12 ? PERIODO_AM : PERIODO_PM,
    };
}

// Inverso de dividirHora24. Devuelve "" mientras falte alguna de las tres partes.
export function componerHora24({ hora, minuto, periodo }) {
    if (!hora || !minuto || !periodo) return "";
    const h = (Number(hora) % 12) + (periodo === PERIODO_PM ? 12 : 0);
    return `${String(h).padStart(2, "0")}:${minuto}`;
}
