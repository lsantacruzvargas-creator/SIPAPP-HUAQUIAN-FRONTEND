import { useState } from "react";
import Modal, { Campo } from "../mantenimiento/Modal";

// Una acción que exige escribir por qué. Si el servidor la rechaza, el texto se conserva.
export default function ModalMotivo({ titulo, detalle, label = "Motivo", max = 1000, textoGuardar, onClose, onGuardar, children }) {
  const [motivo, setMotivo] = useState("");
  return (
    <Modal titulo={titulo} detalle={detalle} ancho="max-w-md" textoGuardar={textoGuardar} valores={motivo} onClose={onClose}
      onGuardar={() => {
        if (!motivo.trim()) return Promise.reject(new Error("Escribe el motivo."));
        return onGuardar(motivo.trim());
      }}>
      {children}
      <Campo label={label}>
        <textarea autoFocus required rows={3} maxLength={max} value={motivo} onChange={(e) => setMotivo(e.target.value)} className="input-field" />
      </Campo>
    </Modal>
  );
}
