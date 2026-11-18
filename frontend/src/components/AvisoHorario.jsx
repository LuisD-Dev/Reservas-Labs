import {
    DURACION_MAXIMA_MINUTOS,
    HORA_APERTURA,
    HORA_CIERRE,
    diagnosticarRango,
} from "../utils/validacionHorario";
import { formatearHora12 } from "../utils/hora12";

// Información fija sobre el horario de atención y advertencia en vivo cuando el rango elegido
// no se puede reservar, antes de enviar el formulario. `ocultarAdvertencia` evita repetir el
// mismo mensaje cuando el formulario ya lo muestra como error.
function AvisoHorario({ horaInicio, horaFin, ocultarAdvertencia = false }) {
    const advertencia = ocultarAdvertencia ? "" : diagnosticarRango(horaInicio, horaFin);

    return (
        <div className="aviso-horario">
            <p className="aviso-horario-info" role="note">
                <strong>Horario de atención:</strong>{" "}
                {formatearHora12(HORA_APERTURA)} a {formatearHora12(HORA_CIERRE)}.{" "}
                <strong>Duración máxima por reserva:</strong> {DURACION_MAXIMA_MINUTOS / 60} horas.
            </p>
            <div aria-live="polite" data-testid="advertencia-horario">
                {advertencia && (
                    <p className="aviso-horario-advertencia">
                        <span aria-hidden="true">⚠</span> <strong>Advertencia:</strong> {advertencia}
                    </p>
                )}
            </div>
        </div>
    );
}

export default AvisoHorario;
