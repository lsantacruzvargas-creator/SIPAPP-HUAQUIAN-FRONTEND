import { useEffect, useState } from "react";
import { avisar, olvidarLocal } from "../../utils/avisar";
import { api, numero } from "../../utils/mantenimiento";
import SelectorMateriales from "../SelectorMateriales";
import BotonEliminar from "./BotonEliminar";
import Modal, { Campo } from "./Modal";
import Listado, { EstadoActivo } from "./Listado";

let sig = 0;
const clave = () => `n${++sig}`;
const tareaNueva = () => ({ clave: clave(), actividad: "", minutos: 0, tecnicos: 1, especialidad: "", paquetes: [] });
const duracion = (min) => (min < 60 ? `${min} min` : `${numero(min / 60)} h`);

function ModalHoja({ hoja, estrategias, especialidades, onClose, onListo }) {
  const [f, setF] = useState(() => ({
    nombre: hoja?.nombre || "", descripcion: hoja?.descripcion || "", estrategia: hoja?.estrategia?._id || "", activo: hoja?.activo ?? true,
    tareas: hoja ? hoja.tareas.map((t) => ({ ...t, clave: t._id })) : [tareaNueva()],
    recursos: hoja ? hoja.recursos.map((r) => ({ ...r, clave: r._id })) : [],
  }));
  const [buscando, setBuscando] = useState(false);
  useEffect(() => olvidarLocal, []);
  const estrategia = estrategias.find((e) => e._id === f.estrategia);
  const cambiar = (lista, i, cambio) => setF({ ...f, [lista]: f[lista].map((x, j) => (i === j ? { ...x, ...cambio } : x)) });
  // Lo quitado vuelve a su lugar con Deshacer, sin tocar lo que se haya escrito después.
  const quitar = (lista, i) => {
    const uno = f[lista][i];
    setF({ ...f, [lista]: f[lista].filter((_, j) => j !== i) });
    if (uno.actividad || uno.descripcion) {
      avisar(`Se quitó "${(uno.actividad || uno.descripcion).slice(0, 60)}".`, { accion: { local: true, texto: "Deshacer", hacer: () => setF((a) => ({ ...a, [lista]: [...a[lista].slice(0, i), uno, ...a[lista].slice(i)] })) } });
    }
  };
  // Los paquetes son de cada estrategia: al cambiarla, las marcas de las tareas ya no valen.
  const cambiarEstrategia = (e) => {
    const { estrategia: antes, tareas } = f;
    olvidarLocal(); // una tarea quitada antes volvería con paquetes de la otra estrategia
    setF({ ...f, estrategia: e.target.value, tareas: tareas.map((t) => ({ ...t, paquetes: [] })) });
    const marcadas = new Map(tareas.filter((t) => t.paquetes.length).map((t) => [t.clave, t.paquetes]));
    if (!marcadas.size) return;
    avisar(`Se quitaron los paquetes marcados en ${marcadas.size === 1 ? "1 tarea" : `${marcadas.size} tareas`}.`, { accion: { local: true, texto: "Deshacer", hacer: () =>
      setF((a) => ({ ...a, estrategia: antes, tareas: a.tareas.map((t) => ({ ...t, paquetes: marcadas.get(t.clave) || [] })) })) } });
  };
  const mover = (i, paso) => {
    const tareas = [...f.tareas];
    [tareas[i], tareas[i + paso]] = [tareas[i + paso], tareas[i]];
    setF({ ...f, tareas });
  };
  const guardar = async () => {
    const body = { ...f, estrategia: f.estrategia || null, tareas: f.tareas.map((t) => ({ ...t, minutos: Number(t.minutos), tecnicos: Number(t.tecnicos) })), recursos: f.recursos.map((r) => ({ ...r, cantidad: Number(r.cantidad) })) };
    onListo(await api(hoja ? `/mantenimiento/hojas-ruta/${hoja._id}` : "/mantenimiento/hojas-ruta", hoja ? "PUT" : "POST", body));
  };

  return (
    <>
      <Modal valores={f} ancho="max-w-4xl" titulo={hoja ? `Editar ${hoja.codigo}` : "Nueva hoja de ruta"} detalle="Qué se hace en el mantenimiento. Los cambios valen para las próximas OT." onClose={onClose} onGuardar={guardar}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Campo label="Nombre"><input autoFocus required maxLength={160} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className="input-field" /></Campo>
          <Campo label="Estrategia (opcional)" ayuda="Elígela solo si las tareas cambian según el paquete.">
            <select value={f.estrategia} className="input-field" onChange={cambiarEstrategia}>
              <option value="">Todas las tareas se hacen siempre</option>
              {estrategias.filter((e) => e.activo || e._id === f.estrategia).map((e) => <option key={e._id} value={e._id}>{e.codigo} {e.nombre}</option>)}
            </select>
          </Campo>
          <Campo label="Descripción (opcional)" ancho="sm:col-span-2"><input value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} className="input-field" /></Campo>
        </div>

        <section className="space-y-3">
          <p className="text-sm font-semibold text-gray-800">Tareas</p>
          <datalist id="especialidades">{especialidades.map((e) => <option key={e} value={e} />)}</datalist>
          {f.tareas.map((t, i) => (
            <div key={t.clave} className="border border-gray-200 rounded-xl p-3 space-y-3">
              <div className="flex items-start gap-3">
                <span className="text-sm font-semibold text-gray-500 pt-2 w-5 text-right">{i + 1}</span>
                <textarea required rows={1} maxLength={500} aria-label={`Tarea ${i + 1}`} placeholder="Qué hay que hacer" value={t.actividad} onChange={(e) => cambiar("tareas", i, { actividad: e.target.value })} className="input-field flex-1" />
                <div className="flex shrink-0 pt-1.5 text-gray-500">
                  <button type="button" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Subir tarea ${i + 1}`} className="px-2 disabled:opacity-30">↑</button>
                  <button type="button" disabled={i === f.tareas.length - 1} onClick={() => mover(i, 1)} aria-label={`Bajar tarea ${i + 1}`} className="px-2 disabled:opacity-30">↓</button>
                  <button type="button" disabled={f.tareas.length === 1} onClick={() => quitar("tareas", i)} aria-label={`Quitar tarea ${i + 1}`} className="px-2 text-red-600 disabled:opacity-30">✕</button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:pl-8">
                <Campo label="Minutos"><input type="number" min={0} value={t.minutos} onChange={(e) => cambiar("tareas", i, { minutos: e.target.value })} className="input-field" /></Campo>
                <Campo label="Técnicos"><input type="number" min={1} value={t.tecnicos} onChange={(e) => cambiar("tareas", i, { tecnicos: e.target.value })} className="input-field" /></Campo>
                <Campo label="Especialidad" ancho="col-span-2"><input list="especialidades" value={t.especialidad} onChange={(e) => cambiar("tareas", i, { especialidad: e.target.value })} className="input-field" /></Campo>
              </div>
              {estrategia && (
                <div className="flex flex-wrap gap-x-5 gap-y-2 sm:pl-8 text-sm text-gray-700">
                  {estrategia.paquetes.map((p) => (
                    <label key={p._id} className="flex items-center gap-2">
                      <input type="checkbox" checked={t.paquetes.includes(p._id)} onChange={(e) => cambiar("tareas", i, { paquetes: e.target.checked ? [...t.paquetes, p._id] : t.paquetes.filter((x) => x !== p._id) })} />{p.nombre}
                    </label>
                  ))}
                  {t.paquetes.length === 0 && <span className="text-gray-500">Sin marcar: se hace en todos.</span>}
                </div>
              )}
            </div>
          ))}
          <button type="button" onClick={() => setF({ ...f, tareas: [...f.tareas, tareaNueva()] })} className="text-sm text-blue-600 hover:underline">+ Agregar tarea</button>
        </section>

        <section className="space-y-3">
          <div>
            <p className="text-sm font-semibold text-gray-800">Materiales y herramientas</p>
            <p className="text-xs text-gray-500">Pasan a la OT como lista de lo que hay que llevar. No descuentan stock.</p>
          </div>
          {f.recursos.map((r, i) => (
            <div key={r.clave} className="grid grid-cols-6 gap-2 items-end">
              <Campo label={r.tipo === "material" ? (r.material ? "Material del almacén" : "Material") : "Herramienta"} ancho="col-span-6 sm:col-span-3">
                <input required maxLength={200} readOnly={!!r.material} value={r.descripcion} onChange={(e) => cambiar("recursos", i, { descripcion: e.target.value })} className={`input-field ${r.material ? "bg-gray-50" : ""}`} />
              </Campo>
              <Campo label="Cantidad" ancho="col-span-2 sm:col-span-1"><input type="number" min={0} step="any" value={r.cantidad} onChange={(e) => cambiar("recursos", i, { cantidad: e.target.value })} className="input-field" /></Campo>
              <Campo label="Unidad" ancho="col-span-2 sm:col-span-1"><input maxLength={20} value={r.unidad} onChange={(e) => cambiar("recursos", i, { unidad: e.target.value })} className="input-field" /></Campo>
              <button type="button" onClick={() => quitar("recursos", i)} aria-label={`Quitar ${r.descripcion || "recurso"}`} className="text-sm text-red-600 py-2">Quitar</button>
            </div>
          ))}
          <div className="flex flex-wrap gap-5 text-sm text-blue-600">
            <button type="button" onClick={() => setBuscando(true)} className="hover:underline">+ Material del almacén</button>
            <button type="button" onClick={() => setF({ ...f, recursos: [...f.recursos, { clave: clave(), tipo: "material", descripcion: "", cantidad: 1, unidad: "und" }] })} className="hover:underline">+ Otro material</button>
            <button type="button" onClick={() => setF({ ...f, recursos: [...f.recursos, { clave: clave(), tipo: "herramienta", descripcion: "", cantidad: 1, unidad: "und" }] })} className="hover:underline">+ Herramienta</button>
          </div>
        </section>

        {hoja && (
          <div className="border-t border-gray-100 pt-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />Activa (si la apagas, sus planes dejan de generar OT)</label>
              <BotonEliminar que={`la hoja de ruta ${hoja.codigo} ${hoja.nombre}`} ruta={`/mantenimiento/hojas-ruta/${hoja._id}`} onListo={() => onListo(null)} />
            </div>
          </div>
        )}
      </Modal>
      {buscando && (
        <SelectorMateriales onClose={() => setBuscando(false)}
          onSelect={(m) => { setF({ ...f, recursos: [...f.recursos, { clave: clave(), tipo: "material", material: m._id, descripcion: `${m.sku} ${m.nombre}`.slice(0, 200), cantidad: 1, unidad: m.unidad || "und" }] }); setBuscando(false); }} />
      )}
    </>
  );
}

export default function HojasRuta({ datos, estrategias, especialidades, error, recargar }) {
  const [modal, setModal] = useState(null);
  return (
    <>
      <Listado error={error} recargar={recargar} buscarPor="código, nombre o tarea" explicacion="Definen qué se hace: tareas, tiempos, materiales y herramientas. Una hoja sirve para muchos equipos y clientes." nuevo="+ Nueva hoja de ruta" onNuevo={() => setModal({})}
        filas={datos} texto={(h) => `${h.codigo} ${h.nombre} ${h.tareas.map((t) => t.actividad).join(" ")}`} onAbrir={(h) => setModal({ h })} vacio="Todavía no hay hojas de ruta. Empieza por aquí: los planes las necesitan."
        columnas={[
          ["Código", (h) => h.codigo], ["Nombre", (h) => h.nombre], ["Tareas", (h) => h.tareas.length],
          ["Tiempo total", (h) => duracion(h.tareas.reduce((s, t) => s + t.minutos, 0))],
          ["Estrategia", (h) => h.estrategia?.nombre || "Ninguna"], ["Estado", (h) => <EstadoActivo activo={h.activo} />],
        ]} />
      {modal && <ModalHoja hoja={modal.h} estrategias={estrategias} especialidades={especialidades} onClose={() => setModal(null)} onListo={(h) => { setModal(null); if (h) avisar(`Se guardó la hoja de ruta ${h.codigo}.`); recargar(); }} />}
    </>
  );
}
