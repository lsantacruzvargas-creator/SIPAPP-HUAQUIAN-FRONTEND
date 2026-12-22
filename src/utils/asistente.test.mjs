import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ROLES_ASISTENTE,
  RUTAS_MODULO,
  puedeUsarAsistente,
  destinoDeEnlace,
  formatoCelda,
  filasParaExcel,
  debeConsultarEstado,
  contextoExportacion,
  nombreArchivoExcel,
  rutaDeModulo,
  asistenteVisible,
  columnaDeEnlace,
  contextoSinFiltro,
  chipsQuitables,
  chipsVisibles,
  opcionesEmpresaDe,
  contextoConEmpresa,
} from "./asistente.js";

test("puedeUsarAsistente: los ocho roles sí, los técnicos y vacíos no", () => {
  assert.equal(ROLES_ASISTENTE.length, 8);
  for (const rol of ["admin", "jefatura", "planner", "coordinadora", "asistente", "supervisor", "facturacion", "almacenero"]) {
    assert.equal(puedeUsarAsistente(rol), true, rol);
  }
  for (const rol of ["tecnico", "tecnico_prueba", "tecnico_intervencion", "", undefined, null]) {
    assert.equal(puedeUsarAsistente(rol), false, String(rol));
  }
});

test("destinoDeEnlace: arma ruta y state para cada módulo", () => {
  assert.deepEqual(destinoDeEnlace({ modulo: "guias", id: "x" }), {
    ruta: "/facturacion-electronica/guias",
    state: { abrirDocumento: "x" },
  });
  for (const modulo of Object.keys(RUTAS_MODULO)) {
    assert.equal(destinoDeEnlace({ modulo, id: "1" }).ruta, RUTAS_MODULO[modulo]);
  }
});

test("destinoDeEnlace: módulo desconocido o enlace incompleto → null", () => {
  assert.equal(destinoDeEnlace({ modulo: "facturas", id: "x" }), null);
  assert.equal(destinoDeEnlace({ modulo: "toString", id: "x" }), null);
  assert.equal(destinoDeEnlace({ modulo: "ot" }), null);
  assert.equal(destinoDeEnlace(null), null);
  assert.equal(destinoDeEnlace(undefined), null);
});

test("formatoCelda: fechas ISO en hora de Lima, booleanos, nulos, números y texto", () => {
  assert.equal(formatoCelda("2026-12-02T15:00:00.000Z"), "02/12/2026");
  assert.equal(formatoCelda("2026-12-02T03:00:00.000Z"), "01/12/2026");
  assert.equal(formatoCelda(true), "sí");
  assert.equal(formatoCelda(false), "no");
  assert.equal(formatoCelda(null), "—");
  assert.equal(formatoCelda(undefined), "—");
  assert.equal(formatoCelda(""), "—");
  assert.equal(formatoCelda(1234.5), "1234.5");
  assert.equal(formatoCelda(0), "0");
});

test("formatoCelda: solo la ISO completa es fecha; códigos y textos no se tocan", () => {
  assert.equal(formatoCelda("OT-0001"), "OT-0001");
  assert.equal(formatoCelda("2026-12-02"), "2026-12-02");
  assert.equal(formatoCelda("Entrega 2026-12-02T15:00"), "Entrega 2026-12-02T15:00");
  assert.equal(formatoCelda("Motor 2026"), "Motor 2026");
});

