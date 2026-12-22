// Sin dependencias del navegador ni de Vite (todo entra por parámetro): se prueba con `node --test`.
import { urlConPagina } from "./manuales.js";

const AVISO_BLOQUEADA = "El navegador bloqueó la ventana del PDF. Permite las ventanas emergentes para este sitio.";
const AVISO_SESION_VENCIDA = "Tu sesión venció. Vuelve a iniciar sesión.";
const AVISO_SESION_CAMBIO = "La sesión cambió. Vuelve a abrir el manual.";

class ErrorApertura extends Error {}

export function crearAbridorPdf({
  fetchArchivo, mensajeError, crearUrl, revocarUrl, abrirVentana, maxAbiertos = 3, tiempoMs = 300_000,
}) {
  // Una Object URL por manual, de la más antigua a la más reciente. No se revoca al salir de la página:
  // el técnico deja el manual abierto en otra pestaña y revocar le quitaría recargar y descargar.
  const urls = new Map();
  const enVuelo = new Map();
  const controladores = new Set();
  // Sube al cerrar o cambiar de sesión: una descarga que termina después no debe crear URL para la sesión siguiente.
  let generacion = 0;

  function recordarUrl(manualId, url) {
    urls.delete(manualId);
    urls.set(manualId, url);
    while (urls.size > maxAbiertos) {
      const [id, antigua] = urls.entries().next().value;
      revocarUrl(antigua);
      urls.delete(id);
    }
  }

  async function descargar(manualId, sesion, control) {
    try {
      const res = await fetchArchivo(manualId, AbortSignal.any([control.signal, AbortSignal.timeout(tiempoMs)]));
      if (!res.ok) {
        throw new ErrorApertura(
          res.status === 401 ? AVISO_SESION_VENCIDA : await mensajeError(res, "No se pudo abrir el PDF."),
        );
      }
      const blob = await res.blob();
      if (sesion !== generacion) throw new ErrorApertura(AVISO_SESION_CAMBIO);
      const url = crearUrl(blob);
      recordarUrl(manualId, url);
      return url;
    } catch (err) {
      if (err instanceof ErrorApertura) throw err;
      if (sesion !== generacion) throw new ErrorApertura(AVISO_SESION_CAMBIO);
      throw new ErrorApertura(
        err?.name === "TimeoutError"
          ? "El PDF tardó demasiado en descargarse. Intenta de nuevo."
          : "No se pudo descargar el PDF. Revisa tu conexión.",
      );
    }
  }

  // Dos clics sobre el mismo manual comparten una sola descarga y una sola Object URL.
  function urlDe(manualId) {
    const guardada = urls.get(manualId);
    if (guardada) {
      recordarUrl(manualId, guardada);
      return guardada;
    }
    const enCurso = enVuelo.get(manualId);
    if (enCurso) return enCurso;
    const control = new AbortController();
    controladores.add(control);
    const promesa = descargar(manualId, generacion, control);
    enVuelo.set(manualId, promesa);
    const limpiar = () => {
      controladores.delete(control);
      if (enVuelo.get(manualId) === promesa) enVuelo.delete(manualId);
    };
    promesa.then(limpiar, limpiar);
    return promesa;
  }

  // La ventana se abre dentro del clic (después de un `await` el navegador ya no la permite si la descarga
  // tarda) y se dirige al PDF cuando llega. Devuelve null si abrió; si no, el aviso a mostrar.
  async function abrirPdfEnPagina(manualId, pagina) {
    const ventana = abrirVentana();
    if (!ventana) return AVISO_BLOQUEADA;
    ventana.opener = null;
    let url;
    try {
      url = await urlDe(manualId);
    } catch (err) {
      ventana.close();
      return err.message;
    }
    if (!ventana.closed) ventana.location.href = urlConPagina(url, pagina);
    return null;
  }

  function liberarPdfs() {
    generacion++;
    for (const control of controladores) control.abort();
    controladores.clear();
    enVuelo.clear();
    for (const url of urls.values()) revocarUrl(url);
    urls.clear();
  }

  return { abrirPdfEnPagina, liberarPdfs };
}
