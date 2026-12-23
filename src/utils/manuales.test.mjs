import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ROLES_MANUALES,
  TIPOS_DOCUMENTO,
  puedeUsarManuales,
  manualesVisible,
  segmentosResaltados,
  textoConCitas,
  hayEnProceso,
  etiquetaEstado,
  opcionesFiltro,
  filtrarBiblioteca,
  tituloPorDefecto,
  validarArchivoPdf,
  urlConPagina,
  recordarConsulta,
  consultaRecordada,
  olvidarConsulta,
  leerRespuesta,
  fuenteDeCita,
  respuestaPendiente,
  inicioExtracto,
  tituloSugerido,
  sugerenciasEquipo,
  firmaProceso,
  avisoEquipo,
  equiposDe,
  crearPedidoUnico,
  mostrarLineaEquipo,
} from "./manuales.js";

test("puedeUsarManuales: los seis roles del backend sí, el resto no", () => {
  assert.deepEqual(ROLES_MANUALES, ["admin", "planner", "coordinadora", "tecnico", "tecnico_prueba", "tecnico_intervencion"]);
  for (const rol of ROLES_MANUALES) assert.equal(puedeUsarManuales(rol), true, rol);
  for (const rol of ["facturacion", "jefatura", "almacenero", "asistente", "", undefined, null]) {
    assert.equal(puedeUsarManuales(rol), false, String(rol));
  }
});

test("manualesVisible: exige IA disponible y rol", () => {
  assert.equal(manualesVisible(true, "tecnico"), true);
  assert.equal(manualesVisible(false, "tecnico"), false);
  assert.equal(manualesVisible(true, "facturacion"), false);
  assert.equal(manualesVisible(undefined, "admin"), false);
});

test("TIPOS_DOCUMENTO: los cuatro tipos del backend", () => {
  assert.deepEqual(TIPOS_DOCUMENTO.map((t) => t.valor), ["manual", "lista_parametros", "ficha_tecnica", "otro"]);
});

test("segmentosResaltados: el código del medio queda marcado con su texto original", () => {
  assert.deepEqual(segmentosResaltados("Fallo F0021 tierra", ["f0021"]), [
    { texto: "Fallo ", marcado: false },
    { texto: "F0021", marcado: true },
    { texto: " tierra", marcado: false },
  ]);
});

test("segmentosResaltados: sin resaltar, un solo segmento; caracteres de regex literales", () => {
  assert.deepEqual(segmentosResaltados("hola", []), [{ texto: "hola", marcado: false }]);
  assert.deepEqual(segmentosResaltados("", ["x"]), []);
  assert.doesNotThrow(() => segmentosResaltados("ref 6SL3210-1PE. y más", ["6SL3210-1PE."]));
  const segs = segmentosResaltados("ref 6SL3210-1PE. y 6SL3210-1PEX", ["6SL3210-1PE."]);
  assert.deepEqual(segs.filter((s) => s.marcado).map((s) => s.texto), ["6SL3210-1PE."]);
  assert.doesNotThrow(() => segmentosResaltados("a(b", ["(", "[", "*", "\\"]));
});

test("segmentosResaltados: varias apariciones, el más largo gana y los vacíos se ignoran", () => {
  const segs = segmentosResaltados("F1 y F10 y f1", ["F1", "F10", ""]);
  assert.deepEqual(segs.filter((s) => s.marcado).map((s) => s.texto), ["F1", "F10", "f1"]);
  assert.equal(segs.map((s) => s.texto).join(""), "F1 y F10 y f1");
});

test("textoConCitas: la cita conocida es marca; la desconocida queda como texto", () => {
  assert.deepEqual(textoConCitas("Es falla [1]. Ver [7].", [{ fuente: 1, pagina: 214 }]), [
    { texto: "Es falla " },
    { fuente: 1, pagina: 214 },
    { texto: ". Ver [7]." },
  ]);
});

