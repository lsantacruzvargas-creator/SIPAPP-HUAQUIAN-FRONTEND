import { useEffect, useRef } from "react";
import { useEscapeSuelto } from "../utils/useEscapeSuelto";

// Confirmación propia (NO window.confirm) — en la app de Electron, el
// diálogo nativo de window.confirm() puede dejar la ventana sin foco de
// teclado/mouse al cerrarse (bug conocido de Electron con BrowserWindow: la
// devolución de foco a los webContents tras un diálogo nativo no siempre
// ocurre), congelando el formulario hasta que algún otro evento del SO le
// devuelve el foco — reportado en Ingreso/Egreso de Almacén, solo dentro de
// la app de escritorio, nunca en el navegador normal. Este panel vive dentro
// de la misma página, sin esa capa nativa. z-[200]: por encima de cualquier
// modal/selector conocido de la app (el más alto hoy es z-[100]).
export default function ConfirmacionAccion({ mensaje, onCancelar, onConfirmar, procesando, textoConfirmar = "Confirmar", textoCancelar = "Cancelar", error }) {
  // El botón seguro, al abrir y al terminar de procesar: deshabilitarlo le quita el foco, y sin foco Esc no llega.
  const seguro = useRef(null);
  const ventana = useEscapeSuelto(() => { if (!procesando) onCancelar(); });
  useEffect(() => { if (!procesando) seguro.current?.focus(); }, [procesando]);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4" ref={ventana} role="alertdialog" aria-modal="true" aria-label={typeof mensaje === "string" ? mensaje : "Confirmar"}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); if (!procesando) onCancelar(); } }}>
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm">
        <p className="text-sm text-gray-700 mb-6">{mensaje}</p>
        {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 -mt-3 mb-5">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" ref={seguro} onClick={onCancelar} disabled={procesando}
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition disabled:opacity-50">
            {textoCancelar}
          </button>
          <button type="button" onClick={onConfirmar} disabled={procesando}
            className="bg-gray-900 text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-700 transition disabled:opacity-50">
            {procesando ? "Procesando…" : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
