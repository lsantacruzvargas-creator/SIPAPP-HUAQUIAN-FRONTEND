import { test } from "node:test";
import assert from "node:assert/strict";
import { crearAbridorPdf } from "./abridorPdf.js";

// `fetchArchivo` queda en espera hasta que el test lo resuelva; rechaza si la señal se aborta (como fetch).
function armar(opciones = {}) {
  const pedidos = [];
  const urlsCreadas = [];
  const urlsRevocadas = [];
  const ventanas = [];
  const abridor = crearAbridorPdf({
    fetchArchivo: (manualId, signal) =>
      new Promise((resolver, rechazar) => {
        const pedido = { manualId, signal, resolver, rechazar };
        pedidos.push(pedido);
        signal.addEventListener("abort", () => rechazar(signal.reason));
      }),
    mensajeError: async (res, porDefecto) => res.mensaje || porDefecto,
    crearUrl: () => {
      const url = `blob:${urlsCreadas.length + 1}`;
      urlsCreadas.push(url);
      return url;
    },
    revocarUrl: (url) => urlsRevocadas.push(url),
    abrirVentana: () => {
      if (opciones.bloqueada) return null;
      const ventana = { opener: "app", closed: false, location: { href: "" }, close() { this.closed = true; } };
      ventanas.push(ventana);
      return ventana;
    },
    ...(opciones.tiempoMs ? { tiempoMs: opciones.tiempoMs } : {}),
  });
  const responder = (pedido, respuesta = { ok: true, status: 200, blob: async () => ({}) }) => pedido.resolver(respuesta);
  const tick = () => new Promise((r) => setImmediate(r));
  return { ...abridor, pedidos, urlsCreadas, urlsRevocadas, ventanas, responder, tick };
}

async function abrirYDescargar(t, id, pagina) {
  const abierta = t.abrirPdfEnPagina(id, pagina);
  await t.tick();
  t.responder(t.pedidos.at(-1));
  return abierta;
}

test("abre la ventana en el clic, sin opener, y la dirige al PDF en su página", async () => {
  const t = armar();
  const abierta = t.abrirPdfEnPagina("m1", 4);
  assert.equal(t.ventanas.length, 1);
  assert.equal(t.ventanas[0].opener, null);
  await t.tick();
  t.responder(t.pedidos[0]);
  assert.equal(await abierta, null);
  assert.equal(t.ventanas[0].location.href, "blob:1#page=4");
  assert.equal(t.ventanas[0].closed, false);
});

test("reutilización: el mismo manual no vuelve a descargar y usa la misma URL en otra página", async () => {
  const t = armar();
  await abrirYDescargar(t, "m1", 4);
  assert.equal(await t.abrirPdfEnPagina("m1", 9), null);
  assert.equal(t.pedidos.length, 1);
  assert.equal(t.urlsCreadas.length, 1);
  assert.equal(t.ventanas[1].opener, null);
  assert.equal(t.ventanas[1].location.href, "blob:1#page=9");
});

test("límite de 3: al abrir el cuarto se revoca el más antiguo; reabrirlo descarga otra vez", async () => {
  const t = armar();
  for (const id of ["a", "b", "c"]) await abrirYDescargar(t, id, 1);
  assert.deepEqual(t.urlsRevocadas, []);
  await abrirYDescargar(t, "d", 1);
  assert.deepEqual(t.urlsRevocadas, ["blob:1"]);
  await abrirYDescargar(t, "a", 1);
  assert.equal(t.pedidos.length, 5);
  assert.deepEqual(t.urlsRevocadas, ["blob:1", "blob:2"]);
});

test("límite de 3: reabrir un manual lo hace el más reciente y no el más antiguo", async () => {
  const t = armar();
  for (const id of ["a", "b", "c"]) await abrirYDescargar(t, id, 1);
  await t.abrirPdfEnPagina("a", 2);
  await abrirYDescargar(t, "d", 1);
  assert.deepEqual(t.urlsRevocadas, ["blob:2"]);
});

test("doble llamada concurrente al mismo manual: una descarga, una URL, las dos ventanas en ella", async () => {
  const t = armar();
  const primera = t.abrirPdfEnPagina("m1", 3);
  const segunda = t.abrirPdfEnPagina("m1", 5);
  await t.tick();
  assert.equal(t.pedidos.length, 1);
  t.responder(t.pedidos[0]);
  assert.equal(await primera, null);
  assert.equal(await segunda, null);
  assert.equal(t.urlsCreadas.length, 1);
  assert.equal(t.ventanas[0].location.href, "blob:1#page=3");
  assert.equal(t.ventanas[1].location.href, "blob:1#page=5");
  t.liberarPdfs();
  assert.deepEqual(t.urlsRevocadas, ["blob:1"]);
});

