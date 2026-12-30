import { useState } from "react";
import { fetchAuth, mensajeError } from "../utils/fetchAuth";
import { HIJOS_PERMITIDOS } from "../utils/activos";
import { useDescartar } from "../utils/useDescartar";
import ArbolActivos from "./ArbolActivos";

const quitarNodo = (nodos, id) =>
  nodos.filter((n) => n._id !== id).map((n) => ({ ...n, hijos: quitarNodo(n.hijos, id) }));

export default function ModalTrasladarActivo({ activo, arbol, onClose, onGuardado }) {
  const [destino, setDestino] = useState(null);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const { cerrar, dialogo, ventana } = useDescartar(!!destino || !!motivo.trim(), onClose);
  const lugarActual = activo.padre || activo.planta;
  const noSirve = (n) => !n.activo || n._id === lugarActual || !HIJOS_PERMITIDOS[n.tipo].includes(activo.tipo);

  const trasladar = async () => {
    setGuardando(true);
    setError("");
    try {
      const res = await fetchAuth(`/activos/${activo._id}/trasladar`, {
        method: "PATCH",
        body: JSON.stringify({ motivo, ...(destino.tipo === "planta" ? { planta: destino._id } : { padre: destino._id }) }),
      });
      if (res.ok) return onGuardado(await res.json());
      setError(await mensajeError(res, "No se pudo trasladar."));
    } catch {
      setError("Error de conexión con el servidor.");
    }
    setGuardando(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" ref={ventana} role="dialog" aria-modal="true"
      aria-label="Trasladar activo" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-800">Trasladar {activo.nombre}</h3>
          <p className="text-xs text-gray-500 mt-0.5">Elige el nuevo lugar. Se mueve con todo lo que contiene y conserva su historial.</p>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <ArbolActivos arbol={quitarNodo(arbol, activo._id)} seleccion={destino?._id} onElegir={setDestino} deshabilitado={noSirve} />
        </div>
        <div className="px-6 py-4 border-t border-gray-100 space-y-3">
          <label className="block">
            <span className="text-xs text-gray-500 block mb-1">Motivo (opcional)</span>
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} className="input-field" />
          </label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="flex items-center justify-end gap-3">
            <button type="button" onClick={cerrar} className="btn-secondary">Cancelar</button>
            <button type="button" onClick={trasladar} disabled={!destino || guardando} className="btn-primary disabled:opacity-50">
              {guardando ? "Trasladando…" : destino ? `Trasladar a ${destino.nombre}` : "Trasladar"}
            </button>
          </div>
        </div>
      </div>
      {dialogo}
    </div>
  );
}
