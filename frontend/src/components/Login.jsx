import { useState } from "react";
import "./Login.css";
import { crearCredenciales } from "../utils/login.js";
import { API_BASE_URL } from "../services/api";

const API_URL = `${API_BASE_URL}/api/auth/login`;
const USUARIO_MAX_LENGTH = 50;
const CONTRASENA_MAX_LENGTH = 100;

function Login({ onLoginExitoso }) {
    const [usuario, setUsuario] = useState("");
    const [contrasena, setContrasena] = useState("");
    const [mostrarContrasena, setMostrarContrasena] = useState(false);
    const [error, setError] = useState("");
    const [cargando, setCargando] = useState(false);
    const [bloqueoMayusculas, setBloqueoMayusculas] = useState(false);

    function handleUsuarioChange(e) {
        setUsuario(e.target.value);
        setError("");
    }

    // Avisa si Bloq Mayús está activo para evitar contraseñas mal escritas.
    function detectarMayusculas(e) {
        if (typeof e.getModifierState === "function") {
            setBloqueoMayusculas(e.getModifierState("CapsLock"));
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (!usuario.trim() || !contrasena.trim()) {
            setError("Usuario y contraseña son obligatorios.");
            return;
        }

        setCargando(true);

        try {
            const respuesta = await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(crearCredenciales(usuario, contrasena)),
            });

            const datos = await respuesta.json().catch(() => ({}));

            if (respuesta.ok) {
                // NFR1 - #46 La sesión incluye el token para las peticiones protegidas.
                const usuarioSesion = {
                    usuarioId: datos.usuarioId,
                    nombre: datos.nombre,
                    rol: datos.rol,
                    token: datos.token,
                    expiraUtc: datos.expiraUtc,
                };
                onLoginExitoso?.(usuarioSesion);
            } else if (respuesta.status === 401) {
                setError(datos.mensaje || "Usuario o contraseña incorrectos.");
            } else if (respuesta.status === 423) {
                setError(datos.mensaje || "Cuenta bloqueada temporalmente.");
            } else {
                setError(datos.mensaje || "No se pudo iniciar sesión. Intenta de nuevo.");
            }
        } catch {
            setError("No se pudo conectar con el servidor. Verifica que el backend esté corriendo.");
        } finally {
            setCargando(false);
        }
    }

    const icono = { viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", focusable: "false" };

    return (
        <div className="login-page">
            <aside className="login-brand">
                <div className="login-brand-contenido">
                    <p className="login-brand-institucion">Universidad Técnica Nacional</p>
                    <p className="login-brand-titulo">Sistema de Reserva de Laboratorios</p>
                    <p className="login-brand-texto">
                        Consulte la disponibilidad y gestione sus reservas de forma ordenada, rápida y segura.
                    </p>
                    <ul className="login-brand-lista">
                        <li>
                            <svg {...icono}><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M8 2v4M16 2v4M3 10h18" /></svg>
                            <span>Reservas con horario y fecha verificados</span>
                        </li>
                        <li>
                            <svg {...icono}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                            <span>Consulta de disponibilidad en tiempo real</span>
                        </li>
                        <li>
                            <svg {...icono}><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3Z" /><path d="m9 12 2 2 4-4" /></svg>
                            <span>Acceso protegido según su rol</span>
                        </li>
                    </ul>
                </div>
            </aside>

            <main className="login-panel">
                <div className="login-card">
                    <div className="login-header">
                        <div className="login-logo-container">
                            <img
                                src="/utn-logo.png"
                                alt="Universidad Técnica Nacional"
                                className="login-utn-logo"
                            />
                        </div>
                        <h1>Iniciar sesión</h1>
                        <p className="login-subtitle">Laboratorio OBLD · Sistema de Reserva de Laboratorios</p>
                    </div>

                    <form onSubmit={handleSubmit} className="login-form">
                        <div className="login-field">
                            <label htmlFor="usuario">Usuario</label>
                            <div className="login-input-wrapper">
                                <svg className="login-input-icono" {...icono}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
                                <input
                                    id="usuario"
                                    type="text"
                                    value={usuario}
                                    onChange={handleUsuarioChange}
                                    disabled={cargando}
                                    autoComplete="username"
                                    placeholder="Ingrese su usuario"
                                    maxLength={USUARIO_MAX_LENGTH}
                                />
                            </div>
                        </div>

                        <div className="login-field">
                            <label htmlFor="contrasena">Contraseña</label>
                            <div className="login-input-wrapper login-password-wrapper">
                                <svg className="login-input-icono" {...icono}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                                <input
                                    id="contrasena"
                                    type={mostrarContrasena ? "text" : "password"}
                                    value={contrasena}
                                    onChange={(e) => {
                                        setContrasena(e.target.value);
                                        setError("");
                                    }}
                                    onKeyDown={detectarMayusculas}
                                    onKeyUp={detectarMayusculas}
                                    onBlur={() => setBloqueoMayusculas(false)}
                                    disabled={cargando}
                                    autoComplete="current-password"
                                    placeholder="Ingrese su contraseña"
                                    maxLength={CONTRASENA_MAX_LENGTH}
                                />
                                <button
                                    type="button"
                                    className="login-toggle-password"
                                    onClick={() => setMostrarContrasena((v) => !v)}
                                    disabled={cargando}
                                    aria-label={mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
                                >
                                    {mostrarContrasena ? (
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a20.3 20.3 0 0 1 5.06-6.06M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a20.29 20.29 0 0 1-3.22 4.44M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                                            <line x1="1" y1="1" x2="23" y2="23" />
                                        </svg>
                                    ) : (
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                            <div aria-live="polite">
                                {bloqueoMayusculas && (
                                    <p className="login-aviso">
                                        <span aria-hidden="true">⚠</span> Advertencia: la tecla Bloq Mayús está activada.
                                    </p>
                                )}
                            </div>
                        </div>

                        {error && (
                            <p role="alert" className="login-error">
                                {error}
                            </p>
                        )}

                        <button type="submit" disabled={cargando} className="login-button">
                            {cargando ? "Ingresando..." : "Iniciar sesión"}
                        </button>
                    </form>

                    <p className="login-ayuda">
                        ¿Problemas para ingresar? Comuníquese con el administrador del laboratorio.
                    </p>
                    <p className="login-footer">
                        © {new Date().getFullYear()} Universidad Técnica Nacional · Laboratorio OBLD
                    </p>
                </div>
            </main>
        </div>
    );
}

export default Login;
