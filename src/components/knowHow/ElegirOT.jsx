import { useState } from "react";
import { Link } from "react-router-dom";
import { nombreEmpresa, sinTildes } from "../../utils/activos";
import { getUsuario } from "../../utils/fetchAuth";
import { esOtraSerie } from "../../utils/knowHow";
import { ROLES_TECNICO } from "../../utils/roles";
import { useCarga } from "../../utils/useCarga";
import ErrorCarga from "../ErrorCarga";
import Modal from "../mantenimiento/Modal";

const CERCANIA = { 3: "Ya es de este equipo", 2: "Lleva su serie", 1: "Es de su cliente" };

// `sinSalir`: hay algo a medio llenar, así que no lleva a otra página.
export default function ElegirOT({ equipo, ordenes, elegida, onElegir, sinSalir }) {
  const [busqueda, setBusqueda] = useState("");
  const q = sinTildes(busqueda).trim();
  const visibles = ordenes.filter((o) => sinTildes([o.numero, o.titulo, o.principal, nombreEmpresa(o.empresa)].join(" ")).includes(q));
  if (!ordenes.length) {
    return (
      <p className="text-sm text-gray-700">
        {ROLES_TECNICO.includes(getUsuario()?.rol)
          ? "No tienes ninguna OT abierta asignada. Pide a tu planner, a coordinación o a jefatura que te asigne una: el informe se guarda dentro de ella."
          : sinSalir ? "No hay otra OT abierta. Pide que creen una; mientras tanto, deja esta pantalla abierta."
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

// La OT elegida se cerró antes del primer guardado: se elige otra sin perder lo escrito.
export function CambiarOT({ equipo, onClose, onListo }) {
  const [elegida, setElegida] = useState(null);
  const { datos, error, reintentar } = useCarga(`/know-how/repeticiones/ordenes?equipo=${equipo._id}`);
  const usar = async () => {
    if (!elegida) throw new Error("Elige la OT donde se guardará el informe.");
    onListo(elegida);
  };
  return (
    <Modal titulo="Elegir otra OT" detalle="Lo que escribiste no se pierde." textoGuardar="Usar esta OT" onClose={onClose} onGuardar={usar}>
      {error && <ErrorCarga mensaje={error} onReintentar={reintentar} className="" />}
      {!datos && !error && <p className="text-sm text-gray-500">Buscando OT…</p>}
      {datos && <ElegirOT equipo={datos.equipo} ordenes={datos.ordenes} elegida={elegida} onElegir={setElegida} sinSalir />}
    </Modal>
  );
}
