import { fetchUpload, mensajeError } from "./fetchAuth.js";
import { urlConPagina } from "./manuales.js";

const MAX_ABIERTOS = 3;
const TIEMPO_DESCARGA_MS = 120_000;

// Una Object URL por manual, de la más antigua a la más reciente. No se revoca al salir de la página:
// el técnico deja el manual abierto en otra pestaña y revocar le quitaría recargar y descargar.
const urls = new Map();

function recordarUrl(manualId, url) {
  urls.delete(manualId);
  urls.set(manualId, url);
  while (urls.size > MAX_ABIERTOS) {
    const [id, antigua] = urls.entries().next().value;
    URL.revokeObjectURL(antigua);
    urls.delete(id);
  }
}

export function liberarPdfs() {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
}

const AVISO_BLOQUEADA = "El navegador bloqueó la ventana del PDF. Permite las ventanas emergentes para este sitio.";

// La ventana se abre dentro del clic (después de un `await` el navegador ya no la permite si la
// descarga tarda) y se dirige al PDF cuando llega. Devuelve null si abrió; si no, el aviso a mostrar.
export async function abrirPdfEnPagina(manualId, pagina) {
  const guardada = urls.get(manualId);
  if (guardada) {
    const reabierta = window.open(urlConPagina(guardada, pagina), "_blank");
    if (!reabierta) return AVISO_BLOQUEADA;
    recordarUrl(manualId, guardada);
    return null;
  }

  const ventana = window.open("", "_blank");
  if (!ventana) return AVISO_BLOQUEADA;
  ventana.opener = null;
  ventana.document.title = "Abriendo manual…";
  ventana.document.body.textContent = "Abriendo el manual…";

  let blob;
  try {
    const res = await fetchUpload(`/api/ia/manuales/${encodeURIComponent(manualId)}/archivo`, {
      signal: AbortSignal.timeout(TIEMPO_DESCARGA_MS),
    });
    if (!res.ok) {
      ventana.close();
      if (res.status === 401) return "Tu sesión venció. Vuelve a iniciar sesión.";
      return await mensajeError(res, "No se pudo abrir el PDF.");
    }
    blob = new Blob([await res.blob()], { type: "application/pdf" });
  } catch (err) {
    ventana.close();
    return err?.name === "TimeoutError"
      ? "El PDF tardó demasiado en descargarse. Intenta de nuevo."
      : "No se pudo descargar el PDF. Revisa tu conexión.";
  }

  const url = URL.createObjectURL(blob);
  recordarUrl(manualId, url);
  if (!ventana.closed) ventana.location.href = urlConPagina(url, pagina);
  return null;
}
