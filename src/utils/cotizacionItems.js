import { aInputFecha } from "./fecha";
import { r2 } from "./redondeo.js";
export const UNIDADES = ["und", "kg", "g", "L", "mL", "m", "cm", "m²", "caja", "rollo", "par", "juego", "bolsa", "días", "H/H", "Global"];

export const calcSubtotal = (item) =>
  r2((item.cantidad * item.precio));

// Descripción + sub-ítems (viñetas del catálogo, ver TablaItemsCotizacionGloria.jsx/
// TablaItemsCotizacionAlicorp.jsx "agregarGrupoDesdeCatalogo") como un solo texto
// con saltos de línea — usado al exportar a PDF, donde no hay una lista <ul>
// aparte, solo la celda de descripción de la tabla de ítems.
export const descripcionConSubItems = (item) => {
  const subItems = (item.subItems || []).map((s) => (typeof s === "string" ? s : s.texto)).filter(Boolean);
  if (!subItems.length) return item.descripcion || "";
  return [item.descripcion || "", ...subItems.map((t) => `- ${t}`)].join("\n");
};

export const INP =
  "border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-gray-400";
export const INP_RO = "bg-transparent border-transparent text-sm px-2 py-1";

export const itemVacioVenta = () => ({
  _key: Date.now() + Math.random(),
  descripcion: "",
  unidad: "und",
  cantidad: 1,
  fechaEntrega: "",
  precio: 0,
  moneda: "PEN",
});

export const itemVacioServicio = () => ({
  _key: Date.now() + Math.random(),
  descripcion: "",
  subItems: [],
  unidad: "und",
  cantidad: 1,
  fechaEntrega: "",
  precio: 0,
  moneda: "PEN",
});

export const itemDesdeDb = (item) => ({
  _key: Date.now() + Math.random(),
  descripcion: item.descripcion,
  subItems: (item.subItems || []).map((texto) => ({
    _subKey: Date.now() + Math.random(),
    texto,
  })),
  unidad: item.unidad || "und",
  cantidad: item.cantidad,
  fechaEntrega: item.fechaEntrega
    ? aInputFecha(item.fechaEntrega)
    : "",
  precio: item.precio,
  moneda: item.moneda || "PEN",
  otGenerada: item.otGenerada || null,
  ocGenerada: item.ocGenerada || null,
  partidaOC: item.partidaOC || null,
  descuento: item.descuento,
  activos: item.activos || [],
  // Formato Gloria (ver GRUPOS_GLORIA abajo) — un ítem del flujo genérico no
  // trae `grupo`, así que estos quedan undefined y no afectan nada.
  grupo: item.grupo,
  personas: item.personas,
  horas: item.horas,
  tarifaHora: item.tarifaHora,
});

// Validación de ítems requeridos por el modelo (Backend/src/models/Cotizacion.js:
// descripcion, cantidad y precio son obligatorios) — se resalta en el form
// antes de enviar, en vez de dejar que el guardado falle en el servidor.
export const descripcionInvalida = (item) => !item.descripcion?.trim();
export const cantidadInvalida = (item) => !(Number(item.cantidad) > 0);
export const precioInvalido = (item) =>
  item.precio === "" || item.precio == null || isNaN(Number(item.precio)) || Number(item.precio) < 0;
export const itemInvalido = (item) =>
  descripcionInvalida(item) || cantidadInvalida(item) || precioInvalido(item);

// ── Formato exclusivo de Gloria (RUC 20100190797) ───────────────────────────
// Constante centralizada acá (no repetida en cada componente que la usa —
// DetalleCotizacion.jsx y ModalNuevaCotizacion.jsx) para que un RUC
// incorrecto se corrija en un solo lugar. Ítems agrupados en 5 categorías
// fijas — ver `esGloria` en ambos componentes y TablaItemsCotizacionGloria.jsx.
// Mano de obra no usa cantidad/precio: se cobra personas × horas × tarifa
// por hora, no cantidad × precio unitario.
export const RUC_GLORIA = "20100190797";
export const GRUPOS_GLORIA = [
  { clave: "detalle_servicio",   numero: 1, label: "Detalle del Servicio",   columnas: "cantidad_precio" },
  { clave: "materiales",          numero: 2, label: "Materiales",             columnas: "cantidad_precio" },
  { clave: "mano_obra",           numero: 3, label: "Mano de Obra",           columnas: "mano_obra" },
  { clave: "maquinaria_equipos",  numero: 4, label: "Maquinaria y Equipos",   columnas: "cantidad_precio" },
  { clave: "seguridad_salud",     numero: 5, label: "Seguridad y Salud",      columnas: "cantidad_precio" },
];

