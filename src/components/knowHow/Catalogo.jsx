import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { avisar } from "../../utils/avisar";
import { cuantos, familiasEnOrden, NIVELES_FAMILIA } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import BotonEliminar from "../mantenimiento/BotonEliminar";
import Listado from "../mantenimiento/Listado";
import Modal, { Campo } from "../mantenimiento/Modal";
import ModalModelo from "./ModalModelo";
import ModalUnir, { Unidos } from "./ModalUnir";

// Alta o edición de una marca o una familia. `que`: "marcas" o "familias".
function ModalNombre({ que, doc, padre, familias, onClose, onGuardado }) {
  const [form, setForm] = useState({ nombre: doc?.nombre || "", padre: doc ? doc.padre || "" : padre?._id || "" });
  const una = que === "marcas" ? "marca" : "familia";
  const guardar = async () => {
    if (!form.nombre.trim()) throw new Error("Escribe el nombre.");
    const d = await api(`/know-how/${que}${doc ? `/${doc._id}` : ""}`, doc ? "PUT" : "POST", que === "marcas" ? { nombre: form.nombre } : { ...form, padre: form.padre || null });
    avisar(`Se guardó ${d.nombre}.`);
    onGuardado();
  };
  return (
    <Modal titulo={`${doc ? "Editar" : "Agregar"} ${una}`} ancho="max-w-md" valores={form} onClose={onClose} onGuardar={guardar}
      detalle={que === "marcas" && doc ? "El nombre nuevo se escribe también en las fichas de sus activos." : undefined}>
      <Campo label="Nombre"><input autoFocus maxLength={80} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} className="input-field" /></Campo>
      {que === "familias" && (
        <Campo label="Dentro de">
          <select value={form.padre} onChange={(e) => setForm({ ...form, padre: e.target.value })} className="input-field">
            <option value="">Ninguna: es una familia principal</option>
            {familiasEnOrden(familias).filter((f) => f._id !== doc?._id && f.nivel < NIVELES_FAMILIA - 1).map((f) => <option key={f._id} value={f._id}>{f.ruta}</option>)}
          </select>
        </Campo>
      )}
    </Modal>
  );
}

function FichaModelo({ modelo, catalogo, onClose, recargar }) {
  const [modal, setModal] = useState("");
  const equipos = catalogo.equipos.filter((e) => e.modelo === modelo._id).length;
  const otros = catalogo.modelos.filter((m) => m.marca === modelo.marca && m._id !== modelo._id).map((m) => ({ _id: m._id, nombre: m.nombre }));
  return (
    <section aria-label={`Modelo ${modelo.nombre}`} className="bg-white rounded-xl border border-blue-200 p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-800">{modelo.nombre}</h3>
          <p className="text-xs text-gray-500">{cuantos(equipos, "equipo", "equipos")}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="text-gray-400 hover:text-gray-700 text-xl leading-none">✕</button>
      </div>
      {modelo.porRevisar && <p className="text-sm text-amber-700">Lo agregó un técnico. Revisa marca, familia y nombre: al guardar queda revisado.</p>}
      <div className="flex flex-wrap gap-4">
        <button type="button" onClick={() => setModal("editar")} className="text-sm text-blue-600 hover:underline">{modelo.porRevisar ? "Revisar" : "Editar"}</button>
        {otros.length > 0 && <button type="button" onClick={() => setModal("unir")} className="text-sm text-blue-600 hover:underline">Es el mismo que otro: unir</button>}
        <BotonEliminar que={`el modelo ${modelo.nombre}`} ruta={`/know-how/modelos/${modelo._id}`} onListo={() => { recargar(); onClose(); }} />
      </div>
      {modelo.unidos.length > 0 && <div><p className="text-xs text-gray-500 mb-1">Unidos a este modelo</p><Unidos que="modelos" unidos={modelo.unidos} ordena onListo={recargar} /></div>}
      {modal === "editar" && <ModalModelo modelo={modelo} catalogo={catalogo} ordena onClose={() => setModal("")} onGuardado={() => { setModal(""); recargar(); }} />}
      {modal === "unir" && <ModalUnir que="modelos" repetido={modelo} opciones={otros} onClose={() => setModal("")} onListo={() => { recargar(); onClose(); }} />}
    </section>
  );
}

const PARTES = { modelos: "Modelos", familias: "Familias", marcas: "Marcas" };

