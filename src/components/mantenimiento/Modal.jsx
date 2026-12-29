import { useEffect, useRef, useState } from "react";
import { useCambios, useDescartar } from "../../utils/useDescartar";

export const Campo = ({ label, ayuda, ancho = "", children }) => (
  <label className={`block ${ancho}`}>
    <span className="text-xs text-gray-500 block mb-1">{label}</span>{children}
    {ayuda && <span className="text-xs text-gray-500 block mt-1">{ayuda}</span>}
  </label>
);

// Formulario en ventana. `onGuardar` devuelve una promesa: si falla, su mensaje se muestra al pie.
// `valores`: lo que se edita; si cambió, pregunta antes de cerrar.
export default function Modal({ titulo, detalle, ancho = "max-w-2xl", textoGuardar = "Guardar", valores, onClose, onGuardar, children }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const { cerrar, dialogo, ventana } = useDescartar(useCambios(valores), onClose);
  // Sin un campo con autoFocus, el foco se queda en el botón de atrás y Esc no llega aquí.
  const botonCerrar = useRef(null);
  useEffect(() => { if (!ventana.current.contains(document.activeElement)) botonCerrar.current.focus(); }, [ventana]);

  const enviar = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setGuardando(true);
    setError("");
    try {
      await onGuardar();
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={titulo} ref={ventana}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}>
      <form onSubmit={enviar} className={`bg-white rounded-2xl shadow-2xl w-full ${ancho} flex flex-col max-h-[90vh]`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-semibold text-gray-800">{titulo}</h3>
            {detalle && <p className="text-xs text-gray-500 mt-0.5">{detalle}</p>}
          </div>
          <button type="button" ref={botonCerrar} onClick={cerrar} aria-label="Cerrar" className="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">{children}</div>
        <div className="px-6 py-4 border-t border-gray-100 flex flex-wrap items-center justify-end gap-3">
          {error && <p role="alert" className="text-sm text-red-600 mr-auto">{error}</p>}
          <button type="button" onClick={cerrar} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={guardando} className="btn-primary">{guardando ? "Guardando…" : textoGuardar}</button>
        </div>
      </form>
      {dialogo}
    </div>
  );
}
