import { useState } from "react";
import { avisar } from "../../utils/avisar";
import { comprimirFoto } from "../../utils/comprimirFoto";
import { mensajeError, uploadAuth } from "../../utils/fetchAuth";
import { AREAS, familiasEnOrden } from "../../utils/knowHow";
import { TIPOS_INFORME } from "../../utils/informesTecnicos";
import { api } from "../../utils/mantenimiento";
import ImagenProtegida from "../ImagenProtegida";
import Modal, { Campo } from "../mantenimiento/Modal";

let ultima = 0;
const conLlave = (p) => ({ ...p, llave: ++ultima }); // para mover y quitar pasos sin mezclar lo escrito

function Paso({ paso, i, total, onCambio, onMover, onQuitar }) {
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");
  const subir = async (archivo) => {
    if (!archivo) return;
    setSubiendo(true);
    setError("");
    const fd = new FormData();
    fd.append("imagen", await comprimirFoto(archivo));
    const res = await uploadAuth("/informes-tecnicos/subir-imagen", fd).catch(() => null);
    if (res?.ok) onCambio({ foto: (await res.json()).url });
    else setError(res ? await mensajeError(res, "No se pudo subir la foto.") : "Error de conexión.");
    setSubiendo(false);
  };
  return (
    <li className="border border-gray-200 rounded-lg p-3 space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-gray-500 w-6 shrink-0">{i + 1}.</span>
        <input value={paso.texto} maxLength={500} onChange={(e) => onCambio({ texto: e.target.value })} aria-label={`Paso ${i + 1}`} placeholder="Qué se hace" className="input-field" />
        <button type="button" onClick={() => onMover(-1)} disabled={i === 0} aria-label={`Subir el paso ${i + 1}`} className="px-2 py-1 text-gray-500 disabled:opacity-30">↑</button>
        <button type="button" onClick={() => onMover(1)} disabled={i === total - 1} aria-label={`Bajar el paso ${i + 1}`} className="px-2 py-1 text-gray-500 disabled:opacity-30">↓</button>
      </div>
      <textarea value={paso.ayuda} rows={2} maxLength={2000} onChange={(e) => onCambio({ ayuda: e.target.value })} aria-label={`Ayuda del paso ${i + 1}`} placeholder="Ayuda (opcional): valores de referencia, cuidados" className="input-field" />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-2 text-gray-700"><input type="checkbox" checked={paso.obligatorio} onChange={(e) => onCambio({ obligatorio: e.target.checked })} />Obligatorio</label>
        {paso.foto ? <><ImagenProtegida src={paso.foto} className="h-12 rounded border border-gray-200" /><button type="button" onClick={() => onCambio({ foto: "" })} className="text-red-600 hover:underline">Quitar foto</button></> : (
          <label className="text-blue-600 hover:underline cursor-pointer">{subiendo ? "Subiendo…" : "Agregar foto"}<input type="file" accept="image/*" disabled={subiendo} onChange={(e) => subir(e.target.files[0])} className="sr-only" /></label>
        )}
        <button type="button" onClick={onQuitar} className="ml-auto text-red-600 hover:underline">Quitar paso</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </li>
  );
}

