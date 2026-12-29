import { useEffect, useState } from "react";
import Modal, { Campo } from "../mantenimiento/Modal";
import { avisar } from "../../utils/avisar";
import { api, fechaYMD } from "../../utils/mantenimiento";
import { ROLES_CREAN } from "../../utils/proyectos";
import SelectPersona from "./SelectPersona";

function ModalDatos({ proyecto, personas, cambiar, onClose }) {
  // La versión de cuando se abrió: si otra persona guardó mientras tanto, el servidor avisa. Después de ese
  // aviso (null) se usa la última, y como solo viaja lo que se tocó, lo de la otra persona se conserva.
  const [version, setVersion] = useState(proyecto.versionFicha);
  const [inicial] = useState({
    titulo: proyecto.titulo, necesidad: proyecto.necesidad, alcance: proyecto.alcance, contacto: { nombre: "", telefono: "", correo: "", ...proyecto.contacto },
    responsable: proyecto.responsable, participantes: proyecto.participantes, planta: proyecto.planta,
    fechaInicio: proyecto.fechaInicio || "", fechaComprometida: proyecto.fechaComprometida || "",
  });
  const [f, setF] = useState(inicial);
  const poner = (c) => setF((prev) => ({ ...prev, ...c }));
  const contacto = (c) => (e) => poner({ contacto: { ...f.contacto, [c]: e.target.value } });
  const [plantas, setPlantas] = useState([]);
  const conEquipos = proyecto.activos.length > 0;
  useEffect(() => {
    if (!conEquipos) api("/empresas").then((es) => setPlantas(es.find((e) => e._id === proyecto.empresa._id)?.plantas || [])).catch(() => {}); // sin la lista se queda la planta actual
  }, [conEquipos, proyecto.empresa._id]);

  const libres = personas.filter((p) => !f.participantes.some((x) => x._id === p._id) && p._id !== f.responsable?._id);
  const guardar = async () => {
    const paraEnviar = (d) => ({
      titulo: d.titulo, necesidad: d.necesidad, alcance: d.alcance, contacto: d.contacto, responsable: d.responsable?._id || "",
      participantes: d.participantes.map((p) => p._id), fechaInicio: d.fechaInicio || null, fechaComprometida: d.fechaComprometida || null, planta: d.planta,
    });
    const antes = paraEnviar(inicial);
    const cambios = Object.fromEntries(Object.entries(paraEnviar(f)).filter(([c, v]) => JSON.stringify(v) !== JSON.stringify(antes[c])));
    if (!Object.keys(cambios).length) return onClose();
    try {
      await cambiar("", "PUT", { versionFicha: version ?? proyecto.versionFicha, ...cambios }, { avisa: false });
    } catch (e) {
      if (e.estado !== 409 || !e.message.startsWith("Otra persona")) throw e;
      setVersion(null);
      throw new Error("Otra persona modificó el proyecto mientras editabas. Si guardas de nuevo, solo se cambian los campos que tocaste.", { cause: e });
    }
    avisar("Datos guardados.");
    return onClose();
  };

  return (
    <Modal titulo="Datos del proyecto" valores={f} onClose={onClose} onGuardar={guardar}>
      <Campo label="Título"><input required maxLength={160} value={f.titulo} onChange={(e) => poner({ titulo: e.target.value })} className="input-field" /></Campo>
      <Campo label="Qué pide el cliente"><textarea rows={3} maxLength={4000} value={f.necesidad} onChange={(e) => poner({ necesidad: e.target.value })} className="input-field" /></Campo>
      <Campo label="Alcance" ayuda="Qué incluye y qué no."><textarea rows={3} maxLength={4000} value={f.alcance} onChange={(e) => poner({ alcance: e.target.value })} className="input-field" /></Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo label="Responsable"><SelectPersona required personas={personas.filter((p) => ROLES_CREAN.includes(p.rol))} valor={f.responsable} onCambio={(responsable) => poner({ responsable })} vacio="Elegir responsable" /></Campo>
        <Campo label="Planta" ayuda={conEquipos ? "Para cambiarla, quita primero los equipos del proyecto." : ""}>
          <select disabled={conEquipos || !plantas.length} value={f.planta} onChange={(e) => poner({ planta: e.target.value })} className="input-field">
            {plantas.length ? plantas.map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>) : <option value={f.planta}>{proyecto.plantaNombre}</option>}
          </select>
        </Campo>
        <Campo label="Fecha de inicio"><input type="date" value={f.fechaInicio} onChange={(e) => poner({ fechaInicio: e.target.value })} className="input-field" /></Campo>
        <Campo label="Fecha comprometida"><input type="date" value={f.fechaComprometida} onChange={(e) => poner({ fechaComprometida: e.target.value })} className="input-field" /></Campo>
      </div>
      <fieldset>
        <legend className="text-xs text-gray-500 mb-1">Participantes. Los técnicos solo ven los proyectos en los que participan.</legend>
        <div className="flex flex-wrap items-center gap-2">
          {f.participantes.map((p) => (
            <span key={p._id} className="inline-flex items-center gap-1 rounded-full bg-gray-100 text-gray-700 text-sm pl-3 pr-1 py-0.5">{p.nombre}
              <button type="button" onClick={() => poner({ participantes: f.participantes.filter((x) => x._id !== p._id) })} aria-label={`Quitar a ${p.nombre}`} className="w-6 h-6 text-gray-500 hover:text-red-600">✕</button>
            </span>
          ))}
          <div><SelectPersona aria-label="Agregar participante" personas={libres} valor={null} onCambio={(p) => p && poner({ participantes: [...f.participantes, p] })} vacio="Agregar participante" /></div>
        </div>
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="text-sm font-semibold text-gray-800 mb-2">Contacto del cliente</legend>
        <Campo label="Nombre"><input maxLength={120} value={f.contacto.nombre} onChange={contacto("nombre")} className="input-field" /></Campo>
        <Campo label="Teléfono"><input type="tel" maxLength={40} value={f.contacto.telefono} onChange={contacto("telefono")} className="input-field" /></Campo>
        <Campo label="Correo"><input type="email" maxLength={120} value={f.contacto.correo} onChange={contacto("correo")} className="input-field" /></Campo>
      </fieldset>
    </Modal>
  );
}

