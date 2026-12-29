import { useEffect, useRef, useState } from "react";
import ConfirmacionAccion from "../ConfirmacionAccion";
import CopiarAFicha from "./CopiarAFicha";
import { Campo } from "../mantenimiento/Modal";
import { esImagen, extension, formatoTamano } from "../../utils/archivos";
import { avisar } from "../../utils/avisar";
import { comprimirFoto } from "../../utils/comprimirFoto";
import { formatearFecha } from "../../utils/fecha";
import { getUsuario, mensajeError, uploadAuth } from "../../utils/fetchAuth";
import { bajarArchivo, CLASES, CLASES_ELEGIBLES, cuantos, ETAPAS, etapaDe } from "../../utils/proyectos";

async function abrir(proyectoId, archivo) {
  const url = URL.createObjectURL(await bajarArchivo(proyectoId, archivo._id));
  // Solo fotos y PDF se abren en pestaña (ver utils/archivos.js).
  // Si el navegador bloquea la pestaña (en el celular, cuando la descarga tarda), se descarga.
  const abierto = (esImagen(archivo.nombre) || extension(archivo.nombre) === "pdf") && window.open(url, "_blank");
  if (!abierto) Object.assign(document.createElement("a"), { href: url, download: archivo.nombre }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function AbrirArchivo({ proyectoId, archivo, className = "" }) {
  const [abriendo, setAbriendo] = useState(false);
  const pulsar = async () => {
    setAbriendo(true);
    try { await abrir(proyectoId, archivo); } catch (e) { avisar(e.message, { error: true }); }
    setAbriendo(false);
  };
  return <button type="button" onClick={pulsar} disabled={abriendo} className={`text-blue-600 hover:underline text-left break-words ${className}`}>{archivo.nombre}{abriendo && " (abriendo…)"}</button>;
}

// Los que no subieron quedan a la vista con su causa y se pueden reintentar. Con `prueba` solo se sube su acta firmada.
export function SubirArchivos({ proyectoId, etapa, tarea, prueba, claseInicial = prueba ? "acta" : "foto", onEtapa, recargar }) {
  const [clase, setClase] = useState(claseInicial);
  const [previa, setPrevia] = useState("");
  const [version, setVersion] = useState("");
  const [conPrecios, setConPrecios] = useState(false);
  const [progreso, setProgreso] = useState("");
  const [fallidos, setFallidos] = useState([]); // [{ archivo, clase, comprimir, causa }]
  const enPantalla = useRef(true);
  useEffect(() => { enPantalla.current = true; return () => { enPantalla.current = false; }; }, []);

  const subir = async (lista) => {
    if (!lista.length) return;
    setFallidos([]);
    const mal = [];
    for (const [i, { archivo, clase: tipo, comprimir }] of lista.entries()) {
      setProgreso(`Subiendo ${i + 1} de ${lista.length}: ${archivo.name}`);
      const fd = new FormData();
      // Los textos van antes que el archivo: multer los lee en orden.
      Object.entries({ clase: tipo, etapa, ...(tarea ? { tarea } : {}), ...(prueba ? { prueba } : {}), version, conPrecios }).forEach(([k, v]) => fd.append(k, v));
      fd.append("archivo", comprimir && archivo.type.startsWith("image/") ? await comprimirFoto(archivo) : archivo);
      const res = await uploadAuth(`/proyectos/${proyectoId}/archivos`, fd).catch(() => null);
      if (!res?.ok) mal.push({ archivo, clase: tipo, comprimir, causa: res ? await mensajeError(res, "Error del servidor.") : "Error de conexión." });
    }
    const subidos = lista.length - mal.length;
    if (subidos) {
      await recargar();
      avisar(subidos === 1 ? "Se subió 1 archivo." : `Se subieron ${subidos} archivos.`);
    }
    // La subida sigue aunque se cambie de pestaña: si algo falló, hay que decirlo donde esté la persona.
    if (mal.length && !enPantalla.current) avisar(`No se subió: ${mal.map((x) => x.archivo.name).join(", ")}. ${mal[0].causa} Vuelve a elegirlo en ${prueba ? "Pruebas" : "Archivos"}.`, { error: true });
    if (!mal.length) { setVersion(""); setConPrecios(false); }
    setFallidos(mal);
    setProgreso("");
  };
  const elegirClase = (nueva) => {
    // La conformidad es la que pide el cierre; al elegir otro tipo se vuelve a la etapa anterior.
    if (nueva === "conformidad") { setPrevia(etapa); onEtapa?.("cierre"); } else if (clase === "conformidad" && previa) onEtapa?.(previa);
    setClase(nueva);
  };
  const elegir = (comprimir) => (e) => {
    const lista = Array.from(e.target.files).map((archivo) => ({ archivo, clase, comprimir }));
    e.target.value = "";
    subir(lista);
  };
  const boton = (texto, comprimir, extra, clases) => (
    <label className={`${clases} ${progreso ? "opacity-50" : "cursor-pointer"} focus-within:ring-2 focus-within:ring-blue-500`}>
      {texto}<input type="file" disabled={!!progreso} className="sr-only" onChange={elegir(comprimir)} {...extra} />
    </label>
  );

  return (
    <div className="space-y-3 rounded-lg bg-gray-50 p-3 mt-2">
      <div className="flex flex-wrap items-end gap-3">
        {!prueba && (
          <Campo label="Tipo">
            <select value={clase} onChange={(e) => elegirClase(e.target.value)} className="input-field">{CLASES_ELEGIBLES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          </Campo>
        )}
        {onEtapa && (
          <Campo label="Etapa">
            <select value={etapa} onChange={(e) => onEtapa(e.target.value)} className="input-field">{ETAPAS.map((e) => <option key={e.clave} value={e.clave}>{e.nombre}</option>)}</select>
          </Campo>
        )}
        {clase !== "foto" && !prueba && <Campo label="Versión (opcional)"><input maxLength={40} value={version} onChange={(e) => setVersion(e.target.value)} className="input-field" /></Campo>}
        {boton(prueba ? "Subir acta firmada" : clase === "foto" ? "Elegir fotos" : "Elegir archivos", clase === "foto", { multiple: true, ...(prueba ? { accept: "image/*,application/pdf" } : clase === "foto" ? { accept: "image/*" } : {}) }, prueba ? "btn-secondary" : "btn-primary")}
        {boton("Tomar foto", true, { accept: "image/*", capture: "environment" }, "btn-secondary md:hidden")}
      </div>
      {!prueba && (
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={conPrecios} onChange={(e) => setConPrecios(e.target.checked)} className="mt-0.5" />
          <span>Tiene precios. Solo lo verán Jefatura, Facturación, los administradores y quien lo sube.</span>
        </label>
      )}
      <p className="text-xs text-gray-500">Se suben al elegirlos. Hasta 50 MB por archivo.</p>
      {progreso && <p role="status" className="text-sm text-gray-700 break-words">{progreso}</p>}
      {fallidos.length > 0 && (
        <div role="alert" className="text-sm text-red-600 space-y-2">
          <p>{cuantos(fallidos.length, "archivo no subió", "archivos no subieron")}:</p>
          <ul className="list-disc pl-5">{fallidos.map((x, i) => <li key={i} className="break-words">{x.archivo.name}: {x.causa}</li>)}</ul>
          <button type="button" onClick={() => subir(fallidos)} className="btn-secondary">Reintentar</button>
        </div>
      )}
    </div>
  );
}

export default function ArchivosProyecto({ proyecto, etapaInicial, cambiar, recargar }) {
  const [etapa, setEtapa] = useState(etapaInicial);
  const [clase, setClase] = useState("");
  const [porCopiar, setPorCopiar] = useState(null);
  const [porEliminar, setPorEliminar] = useState(null);
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState("");
  const { puede, archivos } = proyecto;
  const yo = getUsuario()?.id;
  const visibles = archivos.filter((a) => !clase || a.clase === clase);
  const tareas = new Map(proyecto.etapas.flatMap((e) => e.tareas).map((t) => [t._id, t.texto]));

  const eliminar = async () => {
    setEliminando(true);
    setError("");
    try {
      await cambiar(`/archivos/${porEliminar._id}`, "DELETE");
      avisar(`Se eliminó ${porEliminar.nombre}.`);
      setPorEliminar(null);
    } catch (e) {
      setError(e.message);
    }
    setEliminando(false);
  };

  return (
    <div className="space-y-5">
      {puede.archivos && <SubirArchivos proyectoId={proyecto._id} etapa={etapa} onEtapa={setEtapa} claseInicial={etapaInicial === "cierre" ? "conformidad" : "foto"} recargar={recargar} />}
      {archivos.length === 0 && <p className="text-sm text-gray-500">Todavía no hay archivos. Aquí van las fotos de la visita, planos, respaldos de programas y la conformidad firmada.</p>}
      {archivos.length > 0 && (
        <select aria-label="Mostrar por tipo" value={clase} onChange={(e) => setClase(e.target.value)} className="input-field sm:w-auto">
          <option value="">Todos los tipos</option>
          {Object.entries(CLASES).filter(([k]) => k === clase || archivos.some((a) => a.clase === k)).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      )}
      {ETAPAS.map((e) => [e, visibles.filter((a) => a.etapa === e.clave)]).filter(([, lista]) => lista.length).map(([e, lista]) => (
        <div key={e.clave}>
          <h3 className="text-sm font-semibold text-gray-800">{etapaDe(e.clave).nombre}</h3>
          <ul className="divide-y divide-gray-100">
            {lista.map((a) => (
              <li key={a._id} className="py-3 flex flex-wrap items-start gap-x-4 gap-y-1">
                <div className="min-w-0 basis-full sm:basis-0 sm:grow">
                  <AbrirArchivo proyectoId={proyecto._id} archivo={a} className="text-sm font-medium" />
                  <p className="text-xs text-gray-500 break-words">
                    {[CLASES[a.clase], a.version && `versión ${a.version}`, formatoTamano(a.tamano), `${a.subidoPor}, ${formatearFecha(a.fecha)}`, a.conPrecios && "con precios"].filter(Boolean).join(" · ")}
                  </p>
                  {a.tarea && tareas.has(a.tarea) && <p className="text-xs text-gray-500 break-words">Tarea: {tareas.get(a.tarea)}</p>}
                </div>
                {puede.cambiarEquipos && !a.conPrecios && ["plano", "programa", "parametros", "manual", "foto"].includes(a.clase) && (
                  <button type="button" onClick={() => setPorCopiar(a)} aria-label={`Copiar ${a.nombre} a la ficha de un equipo`} className="text-sm text-blue-600 hover:underline shrink-0">Copiar al equipo</button>
                )}
                {puede.archivos && (puede.noAplicaObligatoria || a.subidoPorId === yo) && (
                  <button type="button" onClick={() => { setError(""); setPorEliminar(a); }} aria-label={`Eliminar ${a.nombre}`} className="text-sm text-red-600 hover:underline shrink-0">Eliminar</button>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {porCopiar && <CopiarAFicha archivo={porCopiar} proyecto={proyecto} cambiar={cambiar} onClose={() => setPorCopiar(null)} />}
      {porEliminar && (
        <ConfirmacionAccion mensaje={`¿Eliminar "${porEliminar.nombre}"? No se puede deshacer.`} textoConfirmar="Eliminar" procesando={eliminando} error={error}
          onCancelar={() => setPorEliminar(null)} onConfirmar={eliminar} />
      )}
    </div>
  );
}
