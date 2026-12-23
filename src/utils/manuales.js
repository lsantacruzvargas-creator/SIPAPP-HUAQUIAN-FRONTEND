// Puras y sin dependencias de React/Vite: se prueban con `node --test`.

// Los mismos seis que `src/services/ia/manuales/roles.js` del Backend.
export const ROLES_MANUALES = ["admin", "planner", "coordinadora", "tecnico", "tecnico_prueba", "tecnico_intervencion"];

export const puedeUsarManuales = (rol) => ROLES_MANUALES.includes(rol);

export const manualesVisible = (disponible, rol) => disponible === true && puedeUsarManuales(rol);

export const TIPOS_DOCUMENTO = [
  { valor: "manual", etiqueta: "Manual" },
  { valor: "lista_parametros", etiqueta: "Lista de parámetros" },
  { valor: "ficha_tecnica", etiqueta: "Ficha técnica" },
  { valor: "otro", etiqueta: "Otro" },
];

const MAX_PDF_BYTES = 50 * 1024 * 1024;

const sinTildes = (texto) => String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const escaparRegex = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// `resaltar` son textos literales del fragmento (los calcula el backend): aquí solo se buscan tal cual.
export function segmentosResaltados(texto, resaltar) {
  if (!texto) return [];
  const terminos = [...new Set((Array.isArray(resaltar) ? resaltar : []).filter((t) => typeof t === "string" && t))]
    .sort((a, b) => b.length - a.length);
  if (terminos.length === 0) return [{ texto, marcado: false }];
  const regex = new RegExp(terminos.map(escaparRegex).join("|"), "gi");
  const segmentos = [];
  let desde = 0;
  for (const m of texto.matchAll(regex)) {
    if (m.index > desde) segmentos.push({ texto: texto.slice(desde, m.index), marcado: false });
    segmentos.push({ texto: m[0], marcado: true });
    desde = m.index + m[0].length;
  }
  if (desde < texto.length) segmentos.push({ texto: texto.slice(desde), marcado: false });
  return segmentos;
}

// Una cita que el backend no validó (número sin fuente) se queda como texto: no se enlaza a nada.
export function textoConCitas(respuesta, citas) {
  const partes = [];
  const agregarTexto = (texto) => {
    if (!texto) return;
    const ultima = partes[partes.length - 1];
    if (ultima && "texto" in ultima) ultima.texto += texto;
    else partes.push({ texto });
  };
  const porFuente = new Map((Array.isArray(citas) ? citas : []).filter(Boolean).map((c) => [c.fuente, c]));
  const texto = typeof respuesta === "string" ? respuesta : "";
  let desde = 0;
  for (const m of texto.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
    agregarTexto(texto.slice(desde, m.index));
    for (const crudo of m[1].split(",").map((x) => x.trim())) {
      const cita = porFuente.get(Number(crudo));
      if (cita) partes.push({ fuente: cita.fuente, pagina: cita.pagina });
      else agregarTexto(`[${crudo}]`);
    }
    desde = m.index + m[0].length;
  }
  agregarTexto(texto.slice(desde));
  return partes;
}

// El fragmento recortado a 4 líneas empieza una línea antes del primer código resaltado, para que se vea sin "Ver todo".
export function inicioExtracto(texto, resaltar) {
  let posicion = 0;
  for (const s of segmentosResaltados(texto, resaltar)) {
    if (s.marcado) {
      const linea = texto.lastIndexOf("\n", posicion - 1) + 1;
      return linea === 0 ? 0 : texto.lastIndexOf("\n", linea - 2) + 1;
    }
    posicion += s.texto.length;
  }
  return 0;
}

const esCita = (c) => Boolean(c) && Number.isInteger(c.fuente) && c.fuente >= 1 && Number.isInteger(c.pagina);