export default function DatosProyecto({ proyecto: p, personas, cambiar }) {
  const [editando, setEditando] = useState(false);
  const filas = [
    ["Qué pide el cliente", p.necesidad],
    ["Alcance", p.alcance],
    ["Contacto del cliente", [p.contacto?.nombre, p.contacto?.telefono, p.contacto?.correo].filter(Boolean).join(", ")],
    ["Participantes", p.participantes.map((x) => x.nombre).join(", ")],
    ["Fecha de inicio", p.fechaInicio && fechaYMD(p.fechaInicio)],
    ["Fecha comprometida", p.fechaComprometida && fechaYMD(p.fechaComprometida)],
    ["Creado por", p.creadoPor],
  ];
  return (
    <div className="space-y-4 max-w-3xl">
      <dl className="space-y-4">
        {filas.map(([nombre, valor]) => (
          <div key={nombre}>
            <dt className="text-xs text-gray-500">{nombre}</dt>
            <dd className={`text-sm break-words whitespace-pre-line ${valor ? "text-gray-800" : "text-gray-500"}`}>{valor || "Sin completar"}</dd>
          </div>
        ))}
      </dl>
      {p.puede.editar && <button type="button" onClick={() => setEditando(true)} className="btn-secondary">Editar datos</button>}
      {editando && <ModalDatos proyecto={p} personas={personas} cambiar={cambiar} onClose={() => setEditando(false)} />}
    </div>
  );
}
