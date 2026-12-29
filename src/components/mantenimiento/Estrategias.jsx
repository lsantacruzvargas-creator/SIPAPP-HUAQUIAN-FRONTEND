import { useState } from "react";
import { api, UNIDADES, frecuencia } from "../../utils/mantenimiento";
import Modal, { Campo } from "./Modal";
import Listado, { EstadoActivo } from "./Listado";

const paqueteNuevo = (dimension) => ({ clave: crypto.randomUUID?.() || String(Math.random()), nombre: "", valor: 1, unidad: dimension === "tiempo" ? "meses" : "horas", jerarquia: 1 });

function ModalEstrategia({ estrategia, onClose, onListo }) {
  const [f, setF] = useState(() => ({
    nombre: estrategia?.nombre || "", descripcion: estrategia?.descripcion || "", dimension: estrategia?.dimension || "tiempo", activo: estrategia?.activo ?? true,
    paquetes: estrategia ? estrategia.paquetes.map((p) => ({ ...p, clave: p._id })) : [paqueteNuevo("tiempo")],
  }));
  const cambiar = (i, campo, valor) => setF({ ...f, paquetes: f.paquetes.map((p, j) => (campo === "unidad" && f.dimension === "contador" ? { ...p, unidad: valor } : i === j ? { ...p, [campo]: valor } : p)) });
  const guardar = async () => {
    const body = { ...f, paquetes: f.paquetes.map((p) => ({ _id: p._id, nombre: p.nombre, valor: Number(p.valor), unidad: p.unidad, jerarquia: Number(p.jerarquia) })) };
    onListo(await api(estrategia ? `/mantenimiento/estrategias/${estrategia._id}` : "/mantenimiento/estrategias", estrategia ? "PUT" : "POST", body));
  };
  const eliminar = async () => { await api(`/mantenimiento/estrategias/${estrategia._id}`, "DELETE"); onListo(null); };
  const [errorEliminar, setErrorEliminar] = useState("");

  return (
    <Modal titulo={estrategia ? `Editar ${estrategia.codigo}` : "Nueva estrategia"} detalle="Cada cuánto se hace el mantenimiento." onClose={onClose} onGuardar={guardar}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Campo label="Nombre"><input autoFocus required maxLength={160} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className="input-field" /></Campo>
        <Campo label="Se mide por">
          <select value={f.dimension} disabled={!!estrategia} className="input-field"
            onChange={(e) => setF({ ...f, dimension: e.target.value, paquetes: f.paquetes.map((p) => ({ ...p, unidad: paqueteNuevo(e.target.value).unidad })) })}>
            <option value="tiempo">Tiempo</option><option value="contador">Contador del equipo</option>
          </select>
        </Campo>
        <Campo label="Descripción (opcional)" ancho="sm:col-span-2"><input value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} className="input-field" /></Campo>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-sm font-semibold text-gray-800">Paquetes</p>
          <p className="text-xs text-gray-500">Si dos paquetes caen el mismo día, se hace solo el de prioridad 1. Úsala para el más completo.</p>
        </div>
        {f.paquetes.map((p, i) => (
          <div key={p.clave} className="grid grid-cols-6 gap-2 items-end">
            <Campo label="Nombre" ancho="col-span-6 sm:col-span-2"><input required maxLength={80} placeholder="Ej. Trimestral" value={p.nombre} onChange={(e) => cambiar(i, "nombre", e.target.value)} className="input-field" /></Campo>
            <Campo label="Cada"><input type="number" required min={1} step={1} value={p.valor} onChange={(e) => cambiar(i, "valor", e.target.value)} className="input-field" /></Campo>
            <Campo label="Unidad" ancho="col-span-2 sm:col-span-1">
              <select value={p.unidad} onChange={(e) => cambiar(i, "unidad", e.target.value)} className="input-field">
                {Object.entries(UNIDADES[f.dimension]).map(([k, [, n]]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </Campo>
            <Campo label="Prioridad" ancho="col-span-2 sm:col-span-1"><input type="number" required min={1} step={1} value={p.jerarquia} onChange={(e) => cambiar(i, "jerarquia", e.target.value)} className="input-field" /></Campo>
            <button type="button" disabled={f.paquetes.length === 1} onClick={() => setF({ ...f, paquetes: f.paquetes.filter((_, j) => j !== i) })}
              aria-label={`Quitar paquete ${p.nombre || i + 1}`} className="text-sm text-red-600 py-2 disabled:opacity-30">Quitar</button>
          </div>
        ))}
        <button type="button" onClick={() => setF({ ...f, paquetes: [...f.paquetes, { ...paqueteNuevo(f.dimension), unidad: f.paquetes[0]?.unidad }] })} className="text-sm text-blue-600 hover:underline">+ Agregar paquete</button>
      </div>
      {estrategia && (
        <div className="border-t border-gray-100 pt-4 space-y-3">
          <p className="text-xs text-gray-500">Los planes ya creados conservan la frecuencia que tenían.</p>
          <div className="flex items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />Disponible para planes nuevos</label>
            <button type="button" onClick={() => eliminar().catch((e) => setErrorEliminar(e.message))} className="text-sm text-red-600 hover:underline">Eliminar</button>
          </div>
          {errorEliminar && <p role="alert" className="text-sm text-red-600">{errorEliminar}</p>}
        </div>
      )}
    </Modal>
  );
}

export default function Estrategias({ datos, recargar }) {
  const [modal, setModal] = useState(null);
  return (
    <>
      <Listado explicacion="Definen cada cuánto se hace un mantenimiento. Sirven para cualquier cliente." nuevo="+ Nueva estrategia" onNuevo={() => setModal({})}
        filas={datos} texto={(e) => `${e.codigo} ${e.nombre}`} onAbrir={(e) => setModal({ e })} vacio="Todavía no hay estrategias. Solo las necesitas si un plan combina varias frecuencias."
        columnas={[
          ["Código", (e) => e.codigo], ["Nombre", (e) => e.nombre],
          ["Paquetes", (e) => e.paquetes.map((p) => `${p.nombre}: ${frecuencia(p).toLowerCase()}`).join(". ")],
          ["Estado", (e) => <EstadoActivo activo={e.activo} />],
        ]} />
      {modal && <ModalEstrategia estrategia={modal.e} onClose={() => setModal(null)} onListo={() => { setModal(null); recargar(); }} />}
    </>
  );
}