// `descartada` (el motivo técnico) no sale de aquí: la pantalla solo dice que no encontró la respuesta.
export function leerRespuesta(datos, enviadas) {
  const texto = typeof datos?.respuesta === "string" ? datos.respuesta : "";
  return {
    texto,
    citas: (Array.isArray(datos?.citas) ? datos.citas : [])
      .filter(esCita)
      .map(({ fuente, manualId, pagina, fragmentoId }) => ({
        fuente, manualId, pagina, fragmentoId: typeof fragmentoId === "string" ? fragmentoId : null,
      })),
    sinBase: datos?.sinBase === true || !texto.trim(),
    fuentesLeidas: Number.isInteger(datos?.fuentesLeidas) ? datos.fuentesLeidas : enviadas,
    enviadas,
  };
}

// `cita.fuente` es la posición (desde 1) en los `fragmentoIds` enviados, que son las fuentes en pantalla en su
// orden; `fragmentoId`, si viene, manda. -1: la cita no apunta a ninguna fuente y se muestra como texto.
export function fuenteDeCita(fuentes, cita) {
  if (!Array.isArray(fuentes) || !cita) return -1;
  const porId = cita.fragmentoId ? fuentes.findIndex((f) => f?.fragmentoId === cita.fragmentoId) : -1;
  if (porId >= 0) return porId;
  return cita.fuente >= 1 && cita.fuente <= fuentes.length ? cita.fuente - 1 : -1;
}

export const respuestaPendiente = (datos) =>
  Boolean(datos?.respuestaRedactada && datos.fuentes?.length && !datos.respuesta && !datos.errorRespuesta);

export const hayEnProceso = (manuales) =>
  (Array.isArray(manuales) ? manuales : []).some((m) => m.estado === "procesando" || Boolean(m.progreso));

export function etiquetaEstado(manual) {
  // Mientras se extrae el texto el total todavía no se conoce (llega en 0).
  const avance = manual.progreso?.total > 0 ? ` (${manual.progreso.hechos} de ${manual.progreso.total})` : "…";
  if (manual.estado === "error") return "Error";
  if (manual.estado === "procesando") return `Procesando${avance}`;
  return manual.progreso ? `Actualizando${avance}` : "Listo";
}

const unicosOrdenados = (valores) => {
  const porClave = new Map();
  for (const v of valores) if (v && !porClave.has(sinTildes(v))) porClave.set(sinTildes(v), v);
  return [...porClave.values()].sort((a, b) => a.localeCompare(b, "es"));
};

function marcasYModelos(lista, marca) {
  const deLaMarca = marca ? lista.filter((m) => sinTildes(m.marca) === sinTildes(marca)) : lista;
  return {
    marcas: unicosOrdenados(lista.map((m) => m.marca)),
    modelos: unicosOrdenados(deLaMarca.map((m) => m.modelo)),
  };
}

export const opcionesFiltro = (manuales, marca) =>
  marcasYModelos((Array.isArray(manuales) ? manuales : []).filter((m) => m.estado === "listo"), marca);

// Para escribir la marca y el modelo como ya están en la biblioteca (la búsqueda los compara sin tildes ni mayúsculas,
// pero dos formas distintas de la misma marca parten el filtro en dos).
export const sugerenciasEquipo = (manuales, marca) => marcasYModelos(Array.isArray(manuales) ? manuales : [], marca);

export function filtrarBiblioteca(manuales, texto) {
  const lista = Array.isArray(manuales) ? manuales : [];
  const q = sinTildes(texto).trim();
  if (!q) return lista;
  return lista.filter((m) => sinTildes([m.titulo, m.marca, m.modelo, m.nombreOriginal].join(" ")).includes(q));
}

export function tituloPorDefecto(nombreArchivo) {
  const nombre = String(nombreArchivo ?? "").split(/[\\/]/).pop();
  return nombre.replace(/\.[^./\\]+$/, "").slice(0, 200);
}

const PREFIJO_TITULO = { manual: "Manual", lista_parametros: "Lista de parámetros", ficha_tecnica: "Ficha técnica", otro: "Documento" };

