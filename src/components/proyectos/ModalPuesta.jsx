import { useCallback, useEffect, useState } from "react";
import { avisar } from "../../utils/avisar";
import { fechaHoyLima } from "../../utils/fecha";
import { api } from "../../utils/mantenimiento";
import { cuantos } from "../../utils/proyectos";
import { CONTADORES } from "../../utils/activos";
import ErrorCarga from "../ErrorCarga";
import Modal, { Campo } from "../mantenimiento/Modal";

function Decidir({ nombre, detalle, opciones, valor, onCambio }) {
  return (
    <fieldset className="py-3">
      <legend className="text-sm text-gray-800 float-left w-full break-words">{nombre}{detalle && <span className="block text-xs text-gray-500">{detalle}</span>}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 clear-both">
        {opciones.map(([k, n]) => <label key={k} className="flex items-center gap-2 text-sm text-gray-700 py-1"><input type="radio" required name={nombre} checked={valor === k} onChange={() => onCambio(k)} />{n}</label>)}
      </div>
    </fieldset>
  );
}

// Todo lo que va a pasar en el árbol y en los planes, antes de hacerlo. Lo que depende del equipo que sale se decide uno por uno.
export default function ModalPuesta({ cambio, proyecto, cambiar, onClose }) {
  const [hay, setHay] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState({ fecha: fechaHoyLima(), contenido: {}, planes: {}, lecturas: {} });
  const poner = (campo, k, v) => setF((prev) => ({ ...prev, [campo]: { ...prev[campo], [k]: v } }));
  const ruta = `/cambios/${cambio._id}`;
  const cargar = useCallback(() => api(`/proyectos/${proyecto._id}${ruta}/puesta`).then((d) => { setHay(d); setError(""); }).catch((e) => setError(e.message)), [proyecto._id, ruta]);
  useEffect(() => { cargar(); }, [cargar]);

  const { accion } = cambio;
  const retiro = accion === "retirar";
  const nuevo = cambio.nuevo?.nombre;
  const viejo = cambio.activo && `${cambio.activo.nombre} (${cambio.activo.codigo})`; // suelen llamarse igual
  const contadores = [...new Set((hay?.planes || []).filter((p) => p.contador && f.planes[p.posicion] === "pasa").map((p) => p.contador))];
  const guardar = async () => {
    if (!hay) throw new Error("Espera a que cargue lo que va a cambiar.");
    await cambiar(`${ruta}/registrar`, "POST", f);
    avisar(retiro ? "Retiro registrado." : "Puesta en marcha registrada.");
    onClose();
  };
  return (
    <Modal titulo={retiro ? `Registrar el retiro de ${viejo}` : `Registrar la puesta en marcha de ${nuevo}`} textoGuardar="Registrar" valores={f} onClose={onClose} onGuardar={guardar}>
      {error && <ErrorCarga mensaje={error} onReintentar={cargar} className="" />}
      {!hay && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      {hay && (
        <>
          <Campo label={retiro ? "Fecha del retiro" : "Fecha de instalación"}><input type="date" required max={fechaHoyLima()} value={f.fecha} onChange={(e) => setF((prev) => ({ ...prev, fecha: e.target.value }))} className="input-field sm:w-auto" /></Campo>
          <div>
            <p className="text-sm font-semibold text-gray-800">Qué va a pasar</p>
            <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1 mt-1">
              {!retiro && <li>Se crea {nuevo === cambio.activo?.nombre ? `un nuevo ${nuevo}` : nuevo} en el árbol, {accion === "reemplazar" ? `en el lugar de ${viejo}` : `dentro de ${cambio.nuevo.padre?.nombre || proyecto.plantaNombre}`}{cambio.nuevo.codigo && `, con el código ${cambio.nuevo.codigo}`}.</li>}
              {accion !== "instalar" && <li>{viejo} queda dado de baja y conserva su historial.</li>}
              {retiro && hay.contenido.length > 0 && <li>También se da de baja lo que contiene: {hay.contenido.map((a) => a.nombre).join(", ")}. Si algo sigue en uso, trasládalo antes en Activos.</li>}
              {retiro && hay.planes.length > 0 && <li>Sale de sus planes preventivos: {hay.planes.map((p) => p.codigo).join(", ")}. El plan que se quede sin equipos se desactiva.</li>}
            </ul>
          </div>
          {!retiro && hay.contenido.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-gray-800">Lo que hoy contiene {viejo}</p>
              <div className="divide-y divide-gray-100">
                {hay.contenido.map((a) => (
                  <Decidir key={a._id} nombre={`${a.nombre} (${a.codigo})`} detalle={a.contiene > 0 && `Con ${cuantos(a.contiene, "elemento", "elementos")} dentro, que siguen el mismo camino.`} valor={f.contenido[a._id]} onCambio={(v) => poner("contenido", a._id, v)}
                    opciones={[["pasa", "Pasa al equipo nuevo"], ["baja", "Se da de baja"]]} />
                ))}
              </div>
            </div>
          )}
          {!retiro && hay.planes.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-gray-800">Planes preventivos de {viejo}</p>
              <div className="divide-y divide-gray-100">
                {hay.planes.map((p) => (
                  <Decidir key={p.posicion} nombre={`${p.codigo} ${p.nombre}`} detalle={p.hojaNombre} valor={f.planes[p.posicion]} onCambio={(v) => poner("planes", p.posicion, v)}
                    opciones={[["pasa", p.contador ? "Sigue con el nuevo, desde su lectura inicial" : "Sigue con el nuevo, en las mismas fechas"], ["sale", "Deja de incluirlo"]]} />
                ))}
              </div>
              {contadores.map((c) => (
                <Campo key={c} label={`Lectura inicial del equipo nuevo: ${CONTADORES[c].toLowerCase()}`} ayuda="Lo que marca su contador al instalarlo. Si es nuevo, 0.">
                  <input type="number" min={0} step="any" required value={f.lecturas[c] ?? ""} onChange={(e) => poner("lecturas", c, e.target.value)} onWheel={(e) => e.target.blur()} className="input-field sm:w-48" />
                </Campo>
              ))}
            </div>
          )}
          {hay.ordenes.length > 0 && (
            <p className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm">
              {viejo} tiene {cuantos(hay.ordenes.length, "OT preventiva abierta", "OT preventivas abiertas")}: {hay.ordenes.map((o) => o.numero).join(", ")}. No se {hay.ordenes.length === 1 ? "toca" : "tocan"}: ciérralas o anúlalas después.
            </p>
          )}
          <p className="text-sm text-gray-600">No se deshace solo: cualquier corrección posterior se hace en Activos.</p>
        </>
      )}
    </Modal>
  );
}
