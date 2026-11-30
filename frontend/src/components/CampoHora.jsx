import { useState } from "react";
import { PERIODO_AM, PERIODO_PM, componerHora24, dividirHora24 } from "../utils/hora12";

const HORAS = Array.from({ length: 12 }, (_, i) => String(i + 1));
// Cada 5 minutos. Si la hora que llega ya tiene otro minuto (por ejemplo desde una consulta
// de disponibilidad), ese minuto se agrega para no cambiarla sin que la persona lo pida.
const MINUTOS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
const TODOS_LOS_MINUTOS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

// Selector de hora en formato de 12 horas (hora, minutos y a. m. / p. m.).
// Se usa en lugar de <input type="time">, cuyo formato depende del idioma del sistema y no se
// puede forzar. El valor que entra y sale sigue siendo "HH:mm" de 24 horas ("" si está incompleto).
function CampoHora({ id, etiqueta, valor, onChange, disabled, error, claseError, todosLosMinutos = false }) {
    const [parcial, setParcial] = useState({ hora: "", minuto: "", periodo: "" });
    const partes = valor ? dividirHora24(valor) : parcial;
    const minutosBase = todosLosMinutos ? TODOS_LOS_MINUTOS : MINUTOS;
    const minutos = partes.minuto && !minutosBase.includes(partes.minuto)
        ? [...minutosBase, partes.minuto].sort()
        : minutosBase;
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
                    <option value="" disabled hidden>AM/PM</option>
                    <option value={PERIODO_AM}>AM</option>
                    <option value={PERIODO_PM}>PM</option>
                </select>
            </div>
            {error && <span id={idError} className={claseError} role="alert">{error}</span>}
        </fieldset>
    );
}

export default CampoHora;
