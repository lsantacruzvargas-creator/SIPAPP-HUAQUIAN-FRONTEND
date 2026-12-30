import { useState } from "react";
import { Link } from "react-router-dom";
import { nombreEmpresa, sinTildes } from "../../utils/activos";
import { getUsuario } from "../../utils/fetchAuth";
import { comoGuia, esOtraSerie, nombreEquipo } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { ROLES_TECNICO } from "../../utils/roles";
import { useCarga } from "../../utils/useCarga";
import ErrorCarga from "../ErrorCarga";
import Modal, { Campo } from "../mantenimiento/Modal";

const CERCANIA = { 3: "Ya es de este equipo", 2: "Lleva su serie", 1: "Es de su cliente" };

function ElegirOT({ equipo, ordenes, elegida, onElegir }) {
  const [busqueda, setBusqueda] = useState("");
  const q = sinTildes(busqueda).trim();
  const visibles = ordenes.filter((o) => sinTildes([o.numero, o.titulo, o.principal, nombreEmpresa(o.empresa)].join(" ")).includes(q));
  if (!ordenes.length) {
    return (
      <p className="text-sm text-gray-700">
        {ROLES_TECNICO.includes(getUsuario()?.rol)
          ? "No tienes ninguna OT abierta asignada. Pide a tu planner, a coordinación o a jefatura que te asigne una: el informe se guarda dentro de ella."
          : <>No hay OT abiertas. Crea una en <Link to="/ordenes-trabajo" className="text-blue-600 hover:underline">Órdenes de Trabajo</Link>: el informe se guarda dentro de ella.</>}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {ordenes.length > 6 && <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar OT" placeholder="Buscar por número, título o cliente" className="input-field" />}
      <ul className="border border-gray-200 rounded-lg divide-y divide-gray-100 max-h-72 overflow-y-auto">
        {visibles.slice(0, 50).map((o) => (
          <li key={o._id}>
            <label className="flex gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50 has-checked:bg-blue-50">
              <input type="radio" name="orden" checked={elegida?._id === o._id} onChange={() => onElegir(o)} className="mt-1 shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm text-gray-800 break-words"><b className="font-medium">OT {o.numero}</b> {o.titulo}</span>
                <span className="block text-xs text-gray-500">{[o.principal && `parte de: ${o.principal}`, nombreEmpresa(o.empresa), CERCANIA[o.cercania]].filter(Boolean).join(" · ")}</span>
                {esOtraSerie(o.serie, equipo.serie) && <span className="block text-xs text-amber-700">Lleva escrita la serie {o.serie}. Revisa que sea la OT correcta.</span>}
              </span>
            </label>
          </li>
        ))}
        {!visibles.length && <li className="px-3 py-2.5 text-sm text-gray-600">Ninguna OT coincide.</li>}
      </ul>
      {visibles.length > 50 && <p className="text-xs text-gray-500">Se muestran 50 de {visibles.length}. Escribe en el buscador para encontrar la tuya.</p>}
    </div>
  );
}

// Se repite un informe (`guia`) o un procedimiento (`plantilla`). En qué equipo y en qué OT se va a repetir. `onListo` recibe todo cargado para empezar a llenar.
export default function ModalRepetir({ guia, plantilla, equipoInicial, equipos, onClose, onListo }) {
  const [equipoId, setEquipoId] = useState(equipoInicial);
  const [orden, setOrden] = useState(null);
  const { datos, error, reintentar } = useCarga(`/know-how/repeticiones/ordenes?equipo=${equipoId}`);
  // Si una sola OT es claramente la del equipo, viene elegida.
  const seguras = datos?.ordenes.filter((o) => o.cercania >= 2) || [];
  const elegida = orden || (seguras.length === 1 ? seguras[0] : null);
  const empezar = async () => {
    if (!elegida) throw new Error("Elige la OT donde se guardará el informe.");
    const [completa, fuente] = await Promise.all([api(`/know-how/repeticiones/ordenes/${elegida._id}?equipo=${equipoId}`), api(guia ? `/know-how/informes/${guia._id}` : `/know-how/procedimientos/${plantilla._id}`)]);
    onListo({ orden: completa, equipo: datos.equipo, ...(guia ? { guia: fuente } : { plantilla: comoGuia(fuente) }) });
  };
  return (
    <Modal titulo="Repetir procedimiento" detalle={`Se abrirá un informe en blanco con ${guia ? `el ${guia.codigo}` : `los pasos de "${plantilla.nombre}"`} al lado como guía.`} textoGuardar="Empezar" onClose={onClose} onGuardar={empezar}>
      <Campo label="Equipo en el que vas a trabajar">
        <select value={equipoId} onChange={(e) => { setEquipoId(e.target.value); setOrden(null); }} className="input-field">
          {equipos.map((e) => <option key={e._id} value={e._id}>{[nombreEquipo(e), nombreEmpresa(e.empresa)].filter(Boolean).join(", ")}</option>)}
        </select>
      </Campo>
      <fieldset className="space-y-2">
        <legend className="text-xs text-gray-500 mb-1">OT donde se guardará el informe</legend>
        {error && <ErrorCarga mensaje={error} onReintentar={reintentar} className="" />}
        {!datos && !error && <p className="text-sm text-gray-500">Buscando OT…</p>}
        {datos && <ElegirOT key={equipoId} equipo={datos.equipo} ordenes={datos.ordenes} elegida={elegida} onElegir={setOrden} />}
        {elegida && elegida.cercania < 3 && <p className="text-xs text-gray-600">Al guardar, la OT {elegida.numero} quedará enlazada a este equipo.</p>}
      </fieldset>
    </Modal>
  );
}
