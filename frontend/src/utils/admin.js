export async function errorAdmin(respuesta, mensajeGeneral) {
    if (respuesta.status === 401) return { mensaje: "Tu sesión venció. Inicia sesión de nuevo.", campos: {} };
    if (respuesta.status === 403) return { mensaje: "Esta acción requiere una cuenta de administrador.", campos: {} };

    const cuerpo = await respuesta.json().catch(() => null);
    const datos = cuerpo?.errores ?? cuerpo?.errors;
    const campos = {};
    if (datos && typeof datos === "object") {
        for (const [clave, valor] of Object.entries(datos)) {
            const campo = clave.split(".").at(-1).toLowerCase();
            const mensaje = (Array.isArray(valor) ? valor : [valor]).filter((texto) => typeof texto === "string").join(" ");
            if (mensaje) campos[campo] = mensaje;
        }
    }
    return {
        mensaje: typeof cuerpo?.mensaje === "string" ? cuerpo.mensaje : mensajeGeneral,
        campos,
    };
}
