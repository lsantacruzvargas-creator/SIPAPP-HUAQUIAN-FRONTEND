import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { api } from "../../utils/mantenimiento";
import Modal, { Campo } from "../mantenimiento/Modal";

// Une un repetido con el que queda. `que`: "modelos" o "equipos". `opciones`: [{ _id, nombre }].
export default function ModalUnir({ que, repetido, opciones, onClose, onListo }) {
  const [en, setEn] = useState(opciones.length === 1 ? opciones[0]._id : "");
  const guardar = async () => {
    if (!en) throw new Error("Elige cuál queda.");
    await api(`/know-how/${que}/${repetido._id}/unir`, "POST", { en });
    avisar(`${repetido.nombre} se unió. Se puede separar cuando quieras.`);
    onListo(en);
  };
  return (
    <Modal titulo={`Unir ${repetido.nombre}`} ancho="max-w-lg" textoGuardar="Unir" valores={en} onClose={onClose} onGuardar={guardar}>
      <p className="text-sm text-gray-700">{que === "modelos"
        ? "Úsalo cuando el mismo modelo se escribió de dos formas. Sus equipos pasarán a verse con el que queda."
        : "Úsalo cuando el mismo equipo se registró dos veces. Su historial se verá junto con el que queda."} No se borra nada y se puede deshacer.</p>
      <Campo label="¿Cuál queda?">
        <select value={en} onChange={(e) => setEn(e.target.value)} className="input-field">
          <option value="">Elegir</option>
          {opciones.map((o) => <option key={o._id} value={o._id}>{o.nombre}</option>)}
        </select>
      </Campo>
      {!opciones.length && <p className="text-sm text-gray-600">No hay otro con el que unirlo.</p>}
    </Modal>
  );
}
// Lista de los que se unieron, con "Separar" si `ordena`.
export function Unidos({ que, unidos, ordena, onListo }) {
  const [ocupado, setOcupado] = useState("");
  const separar = async (u) => {
    setOcupado(u._id);
    try {
      await api(`/know-how/${que}/${u._id}/separar`, "POST");
      avisar(`${u.nombre} se separó.`);
      onListo();
    } catch (e) { avisar(e.message, { error: true }); }
    setOcupado("");
  };
  return (
    <ul className="space-y-1">
      {unidos.map((u) => (
        <li key={u._id} className="text-sm text-gray-800">{u.nombre}
          {ordena && <button type="button" disabled={!!ocupado} onClick={() => separar(u)} aria-label={`Separar ${u.nombre}`} className="ml-3 text-blue-600 hover:underline disabled:opacity-50">{ocupado === u._id ? "Separando…" : "Separar"}</button>}
        </li>
      ))}
    </ul>
  );
}