// Crear o corregir una plantilla. `origen`: el informe aprobado del que se propone, { _id, codigo, tipo }.
export default function ModalProcedimiento({ procedimiento: p, origen, modelo, catalogo, onClose, onGuardado }) {
  const [form, setForm] = useState({
    nombre: p?.nombre || "", area: p?.area || "", tipoInforme: p?.tipoInforme || origen?.tipo || "",
    para: p?.familia ? `f:${p.familia._id}` : `m:${p?.modelo?._id || modelo._id}`, recursos: (p?.recursos || []).join("\n"),
  });
  const [pasos, setPasos] = useState(() => (p?.pasos || []).map(conLlave));
  const modelos = [p?.modelo, modelo].filter((m, i, l) => m && l.findIndex((x) => x?._id === m._id) === i);
  const [nuevos, setNuevos] = useState("");
  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const deTexto = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).map((texto) => conLlave({ texto, ayuda: "", foto: "", obligatorio: true }));
  const agregar = () => { setPasos((prev) => [...prev, ...deTexto(nuevos)]); setNuevos(""); };
  const mover = (i, d) => setPasos((prev) => { const l = [...prev]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l; });

  const guardar = async () => {
    if (!form.nombre.trim()) throw new Error("Escribe el nombre del procedimiento.");
    if (!form.area) throw new Error("Elige el área.");
    if (!form.tipoInforme) throw new Error("Elige qué informe se llena.");
    const todos = [...pasos, ...deTexto(nuevos)]; // lo escrito sin pulsar "Agregar" también cuenta
    const vacio = todos.findIndex((x) => !x.texto.trim());
    if (vacio >= 0) throw new Error(`El paso ${vacio + 1} está vacío. Escríbelo o quítalo.`);
    const [clase, id] = form.para.split(":");
    const cuerpo = {
      nombre: form.nombre, area: form.area, tipoInforme: form.tipoInforme, [clase === "m" ? "modelo" : "familia"]: id, recursos: form.recursos.split("\n"),
      pasos: todos.map((x) => ({ _id: x._id, texto: x.texto, ayuda: x.ayuda, foto: x.foto, obligatorio: x.obligatorio })), ...(p ? { version: p.version } : { origen: origen?._id }),
    };
    const listo = p ? await api(`/know-how/procedimientos/${p._id}`, "PUT", cuerpo) : await api("/know-how/procedimientos", "POST", cuerpo);
    avisar(p ? "Se guardó el procedimiento." : "Se guardó como borrador. Un responsable tiene que aprobarlo para que todos lo vean.");
    onGuardado(listo);
  };
  return (
    <Modal titulo={p ? "Editar procedimiento" : "Proponer procedimiento"} ancho="max-w-3xl" valores={[form, pasos, nuevos]} onClose={onClose} onGuardar={guardar}
      detalle={origen ? `Toma la forma del informe ${origen.codigo}, sin sus valores, fotos ni datos del cliente.` : p ? "Los trabajos ya hechos con él no cambian." : "Empieza como borrador, hasta que un responsable lo apruebe."}>
      <Campo label="Nombre"><input name="nombre" maxLength={200} value={form.nombre} onChange={cambiar} placeholder="Ej. Cambio de rodajes" className="input-field" /></Campo>
      <div className="grid sm:grid-cols-2 gap-4">
        <Campo label="Para qué sirve">
          <select name="para" value={form.para} onChange={cambiar} className="input-field">
            <optgroup label="Un modelo">{modelos.map((m) => <option key={m._id} value={`m:${m._id}`}>{m.nombre}</option>)}</optgroup>
            <optgroup label="Toda una familia">{familiasEnOrden(catalogo.familias).map((f) => <option key={f._id} value={`f:${f._id}`}>{f.ruta}</option>)}</optgroup>
          </select>
        </Campo>
        <Campo label="Área"><select name="area" value={form.area} onChange={cambiar} className="input-field"><option value="">Elegir</option>{Object.entries(AREAS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
      </div>
      <Campo label="Informe que se llena" ayuda={p?.bloques?.length ? "Si lo cambias, se pierden las filas y etiquetas que traía del informe de origen." : undefined}>
        <select name="tipoInforme" value={form.tipoInforme} onChange={cambiar} disabled={!!origen} className="input-field"><option value="">Elegir</option>{TIPOS_INFORME.map((t) => <option key={t.valor} value={t.valor}>{t.label}</option>)}</select>
      </Campo>
      <Campo label="Herramientas y repuestos (opcional), uno por línea"><textarea name="recursos" rows={3} value={form.recursos} onChange={cambiar} className="input-field" /></Campo>
      <section className="space-y-3">
        <h4 className="text-sm font-semibold text-gray-800">Pasos</h4>
        <ol className="space-y-3">{pasos.map((x, i) => (
          <Paso key={x.llave} paso={x} i={i} total={pasos.length} onMover={(d) => mover(i, d)} onQuitar={() => setPasos((prev) => prev.filter((y) => y.llave !== x.llave))}
            onCambio={(cambio) => setPasos((prev) => prev.map((y) => (y.llave === x.llave ? { ...y, ...cambio } : y)))} />
        ))}</ol>
        <Campo label="Agregar pasos, uno por línea"><textarea rows={3} value={nuevos} onChange={(e) => setNuevos(e.target.value)} placeholder={"Desenergizar y bloquear\nMegar la bobina"} className="input-field" /></Campo>
        <button type="button" onClick={agregar} disabled={!nuevos.trim()} className="btn-secondary disabled:opacity-50">Agregar</button>
      </section>
    </Modal>
  );
}