test("textoConCitas: [n, m] se vuelve dos marcas; sin citas, un solo texto", () => {
  const citas = [{ fuente: 1, pagina: 3 }, { fuente: 2, pagina: 9 }];
  assert.deepEqual(textoConCitas("Dato [1, 2] fin", citas), [
    { texto: "Dato " },
    { fuente: 1, pagina: 3 },
    { fuente: 2, pagina: 9 },
    { texto: " fin" },
  ]);
  assert.deepEqual(textoConCitas("Sin citas", []), [{ texto: "Sin citas" }]);
  assert.deepEqual(textoConCitas("", citas), []);
  assert.deepEqual(textoConCitas("Dato [1, 5]", citas), [{ texto: "Dato " }, { fuente: 1, pagina: 3 }, { texto: "[5]" }]);
});

test("textoConCitas: respuesta o citas con forma inesperada no lanzan", () => {
  assert.deepEqual(textoConCitas(null, null), []);
  assert.deepEqual(textoConCitas("Dato [1]", [null, undefined, { fuente: 1, pagina: 2 }]), [{ texto: "Dato " }, { fuente: 1, pagina: 2 }]);
  assert.deepEqual(textoConCitas("Dato [01]", [{ fuente: 1, pagina: 2 }]), [{ texto: "Dato " }, { fuente: 1, pagina: 2 }]);
  assert.deepEqual(textoConCitas("Ver [007]", [{ fuente: 1, pagina: 2 }]), [{ texto: "Ver [007]" }]);
  assert.deepEqual(textoConCitas("[1]", undefined), [{ texto: "[1]" }]);
});

test("hayEnProceso: procesando o con progreso", () => {
  assert.equal(hayEnProceso([{ estado: "listo", progreso: null }, { estado: "error", progreso: null }]), false);
  assert.equal(hayEnProceso([{ estado: "listo", progreso: null }, { estado: "procesando", progreso: null }]), true);
  assert.equal(hayEnProceso([{ estado: "listo", progreso: { fase: "vectorizando", hechos: 1, total: 4 } }]), true);
  assert.equal(hayEnProceso([]), false);
  assert.equal(hayEnProceso(undefined), false);
});

test("etiquetaEstado: los cuatro casos", () => {
  assert.equal(etiquetaEstado({ estado: "procesando", progreso: { fase: "vectorizando", hechos: 32, total: 160 } }), "Procesando (32 de 160)");
  assert.equal(etiquetaEstado({ estado: "procesando", progreso: null }), "Procesando…");
  assert.equal(etiquetaEstado({ estado: "listo", progreso: null }), "Listo");
  assert.equal(etiquetaEstado({ estado: "listo", progreso: { fase: "vectorizando", hechos: 32, total: 160 } }), "Actualizando (32 de 160)");
  assert.equal(etiquetaEstado({ estado: "error", progreso: null }), "Error");
});

test("etiquetaEstado: mientras se extrae el texto (total 0) no muestra «0 de 0»", () => {
  assert.equal(etiquetaEstado({ estado: "procesando", progreso: { fase: "extrayendo", hechos: 0, total: 0 } }), "Procesando…");
  assert.equal(etiquetaEstado({ estado: "listo", progreso: { fase: "vectorizando", hechos: 0, total: 0 } }), "Actualizando…");
});

const BIBLIOTECA = [
  { _id: "1", titulo: "Manual MICROMASTER 440", marca: "Siemens", modelo: "MM440", nombreOriginal: "mm440.pdf", estado: "listo" },
  { _id: "2", titulo: "PowerFlex 520", marca: "Allen-Bradley", modelo: "520", nombreOriginal: "520-um001.pdf", estado: "listo" },
  { _id: "3", titulo: "Otro de Siemens", marca: "Siemens", modelo: "S7-1200", nombreOriginal: "s7.pdf", estado: "listo" },
  { _id: "4", titulo: "Procesando aún", marca: "Zeta", modelo: "Z1", nombreOriginal: "z.pdf", estado: "procesando" },
  { _id: "5", titulo: "Falló", marca: "Yota", modelo: "Y1", nombreOriginal: "y.pdf", estado: "error" },
  { _id: "6", titulo: "Sin marca", marca: "", modelo: "", nombreOriginal: "n.pdf", estado: "listo" },
];

