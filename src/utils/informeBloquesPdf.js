import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { fetchUpload } from "./fetchAuth";
import { formatearFecha } from "./fecha";
import { tipoInformePorValor } from "./informesTecnicos";
import { esFotoInforme } from "./informeBloques";

// PDF de los informes por bloques (ver informeBloques.js): recorre
// `informe.bloques` tal como quedó guardado — etiquetas editadas incluidas —
// y dibuja cada bloque no quitado con la misma rejilla de 12 columnas que
// BloquesInforme.jsx usa en pantalla.

const PAGE_W = 210, PAGE_H = 297, M = 12, ABAJO = 14;
const ANCHO = PAGE_W - 2 * M;
const HUECO = 3;
const AZUL = [0, 32, 96];
const LINEA = [110, 110, 110];
const FILA = 6;
const ALTO_BARRA = 6;
const ANCHO_LOGO = 100;
const ENCABEZADO = "/assets/logos/factura_header.png";

// Helvetica estándar de jsPDF no trae la letra omega: saldría un símbolo roto.
const txt = (v) => String(v ?? "").replace(/Ω/g, "ohm");
const conUnidad = (c) => txt([c.v, c.u].filter((x) => String(x ?? "").trim()).join(" "));
const COLOR_ESTADO = { OK: [22, 130, 60], NOK: [200, 30, 30] };

