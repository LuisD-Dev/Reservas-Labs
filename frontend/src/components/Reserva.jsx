import { filtrarLaboratoriosHabilitados } from "../utils/laboratorios";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../services/api";
import { hoyComoTexto } from "../utils/disponibilidad";
import { crearCuerpoReserva, errorCorreoReserva, mensajeConfirmacionReserva, mensajeCorreoReserva, mensajeErrorReserva, validarReserva } from "../utils/reserva";
import CampoCorreoReserva from "./CampoCorreoReserva";
import CampoHora from "./CampoHora";
import AvisoHorario from "./AvisoHorario";
import "./Formularios.css";
import "./Reserva.css"; 

function Reserva({ usuario, datosIniciales = {}, laboratoriosIniciales, onVolver }) {
    const reutilizar = laboratoriosIniciales?.length > 0;
    const [laboratorios, setLaboratorios] = useState(() => filtrarLaboratoriosHabilitados(laboratoriosIniciales));
    const [cargando, setCargando] = useState(!reutilizar);
    const [errorCarga, setErrorCarga] = useState("");
    const [datos, setDatos] = useState({
        laboratorioId: String(datosIniciales.laboratorioId ?? ""),
        fecha: datosIniciales.fecha ?? "",
        horaInicio: datosIniciales.horaInicio ?? "",
        horaFin: datosIniciales.horaFin ?? "",
        correo: "",
    });
    const habilitados = filtrarLaboratoriosHabilitados(reutilizar ? laboratoriosIniciales : laboratorios);
    const datosSeleccionados = {
        ...datos,
        laboratorioId: habilitados.some(lab => String(lab.id) === datos.laboratorioId) ? datos.laboratorioId : "",
    };
    const [errores, setErrores] = useState({});
    const [error, setError] = useState("");
    const [enviando, setEnviando] = useState(false);
    const [exito, setExito] = useState(false);
    const [confirmacion, setConfirmacion] = useState("");
    const solicitudEnCurso = useRef(false);

    async function cargar(signal) {
        setCargando(true);
        setErrorCarga("");
        try {
            const respuesta = await apiFetch("/api/laboratorios?soloHabilitados=true", { signal });
            if (signal?.aborted) return;
            if (respuesta.ok) {
                const lista = await respuesta.json();
                if (!signal?.aborted) setLaboratorios(filtrarLaboratoriosHabilitados(lista));
            } else {
                setErrorCarga(respuesta.status === 401 ? mensajeErrorReserva(401)
                    : respuesta.status === 403 ? "Tu usuario no tiene permiso para ver los laboratorios."
                        : "No se pudo cargar la lista de laboratorios.");
            }
        } catch (errorCarga) {
            if (!signal?.aborted && errorCarga.name !== "AbortError") setErrorCarga(mensajeErrorReserva());
        } finally {
            if (!signal?.aborted) setCargando(false);
        }
    }

    useEffect(() => {
        if (reutilizar) return;
        const controller = new AbortController();
        const inicio = window.setTimeout(() => cargar(controller.signal), 0);
        return () => {
            window.clearTimeout(inicio);
            controller.abort();
        };
    }, [reutilizar]);

    function cambiar(campo, valor) {
        setDatos((anteriores) => ({ ...anteriores, [campo]: valor }));
        setErrores((anteriores) => ({ ...anteriores, [campo]: undefined }));
        setError("");
        setExito(false);
    }

    async function registrar(evento) {
        evento.preventDefault();
        if (solicitudEnCurso.current || cargando || errorCarga || exito) return;
        const nuevosErrores = validarReserva(datosSeleccionados);
        const errorCorreo = errorCorreoReserva(evento.currentTarget.elements.namedItem("correo"));
        if (errorCorreo) nuevosErrores.correo = errorCorreo;
        setErrores(nuevosErrores);
        setError("");
        if (Object.keys(nuevosErrores).length > 0) return;
        solicitudEnCurso.current = true;
        setEnviando(true);
        try {
            const respuesta = await apiFetch("/api/reservas", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(crearCuerpoReserva(datosSeleccionados)),
            });
            if (respuesta.status === 201) {
                const cuerpo = await respuesta.json().catch(() => null);
                const laboratorio = habilitados.find(
                    (lab) => String(lab.id) === String(datos.laboratorioId));
                setConfirmacion([
                    mensajeConfirmacionReserva(cuerpo?.reserva, laboratorio?.nombre),
                    mensajeCorreoReserva(cuerpo?.estadoCorreo),
                ].filter(Boolean).join(" "));
                setExito(true);
            } else {
                const detalle = respuesta.status === 400
                    ? await respuesta.json().catch(() => null) : null;
                if (detalle?.errores?.correo) setErrores({ correo: detalle.errores.correo });
                else setError(mensajeErrorReserva(respuesta.status, detalle));
            }
        } catch {
            setError(mensajeErrorReserva());
        } finally {
            solicitudEnCurso.current = false;
            setEnviando(false);
        }
    }

    const bloqueado = cargando || enviando || Boolean(errorCarga);

    return (
        <section className="reserva-section">
            <button className="labs-volver" onClick={onVolver}>Volver</button>

            <div className="labs-encabezado">
                <h1>Registrar reserva</h1>
                <p>Selecciona el laboratorio, la fecha y el horario que necesitas.</p>
            </div>

            {cargando && <p role="status">Cargando laboratorios...</p>}

            {errorCarga && (
                <div className="labs-error" role="alert">
                    <p>{errorCarga}</p>
                    <button onClick={() => cargar()} disabled={cargando}>Reintentar</button>
                </div>
            )}

            {!cargando && !errorCarga && laboratorios.length === 0 && (
                <p role="status">Todavía no hay laboratorios registrados.</p>
            )}

            {/* Formulario conectado con tus clases CSS */}
            <form className="reserva-form" onSubmit={registrar} noValidate aria-busy={enviando}>

                {/* Responsable */}
                <div className="reserva-campo reserva-ancho">
                    <label htmlFor="reserva-responsable">Responsable</label>
                    <input id="reserva-responsable" value={usuario?.nombre ?? ""} readOnly />
                </div>

                <CampoCorreoReserva id="reserva-correo" etiqueta="Correo para confirmación"
                    valor={datos.correo} error={errores.correo} disabled={bloqueado}
                    onChange={(valor) => cambiar("correo", valor)} />

                {/* Laboratorio */}
                <div className="reserva-campo reserva-ancho">
                    <label htmlFor="reserva-laboratorioId">Laboratorio</label>
                    <select id="reserva-laboratorioId" value={datosSeleccionados.laboratorioId}
                        disabled={bloqueado} required
                        aria-invalid={Boolean(errores.laboratorioId)}
                        aria-describedby={errores.laboratorioId ? "error-laboratorioId" : undefined}
                        onChange={(e) => cambiar("laboratorioId", e.target.value)}>
                        <option value="">Selecciona un laboratorio</option>
                        {habilitados.map((lab) => <option key={lab.id} value={lab.id}>
                            {lab.nombre} — {lab.ubicacion}
                        </option>)}
                    </select>
                    {errores.laboratorioId && <span className="reserva-error" id="error-laboratorioId" role="alert">{errores.laboratorioId}</span>}
                </div>

                {/* Fecha */}
                <div className="reserva-campo">
                    <label htmlFor="reserva-fecha">Fecha</label>
                    <input id="reserva-fecha" type="date" value={datos.fecha}
                        min={hoyComoTexto()} disabled={bloqueado} required
                        aria-invalid={Boolean(errores.fecha)}
                        aria-describedby={errores.fecha ? "error-fecha" : undefined}
                        onChange={(e) => cambiar("fecha", e.target.value)} />
                    {errores.fecha && <span className="reserva-error" id="error-fecha" role="alert">{errores.fecha}</span>}
                </div>

                {/* Hora inicial y final, en formato de 12 horas */}
                <CampoHora id="reserva-horaInicio" etiqueta="Hora inicial" valor={datos.horaInicio}
                    disabled={bloqueado} error={errores.horaInicio} claseError="reserva-error"
                    onChange={(valor) => cambiar("horaInicio", valor)} />

                <CampoHora id="reserva-horaFin" etiqueta="Hora final" valor={datos.horaFin}
                    disabled={bloqueado} error={errores.horaFin} claseError="reserva-error"
                    onChange={(valor) => cambiar("horaFin", valor)} />

                <div className="reserva-ancho">
                    <AvisoHorario horaInicio={datos.horaInicio} horaFin={datos.horaFin}
                        ocultarAdvertencia={Boolean(errores.horaFin)} />
                </div>

                {/* Botón Registrar */}
                <button type="submit" className="reserva-registrar" disabled={bloqueado || exito}>
                    {enviando ? "Registrando..." : "Registrar reserva"}
                </button>
            </form>

            {error && <p className="labs-error" role="alert">{error}</p>}
            {exito && <p className="reserva-exito" role="status">{confirmacion}</p>}
        </section>
    );
}

export default Reserva;
