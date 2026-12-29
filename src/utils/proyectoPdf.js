import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { nombreEmpresa } from "./activos";
import { esImagen } from "./archivos";
import { formatearFecha } from "./fecha";
import { fechaYMD } from "./mantenimiento";
import { bajarArchivo, CLASES, ETAPAS, PRUEBAS, pruebasDe, RESULTADO_PRUEBA, RESULTADOS, TIPOS } from "./proyectos";

// Acta de una prueba e informe de cierre de un proyecto. Los lee el cliente: aquí no entran montos, notas ni motivos.
const PAGE_W = 210, PAGE_H = 297, M = 14, ABAJO = 16;
const ANCHO = PAGE_W - 2 * M;
const AZUL = [0, 32, 96];
const LINEA = [150, 150, 150];
const COLOR = { Conforme: [22, 130, 60], "No conforme": [200, 30, 30], "Con observaciones": [170, 90, 0] };
const ENCABEZADO = "/assets/logos/factura_header.png";

// Helvetica de jsPDF solo trae Latin-1: lo que no existe ahí saldría como un símbolo roto.
const EQUIVALE = { "Ω": "ohm", "≥": ">=", "≤": "<=", "“": '"', "”": '"', "‘": "'", "’": "'", "–": "-", "—": "-", "…": "...", "•": "-", "→": "->", "\u00a0": " " };
const txt = (v) => String(v ?? "").normalize("NFC").replace(/[^\n\x20-\x7e\xa1-\xff]/g, (c) => EQUIVALE[c] ?? "");

const cargarImagen = (url) => new Promise((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = url;
});
// Reducida: una foto de celular entera pesaría varios MB por página.
async function cargarFoto(blob) {
  const bitmap = await createImageBitmap(blob);
  const escala = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(bitmap.width * escala), height: Math.round(bitmap.height * escala) });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { data: canvas.toDataURL("image/jpeg", 0.82), w: canvas.width, h: canvas.height };
}

