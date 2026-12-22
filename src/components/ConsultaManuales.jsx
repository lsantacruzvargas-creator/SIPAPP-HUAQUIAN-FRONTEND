import { useState, useEffect, useRef, useId } from "react";
import { fetchAuth, mensajeError, getUsuario } from "../utils/fetchAuth";
import { abrirPdfEnPagina } from "../utils/pdfManuales";
import {
  TIPOS_DOCUMENTO, opcionesFiltro, segmentosResaltados, textoConCitas, recordarConsulta, consultaRecordada,
  leerRespuesta, fuenteDeCita, respuestaPendiente, inicioExtracto,
} from "../utils/manuales";

const MAX_CARACTERES = 500;
const MAX_FUENTES_RESPUESTA = 5;
const SIN_CONEXION = "No pude conectarme con el servidor. Revisa tu conexión e intenta de nuevo.";
const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
const SIN_FILTROS = { marca: "", modelo: "", tipoDocumento: "" };
const IDIOMAS = { es: { corto: "ES", largo: "español" }, en: { corto: "EN", largo: "inglés" } };

const estadoInicial = (recordada) => ({
  pregunta: recordada?.pregunta ?? "",
  filtros: recordada?.filtros ?? SIN_FILTROS,
  buscando: false,
  fuentes: recordada?.fuentes ?? null,
  respuestaRedactada: recordada?.respuestaRedactada ?? false,
  respuesta: recordada?.respuesta ?? null,
  redactando: respuestaPendiente(recordada),
  errorBusqueda: "",
  errorRespuesta: recordada?.errorRespuesta ?? "",
});

// La respuesta en camino sobrevive a la pantalla: al volver a Manuales se espera la misma petición en vez de pedir
// otra (que competiría con ella por los dos cupos de generación y daría "ocupada").
let enCamino = null;

function pedirRespuesta(base) {
  if (enCamino?.base === base) return enCamino.promesa;
  const fragmentoIds = base.fuentes.slice(0, MAX_FUENTES_RESPUESTA).map((f) => f.fragmentoId);
  const promesa = (async () => {
    try {
      const res = await fetchAuth("/ia/manuales/responder", {
        method: "POST", body: JSON.stringify({ pregunta: base.pregunta, fragmentoIds }),
      });
      if (!res.ok) {
        return { respuesta: null, errorRespuesta: await mensajeError(res, "No pude redactar la respuesta. Revisa las fuentes.") };
      }
      return { respuesta: leerRespuesta(await res.json(), fragmentoIds.length), errorRespuesta: "" };
    } catch {
      return { respuesta: null, errorRespuesta: SIN_CONEXION };
    } finally {
      if (enCamino?.base === base) enCamino = null;
    }
  })();
  enCamino = { base, promesa };
  return promesa;
}

// Se recuerda solo si la consulta recordada sigue siendo esta (no hubo otra búsqueda ni cambio de sesión), y se
// muestra solo si es la última petición de esta pantalla montada.
async function redactar({ base, mia, peticion, setEstado, usuarioId }) {
  const resultado = await pedirRespuesta(base);
  if (consultaRecordada(usuarioId) === base) recordarConsulta(usuarioId, { ...base, ...resultado });
  if (mia === peticion.current) setEstado((e) => ({ ...e, ...resultado, redactando: false }));
}

