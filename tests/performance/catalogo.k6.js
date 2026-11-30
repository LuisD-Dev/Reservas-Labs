import http from 'k6/http';
import { check, sleep } from 'k6';

const puerto = Number(__ENV.RESERVAS_API_PORT || '5282');
if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error('RESERVAS_API_PORT debe ser un puerto TCP local válido.');
}
const base = 'http://127.0.0.1:' + puerto;

export const options = {
    vus: 2,
    duration: '15s',
    thresholds: {
        checks: ['rate==1'],
        'http_req_failed{escenario:catalogo}': ['rate==0'],
        'http_req_duration{escenario:catalogo}': ['p(95)<1000'],
    },
};

export function setup() {
    const response = http.post(base + '/api/auth/login', JSON.stringify({
        username: 'usuario',
        password: '1234',
    }), {
        headers: { 'Content-Type': 'application/json' },
        redirects: 0,
        timeout: '5s',
    });
    if (response.status !== 200) throw new Error('No se pudo iniciar sesión en la API de pruebas.');
    const token = response.json('token');
    if (!token) throw new Error('La API de pruebas no devolvió el token.');
    return { token };
}

export default function ({ token }) {
    const response = http.get(base + '/api/laboratorios?soloHabilitados=true', {
        headers: { Authorization: 'Bearer ' + token },
        tags: { escenario: 'catalogo' },
        redirects: 0,
        timeout: '5s',
    });
    check(response, {
        'el catálogo responde HTTP 200': result => result.status === 200,
        'el catálogo contiene laboratorios habilitados': result => {
            if (result.status !== 200) return false;
            const laboratorios = result.json();
            return Array.isArray(laboratorios) && laboratorios.length > 0
                && laboratorios.every(lab => lab.estado === 'Habilitado');
        },
    });
    sleep(1);
}
