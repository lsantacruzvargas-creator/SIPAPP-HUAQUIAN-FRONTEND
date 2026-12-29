import { useEffect, useMemo, useState } from "react";
import { armarArbol, HIJOS_PERMITIDOS, TIPOS } from "../../utils/activos";
import { avisar } from "../../utils/avisar";
import { api } from "../../utils/mantenimiento";
import ArbolActivos from "../ArbolActivos";
import ErrorCarga from "../ErrorCarga";
import Modal, { Campo } from "../mantenimiento/Modal";

const TITULO = { instalar: "Instalar un equipo nuevo", reemplazar: "Reemplazar un equipo", retirar: "Retirar un equipo" };
const DETALLE = {
  instalar: "Se crea en el árbol recién al registrar la puesta en marcha.",
  reemplazar: "El nuevo toma el lugar del que sale, que queda dado de baja con su historial. El árbol cambia recién al registrar la puesta en marcha.",
  retirar: "Queda dado de baja, con su historial, al registrar el retiro.",
};
const VACIO = { nombre: "", codigo: "", tag: "", marca: "", modelo: "", serie: "", potencia: "", criticidad: "" };

// Dónde va un equipo nuevo, entre lo que hay en la planta del proyecto.
function ElegirLugar({ proyecto, lugar, tipo, onCambio }) {
  const [activos, setActivos] = useState(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let vivo = true;
    api(`/activos?empresa=${proyecto.empresa._id}`).then((d) => { if (vivo) { setActivos(d); setError(""); } }).catch((e) => { if (vivo) setError(e.message); });
    return () => { vivo = false; };
  }, [proyecto.empresa._id, intento]);
  const arbol = useMemo(() => activos && armarArbol([{ _id: proyecto.planta, nombre: proyecto.plantaNombre }], activos), [activos, proyecto.planta, proyecto.plantaNombre]);
  const elegido = lugar === proyecto.planta ? arbol?.[0] : activos?.find((a) => a._id === lugar);
  const tipos = elegido ? HIJOS_PERMITIDOS[elegido.tipo].filter((t) => t !== "nave") : [];
  return (
    <fieldset className="space-y-3">
      <legend className="text-xs text-gray-500 mb-1">Dónde va</legend>
      {error && <ErrorCarga mensaje={error} onReintentar={() => setIntento((n) => n + 1)} className="" />}
      {!arbol && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {arbol && (
        <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 p-2">
          <ArbolActivos arbol={arbol} seleccion={lugar} deshabilitado={(n) => !n.activo || !HIJOS_PERMITIDOS[n.tipo].length}
            onElegir={(n) => { const van = HIJOS_PERMITIDOS[n.tipo].filter((t) => t !== "nave"); onCambio({ lugar: n._id, tipo: van.includes(tipo) ? tipo : van[0] }); }} />
        </div>
      )}
      {tipos.length > 0 && (
        <div className="flex flex-wrap gap-4 text-sm text-gray-800" role="radiogroup" aria-label="Qué es">
          {tipos.map((t) => <label key={t} className="flex items-center gap-2"><input type="radio" name="tipo-nuevo" checked={tipo === t} onChange={() => onCambio({ lugar, tipo: t })} />{TIPOS[t].nombre}</label>)}
        </div>
      )}
    </fieldset>
  );
}

// Con `cambio` se corrigen los datos del equipo nuevo; sin él se prevé uno.
export default function ModalCambio({ accion, cambio, proyecto, cambiar, onClose }) {
  const conCambio = proyecto.cambios.map((c) => c.activo?._id);
  const candidatos = proyecto.activos.filter((a) => a.activo && !conCambio.includes(a._id) && (accion === "retirar" || a.tipo !== "nave"));
  const [f, setF] = useState(() => ({
    ...VACIO, ...Object.fromEntries(Object.entries(cambio?.nuevo || {}).filter(([k]) => k in VACIO)),
    activo: cambio?.activo?._id || (candidatos.length === 1 ? candidatos[0]._id : ""), tipo: cambio?.nuevo?.tipo || "", lugar: cambio ? cambio.nuevo?.padre?._id || proyecto.planta : "",
  }));
  const poner = (c) => setF((prev) => ({ ...prev, ...c }));
  const texto = (campo, label, extra) => <Campo label={label}><input maxLength={120} value={f[campo]} onChange={(e) => poner({ [campo]: e.target.value })} className="input-field" {...extra} /></Campo>;

  // El nuevo suele llamarse igual y conservar el TAG: se copia del que sale, y se puede cambiar.
  const elegido = !cambio && accion === "reemplazar" ? f.activo : "";
  useEffect(() => {
    if (!elegido) return undefined;
    let vivo = true;
    api(`/activos/${elegido}`).then((a) => { if (vivo) setF((prev) => ({ ...prev, nombre: a.nombre, tag: a.tag, criticidad: a.criticidad })); }).catch(() => {}); // sin esto se escribe a mano
    return () => { vivo = false; };
  }, [elegido]);

  const guardar = async () => {
    const { activo, lugar, ...nuevo } = f;
    if (accion !== "instalar" && !activo) throw new Error("Elige el equipo que sale.");
    if (accion === "instalar" && !lugar) throw new Error("Elige dónde va el equipo.");
    const datos = accion === "retirar" ? {} : { nuevo: { ...nuevo, padre: accion === "instalar" && lugar !== proyecto.planta ? lugar : null } };
    if (cambio) await cambiar(`/cambios/${cambio._id}`, "PATCH", datos);
    else await cambiar("/cambios", "POST", { accion, ...(accion === "instalar" ? {} : { activo }), ...datos });
    avisar(cambio ? "Datos del equipo nuevo guardados." : "Cambio agregado al plan del proyecto.");
    onClose();
  };

  return (
    <Modal titulo={cambio ? "Datos del equipo nuevo" : TITULO[accion]} detalle={DETALLE[accion]} textoGuardar={cambio ? "Guardar" : "Agregar al plan"} valores={f} onClose={onClose} onGuardar={guardar}>
      {accion !== "instalar" && !cambio && (
        candidatos.length ? (
          <Campo label="Equipo que sale" ayuda="Aparecen los equipos elegidos en este proyecto.">
            <select required value={f.activo} onChange={(e) => poner({ activo: e.target.value })} className="input-field">
              <option value="">Elegir equipo</option>
              {candidatos.map((a) => <option key={a._id} value={a._id}>{a.nombre} ({a.codigo})</option>)}
            </select>
          </Campo>
        ) : <p className="text-sm text-gray-700">No hay equipos del proyecto que puedan salir. Cierra esta ventana y elígelo primero del árbol, en la lista de equipos.</p>
      )}
      {accion === "instalar" && <ElegirLugar proyecto={proyecto} lugar={f.lugar} tipo={f.tipo} onCambio={poner} />}
      {accion !== "retirar" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {texto("nombre", "Nombre del equipo nuevo", { required: true, maxLength: 160 })}
          {texto("codigo", "Código", { maxLength: 60, placeholder: "Vacío: se genera solo" })}
          {texto("tag", "TAG del cliente")}
          <Campo label="Criticidad">
            <select value={f.criticidad} onChange={(e) => poner({ criticidad: e.target.value })} className="input-field">
              <option value="">Sin definir</option>
              <option value="A">A: detiene la producción</option>
              <option value="B">B: la afecta en parte</option>
              <option value="C">C: no la afecta</option>
            </select>
          </Campo>
          {texto("marca", "Marca")}
          {texto("modelo", "Modelo")}
          {texto("serie", "N° de serie")}
          {texto("potencia", "Potencia")}
        </div>
      )}
    </Modal>
  );
}
