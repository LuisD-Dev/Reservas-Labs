import {
    cuerpoCambioEstado,
    esLaboratorioHabilitado,
    estadoOpuesto,
    etiquetaCambioEstado,
    filtrarLaboratoriosHabilitados,
    mensajeErrorCambioEstado,
    reemplazarLaboratorio,
    rutaEstadoLaboratorio,
} from "../utils/laboratorios";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../services/api";
import AltaLaboratorio from "./AltaLaboratorio";
import "./Laboratorios.css";

// si la API responde 401, cierra la sesion por su cuenta.

function claseEstado(estado) {
    const texto = (estado ?? "").toLowerCase();
    if (texto === "habilitado") return "estado-disponible";
    if (texto === "fuera de servicio") return "estado-mantenimiento";
    return "estado-otro";
}

function Laboratorios({ onVolver, onConsultarDisponibilidad, onConfigurarHorarios, esAdministrador = false }) {
    const [laboratorios, setLaboratorios] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [mostrarAlta, setMostrarAlta] = useState(false);
    const [laboratorioCreado, setLaboratorioCreado] = useState(null);
    const botonAlta = useRef(null);
    const botonConfigurar = useRef(null);
    const devolverFoco = useRef(false);
    // HU9 - AB#111 y AB#112: cambio de estado por el administrador.
    const [cambiandoId, setCambiandoId] = useState(null);
    const [mensajeEstado, setMensajeEstado] = useState("");
    const [errorEstado, setErrorEstado] = useState("");

    async function cargar(signal) {
        setCargando(true);
        setError("");

        try {
            const respuesta = await apiFetch("/api/laboratorios", { signal });

            if (signal?.aborted) {
                return;
            }

            if (respuesta.status === 401) {
                setError("Tu sesión venció. Inicia sesión de nuevo.");
            } else if (respuesta.status === 403) {
                setError("Tu usuario no tiene permiso para ver los laboratorios.");
            } else if (!respuesta.ok) {
                setError("No se pudo cargar la lista de laboratorios.");
            } else {
                setLaboratorios(await respuesta.json());
            }
        } catch (errorCarga) {
            if (errorCarga.name !== "AbortError") {
                setError("No se pudo conectar con el servidor. Verifica que la API esté en ejecución.");
            }
        } finally {
            if (!signal?.aborted) {
                setCargando(false);
            }
        }
    }

    useEffect(() => {
        const controller = new AbortController();
        const inicio = window.setTimeout(() => cargar(controller.signal), 0);

        return () => {
            window.clearTimeout(inicio);
            controller.abort();
        };
    }, []);

    useEffect(() => {
        if (!mostrarAlta && devolverFoco.current) {
            (botonConfigurar.current ?? botonAlta.current)?.focus();
            devolverFoco.current = false;
        }
    }, [mostrarAlta]);

    // HU9 - AB#111 y AB#112: alterna el estado y muestra el valor que devuelve el servidor.
    async function cambiarEstado(lab) {
        if (cambiandoId !== null) return;
        const nuevoEstado = estadoOpuesto(lab.estado);
        setCambiandoId(lab.id);
        setMensajeEstado("");
        setErrorEstado("");

        try {
            const respuesta = await apiFetch(rutaEstadoLaboratorio(lab.id), {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(cuerpoCambioEstado(nuevoEstado)),
            });
            const datos = await respuesta.json().catch(() => null);

            if (respuesta.ok && datos?.laboratorio) {
                setLaboratorios((actuales) => reemplazarLaboratorio(actuales, datos.laboratorio));
                setMensajeEstado(`El laboratorio ${datos.laboratorio.nombre} ahora está: ${datos.laboratorio.estado}.`);
            } else {
                setErrorEstado(mensajeErrorCambioEstado(respuesta.status, datos));
            }
        } catch {
            setErrorEstado(mensajeErrorCambioEstado());
        } finally {
            setCambiandoId(null);
        }
    }

    function abrirAlta() {
        setMostrarAlta(true);
        setLaboratorioCreado(null);
        setMensajeEstado("");
        setErrorEstado("");
    }

    function incorporarLaboratorio(laboratorio) {
        setLaboratorios((actuales) => [...actuales.filter((lab) => lab.id !== laboratorio.id), laboratorio]
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")));
        setBusqueda("");
        setLaboratorioCreado(laboratorio);
        cerrarAlta();
    }

    function cerrarAlta() {
        devolverFoco.current = true;
        setMostrarAlta(false);
    }

    const texto = busqueda.trim().toLowerCase();
    const visibles = laboratorios.filter(
        (lab) =>
            lab.nombre.toLowerCase().includes(texto) ||
            lab.ubicacion.toLowerCase().includes(texto)
    );

    return (
        <section className="labs-section">
            <button className="labs-volver" onClick={onVolver}>
                Volver al inicio
            </button>

            <div className="labs-encabezado">
                <h1>Laboratorios OBLD</h1>
                <p>Consulta la ubicación, la capacidad y el estado de cada laboratorio.</p>
            </div>

            <div className="labs-herramientas">
                <input
                    className="labs-buscar"
                    type="search"
                    placeholder="Buscar por nombre o ubicación"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    aria-label="Buscar laboratorio"
                />
                {esAdministrador && !cargando && !error && !mostrarAlta && (
                    <button ref={botonAlta} className="reserva-registrar" type="button" onClick={abrirAlta}>Agregar laboratorio</button>
                )}
            </div>

            {esAdministrador && mostrarAlta && !cargando && !error && (
                <AltaLaboratorio onCreado={incorporarLaboratorio} onCancelar={cerrarAlta} />
            )}

            {esAdministrador && laboratorioCreado && (
                <div className="labs-alta-confirmada">
                    <p className="labs-exito" role="status">
                        El laboratorio {laboratorioCreado.nombre} se creó correctamente. Agrega un horario para que pueda reservarse.
                    </p>
                    {onConfigurarHorarios && (
                        <button ref={botonConfigurar} className="gestion-secundario" type="button" onClick={() => onConfigurarHorarios(laboratorioCreado.id)}>
                            Configurar horarios de {laboratorioCreado.nombre}
                        </button>
                    )}
                </div>
            )}

            {cargando && <p className="labs-mensaje">Cargando laboratorios...</p>}

            {error && (
                <div className="labs-error" role="alert">
                    <p>{error}</p>
                    <button onClick={() => cargar()}>Reintentar</button>
                </div>
            )}

            {mensajeEstado && <p className="labs-exito" role="status">{mensajeEstado}</p>}
            {errorEstado && <p className="labs-error" role="alert">{errorEstado}</p>}

            {!cargando && !error && visibles.length === 0 && (
                <p className="labs-mensaje">
                    {laboratorios.length === 0
                        ? "Todavía no hay laboratorios registrados."
                        : "Ningún laboratorio coincide con la búsqueda."}
                </p>
            )}

            {!cargando && !error && visibles.length > 0 && (
                <div className="labs-grid">
                    {visibles.map((lab) => (
                        <article key={lab.id} className="labs-card">
                            <div className="labs-card-top">
                                <h3>{lab.nombre}</h3>
                                <span className={`labs-estado ${claseEstado(lab.estado)}`}>
                                    {lab.estado}
                                </span>
                            </div>
                            <dl>
                                <div>
                                    <dt>Ubicación</dt>
                                    <dd>{lab.ubicacion}</dd>
                                </div>
                                <div>
                                    <dt>Capacidad</dt>
                                    <dd>{lab.capacidad} personas</dd>
                                </div>
                            </dl>
                            {onConsultarDisponibilidad && esLaboratorioHabilitado(lab) && (
                                <button
                                    className="labs-consultar"
                                    onClick={() => onConsultarDisponibilidad(lab.id, filtrarLaboratoriosHabilitados(laboratorios))}
                                >
                                    Consultar disponibilidad
                                </button>
                            )}
                            {esAdministrador && (
                                <button
                                    type="button"
                                    className="labs-cambiar-estado"
                                    disabled={cambiandoId !== null}
                                    aria-label={`${etiquetaCambioEstado(lab.estado)}: ${lab.nombre}`}
                                    onClick={() => cambiarEstado(lab)}
                                >
                                    {cambiandoId === lab.id ? "Guardando..." : etiquetaCambioEstado(lab.estado)}
                                </button>
                            )}
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}

export default Laboratorios;
