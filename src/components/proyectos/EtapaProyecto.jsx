import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { formatearFecha } from "../../utils/fecha";
import { fechaYMD } from "../../utils/mantenimiento";
import { etapaDe, numeroEtapa } from "../../utils/proyectos";
import { useBorrador } from "../../utils/useBorrador";
import { Campo } from "../mantenimiento/Modal";
import PasarEtapa from "./PasarEtapa";
import SelectPersona from "./SelectPersona";
import TareaProyecto from "./TareaProyecto";

function AgregarTarea({ proyectoId, clave, cambiar }) {
  const [texto, setTexto] = useBorrador(`tarea:${proyectoId}:${clave}`);
  const [abierto, setAbierto] = useState(!!texto);
  const [obligatoria, setObligatoria] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  if (!abierto) return <button type="button" onClick={() => setAbierto(true)} className="text-sm text-blue-600 hover:underline">+ Agregar tarea</button>;

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      await cambiar(`/etapas/${clave}/tareas`, "POST", { texto, obligatoria });
      avisar("Tarea agregada.");
      setTexto("");
      setObligatoria(false);
    } catch (err) {
      setError(err.message);
    }
    setGuardando(false);
  };
  return (
    <form onSubmit={guardar} className="flex flex-wrap items-center gap-3 rounded-lg bg-gray-50 p-3">
      <input autoFocus required maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Tarea nueva" placeholder="Qué hay que hacer" className="input-field basis-full sm:basis-0 sm:grow" />
      <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={obligatoria} onChange={(e) => setObligatoria(e.target.checked)} /> Obligatoria</label>
      <button type="submit" disabled={guardando} className="btn-primary">{guardando ? "Guardando…" : "Agregar"}</button>
      <button type="button" onClick={() => { setTexto(""); setAbierto(false); }} className="btn-secondary">{texto ? "Cancelar" : "Cerrar"}</button>
      {error && <p role="alert" className="text-sm text-red-600 basis-full">{error}</p>}
    </form>
  );
}

function PlanEtapa({ etapa, personas, cambiar }) {
  const guardar = async (cambios) => {
    try {
      await cambiar(`/etapas/${etapa.clave}`, "PUT", cambios);
      avisar("Etapa actualizada.");
    } catch (e) {
      avisar(e.message, { error: true });
    }
  };
  // La fecha se guarda al salir del campo: escribirla a mano pasa por valores a medias.
  const [fecha, setFecha] = useState(etapa.fechaPlan || "");
  return (
    <div className="flex flex-wrap gap-3">
      <Campo label="A cargo de la etapa"><SelectPersona personas={personas} valor={etapa.responsable} onCambio={(p) => guardar({ responsable: p?._id || null })} /></Campo>
      <Campo label="Fecha prevista">
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} onBlur={() => { if (fecha !== (etapa.fechaPlan || "")) guardar({ fechaPlan: fecha || null }); }} className="input-field" />
      </Campo>
    </div>
  );
}

export default function EtapaProyecto({ proyecto, clave, personas, cambiar, recargar, onVer, onTab }) {
  const etapa = proyecto.etapas.find((e) => e.clave === clave);
  const esActual = clave === proyecto.etapaActual;
  const { puede } = proyecto;
  const terminada = !!etapa.fin;
  const situacion = terminada ? `Terminada el ${formatearFecha(etapa.fin)}`
    : esActual ? `En curso desde el ${formatearFecha(etapa.inicio)}`
      : numeroEtapa(clave) < numeroEtapa(proyecto.etapaActual) ? "Terminada" : "Todavía no empieza";
  const plan = [etapa.responsable && `A cargo de ${etapa.responsable.nombre}`, etapa.fechaPlan && `Prevista para el ${fechaYMD(etapa.fechaPlan)}`].filter(Boolean).join(". ");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-800">{etapaDe(clave).nombre}</h2>
          <p className="text-sm text-gray-500">{situacion}{!puede.editar && plan && `. ${plan}`}</p>
          {!esActual && proyecto.estado !== "terminado" && (
            <p className="text-sm text-gray-600 mt-1">El proyecto está en {etapaDe(proyecto.etapaActual).nombre}.{" "}
              <button type="button" onClick={() => onVer(proyecto.etapaActual)} className="text-blue-600 hover:underline">Ver la etapa actual</button>
            </p>
          )}
        </div>
        {puede.editar && <PlanEtapa key={etapa.fechaPlan} etapa={etapa} personas={personas} cambiar={cambiar} />}
      </div>
      {etapa.paso?.motivo && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm">
          <p>{etapa.paso.usuario} autorizó pasar con pendientes. Motivo: {etapa.paso.motivo}</p>
          <ul className="list-disc pl-5 mt-1">{etapa.paso.pendientes.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}
      {etapa.tareas.length === 0 && <p className="text-sm text-gray-500">Esta etapa no tiene tareas.</p>}
      <ul className="divide-y divide-gray-100">
        {etapa.tareas.map((t) => (
          <TareaProyecto key={t._id} tarea={t} proyecto={proyecto} clave={clave} personas={personas} cambiar={cambiar} recargar={recargar} onTab={onTab} />
        ))}
      </ul>
      {clave === "cierre" && <button type="button" onClick={() => onTab("pruebas")} className="btn-secondary">Preparar el informe de cierre</button>}
      {puede.tareas && <AgregarTarea proyectoId={proyecto._id} clave={clave} cambiar={cambiar} />}
      {esActual && proyecto.estado === "activo" && <PasarEtapa proyecto={proyecto} cambiar={cambiar} onVer={onVer} onTab={onTab} />}
    </div>
  );
}