test("opcionesFiltro: ignora los que no están listos; únicas y ordenadas", () => {
  assert.deepEqual(opcionesFiltro(BIBLIOTECA, ""), {
    marcas: ["Allen-Bradley", "Siemens"],
    modelos: ["520", "MM440", "S7-1200"],
  });
  assert.deepEqual(opcionesFiltro(BIBLIOTECA, "Siemens").modelos, ["MM440", "S7-1200"]);
  assert.deepEqual(opcionesFiltro(BIBLIOTECA, "Zeta"), { marcas: ["Allen-Bradley", "Siemens"], modelos: [] });
  assert.deepEqual(opcionesFiltro(undefined, ""), { marcas: [], modelos: [] });
});

test("filtrarBiblioteca: título, marca, modelo o archivo; sin tildes ni mayúsculas", () => {
  assert.deepEqual(filtrarBiblioteca(BIBLIOTECA, "micromáster").map((m) => m._id), ["1"]);
  assert.deepEqual(filtrarBiblioteca(BIBLIOTECA, "SIEMENS").map((m) => m._id), ["1", "3"]);
  assert.deepEqual(filtrarBiblioteca(BIBLIOTECA, "s7-1200").map((m) => m._id), ["3"]);
  assert.deepEqual(filtrarBiblioteca(BIBLIOTECA, "um001").map((m) => m._id), ["2"]);
  assert.equal(filtrarBiblioteca(BIBLIOTECA, "   ").length, BIBLIOTECA.length);
  assert.equal(filtrarBiblioteca(BIBLIOTECA, "inexistente").length, 0);
});

test("tituloPorDefecto: sin ruta ni extensión", () => {
  assert.equal(tituloPorDefecto("C:\\fakepath\\Manual.PDF"), "Manual");
  assert.equal(tituloPorDefecto("a.b.pdf"), "a.b");
  assert.equal(tituloPorDefecto("sin-extension"), "sin-extension");
  assert.equal(tituloPorDefecto(""), "");
});

test("validarArchivoPdf: extensión, tamaño y archivo correcto", () => {
  assert.equal(validarArchivoPdf({ name: "informe.docx", size: 1000 }), "Solo se aceptan archivos PDF.");
  assert.equal(validarArchivoPdf({ name: "grande.pdf", size: 51 * 1024 * 1024 }), "El PDF pasa del máximo de 50 MB.");
  assert.equal(validarArchivoPdf({ name: "ok.PDF", size: 5 * 1024 * 1024 }), null);
  assert.equal(validarArchivoPdf({ name: "justo.pdf", size: 50 * 1024 * 1024 }), null);
});

test("urlConPagina: #page=N", () => {
  assert.equal(urlConPagina("blob:x", 12), "blob:x#page=12");
});

test("consulta recordada: solo del mismo usuario", () => {
  recordarConsulta("u1", { pregunta: "falla 21" });
  assert.deepEqual(consultaRecordada("u1"), { pregunta: "falla 21" });
  assert.equal(consultaRecordada("u2"), null);
  recordarConsulta("u2", { pregunta: "otra" });
  assert.equal(consultaRecordada("u1"), null);
  assert.deepEqual(consultaRecordada("u2"), { pregunta: "otra" });
  assert.equal(consultaRecordada(undefined), null);
  olvidarConsulta();
  assert.equal(consultaRecordada("u2"), null);
});

test("leerRespuesta: toma solo lo declarado y descarta citas con otra forma", () => {
  const r = leerRespuesta({
    respuesta: "F0021 es falla a tierra [1].",
    citas: [
      { fuente: 1, manualId: "m1", pagina: 214, fragmentoId: "f1", extra: 1 }, null, { fuente: "2", pagina: 3 },
      { fuente: 0, pagina: 1 }, { fuente: 2, pagina: 2.5 }, { fuente: 3, manualId: "m2", pagina: 7, fragmentoId: 9 },
    ],
    sinBase: false, descartada: null, fuentesLeidas: 4, modelo: "x", ms: 10,
  }, 5);
  assert.deepEqual(r, {
    texto: "F0021 es falla a tierra [1].",
    citas: [{ fuente: 1, manualId: "m1", pagina: 214, fragmentoId: "f1" }, { fuente: 3, manualId: "m2", pagina: 7, fragmentoId: null }],
    sinBase: false, fuentesLeidas: 4, enviadas: 5,
  });
});