test("filasParaExcel: etiquetas primero, formatos de la tabla y escape de fórmulas", () => {
  const columnas = [
    { clave: "codigo", etiqueta: "Código" },
    { clave: "fecha", etiqueta: "Fecha" },
    { clave: "enEmision", etiqueta: "En emisión" },
    { clave: "nota", etiqueta: "Nota" },
    { clave: "monto", etiqueta: "Monto" },
  ];
  const filas = [
    { codigo: "OT-0001", fecha: "2026-12-02T15:00:00.000Z", enEmision: true, nota: "=SUMA(A1)", monto: -150.5 },
    { codigo: "OT-0002", fecha: null, enEmision: false, nota: "+51999", monto: 0 },
    { codigo: "OT-0003", fecha: "2026-12-02T03:00:00.000Z", enEmision: false, nota: "-x", monto: 10 },
    { codigo: "OT-0004", fecha: undefined, enEmision: false, nota: "@cmd", monto: 10 },
  ];
  const r = filasParaExcel(columnas, filas);
  assert.deepEqual(r[0], ["Código", "Fecha", "En emisión", "Nota", "Monto"]);
  assert.deepEqual(r[1], ["OT-0001", "02/12/2026", "sí", "'=SUMA(A1)", -150.5]);
  assert.deepEqual(r[2], ["OT-0002", "—", "no", "'+51999", 0]);
  assert.equal(r[3][1], "01/12/2026");
  assert.equal(r[3][3], "'-x");
  assert.equal(r[4][3], "'@cmd");
  assert.equal(r.length, 5);
});

test("filasParaExcel: sin filas devuelve solo las etiquetas", () => {
  assert.deepEqual(filasParaExcel([{ clave: "a", etiqueta: "A" }], []), [["A"]]);
});

test("debeConsultarEstado: decide según el token actual y el último consultado", () => {
  assert.equal(debeConsultarEstado({ tokenActual: "b", tokenConsultado: "a" }), "consultar");
  assert.equal(debeConsultarEstado({ tokenActual: "a", tokenConsultado: null }), "consultar");
  assert.equal(debeConsultarEstado({ tokenActual: "a", tokenConsultado: "a" }), "nada");
  assert.equal(debeConsultarEstado({ tokenActual: null, tokenConsultado: "a" }), "limpiar");
  assert.equal(debeConsultarEstado({ tokenActual: "", tokenConsultado: "a" }), "limpiar");
  assert.equal(debeConsultarEstado({ tokenActual: null, tokenConsultado: null }), "nada");
});

test("contextoExportacion: reporte reenvía su contexto; resumen arma uno por bloque", () => {
  const contexto = { intencion: "reporte", reporte: "guias_sin_factura", fecha: "noviembre" };
  assert.deepEqual(
    contextoExportacion({ intencion: "reporte", contexto }, { reporte: "guias_sin_factura" }),
    contexto,
  );
  assert.deepEqual(
    contextoExportacion({ intencion: "resumen", contexto: { intencion: "resumen" } }, { reporte: "ot_atrasadas" }),
    { intencion: "reporte", reporte: "ot_atrasadas" },
  );
});

test("contextoExportacion: la cadena de un documento y las demás intenciones no se exportan", () => {
  assert.equal(contextoExportacion({ intencion: "documento", contexto: {} }, { reporte: "documento" }), null);
  assert.equal(contextoExportacion({ intencion: "resumen", contexto: {} }, { reporte: "documento" }), null);
  assert.equal(contextoExportacion({ intencion: "navegar", contexto: {} }, { reporte: "x" }), null);
  assert.equal(contextoExportacion({ intencion: "reporte", contexto: {} }, {}), null);
});

test("nombreArchivoExcel: asistente-{reporte}-{aaaammdd}.xlsx", () => {
  assert.equal(nombreArchivoExcel("guias_sin_factura", "2026-12-21"), "asistente-guias_sin_factura-20261221.xlsx");
});

test("contextoExportacion: un reporte sin contexto devuelve null, no undefined", () => {
  assert.equal(contextoExportacion({ intencion: "reporte" }, { reporte: "guias_sin_factura" }), null);
  assert.equal(contextoExportacion({ intencion: "reporte", contexto: null }, { reporte: "guias_sin_factura" }), null);
});

test("rutaDeModulo: solo los módulos propios, nunca claves heredadas", () => {
  assert.equal(rutaDeModulo("guias"), "/facturacion-electronica/guias");
  assert.equal(rutaDeModulo("ot"), "/ordenes-trabajo");
  assert.equal(rutaDeModulo("constructor"), null);
  assert.equal(rutaDeModulo("toString"), null);
  assert.equal(rutaDeModulo("facturas"), null);
  assert.equal(rutaDeModulo(undefined), null);
});

