import { useState } from "react";
import ConfirmacionAccion from "../ConfirmacionAccion";
import { abrirODescargar, formatoTamano } from "../../utils/archivos";
import { avisar } from "../../utils/avisar";
import { subirArchivos } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";

export function ElegirArchivos({ onElegir, ocupado, texto = "Agregar archivos" }) {
  const elegir = (e) => { const lista = Array.from(e.target.files); e.target.value = ""; if (lista.length) onElegir(lista); };
  const boton = (t, clases, extra) => (
    <label className={`btn-secondary ${clases} ${ocupado ? "opacity-50" : "cursor-pointer"} focus-within:ring-2 focus-within:ring-blue-500`}>
      {t}<input type="file" multiple disabled={ocupado} className="sr-only" onChange={elegir} {...extra} />
    </label>
  );
  return <div className="flex flex-wrap gap-2">{boton(texto, "")}{boton("Tomar foto", "md:hidden", { accept: "image/*", capture: "environment", multiple: false })}</div>;
}

// Archivos de `ruta` (un modelo o un antecedente), con subida y borrado si `editar`.
export default function ArchivosKnowHow({ archivos, ruta, editar, onCambio, textoAgregar }) {
  const [progreso, setProgreso] = useState("");
  const [fallidos, setFallidos] = useState([]);
  const [porEliminar, setPorEliminar] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  const subir = async (lista) => {
    setFallidos([]);
    const mal = await subirArchivos(`${ruta}/archivos`, lista, setProgreso);
    setProgreso("");
    setFallidos(mal);
    if (mal.length < lista.length) { avisar(lista.length - mal.length === 1 ? "Se subió 1 archivo." : `Se subieron ${lista.length - mal.length} archivos.`); onCambio(); }
  };
  const eliminar = async () => {
    setOcupado(true);
    setError("");
    try {
      await api(`${ruta}/archivos/${porEliminar._id}`, "DELETE");
      avisar(`Se eliminó ${porEliminar.nombre}.`);
      setPorEliminar(null);
      onCambio();
    } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return (
    <div className="space-y-2">
      <ul className="space-y-1">
        {archivos.map((a) => (
          <li key={a._id} className="text-sm flex flex-wrap items-baseline gap-x-3">
            <button type="button" onClick={() => abrirODescargar(a)} className="text-blue-600 hover:underline text-left break-all">{a.nombre}</button>
            <span className="text-xs text-gray-500">{formatoTamano(a.tamano)}</span>
            {editar && <button type="button" onClick={() => { setError(""); setPorEliminar(a); }} aria-label={`Eliminar ${a.nombre}`} className="text-xs text-red-600 hover:underline">Eliminar</button>}
          </li>
        ))}
      </ul>
      {editar && <ElegirArchivos onElegir={subir} ocupado={!!progreso} texto={textoAgregar} />}
      {progreso && <p role="status" className="text-sm text-gray-700 break-words">{progreso}</p>}
      {fallidos.length > 0 && (
        <div role="alert" className="text-sm text-red-600 space-y-2">
          <ul>{fallidos.map((f, i) => <li key={i} className="break-words">{f.archivo.name}: {f.causa}</li>)}</ul>
          <button type="button" onClick={() => subir(fallidos.map((f) => f.archivo))} className="btn-secondary">Reintentar</button>
        </div>
      )}
      {porEliminar && (
        <ConfirmacionAccion mensaje={`¿Eliminar "${porEliminar.nombre}"? No se puede deshacer.`} textoConfirmar="Eliminar" procesando={ocupado} error={error}
          onCancelar={() => setPorEliminar(null)} onConfirmar={eliminar} />
      )}
    </div>
  );
}