export default function Catalogo({ catalogo, recargar }) {
  const [params, setParams] = useSearchParams();
  const pedida = params.get("parte");
  // Por dónde empezar se decide al entrar: guardar la primera familia no debe cambiar de lista.
  const [inicial] = useState(() => (!catalogo.familias.length ? "familias" : !catalogo.marcas.length ? "marcas" : "modelos"));
  const parte = PARTES[pedida] ? pedida : inicial;
  const [modal, setModal] = useState(null); // { que, doc, padre }
  const [abierto, setAbierto] = useState("");
  const [porRevisar, setPorRevisar] = useState(false);
  const { marcas, familias, modelos, equipos } = catalogo;
  const enOrden = familiasEnOrden(familias);
  const rutaDe = new Map(enOrden.map((f) => [f._id, f.ruta]));
  const marcaDe = new Map(marcas.map((m) => [m._id, m.nombre]));
  const pendientes = modelos.filter((m) => m.porRevisar).length;
  const modelo = modelos.find((m) => m._id === abierto);
  const listo = () => { setModal(null); recargar(); };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Partes del catálogo">
        {Object.entries(PARTES).map(([k, n]) => (
          <button key={k} type="button" aria-pressed={parte === k} onClick={() => setParams({ parte: k }, { replace: true })}
            className={`px-3 py-1.5 rounded-lg text-sm border ${parte === k ? "bg-blue-50 border-blue-300 text-blue-700 font-medium" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"}`}>
            {n} ({catalogo[k].length})
          </button>
        ))}
      </div>

      {parte === "marcas" && (
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center justify-between gap-3"><p className="text-sm text-gray-600">Los fabricantes de los equipos.</p><button type="button" onClick={() => setModal({ que: "marcas" })} className="btn-primary shrink-0">+ Marca</button></div>
          {!marcas.length && <p className="text-sm text-gray-500">Todavía no hay marcas. También se pueden crear al clasificar lo ya registrado.</p>}
          <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 empty:hidden">
            {marcas.map((m) => (
              <li key={m._id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-sm font-medium text-gray-800">{m.nombre}</span>
                <span className="text-xs text-gray-500 mr-auto">{cuantos(modelos.filter((x) => x.marca === m._id).length, "modelo", "modelos")}</span>
                <button type="button" onClick={() => setModal({ que: "marcas", doc: m })} aria-label={`Editar ${m.nombre}`} className="text-sm text-blue-600 hover:underline">Editar</button>
                <BotonEliminar que={`la marca ${m.nombre}`} ruta={`/know-how/marcas/${m._id}`} onListo={recargar} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {parte === "familias" && (
        <div className="max-w-2xl space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-gray-600">Clases de equipo, con sus subfamilias. Son las mismas para todas las marcas. Por ejemplo: Servomotores › Síncronos.</p>
            <button type="button" onClick={() => setModal({ que: "familias" })} className="btn-primary shrink-0">+ Familia</button>
          </div>
          {!familias.length && <p className="text-sm text-gray-500">Todavía no hay familias. Empieza por las principales.</p>}
          <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 empty:hidden">
            {enOrden.map((f) => (
              <li key={f._id} className="py-3 pr-4 flex flex-wrap items-center gap-x-4 gap-y-1" style={{ paddingLeft: 16 + f.nivel * 20 }}>
                <span className={`text-sm text-gray-800 ${f.nivel ? "" : "font-medium"}`}>{f.nombre}</span>
                <span className="text-xs text-gray-500 mr-auto">{cuantos(modelos.filter((x) => x.familia === f._id).length, "modelo", "modelos")}</span>
                {f.nivel < NIVELES_FAMILIA - 1 && <button type="button" onClick={() => setModal({ que: "familias", padre: f })} aria-label={`Agregar subfamilia a ${f.nombre}`} className="text-sm text-blue-600 hover:underline">+ Subfamilia</button>}
                <button type="button" onClick={() => setModal({ que: "familias", doc: f })} aria-label={`Editar ${f.nombre}`} className="text-sm text-blue-600 hover:underline">Editar</button>
                <BotonEliminar que={`la familia ${f.nombre}`} ruta={`/know-how/familias/${f._id}`} onListo={recargar} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {parte === "modelos" && (
        <>
          {modelo && <FichaModelo key={modelo._id} modelo={modelo} catalogo={catalogo} onClose={() => setAbierto("")} recargar={recargar} />}
          <Listado explicacion="Cada modelo pertenece a una marca y a la familia más específica que le corresponda." nuevo="+ Modelo" onNuevo={() => setModal({ que: "modelos" })}
            filas={modelos.filter((m) => !porRevisar || m.porRevisar)} buscarPor="modelo, marca o familia" onAbrir={(m) => setAbierto(m._id)}
            texto={(m) => [m.nombre, marcaDe.get(m.marca), rutaDe.get(m.familia), ...m.unidos.map((u) => u.nombre)].join(" ")}
            vacio={porRevisar ? "No hay modelos por revisar." : "Todavía no hay modelos. Agrega uno o clasifica lo ya registrado."}
            filtros={(pendientes > 0 || porRevisar) && <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={porRevisar} onChange={(e) => setPorRevisar(e.target.checked)} />Solo por revisar ({pendientes})</label>}
            columnas={[
              ["Modelo", (m) => m.nombre], ["Marca", (m) => marcaDe.get(m.marca)], ["Familia", (m) => rutaDe.get(m.familia)],
              ["Equipos", (m) => equipos.filter((e) => e.modelo === m._id).length], ["Estado", (m) => (m.porRevisar ? "Por revisar" : "Revisado")],
            ]} />
        </>
      )}
      {modal?.que === "modelos" && <ModalModelo catalogo={catalogo} ordena onClose={() => setModal(null)} onGuardado={listo} />}
      {modal && modal.que !== "modelos" && <ModalNombre {...modal} familias={familias} onClose={() => setModal(null)} onGuardado={listo} />}
    </div>
  );
}
