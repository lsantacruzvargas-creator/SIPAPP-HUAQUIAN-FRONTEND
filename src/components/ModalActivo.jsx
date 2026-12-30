import { useState } from "react";
import { fetchAuth, mensajeError } from "../utils/fetchAuth";
import { aInputFecha } from "../utils/fecha";
import { SITUACIONES, TIPOS } from "../utils/activos";
import { useCambios, useDescartar } from "../utils/useDescartar";

const INP = "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400";
const CAMPOS = ["codigo", "nombre", "tag", "marca", "modelo", "serie", "potencia", "criticidad", "situacionModelo", "observaciones"];

function Campo({ label, children, ancho = "" }) {
  return <label className={`block ${ancho}`}><span className="text-xs text-gray-500 block mb-1">{label}</span>{children}</label>;
}

// `inicial`: lo que ya se sabe del equipo nuevo.
// Alta (con `tipo` y `lugar`) o edición (con `activo`) de la ficha de un nodo.
export default function ModalActivo({ activo, tipo, lugar, empresaId, inicial, onClose, onGuardado }) {
  const [form, setForm] = useState(() => ({
    ...Object.fromEntries(CAMPOS.map((c) => [c, activo?.[c] || inicial?.[c] || ""])),
    fechaFabricacion: activo?.fechaFabricacion ? aInputFecha(activo.fechaFabricacion) : "",
    fechaInstalacion: activo?.fechaInstalacion ? aInputFecha(activo.fechaInstalacion) : "",
  }));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const { cerrar, dialogo, ventana } = useDescartar(useCambios(form), onClose);
  const tipoFinal = activo?.tipo || tipo;
  const esNave = tipoFinal === "nave";
  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const guardar = async (e) => {
    e.preventDefault();
    e.stopPropagation(); // puede abrirse encima de otro formulario
    if (!form.nombre.trim()) return setError("Escribe el nombre.");
    setGuardando(true);
    setError("");
    const ubicacion = activo ? {} : {
      empresa: empresaId, tipo, ...(lugar.tipo === "planta" ? { planta: lugar._id } : { padre: lugar._id }),
    };
    try {
      const res = await fetchAuth(activo ? `/activos/${activo._id}` : "/activos", {
        method: activo ? "PUT" : "POST", body: JSON.stringify({ ...form, ...ubicacion }),
      });
      if (res.ok) return onGuardado(await res.json());
      setError(await mensajeError(res, "No se pudo guardar."));
    } catch {
      setError("Error de conexión con el servidor.");
    }
    setGuardando(false);
  };

  const texto = (name, label, extra = {}) => (
    <Campo label={label}><input name={name} value={form[name]} onChange={cambiar} className={INP} {...extra} /></Campo>
  );

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4" ref={ventana} role="dialog" aria-modal="true"
      aria-label={activo ? "Editar activo" : "Nuevo activo"} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}>
      <form onSubmit={guardar} className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-semibold text-gray-800">{activo ? "Editar" : "Agregar"} {TIPOS[tipoFinal].nombre.toLowerCase()}</h3>
            {!activo && <p className="text-xs text-gray-500 mt-0.5">Dentro de {lugar.nombre}</p>}
          </div>
          <button type="button" onClick={cerrar} aria-label="Cerrar" className="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {texto("nombre", "Nombre", { autoFocus: true, maxLength: 160 })}
          {texto("codigo", "Código", { maxLength: 60, placeholder: activo ? "" : "Vacío: se genera solo" })}
          {!esNave && (
            <>
              {texto("tag", "TAG del cliente")}
              <Campo label="Criticidad">
                <select name="criticidad" value={form.criticidad} onChange={cambiar} className={INP}>
                  <option value="">Sin definir</option>
                  <option value="A">A: detiene la producción</option>
                  <option value="B">B: la afecta en parte</option>
                  <option value="C">C: no la afecta</option>
                </select>
              </Campo>
              {texto("marca", "Marca")}
              {texto("modelo", "Modelo")}
              <Campo label="Situación del modelo">
                <select name="situacionModelo" value={form.situacionModelo} onChange={cambiar} className={INP}>
                  <option value="">Sin dato</option>
                  {Object.entries(SITUACIONES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                </select>
              </Campo>
              {texto("serie", "N° de serie")}
              {texto("potencia", "Potencia")}
              {texto("fechaFabricacion", "Fecha de fabricación", { type: "date" })}
              {texto("fechaInstalacion", "Fecha de instalación", { type: "date" })}
            </>
          )}
          <Campo label="Observaciones" ancho="sm:col-span-2">
            <textarea name="observaciones" value={form.observaciones} onChange={cambiar} rows={3} maxLength={2000} className={`${INP} resize-none`} />
          </Campo>
        </div>
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
          {error && <p role="alert" className="text-sm text-red-600 mr-auto">{error}</p>}
          <button type="button" onClick={cerrar} className="btn-secondary">Cancelar</button>
          <button type="submit" disabled={guardando} className="btn-primary disabled:opacity-50">{guardando ? "Guardando…" : "Guardar"}</button>
        </div>
      </form>
      {dialogo}
    </div>
  );
}
