import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import * as XLSX from "xlsx";
import { useIa } from "../context/IaContext.jsx";
import { fetchAuth, mensajeError, getToken, getUsuario } from "../utils/fetchAuth.js";
import { fechaHoyLima } from "../utils/fecha.js";
import {
  asistenteVisible, rutaDeModulo, destinoDeEnlace, columnaDeEnlace, formatoCelda, filasParaExcel,
  contextoExportacion, nombreArchivoExcel, contextoSinFiltro, chipsQuitables, chipsVisibles, opcionesEmpresaDe,
  contextoConEmpresa,
} from "../utils/asistente.js";

const MAX_CARACTERES = 500;
const SIN_CONEXION = "No pude conectarme con el servidor. Revisa tu conexión e intenta de nuevo.";
const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

// `sesion` ata la conversación al token: al cerrar sesión o entrar con otro usuario se vacía.
const estadoInicial = (sesion) => ({
  sesion, abierto: false, mensajes: [], texto: "", enviando: false, contexto: null, sugerencias: null,
});

// La hora evita choques con mensajes que sobreviven a una recarga en caliente del módulo (desarrollo).
let siguienteId = 0;
const nuevoId = () => `${Date.now()}-${++siguienteId}`;

const Icono = ({ d, className = "w-5 h-5", strokeWidth = 1.8 }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d={d} />
  </svg>
);
const D_CHISPAS = "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z";
const D_ENVIAR = "M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5";
const D_CERRAR = "M6 18L18 6M6 6l12 12";
const D_NUEVA = "M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10";
const D_AVISO = "M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z";
const D_DESCARGA = "M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3";
const D_FLECHA = "M8.25 4.5l7.5 7.5-7.5 7.5";
const D_INFO = "M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z";

const textoCelda = (valor) =>
  typeof valor === "number" ? valor.toLocaleString("es-PE", { maximumFractionDigits: 2 }) : formatoCelda(valor);

function descargarExcel(reporte, { titulo, columnas, filas }) {
  const ws = XLSX.utils.aoa_to_sheet(filasParaExcel(columnas, filas));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, (titulo || "Reporte").replace(/[:\\/?*[\]]/g, " ").slice(0, 31));
  XLSX.writeFile(wb, nombreArchivoExcel(reporte, fechaHoyLima()));
}

function AvatarAsistente() {
  return (
    <span className="shrink-0 w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center" aria-hidden="true">
      <Icono d={D_CHISPAS} className="w-4 h-4" />
    </span>
  );
}

