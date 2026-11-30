import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../services/api";
import { errorAdmin } from "../utils/admin";
import "./Formularios.css";
import "./GestionReservas.css";
import "./MisReservas.css";

const CAPACIDAD_MAXIMA = 2147483647;
const CAMPOS = [
    { nombre: "nombre", etiqueta: "Nombre del laboratorio", limite: 100 },
    { nombre: "ubicacion", etiqueta: "Ubicación", limite: 150 },
    { nombre: "capacidad", etiqueta: "Capacidad (personas)", tipo: "number" },
];

function validarLaboratorio({ nombre, ubicacion, capacidad }) {
    const errores = {};
    if (!nombre || nombre.length > 100) errores.nombre = "Ingresa un nombre de hasta 100 caracteres.";
    if (!ubicacion || ubicacion.length > 150) errores.ubicacion = "Ingresa una ubicación de hasta 150 caracteres.";
    if (!Number.isInteger(capacidad) || capacidad < 1 || capacidad > CAPACIDAD_MAXIMA) {
        errores.capacidad = "Ingresa una capacidad entera mayor que cero.";
    }
    return errores;
}

function AltaLaboratorio({ onCreado, onCancelar }) {
    const [datos, setDatos] = useState({ nombre: "", ubicacion: "", capacidad: "" });
    const [campos, setCampos] = useState({});
    const [error, setError] = useState("");
    const [guardando, setGuardando] = useState(false);
    const solicitud = useRef(false);
    const campoNombre = useRef(null);

    useEffect(() => {
        campoNombre.current?.focus();
    }, []);

    function cambiar({ target: { name, value } }) {
        setDatos((anteriores) => ({ ...anteriores, [name]: value }));
        setCampos((anteriores) => ({ ...anteriores, [name]: undefined }));
        setError("");
    }

    async function crear(evento) {
        evento.preventDefault();
        if (solicitud.current) return;

        const laboratorio = { nombre: datos.nombre.trim(), ubicacion: datos.ubicacion.trim(), capacidad: Number(datos.capacidad) };
        const errores = validarLaboratorio(laboratorio);
        setCampos(errores);
        setError("");
        if (Object.keys(errores).length) return;

        solicitud.current = true;
        setGuardando(true);
        try {
            const respuesta = await apiFetch("/api/laboratorios", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(laboratorio),
            });
            if (respuesta.status === 201) {
                const creado = await respuesta.json();
                if (!Number.isInteger(creado?.id) || typeof creado.nombre !== "string" || typeof creado.ubicacion !== "string") {
                    throw new Error("Respuesta de laboratorio inválida");
                }
                onCreado(creado);
            } else {
                const detalle = await errorAdmin(respuesta, respuesta.status === 409
                    ? "Ya existe un laboratorio con ese nombre en esa ubicación."
                    : "No se pudo crear el laboratorio. Revisa los datos e intenta de nuevo.");
                setCampos(detalle.campos);
                setError(detalle.mensaje);
            }
        } catch {
            setError("No se pudo confirmar la creación. Vuelve a consultar el listado antes de reintentar.");
        } finally {
            solicitud.current = false;
            setGuardando(false);
        }
    }

    return (
        <section className="labs-alta" aria-labelledby="labs-alta-titulo">
            <h2 id="labs-alta-titulo">Nuevo laboratorio</h2>
            <form className="reserva-form" noValidate onSubmit={crear} aria-busy={guardando}>
                {CAMPOS.map(({ nombre, etiqueta, limite, tipo = "text" }) => {
                    const id = `labs-alta-${nombre}`;
                    return (
                        <div className="reserva-campo" key={nombre}>
                            <label htmlFor={id}>{etiqueta}</label>
                            <input id={id} name={nombre} type={tipo} value={datos[nombre]} onChange={cambiar} ref={nombre === "nombre" ? campoNombre : undefined}
                                required disabled={guardando} maxLength={limite}
                                {...(tipo === "number" ? { min: 1, max: CAPACIDAD_MAXIMA, step: 1 } : {})}
                                aria-invalid={Boolean(campos[nombre])} aria-describedby={campos[nombre] ? `${id}-error` : undefined} />
                            {campos[nombre] && <span className="reserva-error" id={`${id}-error`} role="alert">{campos[nombre]}</span>}
                        </div>
                    );
                })}
                <div className="labs-alta-botones reserva-ancho">
                    <button className="reserva-registrar" type="submit" disabled={guardando}>{guardando ? "Guardando…" : "Crear laboratorio"}</button>
                    <button className="gestion-secundario" type="button" onClick={onCancelar} disabled={guardando}>Cancelar</button>
                </div>
                {error && <p className="mis-reservas-aviso mis-reservas-aviso--error reserva-ancho" role="alert">{error}</p>}
            </form>
        </section>
    );
}

export default AltaLaboratorio;
