import { useEffect, useMemo, useState } from "react";
import { avisar } from "../../utils/avisar";
import { nombreEmpresa } from "../../utils/activos";
import { clave, familiasEnOrden, resuelto } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { useCarga } from "../../utils/useCarga";
import BuscadorEmpresa from "../BuscadorEmpresa";
import Modal, { Campo } from "../mantenimiento/Modal";
import Diferencias from "./Diferencias";
import ModalModelo from "./ModalModelo";

const Fila = ({ tipo, marcado, onCambio, titulo, detalle }) => (
  <li>
    <label className="flex items-start gap-2 py-1.5">
      {onCambio && <input type={tipo} name={tipo === "radio" ? "activo-hallado" : undefined} checked={marcado} onChange={onCambio} onClick={() => { if (tipo === "radio" && marcado) onCambio(); }} className="mt-0.5" />}
      <span className="min-w-0"><span className="block text-gray-800 break-words">{titulo}</span><span className="block text-xs text-gray-600">{detalle}</span></span>
    </label>
  </li>
);

// Registra un equipo por modelo y serie. Antes de guardar muestra lo que ya existe con esos datos.
export default function ModalEquipo({ catalogo: inicial, empresas, ordena, modeloInicial, onClose, onVer, onGuardado }) {
  const [agregados, setAgregados] = useState([]); // modelos creados desde aquí
  const catalogo = useMemo(() => ({ ...inicial, modelos: [...inicial.modelos, ...agregados] }), [inicial, agregados]);
  const [form, setForm] = useState({
    marca: inicial.modelos.find((m) => m._id === modeloInicial)?.marca || "", modelo: modeloInicial || "", serie: "", sinSerie: false, empresa: "", observaciones: "", ubicar: false,
  });
  const poner = (cambio) => setForm((prev) => ({ ...prev, ...cambio }));
  const [creandoModelo, setCreandoModelo] = useState(false);
  const [elegido, setElegido] = useState(null); // lo que se desmarcó o marcó a mano: { activo, ordenes }
  const [diferencias, setDiferencias] = useState(null);
  const [eleccion, setEleccion] = useState({});

  const consulta = form.modelo && (form.sinSerie ? form.empresa : clave(form.serie).length >= 3)
    ? `/know-how/coincidencias?modelo=${form.modelo}&serie=${encodeURIComponent(form.sinSerie ? "" : form.serie)}${form.empresa ? `&empresa=${form.empresa}` : ""}` : "";
  const [ruta, setRuta] = useState("");
  useEffect(() => {
    const reloj = setTimeout(() => { setRuta(consulta); setElegido(null); setDiferencias(null); setEleccion({}); }, 400); // espera a que termine de escribir
    return () => clearTimeout(reloj);
  }, [consulta]);
  const { datos: hallado, error, reintentar } = useCarga(ruta);
  const buscando = !!consulta && (consulta !== ruta || (!hallado && !error));
  const vigente = consulta && consulta === ruta ? hallado : null;
  // La misma serie viene marcada; lo demás lo marca la persona.
  const enlaces = ordena && vigente ? elegido || { activo: vigente.seguros.activos.length === 1 ? vigente.seguros.activos[0]._id : "", ordenes: vigente.seguros.ordenes.map((o) => o._id) } : { activo: "", ordenes: [] };
  const elegirActivo = (id) => { setDiferencias(null); setEleccion({}); setElegido({ ...enlaces, activo: enlaces.activo === id ? "" : id }); };
  const elegirOT = (id) => setElegido({ ...enlaces, ordenes: enlaces.ordenes.includes(id) ? enlaces.ordenes.filter((o) => o !== id) : [...enlaces.ordenes, id] });

  const modelos = catalogo.modelos.filter((m) => m.marca === form.marca);
  const familias = familiasEnOrden(catalogo.familias);
  const guardar = async () => {
    if (!form.modelo) throw new Error("Elige la marca y el modelo.");
    if (buscando) { // pulsó antes de ver el resultado: solo se guarda si no hay nada que revisar
      const r = await api(consulta);
      if (r.equipo || [r.seguros, r.posibles].some((g) => g.activos.length || g.ordenes.length)) throw new Error("Se encontró algo ya registrado. Revísalo antes de guardar.");
    }
    if (vigente?.equipo) throw new Error("Ese equipo ya está registrado. Ábrelo.");
    if (diferencias && !resuelto(diferencias, eleccion)) throw new Error("Elige qué dato queda.");
    const { modelo, serie, sinSerie, empresa, observaciones, ubicar } = form;
    try {
      const equipo = await api("/know-how/equipos", "POST", {
        modelo, serie, sinSerie, empresa: empresa || null, observaciones, porUbicar: ubicar && !enlaces.activo,
        ...(enlaces.activo && { activo: enlaces.activo, ...eleccion }), ordenes: enlaces.ordenes,
      });
      avisar(`Se registró ${equipo.serie ? `la serie ${equipo.serie}` : equipo.codigo}.`);
      const m = catalogo.modelos.find((x) => x._id === modelo);
      onGuardado({ ...equipo, modelo: m.nombre, marca: catalogo.marcas.find((x) => x._id === m.marca)?.nombre }, ordena && ubicar && !enlaces.activo);
    } catch (e) {
      if (!e.datos?.diferencias) throw e;
      setDiferencias(e.datos.diferencias);
      throw new Error("Revisa los datos que no coinciden.", { cause: e });
    }
  };

  const grupo = (titulo, { activos, ordenes }) => (activos.length > 0 || ordenes.length > 0) && (
    <div>
      <p className="font-medium text-gray-800">{titulo}</p>
      <ul>
        {activos.map((a) => (
          <Fila key={a._id} tipo="radio" marcado={enlaces.activo === a._id} onCambio={ordena ? () => elegirActivo(a._id) : undefined}
            titulo={`Activo ${a.codigo}, ${a.nombre}`} detalle={[a.motivo, nombreEmpresa(a.empresa)].filter(Boolean).join(" · ")} />
        ))}
        {ordenes.map((o) => (
          <Fila key={o._id} tipo="checkbox" marcado={enlaces.ordenes.includes(o._id)} onCambio={ordena ? () => elegirOT(o._id) : undefined}
            titulo={`OT ${o.numero}, ${o.titulo}`} detalle={[o.motivo, nombreEmpresa(o.empresa)].filter(Boolean).join(" · ")} />
        ))}
      </ul>
    </div>
  );
  const nada = vigente && !vigente.equipo && ![vigente.seguros, vigente.posibles].some((g) => g.activos.length || g.ordenes.length);

  return (
    <>
      <Modal titulo="Registrar equipo" detalle="Un equipo se reconoce por su modelo y su número de serie." valores={form} textoGuardar="Registrar" onClose={onClose} onGuardar={guardar}>
        <div className="grid sm:grid-cols-2 gap-4">
          <Campo label="Marca">
            <select value={form.marca} onChange={(e) => poner({ marca: e.target.value, modelo: "" })} className="input-field">
              <option value="">Elegir</option>
              {catalogo.marcas.map((m) => <option key={m._id} value={m._id}>{m.nombre}</option>)}
            </select>
          </Campo>
          <div>
            <Campo label="Modelo">
              <select value={form.modelo} onChange={(e) => poner({ modelo: e.target.value })} disabled={!form.marca} className="input-field">
                <option value="">{form.marca ? "Elegir" : "Elige antes la marca"}</option>
                {familias.map((f) => [f, modelos.filter((m) => m.familia === f._id)]).filter(([, l]) => l.length).map(([f, lista]) => (
                  <optgroup key={f._id} label={f.ruta}>{lista.map((m) => <option key={m._id} value={m._id}>{m.nombre}</option>)}</optgroup>
                ))}
              </select>
            </Campo>
            {form.marca && <button type="button" onClick={() => setCreandoModelo(true)} className="text-sm text-blue-600 hover:underline mt-1">No está en la lista: agregar modelo</button>}
          </div>
          <div className="space-y-2">
            <Campo label="Número de serie"><input value={form.sinSerie ? "" : form.serie} disabled={form.sinSerie} maxLength={80} autoComplete="off" onChange={(e) => poner({ serie: e.target.value })} className="input-field" /></Campo>
            <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={form.sinSerie} onChange={(e) => poner({ sinSerie: e.target.checked })} />La placa no se puede leer</label>
          </div>
          <div>
            <BuscadorEmpresa empresas={empresas} valor={form.empresa} onElegir={(empresa) => poner({ empresa })} />
            <p className="text-xs text-gray-500 mt-1">{form.sinSerie ? "Obligatoria sin serie." : "Opcional: de quién es el equipo."}</p>
          </div>
        </div>

        {(buscando || vigente || error) && (
          <div aria-live="polite" className="rounded-lg bg-gray-50 border border-gray-200 p-4 text-sm space-y-3">
            {buscando && <p className="text-gray-600">Buscando si ya existe…</p>}
            {!buscando && error && <p className="text-red-600">No se pudo buscar lo ya registrado. {error} <button type="button" onClick={reintentar} className="underline">Reintentar</button></p>}
            {vigente?.equipo && (
              <p className="text-gray-800">Ya está registrado como <strong>{vigente.equipo.codigo}</strong>. <button type="button" onClick={() => onVer(vigente.equipo._id)} className="text-blue-600 hover:underline">Abrir ese equipo</button></p>
            )}
            {vigente && !vigente.equipo && (
              <>
                {nada && <p className="text-gray-600">No hay nada registrado con estos datos. Será un equipo nuevo.</p>}
                {grupo("Ya hay historial de este equipo", vigente.seguros)}
                {grupo("Podría ser este", vigente.posibles)}
                {!nada && <p className="text-xs text-gray-600">{ordena ? "Lo marcado se enlaza y sus informes aparecerán aquí." : "Un responsable lo enlazará y sus informes aparecerán aquí."}</p>}
              </>
            )}
          </div>
        )}
        {diferencias && <Diferencias diferencias={diferencias} valor={eleccion} onCambio={setEleccion} />}

        <Campo label="Observaciones (opcional)"><textarea rows={2} maxLength={2000} value={form.observaciones} onChange={(e) => poner({ observaciones: e.target.value })} className="input-field" /></Campo>
        {!enlaces.activo && (
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" className="mt-0.5" checked={form.ubicar} onChange={(e) => poner({ ubicar: e.target.checked })} />
            <span>{ordena ? "Ubicar en el árbol de activos al terminar" : "Pedir que lo ubiquen en el árbol de activos"}</span>
          </label>
        )}
      </Modal>
      {creandoModelo && (
        <ModalModelo marca={form.marca} catalogo={catalogo} ordena={ordena} onClose={() => setCreandoModelo(false)}
          onGuardado={(m) => { setAgregados((prev) => [...prev, { ...m, unidos: [] }]); poner({ marca: m.marca, modelo: m._id }); setCreandoModelo(false); }} />
      )}
    </>
  );
}
