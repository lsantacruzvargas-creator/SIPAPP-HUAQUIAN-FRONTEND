import { useEffect, useRef, useState } from "react";
import { avisar } from "../../utils/avisar";
import { getUsuario } from "../../utils/fetchAuth";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { AREAS, apruebaProcedimientos } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { useCarga } from "../../utils/useCarga";
import { useEscapeSuelto } from "../../utils/useEscapeSuelto";
import ErrorCarga from "../ErrorCarga";
import BotonEliminar from "../mantenimiento/BotonEliminar";
import GuiaPasos from "./GuiaPasos";
import ModalProcedimiento from "./ModalProcedimiento";

// Leer un procedimiento y, según quién sea, corregirlo o aprobarlo.
export default function VerProcedimiento({ id, catalogo, onClose, onCambio, onRepetir }) {
  const { datos: p, error, reintentar } = useCarga(`/know-how/procedimientos/${id}`);
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState("");
  const cerrar = useRef(null);
  const ventana = useEscapeSuelto(onClose);
  useEffect(() => { cerrar.current.focus(); }, []);
  const usuario = getUsuario();
  const aprueba = apruebaProcedimientos(usuario?.rol);
  const cambia = p && (aprueba || (p.estado === "borrador" && p.creadoPorId === usuario?.id));
  const aprobar = async (aprobado) => {
    setOcupado(true);
    setFallo("");
    try {
      await api(`/know-how/procedimientos/${id}/aprobar`, "PATCH", { aprobado, version: p.version });
      avisar(aprobado ? "Se aprobó. Ya lo ven todos." : "Volvió a borrador. Ya no se ofrece para repetir.");
      reintentar();
      onCambio();
    } catch (e) { setFallo(e.message); }
    setOcupado(false);
  };
  return (
    <div className="fixed inset-0 z-[60] bg-gray-100 flex flex-col" role="dialog" aria-modal="true" aria-label={p?.nombre || "Procedimiento"} ref={ventana}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <header className="bg-white border-b border-gray-200 px-4 md:px-8 py-4 flex flex-wrap items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-gray-800 break-words">{p?.nombre || "Procedimiento"}</h2>
          {p && <p className="text-sm text-gray-600 break-words">{[p.estado === "borrador" ? "Borrador" : `Aprobado por ${p.aprobadoPor}`, AREAS[p.area], p.familia ? `familia ${p.familia.nombre}` : `modelo ${p.modelo?.nombre}`, tipoInformePorValor(p.tipoInforme)?.label].filter(Boolean).join(" · ")}</p>}
          {p && <p className="text-xs text-gray-500">Lo propuso {p.creadoPor}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {p?.estado === "aprobado" && onRepetir && <button type="button" onClick={() => onRepetir(p)} className="btn-primary">Repetir procedimiento</button>}
          {p?.estado === "borrador" && aprueba && <button type="button" onClick={() => aprobar(true)} disabled={ocupado} className="btn-primary">Aprobar</button>}
          {cambia && <button type="button" onClick={() => setEditando(true)} className="btn-secondary">Editar</button>}
          <button type="button" ref={cerrar} onClick={onClose} className="btn-secondary">Cerrar</button>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4">
        {fallo && <p role="alert" className="text-sm text-red-600">{fallo}</p>}
        {error && <ErrorCarga mensaje={error} onReintentar={reintentar} />}
        {!p && !error && <p className="text-sm text-gray-500">Cargando…</p>}
        {p && <GuiaPasos recursos={p.recursos} pasos={p.pasos} />}
        {cambia && (
          <div className="max-w-3xl mx-auto flex flex-wrap items-center gap-4 pt-4 border-t border-gray-200">
            {p.estado === "aprobado" && aprueba && <button type="button" onClick={() => aprobar(false)} disabled={ocupado} className="text-sm text-blue-600 hover:underline">Volver a borrador</button>}
            <BotonEliminar que={`el procedimiento ${p.nombre}`} ruta={`/know-how/procedimientos/${p._id}`} onListo={() => { onCambio(); onClose(); }} />
          </div>
        )}
      </div>
      {editando && <ModalProcedimiento procedimiento={p} modelo={p.modelo} catalogo={catalogo} onClose={() => setEditando(false)} onGuardado={() => { setEditando(false); reintentar(); onCambio(); }} />}
    </div>
  );
}
