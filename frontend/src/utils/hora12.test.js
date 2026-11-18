import test from "node:test";
import assert from "node:assert/strict";
import {
    componerHora24,
    convertirHorasEnTexto,
    dividirHora24,
    formatearHora12,
    formatearRango12,
} from "./hora12.js";
import {
    DURACION_MAXIMA_MINUTOS,
    MENSAJE_DURACION_EXCEDIDA,
    MENSAJE_FUERA_DE_HORARIO,
    diagnosticarRango,
} from "./validacionHorario.js";

test("formatearHora12 usa a. m. y p. m. sin ceros a la izquierda en la hora", () => {
    assert.equal(formatearHora12("09:00:00"), "9:00 a. m.");
    assert.equal(formatearHora12("07:05"), "7:05 a. m.");
    assert.equal(formatearHora12("13:30:00"), "1:30 p. m.");
    assert.equal(formatearHora12("21:00"), "9:00 p. m.");
});

test("formatearHora12 trata bien medianoche y mediodía", () => {
    assert.equal(formatearHora12("00:00"), "12:00 a. m.");
    assert.equal(formatearHora12("00:45:00"), "12:45 a. m.");
    assert.equal(formatearHora12("12:00:00"), "12:00 p. m.");
    assert.equal(formatearHora12("12:59"), "12:59 p. m.");
    assert.equal(formatearHora12("23:59"), "11:59 p. m.");
});

test("formatearHora12 devuelve el texto original si no es una hora válida", () => {
    assert.equal(formatearHora12("24:00"), "24:00");
    assert.equal(formatearHora12("12:60"), "12:60");
    assert.equal(formatearHora12("mañana"), "mañana");
    assert.equal(formatearHora12(""), "");
    assert.equal(formatearHora12(undefined), "");
    assert.equal(formatearHora12(null), "");
});

test("formatearRango12 une inicio y fin", () => {
    assert.equal(formatearRango12("09:00:00", "10:30:00"), "9:00 a. m. – 10:30 a. m.");
    assert.equal(formatearRango12("11:00", "14:00"), "11:00 a. m. – 2:00 p. m.");
});

test("convertirHorasEnTexto convierte las horas de los mensajes del servidor", () => {
    assert.equal(
        convertirHorasEnTexto("El horario de 08:00 a 10:00 está libre."),
        "El horario de 8:00 a. m. a 10:00 a. m. está libre.");
    assert.equal(
        convertirHorasEnTexto("La reserva debe estar dentro del horario de funcionamiento (07:00 a 21:00)."),
        "La reserva debe estar dentro del horario de funcionamiento (7:00 a. m. a 9:00 p. m.).");
    assert.equal(convertirHorasEnTexto("De 13:15:00 a 14:00:00"), "De 1:15 p. m. a 2:00 p. m.");
});

test("convertirHorasEnTexto es idempotente y no toca fechas ni otros números", () => {
    const convertido = "Horario de 9:00 a. m. a 5:30 p. m.";
    assert.equal(convertirHorasEnTexto(convertido), convertido);
    assert.equal(convertirHorasEnTexto(convertirHorasEnTexto("Reserva de 15:00 a 16:00")),
        "Reserva de 3:00 p. m. a 4:00 p. m.");
    assert.equal(convertirHorasEnTexto("Fecha 2026-11-20, capacidad 30, 25:00 no es hora"),
        "Fecha 2026-11-20, capacidad 30, 25:00 no es hora");
    assert.equal(convertirHorasEnTexto("Sin horas aquí."), "Sin horas aquí.");
});

test("convertirHorasEnTexto deja pasar lo que no es texto", () => {
    assert.equal(convertirHorasEnTexto(undefined), undefined);
    assert.equal(convertirHorasEnTexto(null), null);
    assert.deepEqual(convertirHorasEnTexto(["08:00"]), ["08:00"]);
});

test("dividirHora24 y componerHora24 son inversas para cada minuto del día", () => {
    for (let minutos = 0; minutos < 24 * 60; minutos++) {
        const valor = `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
        assert.equal(componerHora24(dividirHora24(valor)), valor, valor);
    }
});

test("dividirHora24 separa hora, minuto y periodo", () => {
    assert.deepEqual(dividirHora24("15:05"), { hora: "3", minuto: "05", periodo: "PM" });
    assert.deepEqual(dividirHora24("00:00:00"), { hora: "12", minuto: "00", periodo: "AM" });
    assert.deepEqual(dividirHora24("12:30"), { hora: "12", minuto: "30", periodo: "PM" });
    assert.deepEqual(dividirHora24(""), { hora: "", minuto: "", periodo: "" });
    assert.deepEqual(dividirHora24("99:99"), { hora: "", minuto: "", periodo: "" });
});

test("componerHora24 devuelve vacío mientras falte alguna parte", () => {
    assert.equal(componerHora24({ hora: "", minuto: "00", periodo: "AM" }), "");
    assert.equal(componerHora24({ hora: "9", minuto: "", periodo: "AM" }), "");
    assert.equal(componerHora24({ hora: "9", minuto: "00", periodo: "" }), "");
    assert.equal(componerHora24({ hora: "12", minuto: "00", periodo: "AM" }), "00:00");
    assert.equal(componerHora24({ hora: "12", minuto: "00", periodo: "PM" }), "12:00");
    assert.equal(componerHora24({ hora: "9", minuto: "30", periodo: "PM" }), "21:30");
});

test("los mensajes de horario muestran las horas en formato de 12 horas", () => {
    assert.equal(MENSAJE_FUERA_DE_HORARIO,
        "La reserva debe estar dentro del horario de funcionamiento (7:00 a. m. a 9:00 p. m.).");
    assert.equal(MENSAJE_DURACION_EXCEDIDA, "La reserva no puede durar más de 4 horas.");
});

test("diagnosticarRango explica el primer problema del rango elegido", () => {
    assert.equal(diagnosticarRango("", "10:00"), "");
    assert.equal(diagnosticarRango("09:00", ""), "");
    assert.equal(diagnosticarRango("09:00", "10:00"), "");
    assert.equal(diagnosticarRango("07:00", "21:00".replace("21", "11")), "");
    assert.equal(diagnosticarRango("10:00", "09:00"), "La hora final debe ser mayor que la hora inicial.");
    assert.equal(diagnosticarRango("09:00", "09:00"), "La hora final debe ser mayor que la hora inicial.");
    assert.equal(diagnosticarRango("06:00", "08:00"), MENSAJE_FUERA_DE_HORARIO);
    assert.equal(diagnosticarRango("20:00", "22:00"), MENSAJE_FUERA_DE_HORARIO);
    assert.equal(diagnosticarRango("08:00", "12:01"), MENSAJE_DURACION_EXCEDIDA);
    assert.equal(DURACION_MAXIMA_MINUTOS, 240);
});
