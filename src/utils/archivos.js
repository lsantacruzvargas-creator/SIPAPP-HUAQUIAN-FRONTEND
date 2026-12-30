import { fetchUpload, abrirArchivoProtegido } from "./fetchAuth";

const EXT_IMAGEN = ["jpg", "jpeg", "png", "webp", "gif", "bmp"];

export const extension = (nombre = "") => (nombre.includes(".") ? nombre.split(".").pop().toLowerCase() : "");
export const esImagen = (nombre) => EXT_IMAGEN.includes(extension(nombre));
export const icono = (ext) => {
  if (ext === "pdf") return "📄";
  if (["doc", "docx", "odt", "rtf", "txt"].includes(ext)) return "📝";
  if (["xls", "xlsx", "ods", "csv"].includes(ext)) return "📊";
  if (["ppt", "pptx", "odp"].includes(ext)) return "📽️";
  if (["zip", "rar", "7z"].includes(ext)) return "🗜️";
  if (["dwg", "dxf"].includes(ext)) return "📐";
  if (["mp4", "mov", "avi", "mkv"].includes(ext)) return "🎞️";
  return "📎";
};
export const formatoTamano = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// Solo imágenes y PDF se abren en pestaña: la Object URL de blob hereda el
// origen de la app, así que cualquier otro tipo se descarga en vez de
// renderizarse (ver uploadArchivoOT en Backend/src/middleware/upload.js).
export async function abrirODescargar(archivo) {
  if (esImagen(archivo.nombre) || extension(archivo.nombre) === "pdf") return abrirArchivoProtegido(archivo.url);
  const res = await fetchUpload(archivo.url);
  if (!res.ok) return;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = archivo.nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
