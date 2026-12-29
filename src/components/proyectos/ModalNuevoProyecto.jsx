import { useCallback, useEffect, useState } from "react";
import ErrorCarga from "../ErrorCarga";
import ListaEquipos from "../ListaEquipos";
import SelectorEmpresas from "../SelectorEmpresas";
import Modal, { Campo } from "../mantenimiento/Modal";
import { nombreEmpresa } from "../../utils/activos";
import { avisar, olvidarLocal } from "../../utils/avisar";
import { getUsuario } from "../../utils/fetchAuth";
import { api } from "../../utils/mantenimiento";
import { etapaDe, ROLES_CREAN, TIPOS } from "../../utils/proyectos";

function TareasDePlantilla({ plantilla }) {
  const [abierta, setAbierta] = useState(false);
  const total = plantilla.etapas.reduce((n, e) => n + e.tareas.length, 0);
  return (
    <div className="rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 text-sm text-gray-700">
      <p>Se crearán {total} tareas en 6 etapas. Después puedes agregar o quitar.{" "}
        <button type="button" onClick={() => setAbierta(!abierta)} aria-expanded={abierta} className="text-blue-600 hover:underline">{abierta ? "Ocultar tareas" : "Ver tareas"}</button>
      </p>
      {abierta && plantilla.etapas.map((e) => (
        <div key={e.clave} className="mt-3">
          <p className="font-semibold text-gray-800">{etapaDe(e.clave).nombre}</p>
          <ul className="list-disc pl-5 text-gray-600">{e.tareas.map((t) => <li key={t.texto}>{t.texto}{t.obligatoria && " (obligatoria)"}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}

// `equipo`: id del activo desde el que se inició; llega con su cliente y su planta ya puestos.
export default function ModalNuevoProyecto({ equipo, onClose, onListo }) {
  const yo = getUsuario();
  // Un doble clic o un reintento tras una falla de red no crea dos proyectos.
  const [claveCreacion] = useState(() => `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const [f, setF] = useState({
    tipo: "", plantilla: "", empresa: null, planta: "", activos: [], titulo: "", responsable: ROLES_CREAN.includes(yo.rol) ? yo.id : "", fechaComprometida: "", necesidad: "",
  });
  const [tituloPropio, setTituloPropio] = useState(false); // ya lo escribió una persona
  const [apoyo, setApoyo] = useState(null);
  const [error, setError] = useState("");
  const [eligiendo, setEligiendo] = useState(false);
  const poner = (cambios) => setF((prev) => ({ ...prev, ...cambios }));

  const cargar = useCallback(() => Promise.all([api("/empresas"), api("/proyectos/personas"), api("/plantillas-proyecto"), equipo ? api(`/activos/${equipo}`) : null])
    .then(([empresas, personas, plantillas, activo]) => {
      const empresa = activo && empresas.find((e) => e._id === activo.empresa);
      if (empresa) setF((prev) => ({ ...prev, empresa, planta: activo.planta, activos: [activo] }));
      setApoyo({ empresas, personas: personas.filter((p) => ROLES_CREAN.includes(p.rol)), plantillas: plantillas.filter((p) => p.activa) }); setError(""); })
    .catch((e) => setError(e.message)), [equipo]);
  useEffect(() => { cargar(); return olvidarLocal; }, [cargar]);

  const plantas = f.empresa?.plantas || [];
  const plantillas = (apoyo?.plantillas || []).filter((p) => p.tipo === f.tipo);
  const plantilla = plantillas.find((p) => p._id === f.plantilla) || plantillas[0];
  const sugerido = f.tipo && f.activos.length ? `${TIPOS[f.tipo].titulo} ${f.activos[0].nombre}`.slice(0, 160) : "";
  const titulo = tituloPropio ? f.titulo : sugerido;

  // Los equipos son de una planta: al cambiarla se sueltan, y se pueden recuperar.
  const mudar = (cambios) => {
    const antes = { empresa: f.empresa, planta: f.planta, activos: f.activos };
    poner({ ...cambios, activos: [] });
    if (antes.activos.length) {
      avisar("Se quitaron los equipos elegidos: son de otra planta.", { accion: { texto: "Deshacer", local: true, hacer: () => poner(antes) } });
    }
  };
  const elegirEmpresa = (empresa) => {
    setEligiendo(false);
    if (empresa._id === f.empresa?._id) return poner({ empresa });
    mudar({ empresa, planta: empresa.plantas?.length === 1 ? empresa.plantas[0]._id : "" });
  };

  const guardar = async () => {
    if (!f.tipo) throw new Error("Elige el tipo de proyecto.");
    if (!f.empresa) throw new Error("Elige el cliente.");
    if (!f.planta) throw new Error("Elige la planta.");
    onListo(await api("/proyectos", "POST", {
      claveCreacion, tipo: f.tipo, plantilla: plantilla?._id, empresa: f.empresa._id, planta: f.planta, activos: f.activos.map((a) => a._id),
      titulo, responsable: f.responsable, fechaComprometida: f.fechaComprometida || null, necesidad: f.necesidad,
    }));
  };

  return (
    <>
      <Modal titulo="Nuevo proyecto" detalle="Puedes crearlo desde la primera visita, sin cotización ni orden de compra." textoGuardar="Crear proyecto"
        valores={{ ...f, empresa: f.empresa?._id }} onClose={onClose} onGuardar={guardar}>
        {error && <ErrorCarga mensaje={error} onReintentar={cargar} className="" />}
        <fieldset>
          <legend className="text-xs text-gray-500 mb-1">Tipo de proyecto</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {Object.entries(TIPOS).map(([k, t]) => (
              <label key={k} className={`rounded-lg border p-3 cursor-pointer ${f.tipo === k ? "border-blue-600 ring-1 ring-blue-600" : "border-gray-300 hover:bg-gray-50"}`}>
                <span className="flex items-center gap-2 text-sm font-medium text-gray-800">
                  <input type="radio" name="tipo" required checked={f.tipo === k} onChange={() => poner({ tipo: k, plantilla: "" })} /> {t.nombre}
                </span>
                <span className="block text-xs text-gray-500 mt-1">{t.detalle}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <span className="text-xs text-gray-500 block mb-1">Cliente</span>
            <button type="button" disabled={!apoyo} onClick={() => setEligiendo(true)} className="input-field text-left bg-white truncate">
              {f.empresa ? nombreEmpresa(f.empresa) : <span className="text-gray-500">{apoyo ? "Elegir cliente" : "Cargando…"}</span>}
            </button>
          </div>
          <Campo label="Planta" ayuda={f.empresa && !plantas.length ? "Este cliente no tiene plantas. Toca su nombre, elige Editar y agrégala." : ""}>
            <select required value={f.planta} disabled={!plantas.length} onChange={(e) => mudar({ planta: e.target.value })} className="input-field">
              <option value="">{f.empresa ? "Elegir planta" : "Elige primero el cliente"}</option>
              {plantas.map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>)}
            </select>
          </Campo>
        </div>
        {f.planta && (
          <div>
            <span className="text-xs text-gray-500 block mb-1">Equipo o lugar del árbol (opcional, se puede elegir en la visita)</span>
            <ListaEquipos equipos={f.activos} empresaId={f.empresa._id} planta={plantas.find((p) => p._id === f.planta)?.nombre} soloPlanta onCambio={(activos) => poner({ activos })} />
          </div>
        )}
        <Campo label="Título" ayuda={!tituloPropio && sugerido ? "Sugerido por el tipo y el equipo. Puedes cambiarlo." : ""}>
          <input required maxLength={160} value={titulo} onChange={(e) => { setTituloPropio(!!e.target.value); poner({ titulo: e.target.value }); }} placeholder="Ejemplo: Cambio de variador en la línea 2" className="input-field" />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Responsable" ayuda="Es quien pasa el proyecto de una etapa a otra.">
            <select required value={f.responsable} onChange={(e) => poner({ responsable: e.target.value })} className="input-field">
              <option value="">Elegir responsable</option>
              {(apoyo?.personas || []).map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>)}
            </select>
          </Campo>
          <Campo label="Fecha comprometida (opcional)">
            <input type="date" value={f.fechaComprometida} onChange={(e) => poner({ fechaComprometida: e.target.value })} className="input-field" />
          </Campo>
        </div>
        <Campo label="Qué pide el cliente (opcional)">
          <textarea rows={3} maxLength={4000} value={f.necesidad} onChange={(e) => poner({ necesidad: e.target.value })} className="input-field" />
        </Campo>
        {plantillas.length > 1 && (
          <Campo label="Plantilla de tareas">
            <select value={plantilla._id} onChange={(e) => poner({ plantilla: e.target.value })} className="input-field">
              {plantillas.map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>)}
            </select>
          </Campo>
        )}
        {plantilla && <TareasDePlantilla key={plantilla._id} plantilla={plantilla} />}
      </Modal>
      {eligiendo && (
        <SelectorEmpresas empresas={apoyo.empresas} onClose={() => setEligiendo(false)} onSeleccionar={elegirEmpresa}
          onCambio={(guardada) => {
            setApoyo((prev) => ({ ...prev, empresas: [...prev.empresas.filter((e) => e._id !== guardada._id), guardada] }));
            if (guardada._id === f.empresa?._id) poner({ empresa: guardada });
          }} />
      )}
    </>
  );
}