test("cambio de sesión durante la descarga: sin URL guardada, ventana cerrada y aviso de sesión", async () => {
  const t = armar();
  const abierta = t.abrirPdfEnPagina("m1", 4);
  await t.tick();
  t.liberarPdfs();
  assert.equal(t.pedidos[0].signal.aborted, true);
  assert.equal(await abierta, "La sesión cambió. Vuelve a abrir el manual.");
  assert.equal(t.ventanas[0].closed, true);
  assert.deepEqual(t.urlsCreadas, []);
  assert.deepEqual(t.urlsRevocadas, []);
});

test("cambio de sesión cuando los bytes ya llegaron (la señal no alcanzó): no crea la URL", async () => {
  const t = armar();
  const abierta = t.abrirPdfEnPagina("m1", 4);
  await t.tick();
  const pedido = t.pedidos[0];
  let soltar;
  const bytes = new Promise((r) => { soltar = r; });
  pedido.resolver({ ok: true, status: 200, blob: () => bytes });
  await t.tick();
  t.liberarPdfs();
  soltar({});
  assert.equal(await abierta, "La sesión cambió. Vuelve a abrir el manual.");
  assert.equal(t.ventanas[0].closed, true);
  assert.deepEqual(t.urlsCreadas, []);
});

test("tras cambiar de sesión, el mismo manual se descarga de nuevo para la sesión nueva", async () => {
  const t = armar();
  const vieja = t.abrirPdfEnPagina("m1", 1);
  await t.tick();
  t.liberarPdfs();
  await vieja;
  await abrirYDescargar(t, "m1", 2);
  assert.equal(t.pedidos.length, 2);
  assert.equal(t.ventanas[1].location.href, "blob:1#page=2");
});

test("fallo del servidor: ventana cerrada y el mensaje del backend; nada queda guardado", async () => {
  const t = armar();
  const abierta = t.abrirPdfEnPagina("m1", 4);
  await t.tick();
  t.responder(t.pedidos[0], { ok: false, status: 404, mensaje: "Documento no encontrado." });
  assert.equal(await abierta, "Documento no encontrado.");
  assert.equal(t.ventanas[0].closed, true);
  assert.deepEqual(t.urlsCreadas, []);
  await abrirYDescargar(t, "m1", 4);
  assert.equal(t.pedidos.length, 2);
});

test("401: sesión vencida; sin mensaje del backend: texto por defecto", async () => {
  const t = armar();
  const a = t.abrirPdfEnPagina("m1", 1);
  await t.tick();
  t.responder(t.pedidos[0], { ok: false, status: 401, mensaje: "Token inválido o expirado" });
  assert.equal(await a, "Tu sesión venció. Vuelve a iniciar sesión.");
  const b = t.abrirPdfEnPagina("m1", 1);
  await t.tick();
  t.responder(t.pedidos[1], { ok: false, status: 500 });
  assert.equal(await b, "No se pudo abrir el PDF.");
  assert.equal(t.ventanas.every((v) => v.closed), true);
});

test("fallo de red y tiempo agotado: ventana cerrada y su mensaje", async () => {
  const t = armar({ tiempoMs: 5 });
  const lenta = t.abrirPdfEnPagina("m1", 1);
  assert.equal(await lenta, "El PDF tardó demasiado en descargarse. Intenta de nuevo.");
  assert.equal(t.ventanas[0].closed, true);

  const caida = t.abrirPdfEnPagina("m2", 1);
  await t.tick();
  t.pedidos[1].rechazar(new TypeError("Failed to fetch"));
  assert.equal(await caida, "No se pudo descargar el PDF. Revisa tu conexión.");
  assert.equal(t.ventanas[1].closed, true);
});

test("ventana bloqueada: aviso y ninguna descarga", async () => {
  const t = armar({ bloqueada: true });
  assert.match(await t.abrirPdfEnPagina("m1", 1), /bloque/);
  assert.equal(t.pedidos.length, 0);
});

test("liberarPdfs: revoca todas las URL guardadas y aborta las descargas en curso", async () => {
  const t = armar();
  await abrirYDescargar(t, "a", 1);
  await abrirYDescargar(t, "b", 1);
  const enCurso = t.abrirPdfEnPagina("c", 1);
  await t.tick();
  t.liberarPdfs();
  assert.deepEqual(t.urlsRevocadas.sort(), ["blob:1", "blob:2"]);
  assert.equal(t.pedidos[2].signal.aborted, true);
  await enCurso;
  await abrirYDescargar(t, "a", 1);
  assert.equal(t.pedidos.length, 4);
});
