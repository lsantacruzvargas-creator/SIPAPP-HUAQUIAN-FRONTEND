import { useState, useEffect } from "react";
import { fetchAuth, mensajeError } from "../utils/fetchAuth";
import { avisar } from "../utils/avisar";
import { useCambios, useDescartar } from "../utils/useDescartar";
import { api } from "../utils/mantenimiento";
import { INP } from "../utils/cotizacionItems";

const ESTADOS = ["pendiente", "en progreso", "terminado", "completado"];
const CATEGORIAS_SERVICIO = ["SOPORTE", "DEVOLUCION", "DIAGNOSTICO", "GARANTIA", "MANTENIMIENTO", "REPARACION", "PRESTAMO", "SUMINISTRO", "MANTENIMIENTO EN PLANTA"];

const colorEstado = (e, activo) => {
  if (!activo) return "bg-gray-100 text-gray-500 hover:bg-gray-200";
  if (e === "completado") return "bg-teal-600 text-white";
  if (e === "terminado")  return "bg-green-600 text-white";
  if (e === "en progreso") return "bg-blue-600 text-white";
  return "bg-amber-500 text-white";
};

export default function ModalNuevaSubOT({ padre, onClose, onCreada }) {
  const [form, setForm] = useState({
    titulo: "", descripcion: "",
    // MIC/Línea, Backup y Entregado por se heredan del padre por defecto —
    // el técnico puede sobrescribirlos antes de crear si esta sub-OT difiere.
    micLinea: padre.micLinea || "", backup: padre.backup || "", categorizacionTaller: "",
    personalAsignado: "", estado: "pendiente", observaciones: "", entregadoPor: padre.entregadoPor || "",
    fechaEntrega: "", numeroGuiaRemision: "",
    // Encargado Prueba / Encargado Intervención heredan del padre por
    // defecto — cada sub-OT puede tener su propio par de técnicos si la
    // sub-tarea lo requiere.
    encargado: padre.encargado || "", encargado2: padre.encargado2 || "",
    // Datos del equipo — heredan del padre por defecto, igual que MIC/Línea
    // y Backup (misma lógica de default en el backend, POST /:id/sub-ot).
    equipoMarca: padre.equipoMarca || "", equipoModelo: padre.equipoModelo || "",
    equipoCodigo: padre.equipoCodigo || "", equipoTag: padre.equipoTag || "",
    equipoPotencia: padre.equipoPotencia || "", equipoSerie: padre.equipoSerie || "",
  });
  const [usuarios, setUsuarios] = useState([]);
  const [tecnicos, setTecnicos] = useState([]);
  const [equipos, setEquipos] = useState([]); // los de la OT principal
  const [elegidos, setElegidos] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const cambios = useCambios(form);
  const { cerrar, dialogo } = useDescartar(cambios || elegidos.length !== equipos.length, onClose);

  useEffect(() => {
    api(`/vinculos/ot/${padre._id}`).then((lista) => { setEquipos(lista); setElegidos(lista.map((e) => e._id)); }).catch((e) => setError(e.message));
    fetchAuth("/personal/lista").then((r) => r.ok && r.json().then(setUsuarios));
    // Encargado Prueba / Encargado Intervención se eligen entre los
    // usuarios con login y rol "tecnico" (distinto de "Personal asignado",
    // que sigue siendo del catálogo de Personal) — ver Fase 13.
    fetchAuth("/usuarios/lista").then((r) => r.ok && r.json()).then((u) => setTecnicos((u || []).filter((x) => ["tecnico", "tecnico_prueba", "tecnico_intervencion"].includes(x.rol))));
  }, [padre._id]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const guardar = async () => {
    if (!form.titulo.trim()) return setError("El título es obligatorio.");
    if (equipos.length && !elegidos.length) return setError("Elige al menos un equipo.");
    if (!form.categorizacionTaller) return setError("La categorización de servicio es obligatoria.");
    setError(""); setGuardando(true);

    const body = { ...form, activos: elegidos };
    // Los datos heredados son de la OT completa: con una parte de sus equipos, el servidor toma los de la ficha.
    if (elegidos.length < equipos.length) Object.keys(body).filter((c) => c.startsWith("equipo")).forEach((c) => delete body[c]);
    if (!body.personalAsignado) delete body.personalAsignado;
    if (!body.fechaEntrega) delete body.fechaEntrega;

    try {
      const res = await fetchAuth(`/ordenes-trabajo/${padre._id}/sub-ot`, { method: "POST", body: JSON.stringify(body) });
      if (res.ok) {
        const nueva = await res.json();
        avisar(`Se creó la Sub-OT ${nueva.numeroOT || nueva.codigo}.`);
        return onCreada(nueva);
      }
      setError(await mensajeError(res, "No se pudo crear la Sub-OT."));
    } catch {
      setError("No hay conexión con el servidor. Lo que escribiste sigue aquí: intenta de nuevo.");
    }
    setGuardando(false);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">

        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div>
            <h3 className="font-semibold text-gray-800">Nueva Sub-OT</h3>
            <p className="text-xs text-gray-400 font-mono mt-0.5">Sub-OT de {padre.numeroOT || padre.codigo}</p>
          </div>
          <button type="button" onClick={cerrar} className="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Título *</label>
            <input name="titulo" value={form.titulo} onChange={handleChange}
              placeholder="Título de la sub-tarea" className={`w-full ${INP}`} />
          </div>

          <div>
            <label className="text-xs text-gray-500 block mb-1">Descripción</label>
            <textarea name="descripcion" value={form.descripcion} onChange={handleChange}
              rows={2} className={`w-full ${INP} resize-none`} placeholder="Detalle del trabajo…" />
          </div>

          {equipos.length > 1 && (
            <fieldset>
              <legend className="text-xs text-gray-500 mb-1">Equipos en los que se trabaja</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                {equipos.map((e) => (
                  <label key={e._id} className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={elegidos.includes(e._id)}
                      onChange={() => setElegidos((prev) => (prev.includes(e._id) ? prev.filter((id) => id !== e._id) : [...prev, e._id]))} />
                    {e.nombre} <span className="text-xs text-gray-500">{e.codigo}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">MIC/Línea</label>
              <input name="micLinea" value={form.micLinea} onChange={handleChange} className={`w-full ${INP}`} />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Backup</label>
              <input name="backup" value={form.backup} onChange={handleChange} className={`w-full ${INP}`} />
            </div>
          </div>

          <div hidden className="border border-gray-100 rounded-xl p-4 bg-gray-50/50">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Datos del equipo</p>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-xs text-gray-500 block mb-1">Equipo/Marca</label>
                <input name="equipoMarca" value={form.equipoMarca} onChange={handleChange} className={`w-full ${INP}`} />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1">Modelo</label>
                <input name="equipoModelo" value={form.equipoModelo} onChange={handleChange} className={`w-full ${INP}`} />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1">Código</label>
                <input name="equipoCodigo" value={form.equipoCodigo} onChange={handleChange} className={`w-full ${INP}`} />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1">Tag</label>
                <input name="equipoTag" value={form.equipoTag} onChange={handleChange} className={`w-full ${INP}`} />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1">Potencia</label>
                <input name="equipoPotencia" value={form.equipoPotencia} onChange={handleChange} className={`w-full ${INP}`} />
              </div>
              <div>
                <label className="text-xs text-gray-500 block mb-1">S/N</label>
                <input name="equipoSerie" value={form.equipoSerie} onChange={handleChange} className={`w-full ${INP}`} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Categorización de servicio *</label>
              <select name="categorizacionTaller" value={form.categorizacionTaller} onChange={handleChange} className={`w-full ${INP}`}>
                <option value="">Seleccionar categoría…</option>
                {CATEGORIAS_SERVICIO.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div hidden>
              <label className="text-xs text-gray-500 block mb-1">Personal asignado</label>
              <select name="personalAsignado" value={form.personalAsignado} onChange={handleChange} className={`w-full ${INP}`}>
                <option value="">Sin asignar</option>
                {usuarios.map((u) => <option key={u._id} value={u._id}>{u.nombre}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Encargado Prueba</label>
              <select name="encargado" value={form.encargado} onChange={handleChange} className={`w-full ${INP}`}>
                <option value="">Sin asignar</option>
                {tecnicos.filter((t) => t.rol === "tecnico_prueba").map((t) => <option key={t._id} value={t.nombre}>{t.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Encargado Intervención</label>
              <select name="encargado2" value={form.encargado2} onChange={handleChange} className={`w-full ${INP}`}>
                <option value="">Sin asignar</option>
                {tecnicos.filter((t) => t.rol === "tecnico_intervencion").map((t) => <option key={t._id} value={t.nombre}>{t.nombre}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500 block mb-2">Estado</label>
            <div className="flex gap-2">
              {ESTADOS.map((e) => (
                <button key={e} type="button" onClick={() => setForm({ ...form, estado: e })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium capitalize transition ${colorEstado(e, form.estado === e)}`}>
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Entregado por</label>
              <input name="entregadoPor" value={form.entregadoPor} onChange={handleChange} className={`w-full ${INP}`} />
            </div>
            <div hidden>
              <label className="text-xs text-gray-500 block mb-1">Fecha de entrega</label>
              <input type="date" name="fechaEntrega" value={form.fechaEntrega} onChange={handleChange} className={`w-full ${INP}`} />
            </div>
          </div>

          <div hidden>
            <label className="text-xs text-gray-500 block mb-1">Guía de salida</label>
            <input name="numeroGuiaRemision" value={form.numeroGuiaRemision} onChange={handleChange}
              placeholder="—" className={`w-full ${INP}`} />
          </div>

          <div>
            <label className="text-xs text-gray-500 block mb-1">Observaciones</label>
            <textarea name="observaciones" value={form.observaciones} onChange={handleChange}
              rows={2} className={`w-full ${INP} resize-none`} />
          </div>

        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          {error && <p role="alert" className="text-sm text-red-600 mr-auto">{error}</p>}
          <button type="button" onClick={cerrar}
            className="text-sm border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 transition">
            Cancelar
          </button>
          <button type="button" onClick={guardar} disabled={guardando}
            className="text-sm bg-emerald-600 text-white px-5 py-2 rounded-lg hover:bg-emerald-700 disabled:opacity-50 transition font-medium">
            {guardando ? "Creando…" : "Crear Sub-OT"}
          </button>
        </div>
      </div>
      {dialogo}
    </div>
  );
}