function cargarImagen(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Reducida a 1000 px: una foto de celular entera pesaría varios MB por página.
// Recortada al centro en 4:3, como el recuadro del formulario, salvo `completa`
// (recuadros que toman el alto de su fila), que conserva su proporción.
const FOTO_W = 1000, FOTO_H = 750;
async function cargarFoto(ruta, completa) {
  try {
    const res = await fetchUpload(ruta);
    if (!res.ok) return null;
    const bitmap = await createImageBitmap(await res.blob());
    const canvas = document.createElement("canvas");
    const escala = completa
      ? Math.min(1, FOTO_W / Math.max(bitmap.width, bitmap.height))
      : Math.max(FOTO_W / bitmap.width, FOTO_H / bitmap.height);
    const w = bitmap.width * escala, h = bitmap.height * escala;
    canvas.width = completa ? Math.round(w) : FOTO_W;
    canvas.height = completa ? Math.round(h) : FOTO_H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    bitmap.close();
    return { data: canvas.toDataURL("image/jpeg", 0.82), w: canvas.width, h: canvas.height };
  } catch {
    return null;
  }
}

const ESTILOS = {
  font: "helvetica", fontSize: 8, cellPadding: 1.3, lineColor: LINEA, lineWidth: 0.2,
  textColor: 20, valign: "middle", overflow: "linebreak",
};
const ETIQUETA = { fillColor: AZUL, textColor: 255, fontStyle: "bold", fontSize: 7.5 };
const CABECERA = { ...ETIQUETA, halign: "center" };

// +3: margen para un rótulo de dos líneas.
const altoFotos = (parte, w) => (w / parte.slots.length - 4) * 0.75 + 4 + ALTO_BARRA + 3;
const ALTO_IMAGEN = 42;

function altoEstimado(parte, w) {
  const titulo = parte.titulo ? ALTO_BARRA : 0;
  if (parte.tipo === "pares") return titulo + parte.filas.length * FILA;
  if (parte.tipo === "tabla") return titulo + ((parte.heads?.length ? (parte.sobre ? 2 : 1) : 0) + parte.filas.length) * FILA;
  if (parte.tipo === "fotos") return titulo + altoFotos(parte, w);
  if (parte.tipo === "texto") return ALTO_BARRA + 14;
  if (parte.tipo === "imagen") return ALTO_IMAGEN;
  return 0;
}

// Agrupa las partes de un bloque en filas de la rejilla de 12 columnas.
function filasDeRejilla(partes) {
  const filas = [];
  let actual = [], usado = 0;
  for (const parte of partes) {
    const span = parte.span || 12;
    if (usado + span > 12 && actual.length) { filas.push(actual); actual = []; usado = 0; }
    actual.push({ parte, span, desde: usado });
    usado += span;
  }
  if (actual.length) filas.push(actual);
  return filas;
}

// Un recuadro de fotos que comparte fila con otras partes (protocolos de
// prueba) toma el alto de esa fila y muestra la foto entera, sin recortar.
const llenaFila = (c, fila) => c.parte.tipo === "fotos" && fila.length > 1;

const celdaCuerpo = (c, izquierda, j) => {
  if (c.t === "n") return { content: txt(c.v), styles: { halign: "center" } };
  // Una etiqueta azul fuera de la primera columna es un encabezado intermedio (SALIDA | DC- | DC+).
  if (c.t === "e") return { content: txt(c.v), styles: c.o ? (j > 0 ? CABECERA : ETIQUETA) : {} };
  return {
    content: conUnidad(c),
    styles: { halign: izquierda ? "left" : "center", ...(COLOR_ESTADO[c.v] && { textColor: COLOR_ESTADO[c.v], fontStyle: "bold" }) },
  };
};

// `anterior`: documento al que se agrega este informe, empezando en hoja nueva
// (varios informes en un solo PDF). Sin él se crea un documento propio.
export async function generarInformeBloquesPdf(informe, ot, { foto = cargarFoto, estatica = cargarImagen, anterior } = {}) {
  const bloques = (informe.bloques || []).filter((b) => !b.oculto);
  const rutasFotos = new Set();
  const rutasCompletas = new Set();
  const rutasFijas = new Set([ENCABEZADO]);
  for (const b of bloques) for (const p of b.partes) {
    if (p.tipo === "fotos") p.slots.forEach((s) => esFotoInforme(s.img) && (p.span < 12 ? rutasCompletas : rutasFotos).add(s.img));
    if (p.tipo === "imagen" && p.src) rutasFijas.add(p.src);
  }
  const cargar = async (rutas, fn) => new Map(await Promise.all([...rutas].map(async (r) => [r, await fn(r)])));
  const [fotos, completas, fijas] = await Promise.all([
    cargar(rutasFotos, (r) => foto(r, false)), cargar(rutasCompletas, (r) => foto(r, true)), cargar(rutasFijas, estatica),
  ]);

  const doc = anterior || new jsPDF({ unit: "mm", format: "a4", compress: true });
  if (anterior) doc.addPage();
  const primera = doc.getNumberOfPages();
  const pagina = () => doc.getCurrentPageInfo().pageNumber;
  const tabla = (x, w, y, opciones) => {
    autoTable(doc, {
      theme: "grid", styles: ESTILOS, headStyles: CABECERA,
      startY: y, margin: { left: x, right: PAGE_W - x - w, top: M, bottom: ABAJO },
      rowPageBreak: "avoid", ...opciones,
    });
    return doc.lastAutoTable.finalY;
  };
  const INTERLINEA = 3.1;
  const lineasDe = (texto, w, tam = 7.5) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(tam);
    return doc.splitTextToSize(txt(texto), w - 2);
  };
  const altoBarra = (texto, w) => Math.max(ALTO_BARRA, lineasDe(texto, w).length * INTERLINEA + 2);
  const barra = (texto, x, y, w, color = AZUL, tam = 7.5, alto = ALTO_BARRA) => {
    doc.setFillColor(...color);
    doc.setDrawColor(...LINEA);
    doc.setLineWidth(0.2);
    doc.rect(x, y, w, alto, "FD");
    const lineas = lineasDe(texto, w, tam);
    doc.setTextColor(255);
    lineas.forEach((l, i) => doc.text(l, x + w / 2, y + alto / 2 + (i - (lineas.length - 1) / 2) * INTERLINEA, { align: "center", baseline: "middle" }));
  };

  const dibujar = {
    pares: (p, x, w, y) => tabla(x, w, y, {
      head: p.titulo ? [[{ content: txt(p.titulo), colSpan: 2 }]] : [],
      body: p.filas.map((f) => [
        { content: txt(f.l), styles: ETIQUETA },
        { content: conUnidad(f), styles: COLOR_ESTADO[f.v] ? { textColor: COLOR_ESTADO[f.v], fontStyle: "bold" } : {} },
      ]),
      columnStyles: { 0: { cellWidth: w * 0.44 } },
    }),
    tabla: (p, x, w, y) => {
      const n = p.anchos.length;
      const heads = (p.heads || []).map(txt);
      let head = [];
      if (heads.length && p.sobre) {
        head = [
          [...heads.slice(0, p.sobre.desde).map((h) => ({ content: h, rowSpan: 2 })), { content: txt(p.sobre.texto), colSpan: p.sobre.span }],
          heads.slice(p.sobre.desde, p.sobre.desde + p.sobre.span),
        ];
      } else if (heads.length) {
        head = [heads];
      }
      if (p.titulo) head.unshift([{ content: txt(p.titulo), colSpan: n }]);
      // Los anchos del formulario están en px de pantalla; 0.2 mm por px da la misma proporción en A4.
      const columnStyles = Object.fromEntries(p.anchos.map((a, j) => [j, a ? { cellWidth: a * 0.2 } : {}]));
      return tabla(x, w, y, { head, body: p.filas.map((f) => f.map((c, j) => celdaCuerpo(c, p.libre, j))), columnStyles });
    },
    // Un bloque que es solo su texto (Observaciones, Conclusiones…) ya lleva
    // ese nombre en la barra del bloque: no se repite como etiqueta.
    texto: (p, x, w, y, bloque) => tabla(x, w, y, {
      head: txt(p.l).trim() === txt(bloque.titulo).trim() ? [] : [[txt(p.l)]],
      body: [[txt(p.v)]],
      bodyStyles: { minCellHeight: 14, valign: "top" },
    }),
    fotos: (p, x, w, y, bloque, alto) => {
      const hasta = y + alto;
      if (p.titulo) { barra(p.titulo, x, y, w); y += ALTO_BARRA; }
      const ancho = w / p.slots.length;
      // Un rótulo largo ("Cambio de ventilador o limpieza de…") ocupa dos líneas.
      const altoRotulo = Math.max(...p.slots.map((s) => altoBarra(s.l, ancho)));
      const altoFoto = alto ? hasta - y - 4 - altoRotulo : (ancho - 4) * 0.75;
      p.slots.forEach((s, i) => {
        const sx = x + i * ancho;
        doc.setDrawColor(...LINEA);
        doc.setLineWidth(0.2);
        doc.rect(sx, y, ancho, altoFoto + 4);
        const f = s.img && (p.span < 12 ? completas : fotos).get(s.img);
        if (f) {
          const escala = Math.min((ancho - 4) / f.w, altoFoto / f.h);
          const fw = f.w * escala, fh = f.h * escala;
          doc.addImage(f.data, "JPEG", sx + (ancho - fw) / 2, y + 2 + (altoFoto - fh) / 2, fw, fh);
        }
        barra(s.l, sx, y + altoFoto + 4, ancho, AZUL, 7.5, altoRotulo);
      });
      return y + altoFoto + 4 + altoRotulo;
    },
    imagen: (p, x, w, y) => {
      const img = fijas.get(p.src);
      if (img) {
        const escala = Math.min(w / img.naturalWidth, ALTO_IMAGEN / img.naturalHeight);
        const iw = img.naturalWidth * escala, ih = img.naturalHeight * escala;
        doc.addImage(img, "PNG", x + (w - iw) / 2, y + (ALTO_IMAGEN - ih) / 2, iw, ih);
      }
      return y + ALTO_IMAGEN;
    },
  };

  let y = M;
  const encabezado = fijas.get(ENCABEZADO);
  const altoLogo = encabezado ? (encabezado.naturalHeight / encabezado.naturalWidth) * ANCHO_LOGO : 0;
  if (encabezado) doc.addImage(encabezado, "PNG", M, y, ANCHO_LOGO, altoLogo);
  const placaW = ANCHO - ANCHO_LOGO - 8, placaX = PAGE_W - M - placaW;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  const numeroOT = ot?.numeroOT || ot?.codigo;
  const lineas = ["INFORME DE SERVICIO", ...(numeroOT ? [`OT: ${txt(numeroOT)}`] : [])];
  const placaH = lineas.length * 6 + 8;
  doc.setDrawColor(0);
  doc.setTextColor(0);
  doc.setLineWidth(0.25);
  doc.roundedRect(placaX, y + 1, placaW, placaH, 4, 4);
  lineas.forEach((t, i) => doc.text(t, placaX + placaW / 2, y + 9 + i * 6, { align: "center" }));
  y += Math.max(altoLogo, placaH + 1) + 3;
  const cabe = (alto) => y + alto <= PAGE_H - ABAJO || alto > PAGE_H - M - ABAJO;
  const saltar = () => { doc.addPage(); y = M; };

  for (const bloque of bloques) {
    const filas = filasDeRejilla(bloque.partes);
    const anchoDe = (c) => (c.span / 12) * (ANCHO + HUECO) - HUECO;
    const altoFila = (fila) => Math.max(...fila.map((c) => altoEstimado(c.parte, anchoDe(c))));
    // Si el bloque entero cabe en una página, no se parte; si es más alto
    // que una página, basta con que entre su primera fila.
    const altoBloque = ALTO_BARRA + 1 + filas.reduce((s, f) => s + altoFila(f) + 2, 0);
    const entero = altoBloque <= PAGE_H - M - ABAJO;
    if (!cabe(entero ? altoBloque : ALTO_BARRA + 1 + (filas[0] ? altoFila(filas[0]) : 0))) saltar();
    barra(bloque.titulo, M, y, ANCHO, [0, 0, 0], 8.5);
    y += ALTO_BARRA + 1;

    filas.forEach((fila, i) => {
      if (i > 0 && !cabe(altoFila(fila))) saltar();
      const inicio = pagina();
      let fin = { pagina: inicio, y };
      const pintar = (c, alto) => {
        doc.setPage(inicio);
        const yFinal = dibujar[c.parte.tipo]?.(c.parte, M + (c.desde / 12) * (ANCHO + HUECO), anchoDe(c), y, bloque, alto) ?? y;
        const p = pagina();
        if (p > fin.pagina || (p === fin.pagina && yFinal > fin.y)) fin = { pagina: p, y: yFinal };
      };
      fila.filter((c) => !llenaFila(c, fila)).forEach((c) => pintar(c));
      // Alto real de lo ya dibujado en la fila, sin bajar del 4:3 (protocolos
      // de pocas filas); si la fila saltó de página, queda el 4:3.
      const altoReal = fin.pagina === inicio ? fin.y - y : 0;
      fila.filter((c) => llenaFila(c, fila)).forEach((c) => pintar(c, Math.max(altoReal, altoEstimado(c.parte, anchoDe(c)))));
      doc.setPage(fin.pagina);
      y = fin.y + 2;
    });
    y += 3;
  }

  if (!cabe(2 * FILA)) saltar();
  tabla(M, ANCHO, y, {
    head: [["HECHO POR", "V.B.", "FECHA"]],
    body: [[txt(informe.hechoPor), txt(informe.vB), informe.fecha ? formatearFecha(informe.fecha) : ""]],
    bodyStyles: { halign: "center" },
  });

  const total = doc.getNumberOfPages() - primera + 1;
  const pie = [informe.codigo, ot?.numeroOT || ot?.codigo].filter(Boolean).join(" · ");
  for (let p = 1; p <= total; p++) {
    doc.setPage(primera + p - 1);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(110);
    doc.text(txt(pie), M, PAGE_H - 7);
    doc.text(`Página ${p} de ${total}`, PAGE_W - M, PAGE_H - 7, { align: "right" });
  }
  return doc;
}

export async function exportarInformeBloquesPdf(informe, ot) {
  const doc = await generarInformeBloquesPdf(informe, ot);
  const tipo = tipoInformePorValor(informe.tipo)?.label || "Informe";
  const nombre = [informe.codigo, ot?.numeroOT || ot?.codigo, tipo].filter(Boolean).join(" - ");
  doc.save(nombre.replace(/[\\/:*?"<>|]/g, "-").trim() + ".pdf");
}

// Varios informes (los de las sub-OTs de una OT padre) en un solo archivo:
// uno tras otro, cada uno en hoja nueva con su cabecera y su número de OT.
export async function exportarInformesBloquesPdfCombinado(items, nombre) {
  let doc;
  for (const { informe, ot } of items) doc = await generarInformeBloquesPdf(informe, ot, { anterior: doc });
  doc.save(`Informes - ${nombre}`.replace(/[\\/:*?"<>|]/g, "-").trim() + ".pdf");
}
