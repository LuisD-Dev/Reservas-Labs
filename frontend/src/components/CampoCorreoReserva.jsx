export default function CampoCorreoReserva({ id, etiqueta, valor, error, disabled, onChange }) {
    return (
        <div className="reserva-campo reserva-ancho">
            <label htmlFor={id}>{etiqueta}</label>
            <input id={id} name="correo" type="email" autoComplete="email" maxLength={254}
                required disabled={disabled} value={valor}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? id + "-error" : undefined}
                onChange={(evento) => onChange(evento.target.value)} />
            {error && <span id={id + "-error"} className="reserva-error" role="alert">{error}</span>}
        </div>
    );
}
