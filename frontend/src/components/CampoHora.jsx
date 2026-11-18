import { useState } from "react";
import { PERIODO_AM, PERIODO_PM, componerHora24, dividirHora24 } from "../utils/hora12";

const HORAS = Array.from({ length: 12 }, (_, i) => String(i + 1));
// Cada 5 minutos. Si la hora que llega ya tiene otro minuto (por ejemplo desde una consulta
// de disponibilidad), ese minuto se agrega para no cambiarla sin que la persona lo pida.
const MINUTOS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

// Selector de hora en formato de 12 horas (hora, minutos y a. m. / p. m.).
// Se usa en lugar de <input type="time">, cuyo formato depende del idioma del sistema y no se
// puede forzar. El valor que entra y sale sigue siendo "HH:mm" de 24 horas ("" si está incompleto).
function CampoHora({ id, etiqueta, valor, onChange, disabled, error, claseError }) {
    const [parcial, setParcial] = useState({ hora: "", minuto: "", periodo: "" });
    const partes = valor ? dividirHora24(valor) : parcial;
    const minutos = partes.minuto && !MINUTOS.includes(partes.minuto)
        ? [...MINUTOS, partes.minuto].sort()
        : MINUTOS;
    const idError = `${id}-error`;

    function cambiar(campo, nuevoValor) {
        const siguientes = { ...partes, [campo]: nuevoValor };
        setParcial(siguientes);
        onChange(componerHora24(siguientes));
    }

    const propiedades = (campo, nombre) => ({
        id: campo === "hora" ? id : `${id}-${campo}`,
        value: partes[campo],
        disabled,
        "aria-label": `${etiqueta}: ${nombre}`,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? idError : undefined,
        onChange: (evento) => cambiar(campo, evento.target.value),
    });

    return (
        <fieldset className="campo-hora">
            <legend>{etiqueta}</legend>
            <div className="campo-hora-selects">
                <select {...propiedades("hora", "hora")}>
                    <option value="">Hora</option>
                    {HORAS.map((hora) => <option key={hora} value={hora}>{hora}</option>)}
                </select>
                <select {...propiedades("minuto", "minutos")}>
                    <option value="">Min.</option>
                    {minutos.map((minuto) => <option key={minuto} value={minuto}>{minuto}</option>)}
                </select>
                <select {...propiedades("periodo", "a. m. o p. m.")}>
                    <option value="">a. m./p. m.</option>
                    <option value={PERIODO_AM}>a. m.</option>
                    <option value={PERIODO_PM}>p. m.</option>
                </select>
            </div>
            {error && <span id={idError} className={claseError} role="alert">{error}</span>}
        </fieldset>
    );
}

export default CampoHora;
