import { useState } from "react";
import { nombreEmpresa } from "../../utils/activos";
import { comoGuia, nombreEquipo } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { useCarga } from "../../utils/useCarga";
import ErrorCarga from "../ErrorCarga";
import Modal, { Campo } from "../mantenimiento/Modal";
import ElegirOT from "./ElegirOT";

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
