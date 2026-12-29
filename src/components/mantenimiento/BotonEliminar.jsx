import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { api } from "../../utils/mantenimiento";
import ConfirmacionAccion from "../ConfirmacionAccion";

// `que`: "la hoja de ruta HR-0001 Limpieza". Si el servidor lo impide, el motivo sale en la misma ventana.
export default function BotonEliminar({ que, ruta, onListo }) {
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const eliminar = async () => {
    setOcupado(true);
    setError("");
    try {
      await api(ruta, "DELETE");
      avisar(`Se eliminó ${que}.`);
      onListo();
    } catch (e) {
      setError(e.message);
      setOcupado(false);
    }
  };
  return (
    <>
      <button type="button" onClick={() => { setError(""); setAbierto(true); }} className="text-sm text-red-600 hover:underline">Eliminar</button>
      {abierto && (
        <ConfirmacionAccion mensaje={`¿Eliminar ${que}? No se puede deshacer.`} textoConfirmar="Eliminar" procesando={ocupado} error={error}
          onCancelar={() => setAbierto(false)} onConfirmar={eliminar} />
      )}
    </>
  );
}
