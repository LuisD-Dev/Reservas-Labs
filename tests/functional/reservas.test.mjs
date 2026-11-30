import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const resultados = process.env.RESERVAS_RESULTADOS;
const dll = process.env.RESERVAS_API_DLL;
const pickup = process.env.CorreoReservas__Directorio;
const correo = 'responsable@reservas.test';
let api;
let apiPort;
let funcionalesCorrectas = 0;

const base = () => 'http://127.0.0.1:' + apiPort;

async function pedir(ruta, { token, datos, method = 'GET', status = 200 } = {}) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (datos) headers['Content-Type'] = 'application/json';

    const response = await fetch(base() + ruta, {
        method,
        headers,
        body: datos ? JSON.stringify(datos) : undefined,
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
    });
    const estadosEsperados = Array.isArray(status) ? status : [status];
    assert.ok(estadosEsperados.includes(response.status), method + ' ' + ruta + ' devolvió ' + response.status);
    const body = await response.text();
    return body ? JSON.parse(body) : null;
}

async function puertoDisponible() {
    const server = createServer();
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();
    const cerrado = once(server, 'close');
    server.close();
    await cerrado;
    return port;
}

async function iniciarApi() {
    apiPort = await puertoDisponible();
    const cwd = resolve(dirname(dll), '../../..');
    const descriptor = openSync(join(resultados, 'api.log'), 'a');
    try {
        api = spawn('dotnet', [resolve(dll), '--urls', base()], {
            cwd, stdio: ['ignore', descriptor, descriptor],
        });
        await once(api, 'spawn');
    } finally {
        closeSync(descriptor);
    }

    for (let intento = 0; intento < 40; intento++) {
        if (api.exitCode !== null || api.signalCode !== null) break;
        try {
            const response = await fetch(base() + '/db-test', {
                redirect: 'error',
                signal: AbortSignal.timeout(1500),
            });
            if (response.ok && await response.json() === 'Conexión con SQL Server exitosa.') return;
        } catch {
            // La API todavía puede estar arrancando.
        }
        await delay(500);
    }

    assert.fail('La API de pruebas no quedó lista. Consulta api.log.');
}

async function detenerApi() {
    if (!api?.pid || api.exitCode !== null || api.signalCode !== null) return;
    const salida = once(api, 'exit');
    api.kill('SIGTERM');
    const limite = delay(5000, false, { ref: false });
    if (!await Promise.race([salida, limite])) {
        api.kill('SIGKILL');
        await salida;
    }
}

async function login(username, rol, password = '1234') {
    const result = await pedir('/api/auth/login', {
        method: 'POST', datos: { username, password },
    });
    assert.equal(result.rol, rol);
    assert.ok(result.token);
    return result.token;
}

async function laboratorioHabilitado(token) {
    const laboratorios = await pedir('/api/laboratorios?soloHabilitados=true', { token });
    assert.ok(laboratorios.length > 0, 'Se necesita al menos un laboratorio del seeder');
    assert.ok(laboratorios.every(lab => lab.estado === 'Habilitado'));
    return laboratorios[0].id;
}

before(async () => {
    assert.ok(resultados && dll && pickup && process.env.ConnectionStrings__DefaultConnection,
        'Ejecuta tests/functional/run-ci.sh para preparar el entorno desechable');
    assert.match(process.env.ConnectionStrings__DefaultConnection, /^Server=127\.0\.0\.1,\d+;Database=ReservasFuncionales;/);
    await iniciarApi();
});
after(detenerApi);

test('el catálogo administrativo y el cambio de estado respetan el rol', async () => {
    await pedir('/api/laboratorios', { status: 401 });
    const usuario = await login('usuario', 'Usuario');
    const admin = await login('admin', 'Administrador');
    await pedir('/api/reservas', { token: usuario, status: 403 });
    assert.ok(Array.isArray(await pedir('/api/reservas', { token: admin })));

    const id = await laboratorioHabilitado(admin);
    const endpoint = '/api/laboratorios/' + id + '/estado';
    const fuera = { estado: 'Fuera de servicio' };
    await pedir(endpoint, { token: usuario, method: 'PATCH', datos: fuera, status: 403 });
    await pedir(endpoint, { token: admin, method: 'PATCH', datos: fuera });
    try {
        const lista = await pedir('/api/laboratorios?soloHabilitados=true', { token: usuario });
        assert.ok(!lista.some(lab => lab.id === id));
    } finally {
        await pedir(endpoint, { token: admin, method: 'PATCH', datos: { estado: 'Habilitado' } });
    }
    funcionalesCorrectas++;
});