function TablaBloque({ bloque, onAbrir }) {
  return (
    <div className="overflow-auto max-h-72 border-t border-gray-100">
      <table className="w-full text-xs">
        <thead className="sticky top-0 z-[1] bg-gray-50">
          <tr>
            {bloque.columnas.map((c) => (
              <th key={c.clave} scope="col"
                className="px-3 py-2 text-left font-semibold uppercase tracking-wide text-[11px] text-gray-500 whitespace-nowrap border-b border-gray-200">
                {c.etiqueta}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bloque.filas.map((fila, i) => {
            const enlaceEn = columnaDeEnlace(bloque.columnas);
            const destino = destinoDeEnlace(fila.enlace);
            const abrir = destino ? () => onAbrir(destino) : undefined;
            return (
              // El clic en toda la fila es para el ratón; el teclado y los lectores usan el botón de la celda del código.
              <tr key={i}
                onClick={abrir}
                // border-gray-100 y no divide-gray-100: solo el primero se re-tiñe en los temas oscuro y sepia.
                className={`border-b border-gray-100 last:border-b-0 ${destino ? "group cursor-pointer hover:bg-gray-50" : ""}`}>
                {bloque.columnas.map((c, j) => {
                  const valor = fila[c.clave];
                  const numero = typeof valor === "number";
                  return (
                    <td key={c.clave}
                      className={`px-3 py-2 whitespace-nowrap ${numero ? "text-right tabular-nums" : ""} ${
                        j === 0 ? "font-medium text-gray-800" : "text-gray-600"
                      }`}>
                      {j === enlaceEn && destino ? (
                        <button type="button" aria-label={`Abrir ${textoCelda(valor)}`}
                          onClick={(e) => { e.stopPropagation(); abrir(); }}
                          className={`enlace-asistente inline-flex items-center gap-1 rounded font-medium text-blue-600 group-hover:underline ${FOCO}`}>
                          {textoCelda(valor)}
                          <Icono d={D_FLECHA} className="w-3 h-3" strokeWidth={2.5} />
                        </button>
                      ) : textoCelda(valor)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Bloque({ mensaje, bloque, indice, onAbrir, onExportar }) {
  const exportable = contextoExportacion(mensaje, bloque) !== null && bloque.total > 0;
  // En un bloque agrupado las filas son grupos (p. ej. OT por estado): `total` cuenta documentos, no filas.
  // Tras un "Ver todas" truncado, repetirlo traería las mismas filas.
  const faltan = !bloque.agrupado && !bloque.truncado && bloque.total > bloque.filas.length;
  const boton = `inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed ${FOCO}`;
  return (
    <section className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm" aria-label={bloque.titulo}>
      <header className="px-3 py-2 flex items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold text-gray-800">{bloque.titulo}</h4>
        <span className="text-[11px] text-gray-500 whitespace-nowrap">
          {bloque.agrupado
            ? `${textoCelda(bloque.total)} en total`
            : `Mostrando ${textoCelda(bloque.filas.length)} de ${textoCelda(bloque.total)}`}
        </span>
      </header>
      {bloque.filas.length > 0
        ? <TablaBloque bloque={bloque} onAbrir={onAbrir} />
        : <p className="px-3 pb-3 text-xs text-gray-500">No hay filas que mostrar.</p>}
      {bloque.truncado && (
        <p className="px-3 py-2 border-t border-gray-100 text-xs text-gray-500">
          Se muestran las primeras {textoCelda(bloque.filas.length)} de {textoCelda(bloque.total)}.
        </p>
      )}
      {exportable && (
        <div className="px-3 py-2 border-t border-gray-100 flex flex-wrap items-center gap-2">
          {faltan && (
            <button type="button" className={boton} disabled={Boolean(bloque.ocupado)}
              onClick={() => onExportar(mensaje, indice, "ver")}>
              {bloque.ocupado === "ver" ? "Cargando…" : "Ver todas"}
            </button>
          )}
          <button type="button" className={boton} disabled={Boolean(bloque.ocupado)}
            onClick={() => onExportar(mensaje, indice, "excel")}>
            <Icono d={D_DESCARGA} className="w-3.5 h-3.5" strokeWidth={2} />
            {bloque.ocupado === "excel" ? "Preparando…" : "Excel"}
          </button>
        </div>
      )}
      {bloque.aviso && (
        <p role="alert" className="mx-3 mb-3 flex gap-1.5 items-start rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs px-2.5 py-1.5">
          <Icono d={D_AVISO} className="w-3.5 h-3.5 mt-px shrink-0" />
          <span><span className="sr-only">Aviso: </span>{bloque.aviso}</span>
        </p>
      )}
    </section>
  );
}

const textoChip = (chip) => (chip.etiqueta ? `${chip.etiqueta}: ${chip.valor}` : String(chip.valor));

// La línea "Consulté" (diseño §6.6): la entidad o el reporte y cada filtro aplicado; ✕ quita el filtro.
function Consulte({ aplicado, quitar, ocupado }) {
  const chips = chipsVisibles(aplicado);
  const quitables = new Set(quitar ? chipsQuitables(chips) : []);
  return (
    <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs">
      <span className="text-gray-500">Consulté:</span>
      {chips.map((chip, i) => (
        <span key={i}
          className={`inline-flex items-center gap-0.5 max-w-full min-w-0 rounded-full border border-gray-200 bg-white text-gray-700 py-0.5 ${
            quitables.has(chip) ? "pl-2 pr-0.5" : "px-2"
          }`}>
          <span className="min-w-0 break-words">{textoChip(chip)}</span>
          {quitables.has(chip) && (
            // Sin clase gris propia: el tema re-tiñe los grises con !important y taparía el blanco del hover.
            <button type="button" disabled={ocupado} onClick={() => quitar(chip.campo)}
              aria-label={`Quitar ${textoChip(chip)}`} title="Quitar este filtro"
              className={`shrink-0 p-0.5 rounded-full enabled:hover:bg-blue-600 enabled:hover:text-white disabled:opacity-40 disabled:cursor-not-allowed ${FOCO}`}>
              <Icono d={D_CERRAR} className="w-3 h-3" strokeWidth={2.5} />
            </button>
          )}
        </span>
      ))}
      {chips.length === 1 && <span className="text-gray-500">(sin filtros)</span>}
    </div>
  );
}

const BOTON_OPCION = `px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-medium shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${FOCO}`;

function Mensaje({ mensaje, onAbrir, onExportar, onQuitar, onElegir, onElegirEmpresa, ocupado }) {
  if (mensaje.autor === "usuario") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] bg-blue-600 text-white text-sm rounded-2xl rounded-br-md px-3.5 py-2 whitespace-pre-wrap break-words shadow-sm">
          <span className="sr-only">Tú: </span>{mensaje.texto}
        </p>
      </div>
    );
  }
  if (mensaje.autor === "aviso") {
    return (
      <div className="flex gap-2">
        <AvatarAsistente />
        <p className="flex-1 flex gap-2 items-start bg-amber-50 border border-amber-300 text-amber-900 text-sm rounded-2xl rounded-tl-md px-3.5 py-2">
          <Icono d={D_AVISO} className="w-4 h-4 mt-0.5 shrink-0" />
          <span><span className="sr-only">Aviso: </span>{mensaje.texto}</span>
        </p>
      </div>
    );
  }
  // Por defecto vacíos: los mensajes que ya estaban en pantalla antes de una recarga en caliente no los traen.
  const { avisos = [], opciones = [], opcionesEmpresa = [] } = mensaje;
  return (
    <div className="flex gap-2">
      <AvatarAsistente />
      <div className="flex-1 min-w-0 space-y-2">
        <p className="bg-white border border-gray-200 text-gray-800 text-sm rounded-2xl rounded-tl-md px-3.5 py-2 whitespace-pre-wrap break-words shadow-sm">
          <span className="sr-only">Asistente: </span>{mensaje.texto}
        </p>
        {avisos.map((a, i) => (
          <p key={i} className="px-1 flex gap-1.5 items-start text-xs text-gray-600">
            <Icono d={D_INFO} className="w-3.5 h-3.5 mt-px shrink-0" />
            <span>{a}</span>
          </p>
        ))}
        {opciones.length > 0 && (
          <div className="flex flex-wrap gap-1.5" aria-label="Opciones">
            {opciones.map((s) => (
              <button key={s} type="button" disabled={ocupado} onClick={() => onElegir(s)} className={BOTON_OPCION}>
                {s}
              </button>
            ))}
          </div>
        )}
        {opcionesEmpresa.length > 0 && (
          <div className="flex flex-wrap gap-1.5" aria-label="Empresas">
            {opcionesEmpresa.map((razonSocial) => (
              <button key={razonSocial} type="button" disabled={ocupado} onClick={() => onElegirEmpresa(mensaje, razonSocial)} className={BOTON_OPCION}>
                {razonSocial}
              </button>
            ))}
          </div>
        )}
        {mensaje.bloques.map((b, i) => (
          <div key={i} className="space-y-1.5">
            {chipsVisibles(b.aplicado).length > 0 && (
              <Consulte aplicado={b.aplicado} ocupado={ocupado}
                quitar={mensaje.quitable ? (campo) => onQuitar(mensaje, campo) : null} />
            )}
            <Bloque mensaje={mensaje} bloque={b} indice={i} onAbrir={onAbrir} onExportar={onExportar} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PanelAsistente() {
  const { disponible } = useIa();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const sesion = getToken();
  const [estado, setEstado] = useState(() => estadoInicial(sesion));
  const campoRef = useRef(null);
  const listaRef = useRef(null);
  const botonRef = useRef(null);
  const devolverFoco = useRef(false);

  if (estado.sesion !== sesion) setEstado(estadoInicial(sesion));

  const { abierto, mensajes, texto, enviando, sugerencias } = estado;
  const usuario = getUsuario();
  const visible = asistenteVisible(disponible, usuario?.rol) && pathname !== "/login";
  const panelVisible = visible && abierto;

  // Atributo en <html> para que index.css aparte los avisos globales del panel sin acoplar componentes.
  useEffect(() => {
    if (!panelVisible) return;
    document.documentElement.setAttribute("data-asistente-abierto", "");
    return () => document.documentElement.removeAttribute("data-asistente-abierto");
  }, [panelVisible]);

  useEffect(() => {
    if (abierto) campoRef.current?.focus();
    else if (devolverFoco.current) botonRef.current?.focus();
    devolverFoco.current = false;
  }, [abierto]);

  // Al inicio del último mensaje, no al final: una respuesta larga (el resumen del día) se lee desde
  // su primera línea. El navegador recorta el valor, así que uno corto queda pegado al fondo.
  useEffect(() => {
    const ultimo = listaRef.current?.lastElementChild;
    if (ultimo) listaRef.current.scrollTop = ultimo.offsetTop - 16;
  }, [mensajes.length, enviando, abierto]);

  if (!visible) return null;

  // Toda respuesta tardía se descarta si la sesión cambió mientras esperaba.
  const actualizar = (cambio) => setEstado((e) => (e.sesion === sesion ? cambio(e) : e));

  const cargarSugerencias = async () => {
    try {
      const res = await fetchAuth("/ia/asistente/sugerencias");
      if (!res.ok) return;
      const { sugerencias: lista } = await res.json();
      if (Array.isArray(lista)) actualizar((e) => ({ ...e, sugerencias: lista }));
    } catch { /* sin sugerencias: el panel funciona igual */ }
  };

  const abrir = () => {
    actualizar((e) => ({ ...e, abierto: true, sugerencias: e.sugerencias ?? [] }));
    if (sugerencias === null) cargarSugerencias();
  };

  const cerrar = (conFoco) => {
    devolverFoco.current = conFoco;
    actualizar((e) => ({ ...e, abierto: false }));
  };

  const nuevaConversacion = () => {
    actualizar(() => ({ ...estadoInicial(sesion), abierto: true, sugerencias: [] }));
    cargarSugerencias();
    campoRef.current?.focus();
  };

  const irA = (ruta, state) => {
    cerrar(false);
    navigate(ruta, state ? { state } : undefined);
  };

  const enviar = async (entrada, desdeCampo) => {
    const mensaje = entrada.trim();
    if (!mensaje || enviando || mensaje.length > MAX_CARACTERES) return;
    const contexto = estado.contexto;
    const idPregunta = nuevoId();
    actualizar((e) => ({
      ...e,
      enviando: true,
      texto: desdeCampo ? "" : e.texto,
      mensajes: [...e.mensajes, { id: idPregunta, autor: "usuario", texto: mensaje }],
    }));
    const avisar = (textoAviso, id = nuevoId()) => actualizar((e) => ({
      ...e,
      enviando: false,
      // Lo escrito vuelve al campo para reintentar, salvo que ya haya empezado otra pregunta.
      texto: desdeCampo && !e.texto ? mensaje : e.texto,
      mensajes: [...e.mensajes, { id, autor: "aviso", texto: textoAviso }],
    }));
    try {
      const res = await fetchAuth("/ia/asistente", {
        method: "POST",
        body: JSON.stringify(contexto ? { mensaje, contexto } : { mensaje }),
      });
      if (!res.ok) return avisar(await mensajeError(res, "No pude responder esa pregunta. Intenta de nuevo."));
      recibir(await res.json());
    } catch {
      avisar(SIN_CONEXION);
    }
  };

  const recibir = (r) => {
    const ruta = r.intencion === "navegar" ? rutaDeModulo(r.navegar?.modulo) : null;
    const lista = Array.isArray(r.sugerencias) ? r.sugerencias.filter((s) => typeof s === "string") : null;
    const aclaracion = r.aclaracion === true;
    const empresas = opcionesEmpresaDe(r);
    const idRespuesta = nuevoId();
    actualizar((e) => ({
      ...e,
      enviando: false,
      contexto: r.contexto ?? null,
      // En una aclaración, o al elegir empresa, las opciones van dentro del mensaje: repetirlas abajo sería ruido (y
      // las sugerencias de empresa pasarían por el modelo).
      sugerencias: aclaracion || empresas.length ? [] : (lista ?? e.sugerencias),
      mensajes: [...e.mensajes, {
        id: idRespuesta, autor: "asistente", texto: r.texto, intencion: r.intencion, contexto: r.contexto, aclaracion,
        quitable: !aclaracion && Boolean(r.contexto) && (r.intencion === "consulta" || r.intencion === "reporte"),
        avisos: Array.isArray(r.avisos) ? r.avisos.filter((a) => typeof a === "string") : [],
        opciones: aclaracion ? (lista ?? []) : [],
        opcionesEmpresa: empresas,
        bloques: (r.bloques || []).map((b) => ({ ...b, ocupado: null, aviso: null })),
      }],
    }));
    if (ruta && getToken() === sesion) irA(ruta);
  };

  // Quitar un filtro o elegir una empresa re-ejecuta un contexto sin pasar por el modelo; la respuesta es un
  // mensaje nuevo.
  const reejecutar = async (contexto, textoError) => {
    if (enviando) return;
    actualizar((e) => ({ ...e, enviando: true }));
    const avisar = (textoAviso) => actualizar((e) => ({
      ...e, enviando: false, mensajes: [...e.mensajes, { id: nuevoId(), autor: "aviso", texto: textoAviso }],
    }));
    try {
      const res = await fetchAuth("/ia/asistente/consulta", { method: "POST", body: JSON.stringify({ contexto }) });
      if (!res.ok) return avisar(await mensajeError(res, textoError));
      recibir(await res.json());
    } catch {
      avisar(SIN_CONEXION);
    }
  };
  const quitarFiltro = (mensaje, campo) =>
    reejecutar(contextoSinFiltro(mensaje.contexto, campo), "No pude quitar ese filtro. Intenta de nuevo.");
  const elegirEmpresa = (mensaje, razonSocial) =>
    reejecutar(contextoConEmpresa(mensaje.contexto, razonSocial), "No pude consultar esa empresa. Intenta de nuevo.");

  const cambiarBloque = (idMensaje, indice, cambio) => actualizar((e) => ({
    ...e,
    mensajes: e.mensajes.map((m) => (m.id !== idMensaje ? m : {
      ...m, bloques: m.bloques.map((b, i) => (i === indice ? { ...b, ...cambio } : b)),
    })),
  }));

  const exportar = async (mensaje, indice, accion) => {
    const bloque = mensaje.bloques[indice];
    cambiarBloque(mensaje.id, indice, { ocupado: accion, aviso: null });
    try {
      const res = await fetchAuth("/ia/asistente/exportar", {
        method: "POST",
        body: JSON.stringify({ contexto: contextoExportacion(mensaje, bloque) }),
      });
      if (!res.ok) {
        return cambiarBloque(mensaje.id, indice, { ocupado: null, aviso: await mensajeError(res, "No pude traer la lista completa.") });
      }
      const datos = await res.json();
      if (accion === "ver") {
        cambiarBloque(mensaje.id, indice, {
          ocupado: null, columnas: datos.columnas, filas: datos.filas, total: datos.total, truncado: datos.truncado === true,
        });
      } else {
        descargarExcel(bloque.reporte, datos);
        cambiarBloque(mensaje.id, indice, {
          ocupado: null,
          aviso: datos.truncado
            ? `El Excel lleva las primeras ${textoCelda(datos.filas.length)} de ${textoCelda(datos.total)} filas.`
            : null,
        });
      }
    } catch {
      cambiarBloque(mensaje.id, indice, { ocupado: null, aviso: SIN_CONEXION });
    }
  };

  const alTeclear = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      enviar(texto, true);
    }
  };

  if (!abierto) {
    return (
      <button ref={botonRef} type="button" onClick={abrir}
        className={`fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 pl-3 pr-4 py-2.5 rounded-full bg-blue-600 text-white text-sm font-medium shadow-lg hover:bg-blue-700 transition-colors ${FOCO}`}>
        <Icono d={D_CHISPAS} className="w-5 h-5" />
        Asistente
      </button>
    );
  }

  const nombre = usuario?.nombre?.split(" ")[0];

  // z-[45]: sobre el contenido y el sidebar (z-40), bajo los detalles a pantalla completa (z-50) y el panel
  // de notificaciones (z-[90]). Los avisos globales (z-[100]) se apartan con data-asistente-abierto.
  return (
    <aside aria-label="Asistente"
      onKeyDown={(e) => { if (e.key === "Escape") cerrar(true); }}
      className="fixed inset-0 sm:inset-auto sm:top-0 sm:right-0 sm:bottom-0 sm:w-[440px] z-[45] flex flex-col bg-white sm:border-l border-gray-200 shadow-2xl">
      <header className="shrink-0 h-14 px-4 flex items-center gap-2.5 border-b border-gray-200">
        <AvatarAsistente />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-gray-800 leading-tight">Asistente</h3>
          <p className="text-[11px] text-gray-500 leading-tight">Consultas de solo lectura sobre el ERP</p>
        </div>
        {mensajes.length > 0 && (
          <button type="button" onClick={nuevaConversacion} disabled={enviando} title="Nueva conversación" aria-label="Nueva conversación"
            className={`p-2 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-50 disabled:opacity-40 ${FOCO}`}>
            <Icono d={D_NUEVA} />
          </button>
        )}
        <button type="button" onClick={() => cerrar(true)} title="Cerrar (Esc)" aria-label="Cerrar asistente"
          className={`p-2 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-50 ${FOCO}`}>
          <Icono d={D_CERRAR} />
        </button>
      </header>

      <div ref={listaRef} role="log" aria-live="polite" className="relative flex-1 overflow-y-auto bg-gray-50 px-4 py-4 space-y-4">
        <div className="flex gap-2">
          <AvatarAsistente />
          <p className="flex-1 bg-white border border-gray-200 text-gray-800 text-sm rounded-2xl rounded-tl-md px-3.5 py-2 shadow-sm">
            Hola{nombre ? `, ${nombre}` : ""}. Te respondo con cifras y listas del ERP. Elige una pregunta de abajo o
            escribe la tuya; también puedo decirte en qué va un documento si me das su código.
          </p>
        </div>
        {mensajes.map((m) => (
          <Mensaje key={m.id} mensaje={m} onAbrir={(d) => irA(d.ruta, d.state)} onExportar={exportar}
            onQuitar={quitarFiltro} onElegir={(s) => enviar(s, false)} onElegirEmpresa={elegirEmpresa} ocupado={enviando} />
        ))}
        {enviando && (
          <div className="flex gap-2 items-center">
            <AvatarAsistente />
            <span className="text-sm text-gray-500 motion-safe:animate-pulse">Pensando…</span>
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-gray-200 bg-white px-4 pt-3 pb-4 space-y-2.5">
        {sugerencias?.length > 0 && (
          <div className="flex flex-wrap gap-1.5" aria-label="Sugerencias">
            {sugerencias.map((s) => (
              <button key={s} type="button" disabled={enviando} onClick={() => enviar(s, false)}
                className={`px-3 py-1 rounded-full border border-gray-200 bg-white text-xs text-gray-700 hover:bg-gray-50 hover:border-blue-300 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${FOCO}`}>
                {s}
              </button>
            ))}
          </div>
        )}
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); enviar(texto, true); }}>
          <div className="flex-1">
            <label htmlFor="asistente-pregunta" className="sr-only">Pregunta para el asistente</label>
            <textarea id="asistente-pregunta" ref={campoRef} rows={1} maxLength={MAX_CARACTERES}
              value={texto} onChange={(e) => { const v = e.target.value; actualizar((s) => ({ ...s, texto: v })); }}
              onKeyDown={alTeclear} placeholder="Escribe tu pregunta…" aria-describedby="asistente-contador"
              className="input-field resize-none field-sizing-content min-h-[40px] max-h-32" />
          </div>
          <button type="submit" disabled={enviando || !texto.trim()} aria-label="Enviar"
            className={`btn-primary h-10 px-3 inline-flex items-center justify-center ${FOCO}`}>
            <Icono d={D_ENVIAR} />
          </button>
        </form>
        <p id="asistente-contador" className="flex justify-between gap-2 text-[11px] text-gray-400">
          <span className="hidden sm:inline">Enter envía · Shift+Enter, salto de línea</span>
          <span className={`ml-auto ${texto.length >= MAX_CARACTERES ? "text-red-600" : ""}`}>{texto.length}/{MAX_CARACTERES}</span>
        </p>
      </div>
    </aside>
  );
}
