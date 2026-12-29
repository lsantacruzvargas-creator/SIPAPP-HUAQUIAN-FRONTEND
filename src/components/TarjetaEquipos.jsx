import { useEffect, useState } from "react";
import { api } from "../utils/mantenimiento";
import ListaEquipos from "./ListaEquipos";

// Equipos de una cotización, OT u OC ya creada (`tipo`: cotizacion | ot | oc). Se guardan al elegirlos,
// aparte del formulario: no tocan montos, así que también se cambian en documentos enviados o pagados.
// `onCarga(equipos)`: al leerlos y tras cada cambio. `onGuardado(datos)`: en una OT, los datos de la ficha que tomó.
export default function TarjetaEquipos({ tipo, id, empresaId, planta, version, editable, nota, onCarga, onGuardado }) {
  const [equipos, setEquipos] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  // `version` cambia cuando el documento se guardó por otro lado (cambió la empresa, un ítem sumó un equipo).
  useEffect(() => {
    let vigente = true;
    api(`/vinculos/${tipo}/${id}`)
      .then((lista) => { if (vigente) { setEquipos(lista); onCarga?.(lista); } })
      .catch((e) => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipo, id, version]);

  const guardar = async (lista) => {
    setGuardando(true);
    setError("");
    try {
      const r = await api(`/vinculos/${tipo}/${id}`, "PUT", { activos: lista.map((a) => a._id) });
      setEquipos(r.equipos);
      onCarga?.(r.equipos);
      onGuardado?.(r.datos);
    } catch (e) {
      setError(e.message);
    }
    setGuardando(false);
  };

  return (
    <section className="space-y-3" aria-busy={guardando}>
      <div className="flex items-center gap-2">
        <span className="w-1.5 h-5 rounded-full bg-teal-500" />
        <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Equipos{equipos?.length ? ` (${equipos.length})` : ""}</h2>
        {guardando && <span className="text-xs text-gray-500">Guardando…</span>}
      </div>
      {!equipos && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {equipos && (
        <ListaEquipos equipos={equipos} empresaId={empresaId} planta={planta} editable={editable && !guardando} enlazar
          vacio="Sin equipos del árbol." onCambio={guardar} />
      )}
      {nota && equipos?.length > 1 && <p className="text-xs text-gray-500">{nota}</p>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