test('la reserva se confirma por correo, persiste al reiniciar y libera el horario al cancelar', async () => {
    const token = await login('usuario', 'Usuario');
    const laboratorioId = await laboratorioHabilitado(token);
    const ruta = '/api/laboratorios/' + laboratorioId + '/disponibilidad';
    const horarios = await pedir(ruta, { token });
    const horario = horarios.find(item => item.estado === 'Disponible' && item.horaInicio === '08:00:00');
    assert.ok(horario, 'No se encontró el horario matutino del seeder');

    const consulta = { fecha: horario.fecha.slice(0, 10), horaInicio: '08:00:00', horaFin: '09:00:00' };
    const verificar = () => pedir(ruta + '/verificar', { token, method: 'POST', datos: consulta });
    assert.equal((await verificar()).disponible, true);
    const datos = { ...consulta, laboratorioId, correo };
    await pedir('/api/reservas', {
        token, method: 'POST', datos: { ...datos, correo: 'sin-dominio' }, status: 400,
    });
    const body = await pedir('/api/reservas', { token, method: 'POST', datos, status: 201 });
    const id = body.reserva.id;
    let cancelada = false;
    try {
        assert.ok(Number.isInteger(id) && id > 0);
        assert.equal(body.estadoCorreo, 'GuardadoLocalmente');

        const archivos = (await readdir(pickup)).filter(archivo => archivo.endsWith('.eml'));
        assert.equal(archivos.length, 1);
        assert.match(await readFile(join(pickup, archivos[0]), 'utf8'), /^To:[^\r\n]*responsable@reservas\.test/im);

        assert.equal((await verificar()).disponible, false);
        await pedir('/api/reservas', { token, method: 'POST', datos, status: 400 });
        assert.equal((await readdir(pickup)).filter(archivo => archivo.endsWith('.eml')).length, 1);

        await detenerApi();
        await iniciarApi();
        const activa = (await pedir('/api/reservas/mias', { token })).find(item => item.id === id);
        assert.equal(activa?.estado, 'Activa');
        assert.equal(activa?.fecha, consulta.fecha);
        assert.equal(activa?.laboratorioId, laboratorioId);

        await pedir('/api/reservas/' + id + '/cancelar', { token, method: 'POST' });
        cancelada = true;
        const cerrada = (await pedir('/api/reservas/mias', { token })).find(item => item.id === id);
        assert.equal(cerrada?.estado, 'Cancelada');
        assert.equal((await verificar()).disponible, true);
        funcionalesCorrectas++;
    } finally {
        if (!cancelada && api.exitCode === null && api.signalCode === null && Number.isInteger(id)) {
            await pedir('/api/reservas/' + id + '/cancelar', { token, method: 'POST' })
                .catch(() => { /* El contenedor y su base se eliminan al acabar. */ });
        }
    }
});