function Fuente({ id, numero, fuente }) {
  const [vista, setVista] = useState({ expandida: false, recortable: false, abriendo: false, aviso: "" });
  const textoRef = useRef(null);

  // Si el texto cabe en 4 líneas no hace falta "Ver todo"; se mide de nuevo cuando cambia el ancho. Expandido no se
  // mide (todo cabe): si no, el botón desaparecería al plegar y el foco del teclado se perdería.
  useEffect(() => {
    const el = textoRef.current;
    const observador = new ResizeObserver(() => {
      setVista((v) => (v.expandida ? v : { ...v, recortable: el.scrollHeight > el.clientHeight + 1 }));
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  const abrir = async () => {
    setVista((v) => ({ ...v, abriendo: true, aviso: "" }));
    const aviso = await abrirPdfEnPagina(fuente.manual._id, fuente.pagina);
    setVista((v) => ({ ...v, abriendo: false, aviso: aviso ?? "" }));
  };

  const { manual } = fuente;
  const idioma = IDIOMAS[manual.idioma];
  const equipo = [manual.marca, manual.modelo].filter(Boolean).join(" ");
  const desde = vista.expandida ? 0 : inicioExtracto(fuente.texto, fuente.resaltar);

  return (
    <li id={id} tabIndex={-1}
      className="card p-4 space-y-2 scroll-mt-20 outline-none focus:ring-2 focus:ring-blue-500">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex-1 min-w-[12rem]">
          <p className="text-sm font-semibold text-gray-800 break-words">
            {numero}. {manual.titulo} — p. {fuente.pagina} del PDF
          </p>
          {equipo && <p className="text-xs text-gray-500 break-words">{equipo}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {idioma && (
            <span title={`Idioma: ${idioma.largo}`}
              className="px-1.5 py-0.5 rounded border border-gray-300 text-[11px] font-semibold text-gray-600">
              <span aria-hidden="true">{idioma.corto}</span>
              <span className="sr-only">Idioma: {idioma.largo}</span>
            </span>
          )}
          {fuente.exacto && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-[11px] font-medium">
              coincidencia
            </span>
          )}
          <button type="button" onClick={abrir} disabled={vista.abriendo}
            aria-label={`Abrir PDF de la fuente ${numero} en la página ${fuente.pagina}`}
            className={`btn-secondary px-3 py-1.5 text-xs disabled:opacity-50 disabled:cursor-wait ${FOCO}`}>
            {vista.abriendo ? "Abriendo…" : "Abrir PDF"}
          </button>
        </div>
      </div>

      <p ref={textoRef} className={`text-sm text-gray-700 whitespace-pre-wrap break-words ${vista.expandida ? "" : "line-clamp-4"}`}>
        {desde > 0 && "… "}
        {segmentosResaltados(fuente.texto.slice(desde), fuente.resaltar).map((s, i) =>
          s.marcado
            ? <mark key={i} className="bg-amber-200 text-amber-950 rounded-sm px-0.5">{s.texto}</mark>
            : <span key={i}>{s.texto}</span>,
        )}
      </p>
      {(vista.recortable || vista.expandida || desde > 0) && (
        <button type="button" aria-expanded={vista.expandida}
          onClick={() => setVista((v) => ({ ...v, expandida: !v.expandida }))}
          className={`text-xs font-medium text-blue-700 hover:underline enlace-asistente rounded ${FOCO}`}>
          {vista.expandida ? "Ver menos" : "Ver todo"}
        </button>
      )}
      {vista.aviso && (
        <p role="alert" className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs px-2.5 py-1.5">
          {vista.aviso}
        </p>
      )}
    </li>
  );
}

function BotonCita({ cita, indice, onIr }) {
  if (indice < 0) return <span className="whitespace-nowrap">[{cita.fuente} · p. {cita.pagina}]</span>;
  return (
    <button type="button" onClick={() => onIr(indice)}
      aria-label={`Ir a la fuente ${indice + 1}, página ${cita.pagina} del PDF`}
      className={`whitespace-nowrap rounded px-1 text-blue-700 font-medium hover:underline enlace-asistente ${FOCO}`}>
      [{indice + 1} · p. {cita.pagina}]
    </button>
  );
}

export default function ConsultaManuales({ manuales, cargando, error }) {
  const [estado, setEstado] = useState(() => estadoInicial(consultaRecordada(getUsuario()?.id)));
  const peticion = useRef(0);
  const idBase = useId();
  const { pregunta, filtros, buscando, fuentes, respuestaRedactada, respuesta, redactando, errorBusqueda, errorRespuesta } = estado;

  // Volver a la pantalla con la respuesta aún en camino: se sigue esperando la misma petición.
  useEffect(() => {
    const usuarioId = getUsuario()?.id;
    const recordada = consultaRecordada(usuarioId);
    if (respuestaPendiente(recordada)) {
      redactar({ base: recordada, mia: ++peticion.current, peticion, setEstado, usuarioId });
    }
    return () => { peticion.current += 1; };
  }, []);

  const { marcas, modelos } = opcionesFiltro(manuales, filtros.marca);
  const conActual = (opciones, valor) => (!valor || opciones.includes(valor) ? opciones : [valor, ...opciones]);

  const cambiar = (e) => {
    const { name, value } = e.target;
    setEstado((s) => {
      if (name === "pregunta") return { ...s, pregunta: value };
      const siguientes = { ...s.filtros, [name]: value };
      if (name === "marca" && !opcionesFiltro(manuales, value).modelos.includes(siguientes.modelo)) siguientes.modelo = "";
      return { ...s, filtros: siguientes };
    });
  };

  const buscar = async () => {
    const texto = pregunta.trim();
    if (!texto || buscando) return;
    const mia = ++peticion.current;
    const usuarioId = getUsuario()?.id;
    setEstado((e) => ({ ...e, buscando: true, errorBusqueda: "", fuentes: null, respuesta: null, redactando: false, errorRespuesta: "" }));
    let datos = null;
    let fallo = "";
    try {
      const res = await fetchAuth("/ia/manuales/buscar", { method: "POST", body: JSON.stringify({ pregunta: texto, ...filtros }) });
      if (res.ok) datos = await res.json();
      else fallo = await mensajeError(res, "No pude buscar en los manuales. Intenta de nuevo.");
    } catch {
      fallo = SIN_CONEXION;
    }
    if (mia !== peticion.current) return;
    const base = {
      pregunta: texto, filtros,
      fuentes: fallo ? null : (Array.isArray(datos?.fuentes) ? datos.fuentes : []),
      respuestaRedactada: !fallo && datos?.respuestaRedactada === true,
      respuesta: null, errorRespuesta: "",
    };
    const pendiente = respuestaPendiente(base);
    recordarConsulta(usuarioId, base);
    // Pregunta y filtros quedan como el técnico los tenga ahora (pudo cambiarlos mientras se buscaba).
    setEstado((e) => ({
      ...e, fuentes: base.fuentes, respuestaRedactada: base.respuestaRedactada, respuesta: null, errorRespuesta: "",
      buscando: false, redactando: pendiente, errorBusqueda: fallo,
    }));
    if (pendiente) redactar({ base, mia, peticion, setEstado, usuarioId });
  };

  const alTeclear = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      buscar();
    }
  };

  const idFuente = (indice) => `${idBase}-fuente-${indice + 1}`;
  const irAFuente = (indice) => {
    const el = document.getElementById(idFuente(indice));
    if (!el) return;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
    el.focus({ preventScroll: true });
  };

  const citaDe = (n) => respuesta?.citas.find((c) => c.fuente === n);
  const listos = manuales.filter((m) => m.estado === "listo");
  const bibliotecaVacia = !cargando && manuales.length === 0;
  const mostrarRespuesta = respuestaRedactada && fuentes?.length > 0;

  return (
    <div className="space-y-5">
      <div className="card space-y-3">
        <form role="search" className="flex flex-col sm:flex-row sm:items-start gap-2"
          onSubmit={(e) => { e.preventDefault(); buscar(); }}>
          <div className="flex-1 min-w-0">
            <label htmlFor={`${idBase}-pregunta`} className="sr-only">Pregunta sobre los manuales</label>
            <textarea id={`${idBase}-pregunta`} name="pregunta" rows={1} maxLength={MAX_CARACTERES}
              value={pregunta} onChange={cambiar} onKeyDown={alTeclear} aria-describedby={`${idBase}-contador`}
              placeholder="Ej.: falla F0021 en un Micromaster 440"
              className="input-field resize-none field-sizing-content min-h-[42px] max-h-40" />
            <p id={`${idBase}-contador`} className="mt-1 flex justify-between gap-2 text-[11px] text-gray-400">
              <span className="hidden sm:inline">Enter busca · Shift+Enter, salto de línea</span>
              <span className={`ml-auto ${pregunta.length >= MAX_CARACTERES ? "text-red-600" : ""}`}>
                {pregunta.length}/{MAX_CARACTERES}
              </span>
            </p>
          </div>
          <button type="submit" disabled={buscando || !pregunta.trim()} className={`btn-primary h-[42px] px-5 ${FOCO}`}>
            {buscando ? "Buscando…" : "Buscar"}
          </button>
        </form>

        <fieldset className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <legend className="label">Filtrar</legend>
          <div className="min-w-0">
            <label htmlFor={`${idBase}-marca`} className="sr-only">Marca</label>
            <select id={`${idBase}-marca`} name="marca" value={filtros.marca} onChange={cambiar} className="input-field">
              <option value="">Marca: todas</option>
              {conActual(marcas, filtros.marca).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="min-w-0">
            <label htmlFor={`${idBase}-modelo`} className="sr-only">Modelo</label>
            <select id={`${idBase}-modelo`} name="modelo" value={filtros.modelo} onChange={cambiar} className="input-field">
              <option value="">Modelo: todos</option>
              {conActual(modelos, filtros.modelo).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="min-w-0">
            <label htmlFor={`${idBase}-tipo`} className="sr-only">Tipo de documento</label>
            <select id={`${idBase}-tipo`} name="tipoDocumento" value={filtros.tipoDocumento} onChange={cambiar} className="input-field">
              <option value="">Tipo de documento: todos</option>
              {TIPOS_DOCUMENTO.map((t) => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
            </select>
          </div>
        </fieldset>

        {error && <p className="text-xs text-gray-500">{error}</p>}
        {errorBusqueda && (
          <p role="alert" className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{errorBusqueda}</p>
        )}
      </div>

      <div role="status" className="sr-only">
        {buscando ? "Buscando en los manuales…" : fuentes ? `${fuentes.length} fuentes encontradas.` : ""}
      </div>

      {bibliotecaVacia && !fuentes?.length && (
        <p className="text-sm text-gray-500">La biblioteca está vacía. Sube un manual en la pestaña Biblioteca.</p>
      )}
      {!bibliotecaVacia && fuentes?.length === 0 && (
        <p className="text-sm text-gray-500">
          {listos.length === 0
            ? "La biblioteca está vacía. Sube un manual en la pestaña Biblioteca."
            : "Ningún documento coincide con esos filtros."}
        </p>
      )}
      {buscando && <p className="text-sm text-gray-500 motion-safe:animate-pulse" aria-hidden="true">Buscando en los manuales…</p>}

      {mostrarRespuesta && (
        <section aria-labelledby={`${idBase}-respuesta`} className="card space-y-3 border-l-4 border-l-blue-600">
          <h2 id={`${idBase}-respuesta`} className="text-sm font-semibold text-gray-800">Respuesta</h2>
          <div aria-live="polite" aria-busy={redactando} className="space-y-2">
            {redactando && <p className="text-sm text-gray-500 motion-safe:animate-pulse">Redactando respuesta…</p>}
            {!redactando && errorRespuesta && (
              <p className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm px-3 py-2">{errorRespuesta}</p>
            )}
            {!redactando && !errorRespuesta && respuesta?.sinBase && (
              <p className="text-sm text-gray-700">No encontré la respuesta en los documentos. Revisa las fuentes o sube el manual.</p>
            )}
            {!redactando && !errorRespuesta && respuesta && !respuesta.sinBase && (
              <>
                <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line break-words">
                  {textoConCitas(respuesta.texto, respuesta.citas).map((parte, i) =>
                    "texto" in parte
                      ? <span key={i}>{parte.texto}</span>
                      : <BotonCita key={i} cita={citaDe(parte.fuente)} indice={fuenteDeCita(fuentes, citaDe(parte.fuente))} onIr={irAFuente} />,
                  )}
                </p>
                {respuesta.citas.length > 0 && (
                  <p className="text-xs text-gray-600 flex flex-wrap items-center gap-x-1 gap-y-1">
                    <span>Fuentes:</span>
                    {respuesta.citas.map((c) => (
                      <BotonCita key={c.fuente} cita={c} indice={fuenteDeCita(fuentes, c)} onIr={irAFuente} />
                    ))}
                  </p>
                )}
                {respuesta.fuentesLeidas < respuesta.enviadas && (
                  <p className="text-xs text-gray-500">Leí {respuesta.fuentesLeidas} de {respuesta.enviadas} fuentes.</p>
                )}
              </>
            )}
          </div>
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            ⚠ Generada por IA. Verifique en la fuente antes de actuar.
          </p>
        </section>
      )}

      {fuentes?.length > 0 && (
        <section aria-labelledby={`${idBase}-fuentes`} className="space-y-2">
          <h2 id={`${idBase}-fuentes`} className="text-sm font-semibold text-gray-800">Fuentes</h2>
          <ol className="space-y-3">
            {fuentes.map((f, i) => <Fuente key={f.fragmentoId} id={idFuente(i)} numero={i + 1} fuente={f} />)}
          </ol>
        </section>
      )}
    </div>
  );
}