test("leerRespuesta: sinBase o texto vacío es «sin base»; sin fuentesLeidas cuenta todas", () => {
  const descartada = leerRespuesta({ respuesta: "", citas: [], sinBase: true, descartada: "numero_ajeno", fuentesLeidas: 5 }, 5);
  assert.equal(descartada.sinBase, true);
  assert.equal("descartada" in descartada, false);
  assert.equal(leerRespuesta({ respuesta: "  ", citas: [], sinBase: false }, 3).sinBase, true);
  assert.equal(leerRespuesta({ respuesta: "ok [1]", citas: [] }, 3).fuentesLeidas, 3);
  assert.deepEqual(leerRespuesta(null, 2), { texto: "", citas: [], sinBase: true, fuentesLeidas: 2, enviadas: 2 });
});

test("fuenteDeCita: por fragmentoId si viene; si no, la posición n; un número que no está, -1", () => {
  const fuentes = [{ fragmentoId: "f1" }, { fragmentoId: "f2" }, { fragmentoId: "f3" }];
  assert.equal(fuenteDeCita(fuentes, { fuente: 1, fragmentoId: "f3", pagina: 5 }), 2);
  assert.equal(fuenteDeCita(fuentes, { fuente: 2, pagina: 5 }), 1);
  assert.equal(fuenteDeCita(fuentes, { fuente: 2, fragmentoId: "otro", pagina: 5 }), 1);
  assert.equal(fuenteDeCita(fuentes, { fuente: 7, pagina: 5 }), -1);
  assert.equal(fuenteDeCita(fuentes, null), -1);
  assert.equal(fuenteDeCita(null, { fuente: 1, pagina: 10 }), -1);
});

test("inicioExtracto: la línea anterior a la del primer código resaltado; 0 si está al principio o no hay", () => {
  const texto = "uno\ndos\ntres\ncuatro F0021 x\ncinco";
  assert.equal(inicioExtracto(texto, ["F0021"]), texto.indexOf("tres"));
  assert.equal(inicioExtracto("uno\ndos F21\ntres", ["F21"]), 0);
  assert.equal(inicioExtracto(texto, []), 0);
  assert.equal(inicioExtracto(texto, ["NOESTA"]), 0);
  assert.equal(inicioExtracto("", ["F21"]), 0);
  // Igual que segmentosResaltados: sin distinguir mayúsculas y caracteres de regex literales.
  assert.equal(inicioExtracto("a\nb\nc\nd f0021", ["F0021"]), "a\nb\n".length);
  assert.equal(inicioExtracto("a\nb\nc\nd (x)", ["(x)"]), "a\nb\n".length);
});

test("respuestaPendiente: con la respuesta encendida, fuentes y sin respuesta ni error", () => {
  const fuentes = [{ fragmentoId: "f1" }];
  assert.equal(respuestaPendiente({ respuestaRedactada: true, fuentes, respuesta: null, errorRespuesta: "" }), true);
  assert.equal(respuestaPendiente({ respuestaRedactada: false, fuentes, respuesta: null, errorRespuesta: "" }), false);
  assert.equal(respuestaPendiente({ respuestaRedactada: true, fuentes: [], respuesta: null, errorRespuesta: "" }), false);
  assert.equal(respuestaPendiente({ respuestaRedactada: true, fuentes, respuesta: { texto: "x" }, errorRespuesta: "" }), false);
  assert.equal(respuestaPendiente({ respuestaRedactada: true, fuentes, respuesta: null, errorRespuesta: "ocupada" }), false);
  assert.equal(respuestaPendiente(null), false);
});

