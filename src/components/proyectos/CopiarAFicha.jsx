import { useState } from "react";
import { avisar } from "../../utils/avisar";
import Modal, { Campo } from "../mantenimiento/Modal";

export default function CopiarAFicha({ archivo, proyecto, cambiar, onClose }) {
  const enServicio = proyecto.activos.filter((a) => a.activo);
  const [activo, setActivo] = useState(enServicio.length === 1 ? enServicio[0]._id : "");
  return (
    <Modal titulo="Copiar a la ficha del equipo" detalle={archivo.nombre} ancho="max-w-md" textoGuardar="Copiar" valores={activo} onClose={onClose} onGuardar={async () => {
      if (!activo) throw new Error("Elige el equipo.");
      await cambiar(`/archivos/${archivo._id}/copiar`, "POST", { activo });
      avisar(`${archivo.nombre} ya está en la ficha de ${enServicio.find((a) => a._id === activo).nombre}.`);
      onClose();
    }}>
      {enServicio.length ? (
        <Campo label="Equipo" ayuda="Es una copia: borrar una no borra la otra. Los manuales quedan visibles para el cliente en su portal.">
          <select required value={activo} onChange={(e) => setActivo(e.target.value)} className="input-field">
            <option value="">Elegir equipo</option>
            {enServicio.map((a) => <option key={a._id} value={a._id}>{a.nombre} ({a.codigo})</option>)}
          </select>
        </Campo>
      ) : <p className="text-sm text-gray-700">El proyecto no tiene equipos en servicio. Elígelos primero en Equipos.</p>}
    </Modal>
  );
}