test("asistenteVisible: IA disponible y rol con acceso", () => {
  assert.equal(asistenteVisible(true, "admin"), true);
  assert.equal(asistenteVisible(true, "almacenero"), true);
  assert.equal(asistenteVisible(false, "admin"), false);
  assert.equal(asistenteVisible(true, "tecnico"), false);
  assert.equal(asistenteVisible(true, undefined), false);
});

test("columnaDeEnlace: el enlace va sobre el código del documento; si el bloque no lo tiene, en la primera columna", () => {
  const cadena = [{ clave: "eslabon" }, { clave: "codigo" }, { clave: "estado" }, { clave: "fecha" }];
  assert.equal(columnaDeEnlace(cadena), 1);
  assert.equal(columnaDeEnlace([{ clave: "codigo" }, { clave: "titulo" }]), 0);
  assert.equal(columnaDeEnlace([{ clave: "numero" }, { clave: "fechaEmision" }, { clave: "ots" }]), 0);
  assert.equal(columnaDeEnlace([]), 0);
});

test("destinoDeEnlace: los comprobantes abren la lista de CPE con el documento", () => {
  assert.equal(RUTAS_MODULO.cpe, "/facturacion-electronica");
  assert.deepEqual(destinoDeEnlace({ modulo: "cpe", id: "x" }), {
    ruta: "/facturacion-electronica",
    state: { abrirDocumento: "x" },
  });
  assert.equal(rutaDeModulo("cpe"), "/facturacion-electronica");
});

const contextoConsulta = () => ({
  intencion: "consulta",
  entidad: "ot",
  estado: "no facturado",
  tipo: null,
  informes: null,
  servicio: "garantía",
  empresa: "Empresa X",
  fecha: "noviembre",
  fechaDesde: "2026-11-01",
  fechaHasta: "2026-11-30",
  agruparPor: "mes",
});

test("contextoExportacion: una consulta reenvía su contexto; una aclaración no exporta", () => {
  const contexto = contextoConsulta();
  assert.deepEqual(
    contextoExportacion({ intencion: "consulta", contexto }, { reporte: "consulta" }),
    contexto,
  );
  assert.equal(contextoExportacion({ intencion: "consulta", contexto }, undefined), null);
  assert.equal(
    contextoExportacion({ intencion: "consulta", aclaracion: true, contexto }, { reporte: "consulta" }),
    null,
  );
  assert.equal(contextoExportacion({ intencion: "consulta" }, { reporte: "consulta" }), null);
});

test("contextoSinFiltro: copia con ese filtro en null, sin mutar el original", () => {
  const original = contextoConsulta();
  const copia = JSON.parse(JSON.stringify(original));
  const r = contextoSinFiltro(original, "servicio");
  assert.deepEqual(r, { ...copia, servicio: null });
  assert.deepEqual(original, copia);
  assert.notEqual(r, original);
  assert.deepEqual(Object.keys(r), Object.keys(copia));
  assert.equal(contextoSinFiltro(original, "empresa").empresa, null);
  assert.equal(contextoSinFiltro(original, "agruparPor").agruparPor, null);
});

test("contextoSinFiltro: «fecha» limpia fecha, fechaDesde y fechaHasta", () => {
  const r = contextoSinFiltro(contextoConsulta(), "fecha");
  assert.equal(r.fecha, null);
  assert.equal(r.fechaDesde, null);
  assert.equal(r.fechaHasta, null);
  assert.equal(r.empresa, "Empresa X");
  const reporte = { intencion: "reporte", reporte: "guias_sin_factura", empresa: "Empresa X", fecha: "noviembre", fechaDesde: "a", fechaHasta: "b" };
  assert.deepEqual(contextoSinFiltro(reporte, "fecha"), { ...reporte, fecha: null, fechaDesde: null, fechaHasta: null });
});