test("tituloSugerido: nombre de archivo con forma de código + marca y modelo → «{tipo} {marca} {modelo}»", () => {
  const base = { nombreArchivo: "520-um001_-es-e.pdf", marca: "Allen-Bradley", modelo: "PowerFlex 520" };
  assert.equal(tituloSugerido({ ...base, tipoDocumento: "manual" }), "Manual Allen-Bradley PowerFlex 520");
  assert.equal(tituloSugerido({ ...base, tipoDocumento: "ficha_tecnica" }), "Ficha técnica Allen-Bradley PowerFlex 520");
  assert.equal(tituloSugerido({ ...base, tipoDocumento: "lista_parametros" }), "Lista de parámetros Allen-Bradley PowerFlex 520");
  assert.equal(tituloSugerido({ ...base, tipoDocumento: "otro" }), "Documento Allen-Bradley PowerFlex 520");
  assert.equal(tituloSugerido({ ...base, tipoDocumento: undefined }), "Manual Allen-Bradley PowerFlex 520");
  assert.equal(
    tituloSugerido({ nombreArchivo: "420_OPI_21743802_sp_0705.pdf", marca: " Siemens ", modelo: " MICROMASTER 420 ", tipoDocumento: "manual" }),
    "Manual Siemens MICROMASTER 420",
  );
});

test("tituloSugerido: sin marca o sin modelo, o con un nombre que se lee, queda el nombre del archivo", () => {
  assert.equal(tituloSugerido({ nombreArchivo: "520-um001_-es-e.pdf", marca: "Allen-Bradley", modelo: "  ", tipoDocumento: "manual" }), "520-um001_-es-e");
  assert.equal(tituloSugerido({ nombreArchivo: "520-um001_-es-e.pdf", marca: "", modelo: "PowerFlex 520", tipoDocumento: "manual" }), "520-um001_-es-e");
  assert.equal(
    tituloSugerido({ nombreArchivo: "Siemens-Micromaster-440-Manual.pdf", marca: "Siemens", modelo: "MICROMASTER 440", tipoDocumento: "manual" }),
    "Siemens-Micromaster-440-Manual",
  );
  assert.equal(
    tituloSugerido({ nombreArchivo: "Guía de instalación rápida.pdf", marca: "Siemens", modelo: "G120", tipoDocumento: "manual" }),
    "Guía de instalación rápida",
  );
  assert.equal(tituloSugerido({ nombreArchivo: undefined, marca: "Siemens", modelo: "G120", tipoDocumento: "manual" }), "");
  assert.equal(tituloSugerido({}), "");
});

test("tituloSugerido: el título propuesto no pasa de 200 caracteres", () => {
  const largo = "M".repeat(100);
  assert.equal(tituloSugerido({ nombreArchivo: "x1.pdf", marca: largo, modelo: largo, tipoDocumento: "manual" }).length, 200);
});

test("sugerenciasEquipo: marcas y modelos de toda la biblioteca (cualquier estado), sin repetir por tildes ni mayúsculas", () => {
  const lista = [
    ...BIBLIOTECA,
    { _id: "7", marca: "SIEMENS", modelo: "mm440", estado: "listo" },
    { _id: "8", marca: "Siémens", modelo: "G120", estado: "procesando" },
  ];
  assert.deepEqual(sugerenciasEquipo(lista, "").marcas, ["Allen-Bradley", "Siemens", "Yota", "Zeta"]);
  assert.deepEqual(sugerenciasEquipo(lista, "siemens").modelos, ["G120", "MM440", "S7-1200"]);
  assert.deepEqual(sugerenciasEquipo(lista, "").modelos, ["520", "G120", "MM440", "S7-1200", "Y1", "Z1"]);
  assert.deepEqual(sugerenciasEquipo(lista, "Marca nueva").modelos, []);
  assert.deepEqual(sugerenciasEquipo(undefined, ""), { marcas: [], modelos: [] });
});

test("firmaProceso: vacía si nada está en proceso; cambia cuando avanza el progreso", () => {
  assert.equal(firmaProceso([{ _id: "1", estado: "listo", progreso: null }, { _id: "2", estado: "error", progreso: null }]), "");
  assert.equal(firmaProceso(undefined), "");
  const a = firmaProceso([{ _id: "1", estado: "procesando", progreso: null }, { _id: "2", estado: "listo", progreso: null }]);
  const b = firmaProceso([{ _id: "1", estado: "procesando", progreso: { fase: "extrayendo", hechos: 0, total: 212 } }]);
  const c = firmaProceso([{ _id: "1", estado: "procesando", progreso: { fase: "vectorizando", hechos: 16, total: 304 } }]);
  const d = firmaProceso([{ _id: "1", estado: "listo", progreso: { fase: "vectorizando", hechos: 16, total: 304 } }]);
  assert.ok(a && b && c && d);
  assert.equal(new Set([a, b, c, d]).size, 4);
  assert.equal(firmaProceso([{ _id: "1", estado: "listo", progreso: { fase: "vectorizando", hechos: 16, total: 304 } }]), d);
});