export const itemVacioGloria = (grupo) => {
  const base = { _key: Date.now() + Math.random(), grupo, descripcion: "" };
  const def = GRUPOS_GLORIA.find((g) => g.clave === grupo);
  if (def?.columnas === "mano_obra") {
    return { ...base, personas: 1, horas: 1, tarifaHora: 0 };
  }
  return { ...base, unidad: "und", cantidad: 1, precio: 0 };
};

export const calcSubtotalGloria = (item) =>
  item.grupo === "mano_obra"
    ? r2((Number(item.personas || 0) * Number(item.horas || 0) * Number(item.tarifaHora || 0)))
    : calcSubtotal(item);

// Fórmula de totales de Gloria (confirmada por el usuario) — reemplaza el
// descuento global genérico (`descuentoPorcentaje`) cuando la cotización es
// de Gloria: SUB-TOTAL + GASTOS GENERALES + UTILIDAD, y recién sobre esa base
// se calcula el IGV. `total` acá es "VALOR TOTAL DE LA OFERTA" — se guarda en
// el mismo campo `cotizacion.total` que usa el resto de la app.
export function calcularGloria(subtotalItems, gastosPct = 5, utilidadPct = 10) {
  const subtotal = r2(Number(subtotalItems)) || 0;
  const gastosGenerales = r2(subtotal * (Number(gastosPct) || 0) / 100);
  const utilidad = r2(subtotal * (Number(utilidadPct) || 0) / 100);
  const totalPreIgv = r2((subtotal + gastosGenerales + utilidad));
  const igv = r2(totalPreIgv * 0.18);
  return {
    subtotal,
    gastosGeneralesPorcentaje: Number(gastosPct) || 0,
    utilidadPorcentaje: Number(utilidadPct) || 0,
    gastosGenerales,
    utilidad,
    totalPreIgv,
    igv,
    total: r2((totalPreIgv + igv)),
  };
}

// Monto sin IGV de cada ítem con los ajustes de la cotización (descuento
// global, o gastos generales + utilidad de Gloria/Alicorp) prorrateados según
// su peso en el subtotal: así la suma de todas las OCs parciales da la base
// sin IGV de la cotización (`total - igv`, mismo criterio que ModalOrdenCompra).
export function montoAjustadoItem(cotizacion, item) {
  const subtotalItems = (cotizacion.items || []).reduce((s, i) => s + calcSubtotalGloria(i), 0);
  const total = Number(cotizacion.total) || 0;
  const igv = Number(cotizacion.igv) || 0;
  // Sin IGV (venta al exterior) el total ya es la base: no hay IGV que lo delate.
  const base = cotizacion.afectoIgv === false && total > 0 ? total
    : total > 0 && igv > 0 ? total - igv : subtotalItems;
  const factor = subtotalItems > 0 ? base / subtotalItems : 1;
  return r2(calcSubtotalGloria(item) * factor);
}

// OC consolidada = partidas de más de una cotización. Devuelve una línea por cotización
// ({ cotizacion, titulo, subtotal }); vacío si la OC no es consolidada.
export function lineasConsolidadas(oc) {
  const porCot = new Map();
  for (const p of oc?.partidas || []) {
    const id = p.cotizacion?._id || p.cotizacion;
    const previa = porCot.get(id);
    if (previa) previa.subtotal = r2(previa.subtotal + (Number(p.subtotal) || 0));
    else porCot.set(id, { cotizacion: p.cotizacion, titulo: p.titulo, subtotal: Number(p.subtotal) || 0 });
  }
  return porCot.size > 1 ? [...porCot.values()] : [];
}

