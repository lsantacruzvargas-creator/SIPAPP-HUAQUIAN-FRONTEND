import { useState } from "react";
import { fetchAuth, getUsuario, mensajeError } from "../utils/fetchAuth";
import { useInforme } from "../utils/useInforme";
import { bloqueadoPorPago } from "./detalleShared";
import CamposInforme from "./CamposInforme";

export default function FormInformeTecnico({ ordenTrabajo, tipo, informeExistente, onClose, onGuardado }) {
  const esEdicion = !!informeExistente;
  // Un informe nuevo hereda el bloqueo de su OT; las respuestas de POST/PUT no traen el flag.
  const bloqueado = bloqueadoPorPago(
    { bloqueadoPorPago: informeExistente?.bloqueadoPorPago ?? ordenTrabajo?.bloqueadoPorPago },
    getUsuario()?.rol,
  );
  const form = useInforme({ ordenTrabajo, tipo, informe: informeExistente });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const guardar = async () => {
    setGuardando(true);
    setError("");
    const payload = esEdicion ? form.contenido : { ordenTrabajo: ordenTrabajo._id, tipo, ...form.contenido };
    try {
      const res = await fetchAuth(
        esEdicion ? `/informes-tecnicos/${informeExistente._id}` : "/informes-tecnicos",
        {
          method: esEdicion ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (res.ok) {
        const data = await res.json();
        onGuardado(data);
      } else {
        setError(await mensajeError(res, "Error al guardar el informe."));
      }
    } catch {
      setError("No se pudo conectar con el servidor. Tus cambios siguen en pantalla: inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  if (!form.def) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-gray-50 flex flex-col">
      <div className="shrink-0 bg-white border-b border-gray-100 shadow-sm flex items-center justify-between px-8 py-4">
        <div>
          <h3 className="font-semibold text-gray-800 text-lg">{esEdicion ? "Editar informe" : form.def.label}</h3>
          <p className="text-xs text-gray-400 font-mono mt-0.5">{ordenTrabajo.codigo}{esEdicion ? ` — ${informeExistente.codigo}` : ""}</p>
        </div>
        <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className={`${form.porBloques ? "max-w-6xl" : "max-w-4xl"} mx-auto px-8 py-8 space-y-5`}>
          {bloqueado && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              La OT de este informe ya está pagada — de solo lectura. Solo Jefatura puede editarlo.
            </p>
          )}
          <CamposInforme form={form} soloLectura={bloqueado} />

          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      </div>

      <div className="shrink-0 bg-white border-t border-gray-100 px-8 py-4 flex gap-3 justify-end">
        <button type="button" onClick={onClose} className="text-sm border border-gray-300 px-5 py-2.5 rounded-lg hover:bg-gray-50 transition">
          Cancelar
        </button>
        <button type="button" onClick={guardar} disabled={guardando || bloqueado}
          className="text-sm bg-amber-500 text-white px-5 py-2.5 rounded-lg hover:bg-amber-600 disabled:opacity-50 transition font-medium">
          {guardando ? "Guardando…" : esEdicion ? "Guardar cambios" : "Guardar informe"}
        </button>
      </div>
    </div>
  );
}
