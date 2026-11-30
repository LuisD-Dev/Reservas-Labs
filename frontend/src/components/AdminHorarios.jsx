import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../services/api";
import { errorAdmin } from "../utils/admin";
import { formatearRango12 } from "../utils/hora12";
import { formatearFechaReserva } from "../utils/misReservas";
import { HORA_APERTURA, HORA_CIERRE, hoyComoTexto } from "../utils/validacionHorario";
import CampoHora from "./CampoHora";
import "./Laboratorios.css";
import "./Formularios.css";
import "./MisReservas.css";
import "./GestionReservas.css";
import "./Admin.css";

const ESTADOS = ["Disponible", "No disponible"];
const conSegundos = (hora) => hora.length === 5 ? `${hora}:00` : hora;

function validarHorario({ fecha, horaInicio, horaFin, estado }) {
    const campos = {};
    if (!fecha || fecha < hoyComoTexto()) campos.fecha = "Selecciona la fecha de hoy o una fecha futura.";
    if (!horaInicio) campos.horainicio = "Selecciona la hora inicial.";
    if (!horaFin) campos.horafin = "Selecciona la hora final.";
    if (horaInicio && conSegundos(horaInicio) < conSegundos(HORA_APERTURA)) {
        campos.horainicio = "El horario debe empezar a partir de las 7:00 a. m.";
    }
    if (horaFin && conSegundos(horaFin) > conSegundos(HORA_CIERRE)) {
        campos.horafin = "El horario debe terminar a más tardar a las 9:00 p. m.";
    }
    if (horaInicio && horaFin && conSegundos(horaInicio) >= conSegundos(horaFin)) {
        campos.horafin = "La hora final debe ser posterior a la inicial.";
    }
    if (!ESTADOS.includes(estado)) campos.estado = "Selecciona un estado válido.";
    return campos;
}

function useListaAdmin(ruta, mensajeGeneral) {
    const [revision, setRevision] = useState(0);
    const [resultado, setResultado] = useState(null);
    const clave = `${ruta}|${revision}`;

    useEffect(() => {
        if (!ruta) return;
        const controller = new AbortController();
        const { signal } = controller;

        async function cargar() {
            try {
                const respuesta = await apiFetch(ruta, { signal });
                if (!respuesta.ok) {
                    const { mensaje } = await errorAdmin(respuesta, mensajeGeneral);
                    if (!signal.aborted) setResultado({ clave, estado: "error", mensaje });
                    return;
                }
                const items = await respuesta.json();
                if (!Array.isArray(items)) throw new Error("Se esperaba una lista");
                if (!signal.aborted) setResultado({ clave, estado: "lista", items });
            } catch {
                if (!signal.aborted) setResultado({ clave, estado: "error", mensaje: mensajeGeneral });
            }
        }

        cargar();
        return () => controller.abort();
    }, [ruta, clave, mensajeGeneral]);

    let consulta = { estado: "inicial" };
    if (ruta) consulta = resultado?.clave === clave ? resultado : { estado: "cargando" };
    return { ...consulta, recargar: () => setRevision((anterior) => anterior + 1) };
}