// Un nombre como «520-um001_-es-e» no dice nada al buscar; «Guía de instalación rápida» sí.
const pareceCodigo = (nombre) => (nombre.match(/\p{L}{3,}/gu) ?? []).length < 2;

// El título entra en la cabecera de cada fragmento al vectorizar: con marca y modelo, uno legible encuentra más.
export function tituloSugerido({ nombreArchivo, marca, modelo, tipoDocumento } = {}) {
  const base = tituloPorDefecto(nombreArchivo);
  const equipo = [marca, modelo].map((v) => String(v ?? "").trim());
  if (!base || equipo.some((v) => !v) || !pareceCodigo(base)) return base;
  return `${PREFIJO_TITULO[tipoDocumento] ?? PREFIJO_TITULO.manual} ${equipo.join(" ")}`.slice(0, 200);
}

// Cambia cuando un documento entra o sale del proceso o avanza su progreso: el sondeo mide desde el último cambio.
export const firmaProceso = (manuales) =>
  (Array.isArray(manuales) ? manuales : [])
    .filter((m) => m.estado === "procesando" || Boolean(m.progreso))
    .map((m) => `${m._id}:${m.estado}:${m.progreso?.fase ?? ""}:${m.progreso?.hechos ?? ""}/${m.progreso?.total ?? ""}`)
    .join("|");

export function validarArchivoPdf({ name, size }) {
  if (!/\.pdf$/i.test(name ?? "")) return "Solo se aceptan archivos PDF.";
  if (size > MAX_PDF_BYTES) return "El PDF pasa del máximo de 50 MB.";
  return null;
}

export const urlConPagina = (url, pagina) => `${url}#page=${pagina}`;

// Variable del módulo (decisión 16): sobrevive a navegar entre pantallas, no a recargar ni a cambiar de usuario.
let recordada = null;

export function recordarConsulta(usuarioId, datos) {
  recordada = { usuarioId, datos };
}

export function olvidarConsulta() {
  recordada = null;
}

export function consultaRecordada(usuarioId) {
  return recordada && usuarioId != null && recordada.usuarioId === usuarioId ? recordada.datos : null;
}

// Sin marca o sin modelo un documento se encuentra peor y la búsqueda no puede darle el primer tramo al nombrarlo.
export function avisoEquipo(marca, modelo) {
  const falta = [!String(marca ?? "").trim() && "marca", !String(modelo ?? "").trim() && "modelo"].filter(Boolean);
  if (!falta.length) return null;
  return `Sin ${falta.join(" ni ")}, el documento será más difícil de encontrar.`;
}

const MAX_EQUIPOS = 5;

// `equipo` y `equiposPosibles` de la búsqueda: solo marca y modelo de texto (se muestran como texto plano).
export function equiposDe(lista) {
  if (!Array.isArray(lista)) return [];
  return lista
    .filter((e) => typeof e?.marca === "string" && typeof e?.modelo === "string")
    .slice(0, MAX_EQUIPOS)
    .map(({ marca, modelo }) => ({ marca, modelo }));
}

// Con marca y modelo ya filtrados, «Buscar en todos» no ampliaría nada: la línea del equipo sobra.
export const mostrarLineaEquipo = (equipo, filtros) =>
  Array.isArray(equipo) && equipo.length > 0 && !(filtros?.marca && filtros?.modelo);

// El servidor admite una respuesta en curso por usuario (429 «Ya hay una respuesta en curso»): una búsqueda nueva
// espera a la que está en vuelo antes de pedir la suya, y si mientras tanto llegó otra, no pide (devuelve null).
export function crearPedidoUnico(pedir) {
  let enCamino = null;
  return function pedirUna(base) {
    if (enCamino?.base === base) return enCamino.promesa;
    const anterior = enCamino?.promesa;
    const promesa = (async () => {
      try {
        if (anterior) {
          await anterior.catch(() => null);
          if (enCamino?.base !== base) return null;
        }
        return await pedir(base);
      } finally {
        if (enCamino?.base === base) enCamino = null;
      }
    })();
    enCamino = { base, promesa };
    return promesa;
  };
}
