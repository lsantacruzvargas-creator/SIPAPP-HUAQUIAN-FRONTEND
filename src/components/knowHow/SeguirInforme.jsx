import { useCallback, useEffect, useState } from "react";
import { api } from "../../utils/mantenimiento";
import ErrorCarga from "../ErrorCarga";
import PanelRepetir from "./PanelRepetir";

const abrir = async (id) => {
  const { guia, ...datos } = await api(`/know-how/repeticiones/${id}`);
  const { procedimiento, pasos } = datos.informe;
  return { ...datos, plantilla: procedimiento && { ...procedimiento, pasos }, guia: guia && (await api(`/know-how/informes/${guia._id}`)) };
};

// Abre un informe que se dejó en curso, con su guía si todavía está.
export default function SeguirInforme({ id, onClose, onListo }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const cargar = useCallback(() => abrir(id).then(setDatos).catch((e) => setError(e.message)), [id]);
  useEffect(() => { cargar(); }, [cargar]);
  if (datos) return <PanelRepetir {...datos} onClose={onClose} onListo={onListo} />;
  return (
    <div className="fixed inset-0 z-[70] bg-gray-50 p-6 space-y-4" role="dialog" aria-modal="true" aria-label="Seguir el informe">
      {error ? <ErrorCarga mensaje={error} onReintentar={() => { setError(""); cargar(); }} className="" /> : <p className="text-sm text-gray-500">Cargando…</p>}
      <button type="button" autoFocus onClick={() => onClose(false)} className="btn-secondary">Volver</button>
    </div>
  );
}