// --- Revisión final de la fase 5 ---

test("avisoEquipo: avisa si falta la marca, el modelo o los dos; con los dos, nada", () => {
  assert.equal(avisoEquipo("", " "), "Sin marca ni modelo, el documento será más difícil de encontrar.");
  assert.equal(avisoEquipo("Siemens", ""), "Sin modelo, el documento será más difícil de encontrar.");
  assert.equal(avisoEquipo("  ", "MICROMASTER 420"), "Sin marca, el documento será más difícil de encontrar.");
  assert.equal(avisoEquipo("Siemens", "MICROMASTER 420"), null);
});

test("equiposDe: solo { marca, modelo } de texto, hasta 5; cualquier otra forma da []", () => {
  assert.deepEqual(equiposDe([{ marca: "Siemens", modelo: "MICROMASTER 420", _id: "x" }, { marca: 5 }, null, "x"]), [{ marca: "Siemens", modelo: "MICROMASTER 420" }]);
  assert.deepEqual(equiposDe(Array.from({ length: 7 }, (_, i) => ({ marca: "M", modelo: `X${i}` }))).length, 5);
  for (const malo of [undefined, null, "x", {}, 3]) assert.deepEqual(equiposDe(malo), []);
});

function diferido() {
  let resolver;
  const promesa = new Promise((r) => { resolver = r; });
  return { promesa, resolver };
}
const vuelta = () => new Promise((r) => setImmediate(r));

test("crearPedidoUnico: la misma base comparte la petición; otra base espera a la que está en vuelo antes de pedir", async () => {
  const llamadas = [];
  const pendientes = [];
  const pedirUna = crearPedidoUnico((base) => {
    llamadas.push(base.n);
    const d = diferido();
    pendientes.push(d);
    return d.promesa;
  });
  const b1 = { n: 1 };
  const b2 = { n: 2 };
  const p1 = pedirUna(b1);
  assert.equal(pedirUna(b1), p1);
  const p2 = pedirUna(b2);
  await vuelta();
  assert.deepEqual(llamadas, [1]);
  pendientes[0].resolver("r1");
  assert.equal(await p1, "r1");
  await vuelta();
  assert.deepEqual(llamadas, [1, 2]);
  pendientes[1].resolver("r2");
  assert.equal(await p2, "r2");
});

test("crearPedidoUnico: si mientras espera llega otra búsqueda, la intermedia no pide (devuelve null)", async () => {
  const llamadas = [];
  const pendientes = [];
  const pedirUna = crearPedidoUnico((base) => {
    llamadas.push(base.n);
    const d = diferido();
    pendientes.push(d);
    return d.promesa;
  });
  const p1 = pedirUna({ n: 1 });
  const p2 = pedirUna({ n: 2 });
  const p3 = pedirUna({ n: 3 });
  pendientes[0].resolver("r1");
  await p1;
  assert.equal(await p2, null);
  await vuelta();
  assert.deepEqual(llamadas, [1, 3]);
  pendientes[1].resolver("r3");
  assert.equal(await p3, "r3");
});

test("mostrarLineaEquipo: con equipo detectado, salvo que marca y modelo ya estén filtrados", () => {
  const equipo = [{ marca: "Siemens", modelo: "MICROMASTER 420" }];
  assert.equal(mostrarLineaEquipo(equipo, { marca: "", modelo: "" }), true);
  assert.equal(mostrarLineaEquipo(equipo, { marca: "Siemens", modelo: "" }), true);
  assert.equal(mostrarLineaEquipo(equipo, { marca: "Siemens", modelo: "MICROMASTER 420" }), false);
  assert.equal(mostrarLineaEquipo([], { marca: "", modelo: "" }), false);
  assert.equal(mostrarLineaEquipo(null, null), false);
});
