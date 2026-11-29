import test from "node:test";
import assert from "node:assert/strict";
import { validarReserva } from "./reserva.js";

const base = { laboratorioId: "1", fecha: "2026-10-20" };
const hoy = "2026-10-17";

test("validarReserva acepta un rango dentro del horario y de la duración máxima (AB#69, AB#70)", () => {
    const errores = validarReserva({ ...base, horaInicio: "09:00", horaFin: "11:00" }, hoy);
    assert.deepEqual(errores, {});
});

test("validarReserva acepta una reserva que termina justo al cierre", () => {
    const errores = validarReserva({ ...base, horaInicio: "19:00", horaFin: "21:00" }, hoy);
    assert.deepEqual(errores, {});
});

test("validarReserva acepta una reserva de exactamente 4 horas (AB#70)", () => {
    const errores = validarReserva({ ...base, horaInicio: "09:00", horaFin: "13:00" }, hoy);
    assert.deepEqual(errores, {});
});