test("contextoSinFiltro: entidad, reporte, intención o un campo ajeno devuelven una copia igual", () => {
  const consulta = contextoConsulta();
  for (const campo of ["entidad", "reporte", "intencion", "inventado", "constructor", "__proto__", undefined, null]) {
    const r = contextoSinFiltro(consulta, campo);
    assert.deepEqual(r, consulta, String(campo));
    assert.notEqual(r, consulta, String(campo));
  }
  const reporte = { intencion: "reporte", reporte: "ot_por_estado", estado: "pendiente" };
  assert.deepEqual(contextoSinFiltro(reporte, "reporte"), reporte);
  assert.deepEqual(contextoSinFiltro(reporte, "estado"), { ...reporte, estado: null });
});

test("contextoSinFiltro: sin contexto devuelve null", () => {
  assert.equal(contextoSinFiltro(null, "estado"), null);
  assert.equal(contextoSinFiltro(undefined, "estado"), null);
});

test("chipsQuitables: solo los quitables con un campo de texto", () => {
  const aplicado = [
    { campo: "reporte", etiqueta: null, valor: "Guías sin factura", quitable: false },
    { campo: "estado", etiqueta: "estado", valor: "pendiente", quitable: true },
    { campo: "empresa", etiqueta: "empresa", valor: "Empresa X", quitable: true },
    { campo: null, etiqueta: "x", valor: "y", quitable: true },
    { etiqueta: "x", valor: "y", quitable: true },
    { campo: 3, etiqueta: "x", valor: "y", quitable: true },
    { campo: "fecha", etiqueta: "emisión", valor: "noviembre", quitable: "true" },
    { campo: "tipo", etiqueta: "tipo", valor: "factura" },
  ];
  assert.deepEqual(chipsQuitables(aplicado), [aplicado[1], aplicado[2]]);
  assert.deepEqual(chipsQuitables([]), []);
  assert.deepEqual(chipsQuitables(undefined), []);
  assert.deepEqual(chipsQuitables(null), []);
});

test("chipsVisibles: un chip nulo, sin valor o que no es objeto no se dibuja", () => {
  const entidad = { campo: "entidad", etiqueta: null, valor: "OT", quitable: false };
  const estado = { campo: "estado", etiqueta: "estado", valor: "pendiente", quitable: true };
  assert.deepEqual(chipsVisibles([entidad, null, undefined, "x", { campo: "fecha" }, estado]), [entidad, estado]);
  assert.deepEqual(chipsVisibles(null), []);
  assert.deepEqual(chipsVisibles({ 0: entidad }), []);
});

test("opcionesEmpresaDe: solo textos no vacíos; una respuesta sin opcionesEmpresa (vieja) no trae ninguna", () => {
  assert.deepEqual(opcionesEmpresaDe({ opcionesEmpresa: ["Empresa X S.A.C.", "", null, 3, "Empresa Y"] }), ["Empresa X S.A.C.", "Empresa Y"]);
  assert.deepEqual(opcionesEmpresaDe({ sugerencias: ["OT de Empresa X"] }), []);
  assert.deepEqual(opcionesEmpresaDe({ opcionesEmpresa: "Empresa X" }), []);
  assert.deepEqual(opcionesEmpresaDe(null), []);
});

test("contextoConEmpresa: el mismo contexto con la razón social elegida, sin mutar el original", () => {
  const contexto = { intencion: "consulta", entidad: "ot", servicio: "garantía", fecha: "noviembre", empresa: null };
  const elegido = contextoConEmpresa(contexto, "Empresa X S.A.C.");
  assert.deepEqual(elegido, { ...contexto, empresa: "Empresa X S.A.C." });
  assert.equal(contexto.empresa, null);
  const reporte = { intencion: "reporte", reporte: "guias_sin_factura", empresa: null, fecha: "noviembre" };
  assert.deepEqual(contextoConEmpresa(reporte, "Empresa Y"), { ...reporte, empresa: "Empresa Y" });
  assert.equal(contextoConEmpresa(null, "Empresa X"), null);
  assert.equal(contextoConEmpresa(contexto, "  "), null);
});
