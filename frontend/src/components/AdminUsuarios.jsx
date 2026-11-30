import { useRef, useState } from "react";
import { apiFetch } from "../services/api";
import { errorAdmin } from "../utils/admin";
import "./Laboratorios.css";
import "./Formularios.css";
import "./MisReservas.css";
import "./Admin.css";

const INICIALES = { nombre: "", username: "", password: "" };
const CAMPOS = [
    { id: "nombre", etiqueta: "Nombre completo", tipo: "text", autocompletar: "off", maximo: 100 },
    { id: "username", etiqueta: "Nombre de usuario", tipo: "text", autocompletar: "off", maximo: 50 },
    { id: "password", etiqueta: "Contraseña", tipo: "password", autocompletar: "new-password", maximo: 100 },
];

function validarCuenta(datos) {
    const campos = {};
    if (!datos.nombre.trim() || datos.nombre.trim().length > 100) campos.nombre = "Ingresa un nombre de hasta 100 caracteres.";
    if (!datos.username.trim() || datos.username.trim().length > 50) campos.username = "Ingresa un usuario de hasta 50 caracteres.";
    if (!datos.password.trim() || datos.password.length < 8 || datos.password.length > 100) {
        campos.password = "La contraseña debe tener entre 8 y 100 caracteres.";
    }
    return campos;
}

function AdminUsuarios({ onVolver }) {
    const [datos, setDatos] = useState(INICIALES);
    const [campos, setCampos] = useState({});
    const [error, setError] = useState("");
    const [creado, setCreado] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const solicitud = useRef(false);

    async function crear(evento) {
        evento.preventDefault();
        if (solicitud.current) return;

        const errores = validarCuenta(datos);
        setCampos(errores);
        setError("");
        setCreado(null);
        if (Object.keys(errores).length) return;

        solicitud.current = true;
        setGuardando(true);
        try {
            const respuesta = await apiFetch("/api/admin/usuarios", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: datos.username.trim(), nombre: datos.nombre.trim(), password: datos.password }),
            });
            if (respuesta.status === 201) {
                const cuenta = await respuesta.json();
                setCreado(cuenta);
                setDatos(INICIALES);
            } else {
                const detalle = await errorAdmin(respuesta, respuesta.status === 409
                    ? "El nombre de usuario ya está registrado."
                    : "No se pudo crear la cuenta. Revisa los datos e intenta de nuevo.");
                setCampos(detalle.campos);
                setError(detalle.mensaje);
            }
        } catch {
            setError("No se pudo confirmar la creación de la cuenta. Revisa la conexión antes de reintentar.");
        } finally {
            solicitud.current = false;
            setGuardando(false);
        }
    }

    function cambiar({ target: { name, value } }) {
        setDatos((anteriores) => ({ ...anteriores, [name]: value }));
        setCampos((anteriores) => ({ ...anteriores, [name]: undefined }));
        setError("");
        setCreado(null);
    }

    return (
        <section className="labs-section admin-seccion" aria-labelledby="admin-usuarios-titulo">
            <button className="labs-volver" type="button" onClick={onVolver}>Volver</button>
            <header className="labs-encabezado">
                <h1 id="admin-usuarios-titulo">Usuarios</h1>
                <p>Crea una cuenta para que otra persona pueda iniciar sesión y reservar laboratorios.</p>
            </header>

            <form className="reserva-form admin-cuenta-form" noValidate onSubmit={crear} aria-busy={guardando}>
                {CAMPOS.map(({ id, etiqueta, tipo, autocompletar, maximo }) => (
                    <div className="reserva-campo" key={id}>
                        <label htmlFor={`admin-cuenta-${id}`}>{etiqueta}</label>
                        <input id={`admin-cuenta-${id}`} name={id} type={tipo} autoComplete={autocompletar}
                            value={datos[id]} onChange={cambiar} maxLength={maximo} required disabled={guardando}
                            aria-invalid={Boolean(campos[id])}
                            aria-describedby={[id === "password" && "admin-cuenta-ayuda", campos[id] && `admin-cuenta-error-${id}`].filter(Boolean).join(" ") || undefined} />
                        {id === "password" && <p id="admin-cuenta-ayuda" className="admin-ayuda">Entre 8 y 100 caracteres.</p>}
                        {campos[id] && <span className="reserva-error" id={`admin-cuenta-error-${id}`} role="alert">{campos[id]}</span>}
                    </div>
                ))}
                <div className="admin-acciones reserva-ancho">
                    <button className="reserva-registrar" type="submit" disabled={guardando}>{guardando ? "Creando…" : "Crear usuario"}</button>
                </div>
                {error && <p className="mis-reservas-aviso mis-reservas-aviso--error reserva-ancho" role="alert">{error}</p>}
                {creado && <p className="mis-reservas-aviso mis-reservas-aviso--exito reserva-ancho" role="status">Cuenta creada para {creado.nombre} ({creado.username}).</p>}
            </form>
        </section>
    );
}

export default AdminUsuarios;
