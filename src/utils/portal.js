import { fetchUpload, rutasPortal } from "./fetchAuth";
import { api } from "./mantenimiento";
import { avisar } from "./avisar";
import { RUC_GLORIA, esFormatoAlicorp } from "./cotizacionItems";
import { exportarCotizacionPdf } from "./cotizacionPdf";
import { exportarCotizacionGloriaPdf } from "./cotizacionGloriaPdf";
import { exportarCotizacionAlicorpPdf } from "./cotizacionAlicorpPdf";

export const TIPOS_DOCUMENTO = {
  ot: ["Orden de trabajo", "Órdenes de trabajo"],
  cotizacion: ["Cotización", "Cotizaciones"],
  oc: ["Orden de compra", "Órdenes de compra"],
  informe: ["Informe", "Informes"],
};

async function descargarArchivo(ruta, nombre) {
  const res = await fetchUpload(`/api/portal${ruta}`).catch(() => null);
  if (!res) throw new Error("Error de conexión con el servidor.");
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).mensaje || "No se pudo descargar el archivo.");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const descargarDeEquipo = (equipo, archivo) => descargarArchivo(`/equipos/${equipo._id}/archivos/${archivo._id}`, archivo.nombre);
const descargarOC = (doc) => descargarArchivo(`/ordenes-compra/${doc._id}/documento`, `OC ${doc.numero}.pdf`.replace(/[\\/:*?"<>|]/g, "-"));

async function descargarCotizacion(doc) {
  const cot = await api(`/portal/cotizaciones/${doc._id}`);
  const { ruc } = cot.empresa;
  const exportar = ruc === RUC_GLORIA ? exportarCotizacionGloriaPdf : esFormatoAlicorp(ruc) ? exportarCotizacionAlicorpPdf : exportarCotizacionPdf;
  await exportar(cot);
}

export const descarga = (doc) => (doc.tipo === "cotizacion" ? descargarCotizacion : doc.tipo === "oc" && doc.conArchivo ? descargarOC : null);

// Las fotos del informe se piden por la ruta del portal que comprueba que sean de ese informe.
export async function cargarInforme(id) {
  const informe = await api(`/portal/informes/${id}`);
  for (const [, ruta, nombre] of JSON.stringify(informe).matchAll(/"(\/uploads\/informes\/([\w.-]+))"/g)) {
    rutasPortal.set(ruta, `/api/portal/informes/${id}/fotos/${nombre}`);
  }
  return informe;
}

export const conAviso = async (accion) => {
  try { await accion(); } catch (e) { avisar(e.message || "No se pudo completar.", { error: true }); }
};
