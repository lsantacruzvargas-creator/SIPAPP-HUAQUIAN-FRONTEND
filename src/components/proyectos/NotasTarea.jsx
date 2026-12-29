import { useState } from "react";
import Modal, { Campo } from "../mantenimiento/Modal";
import { avisar } from "../../utils/avisar";
import { formatearFechaHora } from "../../utils/fecha";
import { cuantos } from "../../utils/proyectos";

const MAX = 2000; // igual que MAX_NOTA en el servidor
const VISIBLES = 3;
const cuando = (f) => formatearFechaHora(f, { dateStyle: "short", timeStyle: "short" });

function ModalNota({ nota, ruta, cambiar, onClose }) {
  const [texto, setTexto] = useState(nota.texto);
  return (
    <Modal titulo="Corregir anotación" detalle="Lo que decía antes queda en la bitácora del proyecto." ancho="max-w-lg" valores={texto} onClose={onClose} onGuardar={async () => {
      if (texto.trim() !== nota.texto) {
        await cambiar(`${ruta}/${nota._id}`, "PATCH", { texto });
        avisar("Anotación corregida.");
      }
      onClose();
    }}>
      <Campo label="Anotación"><textarea autoFocus required rows={6} maxLength={MAX} value={texto} onChange={(e) => setTexto(e.target.value)} className="input-field" /></Campo>
    </Modal>
  );
}

// La bitácora de una tarea, de la más antigua a la más reciente. Las largas muestran las últimas.
export function ListaNotas({ tarea, cambiar }) {
  const [todas, setTodas] = useState(false);
  const [editando, setEditando] = useState(null);
  const { notas } = tarea;
  if (!notas.length) return null;
  const ocultas = todas ? 0 : Math.max(0, notas.length - VISIBLES);
  return (
    <div className="mt-2 space-y-2">
      {ocultas > 0 && <button type="button" onClick={() => setTodas(true)} className="text-xs text-blue-600 hover:underline py-1">Ver {cuantos(ocultas, "anotación anterior", "anotaciones anteriores")}</button>}
      <ul aria-label={`Anotaciones de ${tarea.texto}`} className="space-y-2">
        {notas.slice(ocultas).map((n) => (
          <li key={n._id} className="border-l-2 border-gray-200 pl-3">
            <p className="text-sm text-gray-700 whitespace-pre-line break-words">{n.texto}</p>
            <p className="text-xs text-gray-500 flex flex-wrap gap-x-3">
              <span>{n.usuario}, {cuando(n.fecha)}</span>
              {n.editadaEn && <span>Corregida el {cuando(n.editadaEn)}</span>}
              {n.editable && <button type="button" onClick={() => setEditando(n)} aria-label={`Corregir la anotación: ${n.texto.slice(0, 60)}`} className="text-blue-600 hover:underline">Corregir</button>}
            </p>
          </li>
        ))}
      </ul>
      {editando && <ModalNota nota={editando} ruta={`/tareas/${tarea._id}/notas`} cambiar={cambiar} onClose={() => setEditando(null)} />}
    </div>
  );
}

// Al guardar, el cuadro queda vacío y listo para la siguiente. `texto` es un borrador: no se pierde al cambiar de página.
export function NuevaNota({ tarea, texto, setTexto, cambiar }) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      await cambiar(`/tareas/${tarea._id}/notas`, "POST", { texto });
      setTexto("");
      avisar("Anotación guardada.");
    } catch (err) {
      setError(err.message);
    }
    setGuardando(false);
  };
  return (
    <form onSubmit={guardar} className="space-y-2 rounded-lg bg-gray-50 p-3 mt-2">
      <Campo label="Anotación nueva" ayuda="Se guarda con tu nombre, fecha y hora. También la ven los técnicos: no escribas montos.">
        <textarea autoFocus required rows={3} maxLength={MAX} readOnly={guardando} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Medidas, datos del equipo, lo que se hizo o se acordó" className="input-field" />
      </Campo>
      <button type="submit" disabled={guardando || !texto.trim()} className="btn-primary">{guardando ? "Guardando…" : "Guardar anotación"}</button>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </form>
  );
}
