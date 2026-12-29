import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorCarga from "../components/ErrorCarga";
import EditorPlantilla from "../components/proyectos/EditorPlantilla";
import Modal, { Campo } from "../components/mantenimiento/Modal";
import { avisar } from "../utils/avisar";
import { getUsuario } from "../utils/fetchAuth";
import { api } from "../utils/mantenimiento";
import { cuantos, ROLES_PLANTILLAS, TIPOS } from "../utils/proyectos";

function ModalDuplicar({ plantilla, onClose, onListo }) {
  const [nombre, setNombre] = useState(`${plantilla.nombre} (copia)`.slice(0, 120));
  return (
    <Modal titulo="Duplicar plantilla" detalle={`Copia las tareas de ${plantilla.nombre}.`} ancho="max-w-md" textoGuardar="Duplicar" valores={nombre} onClose={onClose}
      onGuardar={async () => onListo(await api(`/plantillas-proyecto/${plantilla._id}/duplicar`, "POST", { nombre }))}>
      <Campo label="Nombre de la copia"><input autoFocus required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} className="input-field" /></Campo>
    </Modal>
  );
}

export default function PlantillasProyecto() {
  const [plantillas, setPlantillas] = useState(null);
  const [error, setError] = useState("");
  const [abierta, setAbierta] = useState(null);
  const [duplicando, setDuplicando] = useState(null);
  const [cambiando, setCambiando] = useState("");
  const edita = ROLES_PLANTILLAS.includes(getUsuario()?.rol);
  const cargar = useCallback(() => api("/plantillas-proyecto").then((d) => { setPlantillas(d); setError(""); }).catch((e) => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);

  const activar = async (p) => {
    setCambiando(p._id);
    try {
      await api(`/plantillas-proyecto/${p._id}/activa`, "PATCH", { activa: !p.activa });
      avisar(p.activa ? `${p.nombre} ya no se ofrece en proyectos nuevos.` : `${p.nombre} se ofrece de nuevo.`);
      await cargar();
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setCambiando("");
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div>
        <Link to="/proyectos" className="text-sm text-blue-600 hover:underline">← Volver a Proyectos</Link>
        <h1 className="text-xl font-semibold text-gray-800 mt-2">Plantillas de tareas</h1>
        <p className="text-sm text-gray-600 max-w-2xl">Las tareas con las que empieza cada tipo de proyecto. Los cambios valen para proyectos nuevos: los que ya existen no se modifican.</p>
      </div>
      {error && <ErrorCarga mensaje={error} onReintentar={cargar} className="" />}
      {!plantillas && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {Object.entries(TIPOS).map(([tipo, t]) => [tipo, t, (plantillas || []).filter((p) => p.tipo === tipo)]).filter(([, , lista]) => lista.length).map(([tipo, t, lista]) => (
        <section key={tipo}>
          <h2 className="text-sm font-semibold text-gray-800 mb-2">{t.nombre}</h2>
          <ul className="bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-100">
            {lista.map((p) => (
              <li key={p._id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <button type="button" onClick={() => setAbierta(p)} className="text-sm font-medium text-blue-700 hover:underline text-left break-words">{p.nombre}</button>
                  <p className="text-xs text-gray-500">{cuantos(p.etapas.reduce((n, e) => n + e.tareas.length, 0), "tarea", "tareas")}{!p.activa && ", desactivada"}</p>
                </div>
                {edita && (
                  <div className="flex gap-4 text-sm">
                    <button type="button" onClick={() => setDuplicando(p)} aria-label={`Duplicar ${p.nombre}`} className="text-blue-600 hover:underline">Duplicar</button>
                    <button type="button" disabled={!!cambiando} onClick={() => activar(p)} aria-label={`${p.activa ? "Desactivar" : "Activar"} ${p.nombre}`} className="text-blue-600 hover:underline disabled:opacity-50">
                      {cambiando === p._id ? "Guardando…" : p.activa ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {abierta && <EditorPlantilla plantilla={abierta} soloLectura={!edita} onClose={() => setAbierta(null)} onListo={() => { setAbierta(null); avisar("Plantilla guardada. Vale para los proyectos nuevos."); cargar(); }} />}
      {duplicando && <ModalDuplicar plantilla={duplicando} onClose={() => setDuplicando(null)} onListo={(copia) => { setDuplicando(null); setAbierta(copia); cargar(); }} />}
    </div>
  );
}
