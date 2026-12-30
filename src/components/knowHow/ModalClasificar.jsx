import { useMemo, useState } from "react";
import { avisar } from "../../utils/avisar";
import { clave, cuantos } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import Modal, { Campo } from "../mantenimiento/Modal";
import { OpcionesFamilia } from "./ModalModelo";

const NUEVA = "nueva";
const Candidato = ({ c, marcado, onCambio }) => (
  <li>
    <label className={`flex items-start gap-2 py-2 ${c.repetido ? "opacity-70" : ""}`}>
      <input type="checkbox" className="mt-0.5" checked={marcado} disabled={c.repetido} onChange={onCambio} />
      <span className="min-w-0 text-sm">
        <span className="block font-medium text-gray-800">{c.sinSerie ? "Sin serie" : `Serie ${c.serie}`}{c.empresa && <span className="font-normal text-gray-600">, {c.empresa}</span>}</span>
        <span className="block text-xs text-gray-600 break-words">
          {[c.activo && `Activo ${c.activo.codigo}, ${c.activo.nombre}`, ...c.ordenes.slice(0, 4).map((o) => `OT ${o.numero}, ${o.titulo}`), c.ordenes.length > 4 && `y ${c.ordenes.length - 4} OT más`].filter(Boolean).join(" · ")}
        </span>
        {c.equipo && <span className="block text-xs text-blue-700">Se sumará a {c.equipo}, que ya está en Know-How.</span>}
        {c.repetido && <span className="block text-xs text-amber-700">Otro activo tiene la misma serie. Corrígela en Activos y vuelve a esta lista.</span>}
      </span>
    </label>
  </li>
);

// Pasa un grupo de lo ya registrado al catálogo: se confirma una sola vez.
export default function ModalClasificar({ grupo, catalogo, onClose, onListo }) {
  const { marcas, familias, modelos } = catalogo;
  const sugerida = useMemo(() => {
    const palabras = [clave(grupo.marca), ...grupo.marca.split(/[\s/,;()]+/).map(clave)];
    return marcas.find((m) => palabras.includes(clave(m.nombre)) || m.alias.some((a) => palabras.includes(a.toLowerCase())))?._id;
  }, [grupo.marca, marcas]);
  const conocido = modelos.find((m) => m._id === grupo.modeloId);
  const [form, setForm] = useState({
    marca: conocido?.marca || sugerida || (grupo.marca ? NUEVA : ""), marcaNueva: grupo.marca, modelo: conocido?._id || NUEVA, modeloNuevo: grupo.modelo, familia: "",
    elegidos: grupo.candidatos.filter((c) => !c.repetido).map((c) => c.clave),
  });
  const poner = (cambio) => setForm((prev) => ({ ...prev, ...cambio }));
  const [omitidos, setOmitidos] = useState(null);
  const deMarca = modelos.filter((m) => m.marca === form.marca);
  const nuevo = form.modelo === NUEVA;

  const guardar = async () => {
    if (omitidos) return onListo();
    if (!form.marca) throw new Error("Elige la marca.");
    if (form.marca === NUEVA && !form.marcaNueva.trim()) throw new Error("Escribe el nombre de la marca.");
    if (nuevo && !form.familia) throw new Error("Elige la familia.");
    if (!form.elegidos.length) throw new Error("Marca al menos un equipo.");
    const r = await api("/know-how/clasificar", "POST", {
      clave: grupo.clave, elegidos: form.elegidos,
      ...(nuevo ? { familia: form.familia, modeloNuevo: form.modeloNuevo, ...(form.marca === NUEVA ? { marcaNueva: form.marcaNueva } : { marca: form.marca }) } : { modelo: form.modelo }),
    });
    avisar([r.creados && cuantos(r.creados, "equipo registrado", "equipos registrados"), r.enlazados && cuantos(r.enlazados, "equipo ya existente enlazado", "equipos ya existentes enlazados")].filter(Boolean).join(" y ") || "No se registró ninguno.");
    if (!r.omitidos.length) return onListo();
    setOmitidos(r.omitidos);
    throw new Error("Algunos no se pudieron pasar.");
  };

  return (
    <Modal titulo={`Clasificar ${[grupo.marca, grupo.modelo].filter(Boolean).join(" ")}`} detalle="Así está escrito en las OT y en Activos." textoGuardar={omitidos ? "Entendido" : `Registrar ${cuantos(form.elegidos.length, "equipo", "equipos")}`}
      valores={omitidos ? undefined : form} onClose={omitidos ? onListo : onClose} onGuardar={guardar}>
      {omitidos ? (
        <ul className="text-sm text-gray-700 space-y-1">
          {omitidos.map((o) => { const c = grupo.candidatos.find((x) => x.clave === o.clave); return <li key={o.clave}>{c?.serie ? `Serie ${c.serie}` : "Sin serie"}: {o.motivo}</li>; })}
        </ul>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 gap-4">
            <Campo label="Marca">
              <select value={form.marca} onChange={(e) => poner({ marca: e.target.value, modelo: NUEVA })} className="input-field">
                <option value="">Elegir</option>
                {marcas.map((m) => <option key={m._id} value={m._id}>{m.nombre}</option>)}
                <option value={NUEVA}>Agregar otra marca</option>
              </select>
            </Campo>
            {form.marca === NUEVA && <Campo label="Nombre de la marca" ayuda="Solo el fabricante, sin el tipo de equipo."><input maxLength={80} value={form.marcaNueva} onChange={(e) => poner({ marcaNueva: e.target.value })} className="input-field" /></Campo>}
            <Campo label="Modelo">
              <select value={form.modelo} onChange={(e) => poner({ modelo: e.target.value })} className="input-field">
                <option value={NUEVA}>Agregar como modelo nuevo</option>
                {deMarca.map((m) => <option key={m._id} value={m._id}>Es el {m.nombre}</option>)}
              </select>
            </Campo>
            {nuevo && <Campo label="Nombre del modelo"><input maxLength={120} value={form.modeloNuevo} onChange={(e) => poner({ modeloNuevo: e.target.value })} className="input-field" /></Campo>}
            {nuevo && <Campo label="Familia"><select value={form.familia} onChange={(e) => poner({ familia: e.target.value })} className="input-field"><option value="">Elegir</option><OpcionesFamilia familias={familias} /></select></Campo>}
          </div>
          {nuevo && !familias.length && <p className="text-sm text-amber-700">Primero agrega una familia en Catálogo.</p>}
          <fieldset>
            <legend className="text-sm font-medium text-gray-800">Desmarca lo que no sea de este modelo</legend>
            <ul className="divide-y divide-gray-100">
              {grupo.candidatos.map((c) => (
                <Candidato key={c.clave} c={c} marcado={form.elegidos.includes(c.clave)}
                  onCambio={() => poner({ elegidos: form.elegidos.includes(c.clave) ? form.elegidos.filter((k) => k !== c.clave) : [...form.elegidos, c.clave] })} />
              ))}
            </ul>
          </fieldset>
        </>
      )}
    </Modal>
  );
}