async function empezar(titulo, codigo) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const logo = await cargarImagen(ENCABEZADO);
  const alto = logo ? (logo.naturalHeight / logo.naturalWidth) * 95 : 0;
  if (logo) doc.addImage(logo, "PNG", M, M, 95, alto);
  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(0);
  const x = M + 95 + 6, w = ANCHO - 101;
  const lineas = [...doc.splitTextToSize(txt(titulo), w - 6), txt(codigo)];
  const caja = lineas.length * 6 + 6;
  doc.setDrawColor(0).setLineWidth(0.25).roundedRect(x, M, w, caja, 3, 3);
  lineas.forEach((l, i) => doc.text(l, x + w / 2, M + 7.5 + i * 6, { align: "center" }));
  const estado = { y: M + Math.max(alto, caja) + 6 };
  const espacio = (n) => { if (estado.y + n > PAGE_H - ABAJO) { doc.addPage(); estado.y = M; } };
  return {
    doc, estado, espacio,
    seccion(nombre) {
      espacio(24);
      doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...AZUL);
      doc.text(txt(nombre), M, estado.y + 4);
      estado.y += 7;
    },
    tabla(opciones) {
      autoTable(doc, {
        theme: "grid", startY: estado.y, margin: { left: M, right: M, top: M, bottom: ABAJO }, rowPageBreak: "avoid",
        styles: { font: "helvetica", fontSize: 9, cellPadding: 1.8, lineColor: LINEA, lineWidth: 0.2, textColor: 20, overflow: "linebreak" },
        headStyles: { fillColor: AZUL, textColor: 255, fontStyle: "bold" },
        didParseCell: ({ cell, section }) => { if (section === "body" && COLOR[cell.raw]) Object.assign(cell.styles, { textColor: COLOR[cell.raw], fontStyle: "bold" }); },
        ...opciones,
      });
      estado.y = doc.lastAutoTable.finalY + 6;
    },
    datos(filas) {
      this.tabla({ body: filas.filter(([, v]) => v).map(([n, v]) => [txt(n), txt(v)]), columnStyles: { 0: { cellWidth: 45, fontStyle: "bold", fillColor: [238, 242, 250] } } });
    },
    parrafo(texto) {
      doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(20);
      for (const l of doc.splitTextToSize(txt(texto), ANCHO)) { espacio(5); doc.text(l, M, estado.y + 3.5); estado.y += 5; }
      estado.y += 4;
    },
    firmas(partes) {
      espacio(42);
      const w = (ANCHO - 12) / 2;
      partes.forEach(({ titulo: t, nombre }, i) => {
        const fx = M + i * (w + 12);
        doc.setDrawColor(0).setLineWidth(0.25).line(fx, estado.y + 22, fx + w, estado.y + 22);
        doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(20).text(t, fx, estado.y + 27);
        doc.setFont("helvetica", "normal");
        doc.text(doc.splitTextToSize(`Nombre: ${txt(nombre) || "______________________________"}`, w).slice(0, 2), fx, estado.y + 32);
        doc.text("Fecha: ____ / ____ / ________", fx, estado.y + 41);
      });
      estado.y += 46;
    },
    guardar(nombre, pie) {
      const total = doc.getNumberOfPages();
      for (let p = 1; p <= total; p++) {
        doc.setPage(p);
        doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(110);
        doc.text(txt(pie), M, PAGE_H - 8);
        doc.text(`Página ${p} de ${total}`, PAGE_W - M, PAGE_H - 8, { align: "right" });
      }
      doc.save(`${nombre}.pdf`.replace(/[\\/:*?"<>|]/g, "-"));
    },
  };
}

const datosBase = (p) => [
  ["Proyecto", p.titulo], ["Cliente", nombreEmpresa(p.empresa)], ["Planta", p.plantaNombre],
  ["Equipos", p.activos.map((a) => [a.nombre, a.codigo && `(${a.codigo})`].filter(Boolean).join(" ")).join("\n")],
];
const tablaPuntos = (puntos) => ({
  head: [["N.º", "Qué se probó", "Resultado", "Observación"]],
  body: puntos.map((q, i) => [i + 1, txt(q.texto), RESULTADOS[q.resultado] || "", txt(q.observacion)]),
  columnStyles: { 0: { cellWidth: 11, halign: "center" }, 2: { cellWidth: 27 }, 3: { cellWidth: 55 } },
});

export async function descargarActa(proyecto, prueba) {
  const { nombre, sigla } = PRUEBAS[prueba.clase];
  const pdf = await empezar(`ACTA DE ${nombre.toUpperCase()} (${sigla})`, `${proyecto.codigo}, prueba ${prueba.numero}`);
  pdf.datos([...datosBase(proyecto), ["Fecha de la prueba", fechaYMD(prueba.fecha)], ["Participantes", prueba.participantes], ["Resultado", RESULTADO_PRUEBA[prueba.resultado]]]);
  pdf.tabla(tablaPuntos(prueba.puntos));
  pdf.firmas([{ titulo: "Por el proveedor", nombre: "" }, { titulo: "Por el cliente", nombre: prueba.representanteCliente }]);
  pdf.guardar(`${proyecto.codigo} - Acta ${sigla} ${prueba.numero}`, `${proyecto.codigo} · Acta de ${nombre.toLowerCase()} ${prueba.numero} · Cerrada el ${formatearFecha(prueba.cerradaEn)}`);
}

export async function descargarInforme(proyecto) {
  const informe = { conclusiones: "", recomendaciones: "", archivos: [], ...proyecto.informe };
  const elegidos = proyecto.archivos.filter((a) => !a.conPrecios && informe.archivos.includes(a._id));
  const esFoto = (a) => a.clase === "foto" && esImagen(a.nombre);
  const sinFoto = [];
  const fotos = [];
  for (const a of elegidos.filter(esFoto)) {
    try { fotos.push({ ...(await cargarFoto(await bajarArchivo(proyecto._id, a._id))), etapa: a.etapa }); } catch { sinFoto.push(a.nombre); }
  }

  const pdf = await empezar("INFORME DE CIERRE DE PROYECTO", proyecto.codigo);
  pdf.datos([...datosBase(proyecto), ["Tipo", TIPOS[proyecto.tipo].nombre], ["Responsable", proyecto.responsable?.nombre], ["Contacto del cliente", proyecto.contacto?.nombre]]);
  if (proyecto.necesidad) { pdf.seccion("Necesidad del cliente"); pdf.parrafo(proyecto.necesidad); }
  if (proyecto.alcance) { pdf.seccion("Alcance"); pdf.parrafo(proyecto.alcance); }

  pdf.seccion("Etapas");
  pdf.tabla({
    head: [["Etapa", "Inicio", "Fin"]],
    body: ETAPAS.map((e) => [e.nombre, proyecto.etapas.find((x) => x.clave === e.clave)]).filter(([, e]) => e?.inicio)
      .map(([n, e]) => [n, formatearFecha(e.inicio), e.fin ? formatearFecha(e.fin) : "En curso"]),
    columnStyles: { 1: { cellWidth: 35 }, 2: { cellWidth: 35 } },
  });

  const cambios = proyecto.cambios.filter((c) => c.estado === "registrado");
  if (cambios.length) {
    const equipo = (a) => (a ? [a.nombre, a.codigo && `(${a.codigo})`].filter(Boolean).join(" ") : "");
    pdf.seccion("Cambios de equipo");
    pdf.tabla({
      head: [["Fecha", "Sale", "Entra", "Marca, modelo y serie"]],
      body: cambios.map((c) => [fechaYMD(c.fecha), txt(equipo(c.activo)), txt(equipo(c.activoNuevo)), txt([c.nuevo?.marca, c.nuevo?.modelo, c.nuevo?.serie].filter(Boolean).join(", "))]),
      columnStyles: { 0: { cellWidth: 24 } },
    });
  }

  for (const clase of Object.keys(PRUEBAS)) {
    const cerradas = pruebasDe(proyecto, clase).filter((p) => p.estado === "cerrada").sort((a, b) => new Date(a.cerradaEn) - new Date(b.cerradaEn));
    for (const p of cerradas) {
      pdf.seccion(`${PRUEBAS[clase].nombre} ${cerradas.length > 1 ? p.numero : ""}, ${fechaYMD(p.fecha)}: ${RESULTADO_PRUEBA[p.resultado].toLowerCase()}`.replace(" ,", ","));
      pdf.tabla(tablaPuntos(p.puntos));
    }
  }
  if (informe.conclusiones) { pdf.seccion("Conclusiones"); pdf.parrafo(informe.conclusiones); }
  if (informe.recomendaciones) { pdf.seccion("Recomendaciones"); pdf.parrafo(informe.recomendaciones); }

  if (fotos.length) {
    const w = (ANCHO - 6) / 2, h = 62;
    pdf.seccion("Fotos");
    fotos.forEach((f, i) => {
      if (i % 2 === 0) pdf.espacio(h + 9);
      const x = M + (i % 2) * (w + 6), { y } = pdf.estado;
      const escala = Math.min(w / f.w, h / f.h);
      pdf.doc.addImage(f.data, "JPEG", x + (w - f.w * escala) / 2, y + (h - f.h * escala) / 2, f.w * escala, f.h * escala);
      pdf.doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(90).text(ETAPAS.find((e) => e.clave === f.etapa).nombre, x + w / 2, y + h + 4, { align: "center" });
      if (i % 2 || i === fotos.length - 1) pdf.estado.y += h + 9;
    });
  }
  const documentos = elegidos.filter((a) => !esFoto(a));
  if (documentos.length) {
    pdf.seccion("Documentos entregados");
    pdf.tabla({ head: [["Documento", "Tipo", "Versión"]], body: documentos.map((a) => [txt(a.nombre), CLASES[a.clase], txt(a.version)]), columnStyles: { 1: { cellWidth: 40 }, 2: { cellWidth: 25 } } });
  }
  pdf.firmas([{ titulo: "Por el proveedor", nombre: proyecto.responsable?.nombre }, { titulo: "Por el cliente", nombre: proyecto.contacto?.nombre }]);
  pdf.guardar(`${proyecto.codigo} - Informe de cierre`, `${proyecto.codigo} · Informe de cierre`);
  return { sinFoto };
}
