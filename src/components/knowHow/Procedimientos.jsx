import { useState } from "react";
import { getUsuario } from "../../utils/fetchAuth";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { AREAS, cuantos, puedeRepetir } from "../../utils/knowHow";
import { useCarga } from "../../utils/useCarga";
import ErrorCarga from "../ErrorCarga";
import ModalProcedimiento from "./ModalProcedimiento";
import VerProcedimiento from "./VerProcedimiento";

// Las plantillas que sirven para un modelo. `onRepetir` solo llega desde un equipo.
export default function Procedimientos({ modelo, catalogo, onRepetir, alCambiar = () => {} }) {
  const { datos, error, reintentar } = useCarga(`/know-how/procedimientos?modelo=${modelo._id}`);
  const [area, setArea] = useState("");
  const [viendo, setViendo] = useState(null);
  const [nuevo, setNuevo] = useState(false);
  const cambio = () => { reintentar(); alCambiar(); };
  const propone = puedeRepetir(getUsuario()?.rol);
  const visibles = datos?.filter((p) => !area || p.area === area) || [];
  return (
    <div className="space-y-4">
      {error && <ErrorCarga mensaje={error} onReintentar={reintentar} className="" />}
      {!datos && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {datos?.length === 0 && <p className="text-sm text-gray-600">Todavía no hay procedimientos para este modelo.{propone && " Puedes proponer uno aquí o desde un informe aprobado."}</p>}
      {datos?.length > 0 && (
        <select aria-label="Área" value={area} onChange={(e) => setArea(e.target.value)} className="input-field sm:max-w-xs">
          <option value="">Todas las áreas</option>{Object.entries(AREAS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      )}
      {datos?.length > 0 && !visibles.length && <p className="text-sm text-gray-600">No hay procedimientos de esa área.</p>}
      <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 empty:hidden">{visibles.map((p) => (
        <li key={p._id} className="flex flex-wrap items-center hover:bg-gray-50">
          <button type="button" onClick={() => setViendo(p._id)} className="flex-1 min-w-60 text-left px-4 py-3 space-y-1">
            <span className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium text-blue-700">{p.nombre}</span>{p.estado === "borrador" && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700">Borrador, falta aprobar</span>}</span>
            <span className="block text-xs text-gray-500">{[AREAS[p.area], cuantos(p.pasos, "paso", "pasos"), p.familia && `para la familia ${p.familia.nombre}`, tipoInformePorValor(p.tipoInforme)?.label].filter(Boolean).join(" · ")}</span>
          </button>
          {onRepetir && p.estado === "aprobado" && <button type="button" onClick={() => onRepetir(p)} className="btn-secondary mx-4 mb-3 sm:my-3">Repetir procedimiento</button>}
        </li>
      ))}</ul>
      {propone && datos && <button type="button" onClick={() => setNuevo(true)} className="btn-secondary">+ Proponer procedimiento</button>}
      {viendo && <VerProcedimiento id={viendo} catalogo={catalogo} onClose={() => setViendo(null)} onCambio={cambio} onRepetir={onRepetir && ((p) => { setViendo(null); onRepetir(p); })} />}
      {nuevo && <ModalProcedimiento modelo={modelo} catalogo={catalogo} onClose={() => setNuevo(false)} onGuardado={() => { setNuevo(false); cambio(); }} />}
    </div>
  );
}