test('el administrador crea cuentas, laboratorios y horarios sin invalidar reservas activas', async () => {
    const admin = await login('admin', 'Administrador');
    const usuario = await login('usuario', 'Usuario');
    const usuarios = '/api/admin/usuarios';
    const datosUsuario = { username: 'prueba-alta-admin', nombre: 'Cuenta funcional', password: 'Clave funcional 2026' };
    await pedir(usuarios, { method: 'POST', datos: datosUsuario, status: 401 });
    await pedir(usuarios, { token: usuario, method: 'POST', datos: datosUsuario, status: 403 });
    const cuenta = await pedir(usuarios, { token: admin, method: 'POST', datos: datosUsuario, status: 201 });
    assert.deepEqual(cuenta, { id: cuenta.id, username: datosUsuario.username, nombre: datosUsuario.nombre, rol: 'Usuario' });
    assert.ok(Number.isInteger(cuenta.id) && cuenta.id > 0);
    await pedir(usuarios, { token: admin, method: 'POST', datos: datosUsuario, status: 409 });
    const nuevoUsuario = await login(datosUsuario.username, 'Usuario', datosUsuario.password);

    const laboratorioSeed = await laboratorioHabilitado(admin);
    const horarios = await pedir(`/api/laboratorios/${laboratorioSeed}/disponibilidad`, { token: admin });
    const fecha = horarios.find(item => item.horaInicio === '08:00:00')?.fecha.slice(0, 10);
    assert.ok(fecha, 'Se necesita una fecha del seeder');

    const rutaCatalogo = '/api/laboratorios';
    const datosLaboratorio = { nombre: 'Laboratorio funcional', ubicacion: 'Edificio de pruebas', capacidad: 24 };
    await pedir(rutaCatalogo, { method: 'POST', datos: datosLaboratorio, status: 401 });
    await pedir(rutaCatalogo, { token: nuevoUsuario, method: 'POST', datos: datosLaboratorio, status: 403 });
    await pedir(rutaCatalogo, { token: admin, method: 'POST', datos: { ...datosLaboratorio, capacidad: 0 }, status: 400 });
    const altaLaboratorio = { token: admin, method: 'POST', datos: datosLaboratorio, status: [201, 409] };
    const resultadosAlta = await Promise.all([
        pedir(rutaCatalogo, altaLaboratorio), pedir(rutaCatalogo, altaLaboratorio),
    ]);
    const altasConfirmadas = resultadosAlta.filter(item => Number.isInteger(item.id));
    assert.equal(altasConfirmadas.length, 1);
    const [laboratorio] = altasConfirmadas;
    const laboratorioId = laboratorio.id;
    assert.ok(Number.isInteger(laboratorioId) && laboratorioId > 0);
    assert.deepEqual(laboratorio, { id: laboratorioId, ...datosLaboratorio, estado: 'Habilitado' });
    await pedir(rutaCatalogo, {
        ...altaLaboratorio, datos: { ...datosLaboratorio, nombre: datosLaboratorio.nombre.toUpperCase() }, status: 409,
    });
    assert.ok((await pedir(rutaCatalogo + '?soloHabilitados=true', { token: nuevoUsuario })).some(item => item.id === laboratorioId));

    const rutaDisponibilidad = `/api/laboratorios/${laboratorioId}/disponibilidad`;
    const rutaHorarios = `/api/admin/laboratorios/${laboratorioId}/horarios`;
    const datosHorario = { fecha, horaInicio: '15:00:00', horaFin: '17:00:00', estado: 'Disponible' };
    await pedir(rutaHorarios + '?fecha=' + fecha, { token: nuevoUsuario, status: 403 });
    assert.deepEqual(await pedir(rutaHorarios + '?fecha=' + fecha, { token: admin }), []);
    const horario = await pedir(rutaHorarios, { token: admin, method: 'POST', datos: datosHorario, status: 201 });
    assert.ok(Number.isInteger(horario.id) && horario.id > 0);
    assert.ok((await pedir(rutaHorarios + '?fecha=' + fecha, { token: admin })).some(item => item.id === horario.id));
    const consulta = { fecha, horaInicio: '16:00:00', horaFin: '17:00:00' };
    const reserva = await pedir('/api/reservas', {
        token: nuevoUsuario, method: 'POST', datos: { laboratorioId, ...consulta }, status: 201,
    });
    const cambio = { token: admin, method: 'PUT', datos: { ...datosHorario, estado: 'No disponible' } };
    const rutaEdicion = rutaHorarios + '/' + horario.id;
    try {
        await pedir(rutaEdicion, { ...cambio, status: 409 });
    } finally {
        await pedir('/api/reservas/' + reserva.reserva.id + '/cancelar', { token: nuevoUsuario, method: 'POST' });
    }
    assert.equal((await pedir(rutaEdicion, cambio)).estado, 'No disponible');
    const disponible = await pedir(rutaDisponibilidad + '/verificar', { token: nuevoUsuario, method: 'POST', datos: consulta });
    assert.equal(disponible.disponible, false);

    // Cerrar un horario y reservarlo al mismo tiempo da un único resultado exitoso.
    await pedir(rutaEdicion, { ...cambio, datos: datosHorario });
    const [edicion, intentoReserva] = await Promise.all([
        pedir(rutaEdicion, { ...cambio, status: [200, 409] }),
        pedir('/api/reservas', {
            token: nuevoUsuario, method: 'POST', datos: { laboratorioId, ...consulta }, status: [201, 400],
        }),
    ]);
    const nuevaReservaId = intentoReserva.reserva?.id;
    try {
        assert.notEqual(edicion.estado === 'No disponible', Boolean(nuevaReservaId));
    } finally {
        if (nuevaReservaId) {
            await pedir('/api/reservas/' + nuevaReservaId + '/cancelar', { token: nuevoUsuario, method: 'POST' });
        }
    }
    funcionalesCorrectas++;
});

test('k6 cumple los umbrales en las consultas al catálogo', { timeout: 120000 }, async t => {
    if (funcionalesCorrectas !== 3) {
        t.skip('Se requiere que pasen los tres recorridos para generar el reporte de carga.');
        return;
    }

    const child = spawn('docker', [
        'run', '--rm', '--network', 'host', '--user', process.getuid() + ':' + process.getgid(),
        '--env', 'RESERVAS_API_PORT=' + apiPort,
        '--volume', resolve('tests/performance') + ':/scripts:ro',
        '--volume', resultados + ':/resultados',
        'grafana/k6:2.4.0', 'run', '--summary-export', '/resultados/k6-summary.json',
        '/scripts/catalogo.k6.js',
    ], { stdio: 'inherit', signal: t.signal });
    const [code] = await once(child, 'exit');
    assert.equal(code, 0, 'k6 no pasó. Consulta la salida y k6-summary.json.');
});
