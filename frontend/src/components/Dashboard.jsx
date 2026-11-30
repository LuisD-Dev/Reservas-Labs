import "./Dashboard.css";
import { useEffect, useState } from "react";
import Laboratorios from "./Laboratorios";
import Disponibilidad from "./Disponibilidad";
import Reserva from "./Reserva";
import MisReservas from "./MisReservas";
import GestionReservas from "./GestionReservas";
import ReportesReservas from "./ReportesReservas";
import AdminUsuarios from "./AdminUsuarios";
import AdminHorarios from "./AdminHorarios";
import Icono from "./Iconos";

// Cada módulo indica qué roles lo pueden ver. El backend sigue
// siendo quien autoriza; aquí solo se evita mostrar opciones que el
// usuario no puede usar. 
const MODULOS = [
    {
        id: "laboratorios",
        titulo: "Laboratorios",
        descripcion: "Ver estado actual, equipos disponibles y horarios de los laboratorios.",
        roles: ["Administrador", "Usuario"],
    },
    {
        id: "mis-reservas",
        titulo: "Mis Reservas",
        descripcion: "Registrar, consultar o cancelar mis reservas de laboratorio.",
        roles: ["Usuario"],
    },
    {
        id: "gestion-reservas",
        titulo: "Gestión de Reservas",
        descripcion: "Consultar, registrar y cancelar reservas de laboratorio.",
        roles: ["Administrador"],
    },
    {
        id: "reportes",
        titulo: "Reportes y Estadísticas",
        descripcion: "Consultar el historial de reservas por laboratorio, fecha y estado.",
        roles: ["Administrador"],
    },
    {
        id: "usuarios",
        titulo: "Usuarios",
        descripcion: "Crear cuentas para que cada persona gestione sus propias reservas.",
        roles: ["Administrador"],
    },
    {
        id: "horarios",
        titulo: "Horarios de Laboratorios",
        descripcion: "Configurar los horarios disponibles y bloqueados para cada laboratorio.",
        roles: ["Administrador"],
    },
];

const RUTAS_ADMIN = new Map([
    ["usuarios", "#/admin/usuarios"],
    ["horarios", "#/admin/horarios"],
]);

function vistaAdminActual() {
    for (const [vista, fragmento] of RUTAS_ADMIN) {
        if (fragmento === window.location.hash) return vista;
    }
    return null;
}

function rutaParaVista(vista) {
    return `${window.location.pathname}${window.location.search}${RUTAS_ADMIN.get(vista) ?? ""}`;
}

function modulosPorRol(rol) {
    return MODULOS.filter((modulo) => modulo.roles.includes(rol));
}

