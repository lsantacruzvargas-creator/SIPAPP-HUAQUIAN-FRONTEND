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
} from "./manuales.js";

test("puedeUsarManuales: los cinco roles del backend sí, el resto no", () => {
  assert.deepEqual(ROLES_MANUALES, ["admin", "planner", "tecnico", "tecnico_prueba", "tecnico_intervencion"]);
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