// OC parcial: una sola partida que no cubre todos los ítems de su cotización (mismo criterio que
// `heredarTituloCotizacion` en el backend); su título es propio y no sigue al de la cotización.
export function ocEsParcial(oc, cotizacion) {
  const partidas = oc?.partidas || [];
  if (partidas.length !== 1 || !cotizacion) return false;
  const [unica] = partidas;
  if (String(unica.cotizacion?._id || unica.cotizacion) !== String(cotizacion._id)) return false;
  const cubiertos = (cotizacion.items || []).filter((i) => String(i.partidaOC) === String(unica._id)).length;
  return cubiertos < (cotizacion.items || []).length;
}

// Posiciones de los ítems de la cotización que aún no están en una OC vigente
// (los ítems no tienen `_id`: la OC los identifica por índice).
export const indicesLibresOC = (cotizacion) =>
  (cotizacion?.items || []).reduce((acc, item, idx) => {
    if (!item.ocGenerada || item.ocGenerada.anulado) acc.push(idx);
    return acc;
  }, []);

// ── Formato "Alicorp" — compartido por Alicorp, Intradevco y Masterbread ────
// Mismo criterio de agrupación que Gloria (5 grupos fijos), pero acá los 5
// comparten las mismas columnas — no hay variante de Mano de Obra por
// personas/horas, todos usan cantidad × precio (calcSubtotal normal).
// Originalmente exclusivo de Alicorp (RUC 20100055237); replicado a pedido
// del usuario para Intradevco (20417378911) y Masterbread (20557345931),
// 2026-09-04 — mismos parámetros/tablas/PDF, solo cambian los datos propios
// de cada cliente (ver cotizacionAlicorpPdf.js).
export const RUC_ALICORP = "20100055237";
export const RUC_INTRADEVCO = "20417378911";
export const RUC_MASTERBREAD = "20557345931";
export const RUCS_FORMATO_ALICORP = [RUC_ALICORP, RUC_INTRADEVCO, RUC_MASTERBREAD];
export const esFormatoAlicorp = (ruc) => RUCS_FORMATO_ALICORP.includes(ruc);
export const GRUPOS_ALICORP = [
  { clave: "materiales",          numero: 1, label: "Materiales" },
  { clave: "materiales_consumibles", numero: 2, label: "Materiales Consumibles" },
  { clave: "servicios",           numero: 3, label: "Servicios" },
  { clave: "mano_obra_alicorp",   numero: 4, label: "Mano de Obra" },
  { clave: "equipo_herramienta",  numero: 5, label: "Equipo/Herramienta" },
];

export const itemVacioAlicorp = (grupo) => ({
  _key: Date.now() + Math.random(),
  grupo,
  descripcion: "",
  unidad: "und",
  cantidad: 1,
  precio: 0,
});

// Fórmula de totales de Alicorp (confirmada por el usuario): a diferencia de
// Gloria, el PDF exportado se corta en "Total (sin IGV)" — no imprime IGV ni
// el valor con IGV — pero `total` acá sigue siendo el monto CON IGV para que
// el resto de la cadena (OC/Factura) reciba el monto real a cobrar, igual
// que el resto de la app. `totalSinIgv` es el que efectivamente se imprime.
export function calcularAlicorp(subtotalItems, gastosAdminPct = 5, utilidadPct = 10) {
  const subtotal = r2(Number(subtotalItems)) || 0;
  const gastosAdmin = r2(subtotal * (Number(gastosAdminPct) || 0) / 100);
  const utilidad = r2(subtotal * (Number(utilidadPct) || 0) / 100);
  const totalSinIgv = r2((subtotal + gastosAdmin + utilidad));
  const igv = r2(totalSinIgv * 0.18);
  return {
    subtotal,
    gastosAdminPorcentaje: Number(gastosAdminPct) || 0,
    utilidadPorcentaje: Number(utilidadPct) || 0,
    gastosAdmin,
    utilidad,
    totalSinIgv,
    igv,
    total: r2((totalSinIgv + igv)),
  };
}

// Equipos propios de un ítem que siguen en la cotización. Vacío = el ítem cubre todos.
export const equiposDeItem = (item, equipos) =>
  (item.activos || []).filter((id) => !equipos || equipos.some((e) => e._id === id));
