import { fetchUpload, mensajeError } from "./fetchAuth.js";
import { crearAbridorPdf } from "./abridorPdf.js";

const abridor = crearAbridorPdf({
  fetchArchivo: (manualId, signal) => fetchUpload(`/api/ia/manuales/${encodeURIComponent(manualId)}/archivo`, { signal }),
  mensajeError,
  crearUrl: (blob) => URL.createObjectURL(new Blob([blob], { type: "application/pdf" })),
  revocarUrl: (url) => URL.revokeObjectURL(url),
  abrirVentana: () => {
    const ventana = window.open("", "_blank");
    if (ventana) {
      ventana.document.title = "Abriendo manual…";
      ventana.document.body.textContent = "Abriendo el manual…";
    }
    return ventana;
  },
});

export const { abrirPdfEnPagina, liberarPdfs } = abridor;
