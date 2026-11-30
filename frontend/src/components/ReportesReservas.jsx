import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";
import { contarReservas, laboratoriosDeReservas, RUTA_RESERVAS_GESTION } from "../utils/gestionReservas";
import "./Laboratorios.css";
import "./MisReservas.css";
import "./GestionReservas.css";
import "./ReportesReservas.css";

const FILTROS_VACIOS = { desde: "", hasta: "", laboratorioId: "" };

function filtrarReservas(reservas, { desde, hasta, laboratorioId }) {
    return reservas.filter((reserva) => {
        const fecha = String(reserva.fecha ?? "").slice(0, 10);
        return (!desde || fecha >= desde) && (!hasta || fecha <= hasta)
            && (!laboratorioId || String(reserva.laboratorioId) === laboratorioId);
    });
}

function agruparPorLaboratorio(reservas) {
    const grupos = new Map();
    for (const reserva of reservas) {
        if (!grupos.has(reserva.laboratorioId)) {
            grupos.set(reserva.laboratorioId, []);
        }
        grupos.get(reserva.laboratorioId).push(reserva);
    }

    return [...grupos.entries()]
        .map(([id, grupo]) => ({ id, nombre: grupo[0].nombreLaboratorio, ...contarReservas(grupo) }))
        .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, "es"));
}

function mensajeErrorReporte(estado) {
    if (estado === 401) return "Tu sesión venció. Inicia sesión de nuevo.";
    if (estado === 403) return "Solo un administrador puede consultar los reportes.";
    return "No se pudieron cargar las reservas del reporte. Intenta de nuevo.";
}

function ReportesReservas({ onVolver }) {
    const [carga, setCarga] = useState({ estado: "cargando" });
    const [intento, setIntento] = useState(0);
    const [filtros, setFiltros] = useState(FILTROS_VACIOS);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        async function cargar() {
            try {
                const respuesta = await apiFetch(RUTA_RESERVAS_GESTION, { signal });
                if (!respuesta.ok) {
                    if (!signal.aborted) setCarga({ estado: "error", mensaje: mensajeErrorReporte(respuesta.status) });
                    return;
                }

                const reservas = await respuesta.json();
                if (!Array.isArray(reservas)) throw new Error("Respuesta de reservas inválida");
                if (!signal.aborted) setCarga({ estado: "lista", reservas });
            } catch {
                if (!signal.aborted) setCarga({ estado: "error", mensaje: mensajeErrorReporte() });
            }
        }

        cargar();
        return () => controller.abort();
    }, [intento]);

    const reservas = carga.reservas ?? [];
    const laboratorios = laboratoriosDeReservas(reservas);
    const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
    const filtradas = rangoInvalido ? [] : filtrarReservas(reservas, filtros);
    const totales = contarReservas(filtradas);
    const porLaboratorio = agruparPorLaboratorio(filtradas);

    function cambiarFiltro(evento) {
        const { name, value } = evento.currentTarget;
        setFiltros((anteriores) => ({ ...anteriores, [name]: value }));
    }

    function reintentar() {
        setCarga({ estado: "cargando" });
        setIntento((anterior) => anterior + 1);
    }

    return (
        <section className="labs-section reportes-reservas" aria-labelledby="reportes-titulo">
            <button className="labs-volver" type="button" onClick={onVolver}>Volver</button>
            <header className="labs-encabezado">
                <h1 id="reportes-titulo">Reportes y estadísticas</h1>
                <p>Consulta cuántas reservas se registraron y su estado por laboratorio.</p>
            </header>

            {carga.estado === "cargando" && <p className="labs-mensaje" role="status">Cargando estadísticas...</p>}
            {carga.estado === "error" && (
                <div className="labs-error" role="alert">
                    <p>{carga.mensaje}</p>
                    <button type="button" onClick={reintentar}>Reintentar</button>
                </div>
            )}
            {carga.estado === "lista" && reservas.length === 0 && (
                <p className="labs-mensaje" role="status">Todavía no hay reservas registradas.</p>
            )}
            {carga.estado === "lista" && reservas.length > 0 && (
                <>
                    <div className="gestion-filtros">
                        <div className="gestion-filtro">
                            <label htmlFor="reportes-desde">Desde</label>
                            <input id="reportes-desde" name="desde" type="date" value={filtros.desde}
                                onChange={cambiarFiltro} aria-invalid={rangoInvalido}
                                aria-describedby={rangoInvalido ? "reportes-error-fechas" : undefined} />
                        </div>
                        <div className="gestion-filtro">
                            <label htmlFor="reportes-hasta">Hasta</label>
                            <input id="reportes-hasta" name="hasta" type="date" value={filtros.hasta}
                                onChange={cambiarFiltro} aria-invalid={rangoInvalido}
                                aria-describedby={rangoInvalido ? "reportes-error-fechas" : undefined} />
                        </div>
                        <div className="gestion-filtro">
                            <label htmlFor="reportes-laboratorio">Laboratorio</label>
                            <select id="reportes-laboratorio" name="laboratorioId" value={filtros.laboratorioId} onChange={cambiarFiltro}>
                                <option value="">Todos los laboratorios</option>
                                {laboratorios.map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
                            </select>
                        </div>
                    </div>

                    {rangoInvalido ? (
                        <p className="labs-error" id="reportes-error-fechas" role="alert">La fecha inicial debe ser anterior o igual a la final.</p>
                    ) : (
                        <>
                            <dl className="reportes-totales" aria-label="Resumen de reservas" aria-live="polite">
                                <div><dt>Total de reservas</dt><dd>{totales.total}</dd></div>
                                <div><dt>Activas</dt><dd>{totales.activas}</dd></div>
                                <div><dt>Canceladas</dt><dd>{totales.canceladas}</dd></div>
                            </dl>
                            {porLaboratorio.length === 0 ? (
                                <p className="labs-mensaje" role="status">No hay reservas para los filtros seleccionados.</p>
                            ) : (
                                <div className="mis-reservas-tabla-contenedor" tabIndex={0} role="region" aria-label="Reservas por laboratorio">
                                    <table className="mis-reservas-tabla reportes-tabla">
                                        <caption>Reservas por laboratorio</caption>
                                        <thead><tr>
                                            <th scope="col">Laboratorio</th><th scope="col">Total</th>
                                            <th scope="col">Activas</th><th scope="col">Canceladas</th>
                                        </tr></thead>
                                        <tbody>
                                            {porLaboratorio.map(({ id, nombre, total, activas, canceladas }) => (
                                                <tr key={id}><th scope="row">{nombre}</th><td>{total}</td><td>{activas}</td><td>{canceladas}</td></tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </>
                    )}
                </>
            )}
        </section>
    );
}

export default ReportesReservas;