// Iniciales para el avatar: primera y última palabra del nombre.
function iniciales(nombre) {
    const partes = (nombre ?? "").trim().split(/\s+/).filter(Boolean);
    if (partes.length === 0) return "?";
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function Dashboard({ usuario, onCerrarSesion }) {
    const esAdministrador = usuario?.rol === "Administrador";
    const [vista, setVista] = useState(() => esAdministrador ? vistaAdminActual() : null);
    // HU3 - #38 Datos para abrir la consulta de disponibilidad desde Laboratorios.
    const [disponibilidad, setDisponibilidad] = useState(null);
    const [reserva, setReserva] = useState(null);
    const [laboratorioHorarioId, setLaboratorioHorarioId] = useState(() => (esAdministrador && vistaAdminActual() === "horarios")
        ? window.history.state?.laboratorioHorarioId ?? null : null);
    const modulos = modulosPorRol(usuario?.rol);

    useEffect(() => {
        const vistaDirecta = vistaAdminActual();
        const vistaInicial = esAdministrador ? vistaDirecta : null;
        const rutaInicial = vistaDirecta && !esAdministrador ? rutaParaVista(null) : undefined;
        const idHorarioInicial = vistaInicial === "horarios" ? window.history.state?.laboratorioHorarioId ?? null : null;
        window.history.replaceState({ vista: vistaInicial, disponibilidad: null, laboratorioHorarioId: idHorarioInicial }, "", rutaInicial);

        const alCambiarHistorial = () => {
            const estado = window.history.state;
            const vistaRuta = vistaAdminActual();
            const nuevaVista = vistaRuta ?? estado?.vista ?? null;
            if (RUTAS_ADMIN.has(nuevaVista) && !esAdministrador) {
                window.history.replaceState(null, "", rutaParaVista(null));
                setVista(null);
            } else {
                setVista(nuevaVista);
            }
            setDisponibilidad(estado?.disponibilidad ?? null);
            setReserva(estado?.reserva ?? null);
            setLaboratorioHorarioId(esAdministrador && nuevaVista === "horarios" ? estado?.laboratorioHorarioId ?? null : null);
        };

        window.addEventListener("popstate", alCambiarHistorial);
        window.addEventListener("hashchange", alCambiarHistorial);
        return () => {
            window.removeEventListener("popstate", alCambiarHistorial);
            window.removeEventListener("hashchange", alCambiarHistorial);
        };
    }, [esAdministrador]);

    function irA(nuevaVista, datosDisponibilidad = null, datosReserva = null, idLaboratorioHorario = null) {
        window.history.pushState(
            { vista: nuevaVista, disponibilidad: datosDisponibilidad, reserva: datosReserva, desdePanel: true, laboratorioHorarioId: idLaboratorioHorario },
            "", rutaParaVista(nuevaVista)
        );
        setVista(nuevaVista);
        setDisponibilidad(datosDisponibilidad);
        setReserva(datosReserva);
        setLaboratorioHorarioId(idLaboratorioHorario);
    }

    function volverDesdeAdmin() {
        if (window.history.state?.desdePanel) {
            window.history.back();
            return;
        }
        window.history.replaceState({ vista: null }, "", rutaParaVista(null));
        setVista(null);
        setLaboratorioHorarioId(null);
    }

    return (
        <div className="dashboard-container">
            {/* Barra de navegación superior institucional */}
            <header className="dashboard-header">
                <div className="dashboard-brand">
                    <img src="/utn-logo.png" alt="UTN" className="dashboard-logo" />
                    <div className="dashboard-titles">
                        <h2>Laboratorio OBLD</h2>
                        <span>Universidad Técnica Nacional</span>
                    </div>
                </div>

                <div className="dashboard-user-info">
                    <div className="user-profile">
                        <div className="user-avatar" aria-hidden="true">
                            {iniciales(usuario?.nombre)}
                        </div>
                        <div className="user-badge">
                            <span className="user-name">{usuario?.nombre}</span>
                            <span className="user-role">{usuario?.rol}</span>
                        </div>
                    </div>
                    <button onClick={onCerrarSesion} className="btn-logout">
                        Cerrar sesión
                    </button>
                </div>
            </header>

            {/* Contenido principal */}
            <main className="dashboard-main">
                {vista === "mis-reservas" ? (
                    <MisReservas
                        onNuevaReserva={() => irA("reserva")}
                        onVolver={() => window.history.back()} />
                ) : vista === "gestion-reservas" && esAdministrador ? (
                    <GestionReservas onVolver={() => window.history.back()} />
                ) : vista === "reportes" && esAdministrador ? (
                    <ReportesReservas onVolver={() => window.history.back()} />
                ) : vista === "usuarios" && esAdministrador ? (
                    <AdminUsuarios onVolver={volverDesdeAdmin} />
                ) : vista === "horarios" && esAdministrador ? (
                    <AdminHorarios key={laboratorioHorarioId ?? "seleccionar"} onVolver={volverDesdeAdmin} laboratorioInicialId={laboratorioHorarioId} />
                ) : vista === "reserva" ? (
                    <Reserva usuario={usuario} datosIniciales={reserva ?? undefined}
                        laboratoriosIniciales={disponibilidad?.laboratorios}
                        onVolver={() => window.history.back()} />
                ) : vista === "disponibilidad" && disponibilidad ? (
                    <Disponibilidad
                        laboratorios={disponibilidad.laboratorios}
                        laboratorioInicialId={disponibilidad.laboratorioId}
                        onContinuarReserva={(datos) => irA("reserva", disponibilidad, datos)}
                        onVolver={() => window.history.back()}
                    />
                ) : vista === "laboratorios" ? (
                    <Laboratorios
                        esAdministrador={esAdministrador}
                        onVolver={() => window.history.back()}
                        onConfigurarHorarios={esAdministrador ? (id) => irA("horarios", null, null, id) : undefined}
                        onConsultarDisponibilidad={(laboratorioId, laboratorios) =>
                            irA("disponibilidad", { laboratorioId, laboratorios })
                        }
                    />
                ) : (
                    <>
                        <div className="welcome-banner">
                            <h1>Bienvenido, {usuario?.nombre}</h1>
                            <p>
                                {esAdministrador
                                    ? "Panel de Control para la Gestión y Reserva de Laboratorios de la UTN."
                                    : "Consulta los laboratorios y administra tus reservas."}
                            </p>
                        </div>

                        {/* Tarjetas de acceso rápido según el rol */}
                        {modulos.length > 0 ? (
                            <div className="dashboard-grid">
                                {modulos.map((modulo) => (
                                    <button
                                        key={modulo.id}
                                        type="button"
                                        className="dashboard-card"
                                        onClick={() => irA(modulo.id)}
                                    >
                                        <div className="card-icon">
                                            <Icono nombre={modulo.id} />
                                        </div>
                                        <h3>{modulo.titulo}</h3>
                                        <p>{modulo.descripcion}</p>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p>Tu usuario no tiene módulos asignados. Contacta al administrador.</p>
                        )}
                    </>
                )}
            </main>
        </div>
    );
}

export default Dashboard;