function FormularioHorario({ ruta, fecha, horario, setGuardando, onGuardado, onCancelar }) {
    const [datos, setDatos] = useState(() => ({
        fecha: horario.fecha ?? fecha,
        horaInicio: horario.horaInicio ?? "",
        horaFin: horario.horaFin ?? "",
        estado: horario.estado ?? ESTADOS[0],
    }));
    const [campos, setCampos] = useState({});
    const [error, setError] = useState("");
    const [enviando, setEnviando] = useState(false);
    const solicitud = useRef(false);
    const editando = Boolean(horario.id);

    function cambiar(campo, valor) {
        setDatos((anteriores) => ({ ...anteriores, [campo]: valor }));
        setCampos((anteriores) => ({ ...anteriores, [campo.toLowerCase()]: undefined }));
        setError("");
    }

    async function guardar(evento) {
        evento.preventDefault();
        if (solicitud.current) return;
        const errores = validarHorario(datos);
        setCampos(errores);
        setError("");
        if (Object.keys(errores).length) return;

        solicitud.current = true;
        setEnviando(true);
        setGuardando(true);
        try {
            const respuesta = await apiFetch(editando ? `${ruta}/${horario.id}` : ruta, {
                method: editando ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...datos, horaInicio: conSegundos(datos.horaInicio), horaFin: conSegundos(datos.horaFin) }),
            });
            if (respuesta.ok) {
                onGuardado(await respuesta.json(), editando);
            } else {
                const detalle = await errorAdmin(respuesta, respuesta.status === 409
                    ? "El horario coincide con otro horario o afectaría reservas activas."
                    : "No se pudo guardar el horario. Revisa los datos e intenta de nuevo.");
                setCampos(detalle.campos);
                setError(detalle.mensaje);
            }
        } catch {
            setError("No se pudo confirmar si se guardó el horario. Revisa el listado antes de reintentar.");
        } finally {
            solicitud.current = false;
            setEnviando(false);
            setGuardando(false);
        }
    }

    return (
        <section className="admin-horario-panel" aria-labelledby="admin-horario-form-titulo">
            <h2 className="admin-horario-titulo" id="admin-horario-form-titulo">{editando ? "Editar horario" : "Nuevo horario"}</h2>
            <form className="reserva-form" onSubmit={guardar} noValidate aria-busy={enviando}>
                <div className="reserva-campo">
                    <label htmlFor="admin-horario-fecha-edicion">Fecha del horario</label>
                    <input id="admin-horario-fecha-edicion" type="date" min={hoyComoTexto()} value={datos.fecha}
                        required disabled={enviando} onChange={(e) => cambiar("fecha", e.target.value)}
                        aria-invalid={Boolean(campos.fecha)} aria-describedby={campos.fecha ? "admin-horario-error-fecha" : undefined} />
                    {campos.fecha && <span className="reserva-error" id="admin-horario-error-fecha" role="alert">{campos.fecha}</span>}
                </div>
                <div className="reserva-campo">
                    <label htmlFor="admin-horario-estado">Estado</label>
                    <select id="admin-horario-estado" value={datos.estado} disabled={enviando} onChange={(e) => cambiar("estado", e.target.value)}
                        aria-invalid={Boolean(campos.estado)} aria-describedby={campos.estado ? "admin-horario-error-estado" : undefined}>
                        {ESTADOS.map((estado) => <option key={estado} value={estado}>{estado}</option>)}
                    </select>
                    {campos.estado && <span className="reserva-error" id="admin-horario-error-estado" role="alert">{campos.estado}</span>}
                </div>
                <CampoHora id="admin-horario-inicio" etiqueta="Hora inicial" valor={datos.horaInicio} onChange={(valor) => cambiar("horaInicio", valor)}
                    disabled={enviando} error={campos.horainicio} claseError="reserva-error" todosLosMinutos />
                <CampoHora id="admin-horario-fin" etiqueta="Hora final" valor={datos.horaFin} onChange={(valor) => cambiar("horaFin", valor)}
                    disabled={enviando} error={campos.horafin} claseError="reserva-error" todosLosMinutos />
                <p className="admin-ayuda reserva-ancho">Horario de atención de 7:00 a. m. a 9:00 p. m.</p>
                <div className="admin-acciones reserva-ancho">
                    <button className="reserva-registrar" type="submit" disabled={enviando}>{enviando ? "Guardando…" : "Guardar horario"}</button>
                    <button className="gestion-secundario" type="button" onClick={onCancelar} disabled={enviando}>Cancelar</button>
                </div>
                {error && <p className="mis-reservas-aviso mis-reservas-aviso--error reserva-ancho" role="alert">{error}</p>}
            </form>
        </section>
    );
}

function AvisoCarga({ consulta, cargando }) {
    if (consulta.estado === "cargando") return <p className="labs-mensaje" role="status">{cargando}</p>;
    if (consulta.estado === "error") {
        return (
            <div className="labs-error" role="alert">
                <p>{consulta.mensaje}</p>
                <button type="button" onClick={consulta.recargar}>Reintentar</button>
            </div>
        );
    }
    return null;
}

