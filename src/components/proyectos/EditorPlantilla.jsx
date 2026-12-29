import { useEffect, useState } from "react";
import Modal, { Campo } from "../mantenimiento/Modal";
import { avisar, olvidarLocal } from "../../utils/avisar";
import { api } from "../../utils/mantenimiento";
import { ETAPAS } from "../../utils/proyectos";

const PRUEBAS = { puntosFat: "Puntos de la prueba en taller (FAT)", puntosSat: "Puntos de la prueba en planta (SAT)" };
let contador = 0;
const conClave = (x) => ({ ...x, k: x._id || `n${++contador}` }); // para React: las tareas nuevas no tienen _id
const mover = (lista, i, paso) => {
  const copia = [...lista];
  [copia[i], copia[i + paso]] = [copia[i + paso], copia[i]];
  return copia;
};

function Botones({ i, total, nombre, onMover, onQuitar, fija }) {
  const cls = "w-8 h-8 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed";
  return (
    <div className="flex gap-1 shrink-0">
      <button type="button" disabled={i === 0} onClick={() => onMover(-1)} aria-label={`Subir ${nombre}`} className={cls}>↑</button>
      <button type="button" disabled={i === total - 1} onClick={() => onMover(1)} aria-label={`Bajar ${nombre}`} className={cls}>↓</button>
      <button type="button" disabled={fija} onClick={onQuitar} aria-label={`Quitar ${nombre}`} className={cls}>✕</button>
    </div>
  );
}

export default function EditorPlantilla({ plantilla, soloLectura, onClose, onListo }) {
  const [f, setF] = useState(() => ({
    nombre: plantilla.nombre,
    etapas: ETAPAS.map(({ clave }) => ({ clave, tareas: (plantilla.etapas.find((e) => e.clave === clave)?.tareas || []).map(conClave) })),
    ...Object.fromEntries(Object.keys(PRUEBAS).map((c) => [c, plantilla[c].map((texto) => conClave({ texto }))])),
  }));
  useEffect(() => olvidarLocal, []);
  const lista = (seccion) => (PRUEBAS[seccion] ? f[seccion] : f.etapas.find((e) => e.clave === seccion).tareas);
  const poner = (seccion, hacer) => setF((prev) => (PRUEBAS[seccion] ? { ...prev, [seccion]: hacer(prev[seccion]) }
    : { ...prev, etapas: prev.etapas.map((e) => (e.clave === seccion ? { ...e, tareas: hacer(e.tareas) } : e)) }));
  const cambiarFila = (seccion, k, cambios) => poner(seccion, (l) => l.map((x) => (x.k === k ? { ...x, ...cambios } : x)));
  const quitar = (seccion, i) => {
    const fila = lista(seccion)[i];
    poner(seccion, (l) => l.filter((x) => x.k !== fila.k));
    if (fila.texto.trim()) avisar(`Se quitó "${fila.texto}".`, { accion: { texto: "Deshacer", local: true, hacer: () => poner(seccion, (l) => [...l.slice(0, i), fila, ...l.slice(i)]) } });
  };

  const guardar = async () => {
    if (soloLectura) return onClose();
    await api(`/plantillas-proyecto/${plantilla._id}`, "PUT", {
      __v: plantilla.__v, nombre: f.nombre, etapas: f.etapas, ...Object.fromEntries(Object.keys(PRUEBAS).map((c) => [c, f[c].map((x) => x.texto)])),
    });
    return onListo();
  };

  const seccion = (clave, titulo, esPrueba) => {
    const filas = lista(clave);
    return (
      <fieldset key={clave} disabled={soloLectura} className="space-y-2">
        <legend className="text-sm font-semibold text-gray-800 mb-1">{titulo}</legend>
        {filas.length === 0 && <p className="text-sm text-gray-500">Sin tareas.</p>}
        {filas.map((t, i) => (
          <div key={t.k} className="flex items-start gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <input required maxLength={300} value={t.texto} onChange={(e) => cambiarFila(clave, t.k, { texto: e.target.value })} aria-label={`${titulo}, ${i + 1}`} className="input-field" />
              {!esPrueba && (
                <label className="flex items-center gap-2 text-xs text-gray-600">
                  <input type="checkbox" checked={!!t.obligatoria} disabled={!!t.prueba} onChange={(e) => cambiarFila(clave, t.k, { obligatoria: e.target.checked })} />
                  {t.prueba ? "Obligatoria. Controla la prueba: no se puede quitar." : "Obligatoria para pasar de etapa"}
                </label>
              )}
            </div>
            {!soloLectura && <Botones i={i} total={filas.length} nombre={t.texto || `la fila ${i + 1}`} fija={!!t.prueba} onMover={(p) => poner(clave, (l) => mover(l, i, p))} onQuitar={() => quitar(clave, i)} />}
          </div>
        ))}
        {!soloLectura && <button type="button" onClick={() => poner(clave, (l) => [...l, conClave({ texto: "", obligatoria: false })])} className="text-sm text-blue-600 hover:underline">{esPrueba ? "+ Agregar punto" : "+ Agregar tarea"}</button>}
      </fieldset>
    );
  };

  return (
    <Modal titulo={soloLectura ? plantilla.nombre : "Editar plantilla"} detalle={soloLectura ? "La cambian Jefatura, Proyectos y los administradores." : "Los cambios valen para proyectos nuevos."} ancho="max-w-3xl"
      textoGuardar={soloLectura ? "Listo" : "Guardar"} valores={f} onClose={onClose} onGuardar={guardar}>
      {!soloLectura && <Campo label="Nombre"><input required maxLength={120} value={f.nombre} onChange={(e) => setF((prev) => ({ ...prev, nombre: e.target.value }))} className="input-field" /></Campo>}
      {ETAPAS.map((e, i) => seccion(e.clave, `${i + 1}. ${e.nombre}`))}
      {Object.entries(PRUEBAS).map(([c, n]) => seccion(c, n, true))}
    </Modal>
  );
}
