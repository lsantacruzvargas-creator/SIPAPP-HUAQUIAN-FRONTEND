import { useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { puedeVerActivos } from "../utils/activos";
import { getUsuario } from "../utils/fetchAuth";
import { api } from "../utils/mantenimiento";
import ConfirmacionAccion from "./ConfirmacionAccion";
import SelectorActivos from "./SelectorActivos";

// Equipos de un documento, con su botón para elegirlos del árbol. No guarda: avisa por `onCambio`.
// `guardado`: el documento ya existe. Cada equipo abre su ficha (en un formulario sin guardar se perdería
// lo escrito) y quitar uno, que se guarda al instante, pide confirmación. `soloPlanta`: ofrece solo los de `planta`.
export default function ListaEquipos({ equipos, empresaId, planta, editable = true, guardado = false, vacio = "Sin equipos elegidos.", soloPlanta = false, alQuitar = "Este documento dejará de aparecer en su historial.", onCambio }) {
  const [empresa, setEmpresa] = useState(null); // abierta en el selector
  const [error, setError] = useState("");
  const [porQuitar, setPorQuitar] = useState(null);
  const quitar = (a) => { setPorQuitar(null); onCambio(equipos.filter((e) => e._id !== a._id)); };
  const conEnlace = guardado && puedeVerActivos(getUsuario()?.rol);

  const abrir = async () => {
    setError("");
    try {
      // Se pide de nuevo: una planta agregada hace un momento tiene que aparecer.
      const una = (await api("/empresas")).find((e) => e._id === empresaId);
      if (una) setEmpresa(soloPlanta ? { ...una, plantas: una.plantas.filter((p) => p.nombre === planta) } : una);
      else setError("No se encontró la empresa del documento.");
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-2">
      {equipos.length === 0 && <p className="text-sm text-gray-500">{vacio}</p>}
      {equipos.length > 0 && (
        <ul className="space-y-1.5">
          {equipos.map((a) => (
            <li key={a._id} className="flex items-start gap-2 rounded-lg border border-gray-200 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-800 break-words">
                  {conEnlace ? <Link to={`/activos?empresa=${a.empresa}&nodo=${a._id}`} className="text-blue-700 hover:underline">{a.nombre}</Link> : a.nombre}
                  {a.activo === false && <span className="ml-2 text-xs font-normal text-gray-500">Dado de baja</span>}
                </p>
                <p className="text-xs text-gray-500 break-words">{[a.codigo, a.ruta].filter(Boolean).join(", en ")}</p>
              </div>
              {editable && (
                <button type="button" onClick={() => (guardado ? setPorQuitar(a) : quitar(a))} aria-label={`Quitar ${a.nombre}`}
                  className="text-gray-400 hover:text-red-600 leading-none p-1">✕</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && (empresaId
        ? <button type="button" onClick={abrir} className="text-sm text-blue-600 hover:underline">{equipos.length ? "+ Agregar o cambiar equipos" : "+ Elegir del árbol"}</button>
        : <p className="text-xs text-gray-500">Elige primero una empresa registrada.</p>)}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {porQuitar && (
        <ConfirmacionAccion mensaje={`¿Quitar ${porQuitar.nombre}? ${alQuitar}`} textoConfirmar="Quitar"
          onCancelar={() => setPorQuitar(null)} onConfirmar={() => quitar(porQuitar)} />
      )}
      {/* Fuera del <form> que contenga la lista: Enter en su búsqueda lo enviaría. */}
      {empresa && createPortal(
        <SelectorActivos empresa={empresa} planta={planta} elegidos={equipos.map((a) => a._id)} onClose={() => setEmpresa(null)}
          onListo={(lista) => { setEmpresa(null); onCambio(lista); }} />, document.body
      )}
    </div>
  );
}