function TablaHorarios({ horarios, bloqueado, pasado, onEditar }) {
    return (
        <div className="mis-reservas-tabla-contenedor" tabIndex={0} role="region" aria-label="Horarios configurados">
            <table className="mis-reservas-tabla admin-horario-tabla">
                <caption>Horarios configurados</caption>
                <thead><tr><th scope="col">Horario</th><th scope="col">Estado</th>{!pasado && <th scope="col">Acciones</th>}</tr></thead>
                <tbody>
                    {horarios.map((horario) => {
                        const rango = formatearRango12(horario.horaInicio, horario.horaFin);
                        return (
                            <tr key={horario.id}>
                                <td>{rango}</td>
                                <td><span className={`admin-estado-horario${horario.estado === ESTADOS[1] ? " admin-estado-horario--bloqueado" : ""}`}>{horario.estado}</span></td>
                                {!pasado && <td><button className="gestion-secundario" type="button" onClick={() => onEditar(horario)}
                                    aria-label={`Editar horario de ${rango}`} disabled={bloqueado}>Editar</button></td>}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function AdminHorarios({ onVolver, laboratorioInicialId }) {
    const [laboratorioId, setLaboratorioId] = useState(() => laboratorioInicialId == null ? "" : String(laboratorioInicialId));
    const [fecha, setFecha] = useState(hoyComoTexto);
    const [horario, setHorario] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const [exito, setExito] = useState("");
    const catalogo = useListaAdmin("/api/laboratorios", "No se pudieron cargar los laboratorios.");
    const ruta = laboratorioId ? `/api/admin/laboratorios/${encodeURIComponent(laboratorioId)}/horarios` : null;
    const consulta = useListaAdmin(ruta && fecha ? `${ruta}?fecha=${encodeURIComponent(fecha)}` : null, "No se pudieron cargar los horarios.");
    const pasado = Boolean(fecha && fecha < hoyComoTexto());
    const bloqueado = guardando || horario !== null;

    function cambiarFiltro(actualizar, valor) {
        actualizar(valor);
        setHorario(null);
        setExito("");
        consulta.recargar();
    }

    function finalizarGuardado(guardado, editado) {
        setHorario(null);
        setFecha(guardado.fecha);
        setExito(`${editado ? "Horario actualizado" : "Horario creado"} para el ${formatearFechaReserva(guardado.fecha)}.`);
        consulta.recargar();
    }

    return (
        <section className="labs-section admin-seccion" aria-labelledby="admin-horarios-titulo">
            <button className="labs-volver" type="button" onClick={onVolver}>Volver</button>
            <header className="labs-encabezado">
                <h1 id="admin-horarios-titulo">Horarios de laboratorios</h1>
                <p>Consulta y configura las franjas disponibles o bloqueadas de cada laboratorio.</p>
            </header>

            <AvisoCarga consulta={catalogo} cargando="Cargando laboratorios…" />
            {catalogo.estado === "lista" && (
                catalogo.items.length === 0 ? <p className="labs-mensaje" role="status">No hay laboratorios registrados.</p> : (
                    <div className="gestion-filtros">
                        <div className="gestion-filtro">
                            <label htmlFor="admin-horarios-lab">Laboratorio</label>
                            <select id="admin-horarios-lab" value={laboratorioId} disabled={bloqueado} onChange={(e) => cambiarFiltro(setLaboratorioId, e.target.value)}>
                                <option value="">Selecciona un laboratorio</option>
                                {catalogo.items.map((lab) => <option key={lab.id} value={lab.id}>{lab.nombre}{lab.estado === "Fuera de servicio" ? " (fuera de servicio)" : ""}</option>)}
                            </select>
                        </div>
                        <div className="gestion-filtro">
                            <label htmlFor="admin-horarios-fecha">Fecha a consultar</label>
                            <input id="admin-horarios-fecha" type="date" value={fecha} disabled={bloqueado} onChange={(e) => cambiarFiltro(setFecha, e.target.value)} />
                        </div>
                    </div>
                )
            )}

            <AvisoCarga consulta={consulta} cargando="Cargando horarios…" />
            {exito && <p className="mis-reservas-aviso mis-reservas-aviso--exito" role="status">{exito}</p>}
            {consulta.estado === "lista" && (
                <>
                    {pasado ? <p className="admin-ayuda">Los horarios de fechas pasadas solo se pueden consultar.</p> : (
                        <div className="admin-acciones">
                            <button className="reserva-registrar" type="button" onClick={() => { setHorario({}); setExito(""); }} disabled={bloqueado}>Agregar horario</button>
                        </div>
                    )}
                    {horario && <FormularioHorario key={horario.id ?? "nuevo"} ruta={ruta} fecha={fecha} horario={horario} setGuardando={setGuardando}
                        onGuardado={finalizarGuardado} onCancelar={() => setHorario(null)} />}
                    {consulta.items.length ? <TablaHorarios horarios={consulta.items} bloqueado={bloqueado} pasado={pasado}
                        onEditar={(elegido) => { setHorario(elegido); setExito(""); }} />
                        : <p className="labs-mensaje" role="status">No hay horarios configurados para esta fecha.</p>}
                </>
            )}
        </section>
    );
}

export default AdminHorarios;
