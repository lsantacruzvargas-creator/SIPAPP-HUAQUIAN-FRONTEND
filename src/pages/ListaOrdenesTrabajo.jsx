import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import DosLineas from "../components/DosLineas";
import { fetchAuth, getUsuario } from "../utils/fetchAuth";
import { formatearFecha, aInputFecha } from "../utils/fecha";
import DetalleDocumento from "../components/DetalleDocumento";
import ModalNuevaOT from "../components/ModalNuevaOT";
import ModalImportarExcel, { COLS_OT } from "../components/ModalImportarExcel";
import TablaScroll from "../components/TablaScroll";
import BarraFiltros, { ANCHO_FILTRO, ANCHO_FECHA } from "../components/BarraFiltros";
import Paginacion from "../components/Paginacion";
import { usePaginacion } from "../utils/usePaginacion";
import { DotChip, badgeOT, dotOT, badgeInformes, dotInformes, badgeGeneral, dotGeneral, ESTADOS_SERVICIO } from "../components/detalleShared";
import * as XLSX from "xlsx";

const FILTROS_VACIO = { empresa: "", planta: "", busqueda: "", estadoInformes: "", origen: "", fechaDesde: "", fechaHasta: "" };

const SORTS = [
  { valor: "fecha",             label: "Más reciente" },
  { valor: "numeroOT",          label: "N° OT" },
  { valor: "numeroCotizacion",  label: "N° Cotización" },
  { valor: "fechaSalidaDesc",   label: "Fecha de salida (más reciente)" },
  { valor: "fechaSalidaAsc",    label: "Fecha de salida (más antigua)" },
];

// Las OTs sin fecha de salida van al final en ambos sentidos.
const compararFechaSalida = (a, b, asc) => {
  const ta = a.fechaSalida ? new Date(a.fechaSalida).getTime() : null;
  const tb = b.fechaSalida ? new Date(b.fechaSalida).getTime() : null;
  if (ta === null && tb === null) return 0;
  if (ta === null) return 1;
  if (tb === null) return -1;
  return asc ? ta - tb : tb - ta;
};

const ESTADOS_INFORMES = ["pendiente", "en progreso", "en espera de aprobación", "aprobado"];

// Comparador descendente: numérico si ambos parsean como número, si no
// localeCompare; los valores vacíos van al final.
const compararTexto = (na, nb) => {
  if (!na && !nb) return 0;
  if (!na) return 1;
  if (!nb) return -1;
  const numA = Number(na), numB = Number(nb);
  if (!isNaN(numA) && !isNaN(numB)) return numB - numA;
  return String(nb).localeCompare(String(na));
};

const SELECT =
  "border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400";

const TH = "px-3 py-3 font-semibold text-gray-500 whitespace-nowrap align-bottom leading-tight";

// Si nadie está asignado a ese track, `estadoPrueba`/`estado` se quedan en
// el default "pendiente" del modelo — visualmente eso confunde con "ya
// asignado pero sin empezar", así que en la tabla se muestra "No asignado".
const pruebaLabel = (o) => (o.encargado?.trim() ? o.estadoPrueba : "No asignado");
const intervencionLabel = (o) => (o.encargado2?.trim() ? o.estado : "No asignado");

const TITULO_TABLA_SERVICIO = {
  pendiente: "Órdenes pendientes (sin asignar)",
  "en progreso": "Órdenes en progreso",
  terminado: "Órdenes terminadas",
  entregado: "Órdenes entregadas",
  completado: "Órdenes completadas",
  facturado: "Órdenes facturadas",
};

// Una sub-OT nace con la misma `cotizacion` que su padre, pero /vincular-cotizacion
// (ver DetalleOrdenTrabajo/DetalleCotizacion) permite "jalarla" luego a otra
// cotización distinta — eso la saca de la cadena de su padre. Se detecta
// comparando el _id de cotización de cada una (no el numeroCotizacion, que
// podría repetirse).
const cotizacionReasignada = (sub, padre) => {
  const idSub = sub.cotizacion?._id;
  const idPadre = padre.cotizacion?._id;
  return Boolean(idSub || idPadre) && idSub !== idPadre;
};

// Días transcurridos desde el ingreso del equipo (fechaRecibida) — las
// sub-OTs no tienen su propia fechaRecibida (comparten el ingreso de la OT
// padre), así que reciben la del padre como fallback.
const diasDesdeRecibido = (fecha) => {
  if (!fecha) return null;
  const ms = Date.now() - new Date(fecha).getTime();
  return Math.max(0, Math.floor(ms / 86400000));
};

// Rango de fechas (Fecha de Ingreso) del filtro — "desde"/"hasta" son fechas
// sin hora (input type=date); se compara el día calendario de Lima como texto
// "YYYY-MM-DD" (aInputFecha también resuelve los registros antiguos guardados
// a medianoche UTC).
const dentroDeRangoFecha = (fecha, desde, hasta) => {
  if (!desde && !hasta) return true;
  if (!fecha) return false;
  const dia = aInputFecha(fecha);
  if (desde && dia < desde) return false;
  if (hasta && dia > hasta) return false;
  return true;
};

// El servidor no entrega a los técnicos cotizaciones, OC ni facturas.
const sinComercial = () => ["tecnico", "tecnico_prueba", "tecnico_intervencion"].includes(getUsuario()?.rol);

function TablaOTs({ titulo, acento, ordenes, onSelect, vacioMsg, sortBy, onSortFechaSalida }) {
  const ordenSalida = sortBy === "fechaSalidaDesc" ? "↓" : sortBy === "fechaSalidaAsc" ? "↑" : "↕";
  const pag = usePaginacion(ordenes);
  const conCotizacion = !sinComercial();
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-3">
        <span className={`w-1.5 h-5 rounded-full ${acento}`} />
        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide">{titulo}</h3>
        <span className="text-xs text-gray-400">({ordenes.length})</span>
      </div>
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <TablaScroll className="overflow-x-auto" fija scrollKey={pag.pagina}>
          <table className="w-full text-sm" style={{ minWidth: "1100px" }}>
            <thead className="bg-gray-50 text-xs uppercase tracking-wide border-b-2 border-gray-200">
              <tr>
                <th className={`${TH} text-left`}><DosLineas>N° OT</DosLineas></th>
                {conCotizacion && <th className={`${TH} text-left`}><DosLineas>N° Cotización</DosLineas></th>}
                <th className={`${TH} text-center`}><DosLineas>Servicio</DosLineas></th>
                <th className={`${TH} text-left min-w-[13rem]`}><DosLineas>Empresa</DosLineas></th>
                <th className={`${TH} text-left`}><DosLineas>Contacto</DosLineas></th>
                <th className={`${TH} text-left min-w-[13rem]`}><DosLineas>Descripción</DosLineas></th>
                <th className={`${TH} text-center`}><DosLineas>Prueba</DosLineas></th>
                <th className={`${TH} text-left`}><DosLineas>Técnico de prueba</DosLineas></th>
                <th className={`${TH} text-center`}><DosLineas>Intervención</DosLineas></th>
                <th className={`${TH} text-left`}><DosLineas>Técnico de intervención</DosLineas></th>
                <th className={`${TH} text-center`}><DosLineas>Estado Informes</DosLineas></th>
                <th className={`${TH} text-center`}><DosLineas>Días desde recibido</DosLineas></th>
                <th className={`${TH} text-center`}><DosLineas>Fecha de Ingreso</DosLineas></th>
                <th className={`${TH} text-center`}>
                  <button
                    type="button"
                    onClick={onSortFechaSalida}
                    title={sortBy === "fechaSalidaDesc" ? "Ordenado: más reciente primero (click: más antigua)" : "Ordenar por fecha de salida"}
                    className={`inline-flex items-center gap-1 uppercase tracking-wide hover:text-gray-800 transition ${
                      sortBy?.startsWith("fechaSalida") ? "text-gray-800" : ""
                    }`}
                  >
                    <DosLineas>Fecha de Salida</DosLineas> <span className="text-sm leading-none">{ordenSalida}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {ordenes.length === 0 ? (
                <tr>
                  <td colSpan={conCotizacion ? 14 : 13} className="px-4 py-8 text-center text-gray-400">{vacioMsg}</td>
                </tr>
              ) : (
                pag.visibles.flatMap((o) => [
                  <tr
                    key={o._id}
                    className={`hover:bg-gray-50 cursor-pointer transition-colors ${o.anulado ? "opacity-50" : ""}`}
                    onClick={() => onSelect(o)}
                  >
                    <td className="px-4 py-3.5 font-semibold text-gray-800 whitespace-nowrap">
                      {o.numeroOT || <span className="text-gray-300 font-sans">—</span>}
                      {o.origen === "preventivo" && <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-teal-50 text-teal-700 uppercase">Preventiva</span>}
                      {!conCotizacion && o.anulado && <span title={o.motivoAnulacion} className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 uppercase">Anulada</span>}
                    </td>
                    {conCotizacion && <td className="px-4 py-3.5 font-semibold text-gray-800 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {o.cotizacion?.numeroCotizacion || <span className="text-gray-300 font-sans">—</span>}
                        {o.anulado && (
                          <span title={o.motivoAnulacion} className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 uppercase">
                            Anulada
                          </span>
                        )}
                      </div>
                    </td>}
                    <td className="px-4 py-3.5 text-center">
                      <DotChip chip={badgeGeneral(o.estadoGeneral)} dot={dotGeneral(o.estadoGeneral)}>{o.estadoGeneral}</DotChip>
                    </td>
                    <td className="px-4 py-3.5 text-gray-700">
                      {o.empresa?.razonSocial || <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-gray-600">
                      {o.personaContacto || o.contactoNombre || <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-gray-700">{o.titulo || <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3.5 text-center">
                      <DotChip chip={badgeOT(pruebaLabel(o))} dot={dotOT(pruebaLabel(o))}>{pruebaLabel(o)}</DotChip>
                    </td>
                    <td className="px-4 py-3.5 text-gray-600">{o.encargado || <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3.5 text-center">
                      <DotChip chip={badgeOT(intervencionLabel(o))} dot={dotOT(intervencionLabel(o))}>{intervencionLabel(o)}</DotChip>
                    </td>
                    <td className="px-4 py-3.5 text-gray-600">{o.encargado2 || <span className="text-gray-300">—</span>}</td>
                    <td className="px-4 py-3.5 text-center">
                      <DotChip chip={badgeInformes(o.estadoInformes)} dot={dotInformes(o.estadoInformes)}>{o.estadoInformes}</DotChip>
                    </td>
                    <td className="px-4 py-3.5 text-center text-gray-600 whitespace-nowrap">
                      {diasDesdeRecibido(o.fechaRecibida) ?? <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-center text-gray-600 whitespace-nowrap">
                      {o.fechaRecibida ? formatearFecha(o.fechaRecibida) : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3.5 text-center text-gray-600 whitespace-nowrap">
                      {o.fechaSalida ? formatearFecha(o.fechaSalida) : <span className="text-gray-300">—</span>}
                    </td>
                  </tr>,
                  ...(o.subOTs || []).map((s) => (
                    <tr
                      key={s._id}
                      className={`hover:bg-gray-50 cursor-pointer transition-colors bg-indigo-50/30 ${s.anulado ? "opacity-50" : ""}`}
                      onClick={() => onSelect(s)}
                    >
                      <td className="px-4 py-3 font-semibold text-indigo-700 whitespace-nowrap pl-8">
                        ↳ {s.numeroOT}
                      </td>
                      {conCotizacion && <td className="px-4 py-3 whitespace-nowrap">
                        {cotizacionReasignada(s, o) ? (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 uppercase tracking-wide"
                            title={`Reasignada — la OT padre (${o.numeroOT}) pertenece a la cotización ${o.cotizacion?.numeroCotizacion || "—"}`}
                          >
                            {s.cotizacion?.numeroCotizacion || "—"} ⇄
                          </span>
                        ) : (
                          <span className="text-gray-400">{s.cotizacion?.numeroCotizacion || "—"}</span>
                        )}
                      </td>}
                      <td className="px-4 py-3 text-center">
                        <DotChip chip={badgeGeneral(s.estadoGeneral)} dot={dotGeneral(s.estadoGeneral)}>{s.estadoGeneral}</DotChip>
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        {s.empresa?.razonSocial || o.empresa?.razonSocial || <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {s.personaContacto || s.contactoNombre || o.personaContacto || o.contactoNombre || <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-700">{s.titulo || <span className="text-gray-300">—</span>}</td>
                      <td className="px-4 py-3 text-center">
                        <DotChip chip={badgeOT(pruebaLabel(s))} dot={dotOT(pruebaLabel(s))}>{pruebaLabel(s)}</DotChip>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{s.encargado || <span className="text-gray-300">—</span>}</td>
                      <td className="px-4 py-3 text-center">
                        <DotChip chip={badgeOT(intervencionLabel(s))} dot={dotOT(intervencionLabel(s))}>{intervencionLabel(s)}</DotChip>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{s.encargado2 || <span className="text-gray-300">—</span>}</td>
                      <td className="px-4 py-3 text-center">
                        <DotChip chip={badgeInformes(s.estadoInformes)} dot={dotInformes(s.estadoInformes)}>{s.estadoInformes}</DotChip>
                      </td>
                      <td className="px-4 py-3 text-center text-gray-600 whitespace-nowrap">
                        {diasDesdeRecibido(s.fechaRecibida ?? o.fechaRecibida) ?? <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-center text-gray-600 whitespace-nowrap">
                        {(s.fechaRecibida ?? o.fechaRecibida) ? formatearFecha(s.fechaRecibida ?? o.fechaRecibida) : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-center text-gray-600 whitespace-nowrap">
                        {(s.fechaSalida ?? o.fechaSalida) ? formatearFecha(s.fechaSalida ?? o.fechaSalida) : <span className="text-gray-300">—</span>}
                      </td>
                    </tr>
                  )),
                ])
              )}
            </tbody>
          </table>
        </TablaScroll>
        <Paginacion {...pag} />
      </div>
    </div>
  );
}

export default function ListaOrdenesTrabajo() {
  const [ordenes, setOrdenes] = useState([]);
  const [facturaPorNumDoc, setFacturaPorNumDoc] = useState(new Map());
  const [ocPorNumDoc, setOcPorNumDoc] = useState(new Map());
  const [filtros, setFiltros] = useState(FILTROS_VACIO);
  const [sortBy, setSortBy] = useState("numeroOT");
  const [seleccionada, setSeleccionada] = useState(null);
  const [params, setParams] = useSearchParams();
  const [crearOTOpen, setCrearOTOpen] = useState(false);
  const [importarOpen, setImportarOpen] = useState(false);
  // Filtro de grupo: qué bloque de tablas se muestra — Prueba, Intervención,
  // o ambos. "Facturadas" queda siempre visible, es ortogonal a ambos tracks.
  const [grupo, setGrupo] = useState("todos");
  // Solo para la vista simplificada (planner/asistente): qué tabla de las
  // categorías se muestra — el resto de roles no usa este filtro.
  const [filtroEstadoPlanner, setFiltroEstadoPlanner] = useState("todos");
  // Mismo filtro pero para técnico (tecnico/tecnico_prueba/tecnico_intervencion)
  // — sus tablas van por Pendiente/En progreso/Completada/Entregada/Facturada,
  // separadas en Prueba e Intervención, pero el filtro aplica igual a ambas.
  const [filtroEstadoTecnico, setFiltroEstadoTecnico] = useState("todos");

  const cargar = () =>
    Promise.all([
      fetchAuth("/ordenes-trabajo").then((r) => r.ok ? r.json() : []),
      sinComercial() ? [] : fetchAuth("/facturas").then((r) => r.ok ? r.json() : []),
      sinComercial() ? [] : fetchAuth("/ordenes-compra").then((r) => r.ok ? r.json() : []),
    ]).then(([ots, facts, ocs]) => {
      setOrdenes(ots);
      // Una OT está "facturada" si su cadena (mismo numeroDocumento) tiene una
      // factura con número de factura.
      setFacturaPorNumDoc(new Map(
        facts.filter((f) => f.numeroFactura && f.numeroDocumento != null)
             .map((f) => [f.numeroDocumento, f.numeroFactura])
      ));
      setOcPorNumDoc(new Map(
        ocs.filter((oc) => oc.numeroDocumento != null)
           .map((oc) => [oc.numeroDocumento, oc.numeroOrden])
      ));
    });

  useEffect(() => { cargar(); }, []);

  // ?ot=id abre esa orden: así enlazan aquí los planes y el historial de un activo.
  const enlazada = params.get("ot") && ordenes.find((o) => o._id === params.get("ot"));
  const abierta = seleccionada || enlazada;
  const cerrarDetalle = () => { setSeleccionada(null); if (params.has("ot")) setParams({}, { replace: true }); cargar(); };

  // Las sub-OTs (ordenPadre != null) no aparecen como filas propias en
  // `ordenes` — se agrupan bajo `subOTs` de su padre y TablaOTs las renderiza
  // como filas propias justo debajo de la fila padre (ver flatMap ahí).
  const padres = ordenes.filter((o) => !o.ordenPadre);
  const conSubOTsCompleto = padres.map((p) => ({
    ...p,
    subOTs: ordenes.filter((o) => (o.ordenPadre?._id || o.ordenPadre) === p._id),
  }));

  const rolActual = getUsuario()?.rol;
  const nombreActual = getUsuario()?.nombre;
  const coincideNombre = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
  // "tecnico" (legado) + los 2 roles especializados comparten la misma
  // estructura de tablas (split Prueba/Intervención) — lo que cambia es el
  // ALCANCE: estrictamente el rol "tecnico" ve TODAS las OTs (mismo criterio
  // que planner, a pedido explícito del usuario); tecnico_prueba/
  // tecnico_intervencion siguen viendo solo las suyas (encargado/encargado2
  // coincidiendo con su nombre) — ver esTecnicoRestringido más abajo.
  const esTecnicoRol = ["tecnico", "tecnico_prueba", "tecnico_intervencion"].includes(rolActual);
  const esTecnicoRestringido = ["tecnico_prueba", "tecnico_intervencion"].includes(rolActual);
  // Vista simplificada por estado del servicio (Pendiente … Facturado,
  // ver ESTADOS_SERVICIO), sin el split Prueba/Intervención — planner, Administración
  // ("asistente" es el valor de rol real, ver Sidebar.jsx), Jefatura y
  // Coordinadora (estas dos últimas solo en la vista de OTs, a pedido
  // explícito del usuario — el resto de sus permisos no cambia). El rol
  // "tecnico" (estrictamente, no tecnico_prueba/tecnico_intervencion) y
  // "admin" también usan esta misma vista — copia exacta del UI de planner,
  // a pedido del usuario.
  const esVistaSimplificada = ["planner", "asistente", "jefatura", "coordinadora", "tecnico", "admin"].includes(rolActual);
  const esTecnicoPrueba = rolActual === "tecnico_prueba";
  const esTecnicoIntervencion = rolActual === "tecnico_intervencion";
  const esAsignado = (o) => coincideNombre(o.encargado, nombreActual) || coincideNombre(o.encargado2, nombreActual);
  const conSubOTs = !esTecnicoRestringido
    ? conSubOTsCompleto
    : conSubOTsCompleto
        .map((p) => ({ ...p, subOTs: p.subOTs.filter(esAsignado) }))
        .filter((p) => esAsignado(p) || p.subOTs.length > 0);

  const empresasLista = [
    ...new Map(
      conSubOTs
        .filter((o) => o.empresa?._id)
        .map((o) => [o.empresa._id, o.empresa])
    ).values(),
  ].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial));

  const plantasLista = [
    ...new Set(
      (filtros.empresa ? conSubOTs.filter((o) => o.empresa?._id === filtros.empresa) : conSubOTs)
        .map((o) => o.planta)
        .filter(Boolean)
    ),
  ].sort();

  const handleFiltro = (e) => setFiltros({ ...filtros, [e.target.name]: e.target.value });
  const handleEmpresa = (e) => setFiltros({ ...filtros, empresa: e.target.value, planta: "" });

  const filtradas = conSubOTs.filter((o) => {
    const q = filtros.busqueda.toLowerCase();
    return (
      (!filtros.empresa || o.empresa?._id === filtros.empresa) &&
      (!filtros.planta || o.planta === filtros.planta) &&
      (!filtros.origen || (o.origen || "servicio") === filtros.origen) &&
      (!filtros.estadoInformes || o.estadoInformes === filtros.estadoInformes) &&
      dentroDeRangoFecha(o.fechaRecibida, filtros.fechaDesde, filtros.fechaHasta) &&
      (!q ||
        o.titulo?.toLowerCase().includes(q) ||
        o.numeroOT?.toLowerCase().includes(q) ||
        o.cotizacion?.numeroCotizacion?.toLowerCase().includes(q) ||
        ocPorNumDoc.get(o.numeroDocumento)?.toLowerCase().includes(q) ||
        facturaPorNumDoc.get(o.numeroDocumento)?.toLowerCase().includes(q) ||
        o.empresa?.razonSocial?.toLowerCase().includes(q) ||
        o.empresa?.ruc?.includes(q) ||
        o.subOTs.some((s) => s.numeroOT?.toLowerCase().includes(q) || s.titulo?.toLowerCase().includes(q)))
    );
  });

  filtradas.sort((a, b) => {
    // Las preventivas tienen su propia serie (PM-0001): van después de las de servicio.
    if (sortBy === "numeroOT" && (a.origen === "preventivo") !== (b.origen === "preventivo")) return a.origen === "preventivo" ? 1 : -1;
    if (sortBy === "numeroOT") return compararTexto(a.numeroOT, b.numeroOT);
    if (sortBy === "numeroCotizacion") return compararTexto(a.cotizacion?.numeroCotizacion, b.cotizacion?.numeroCotizacion);
    // Descendente: más días esperando primero — sin fechaRecibida (null) va
    // al final, igual que un valor "menor" a cualquier día real (>= 0).
    if (sortBy === "diasRecibido") return (diasDesdeRecibido(b.fechaRecibida) ?? -1) - (diasDesdeRecibido(a.fechaRecibida) ?? -1);
    if (sortBy === "fechaSalidaDesc") return compararFechaSalida(a, b, false);
    if (sortBy === "fechaSalidaAsc") return compararFechaSalida(a, b, true);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  // "Facturado" (estadoGeneral) manda por encima del `estado` propio de la
  // OT — es la bandeja final, sin importar en qué estado de trabajo se haya
  // quedado. Mientras no esté facturada, la OT vive en la tabla que
  // corresponde a su `estado` actual (el mismo valor que arma el filtro
  // "Todo estado" de arriba) — así una OT que pasa a "terminado" se mueve
  // sola a la tabla de Terminadas sin quedarse mezclada con las pendientes.
  const esFacturada = (o) => o.estadoGeneral === "facturado";
  const abiertas = filtradas.filter((o) => !esFacturada(o));

  // Una OT/sub-OT "califica" para un track (Prueba=encargado,
  // Intervención=encargado2) si tiene alguien asignado — tecnico_prueba/
  // tecnico_intervencion además exigen que sea SU nombre (no el de un
  // compañero asignado al otro track), mismo criterio que `esAsignado`. El
  // rol "tecnico" (sin restringir) usa el criterio general, igual que el resto.
  const califica = (doc, campo) =>
    esTecnicoRestringido ? coincideNombre(doc[campo], nombreActual) : !!doc[campo]?.trim();

  // Agrupa por las 4 tablas de estado de un track. Una OT padre puede tener
  // sub-OTs en estados distintos (o asignadas a técnicos distintos) — cada
  // combinación de estado aparece en su propia tabla, repitiendo la fila
  // padre como contexto pero con solo las sub-OTs de ese estado puntual. Sin
  // esto, reasignar/avanzar una sub-OT nunca se reflejaba si la OT padre no
  // tenía ella misma un encargado en ese track (bug reportado: la vista de
  // técnico solo miraba el encargado del padre, ignorando sus sub-OTs).
  const agruparPorEstado = (campoEncargado, campoEstado) => {
    const buckets = { pendiente: [], "en progreso": [], terminado: [], completado: [] };
    abiertas.forEach((o) => {
      const porEstado = {};
      (o.subOTs || []).forEach((s) => {
        if (!califica(s, campoEncargado) || !buckets[s[campoEstado]]) return;
        (porEstado[s[campoEstado]] ??= []).push(s);
      });
      // Si el padre también califica, se fusiona con las sub-OTs de su
      // mismo estado (evita una fila duplicada cuando coinciden).
      if (califica(o, campoEncargado) && buckets[o[campoEstado]]) {
        buckets[o[campoEstado]].push({ ...o, subOTs: porEstado[o[campoEstado]] || [] });
        delete porEstado[o[campoEstado]];
      } else if (esTecnicoRestringido) {
        // Para tecnico_prueba/tecnico_intervencion, si el padre no le
        // pertenece (no calificó), la OT padre no debe aparecer como
        // contexto — cada sub-OT suya se lista como su propia fila, sola,
        // sin el padre encima.
        Object.values(porEstado).flat().forEach((s) => buckets[s[campoEstado]].push({ ...s, subOTs: [] }));
        return;
      }
      Object.entries(porEstado).forEach(([estado, subs]) => buckets[estado].push({ ...o, subOTs: subs }));
    });
    return buckets;
  };

  // Intervención (campo `estado`, el de siempre — ver Fase 13: Encargado
  // Intervención es quien lo controla).
  const bucketsIntervencion = agruparPorEstado("encargado2", "estado");
  const pendientes = bucketsIntervencion.pendiente;
  const enProgreso = bucketsIntervencion["en progreso"];
  const terminadas = bucketsIntervencion.terminado;
  const completadas = bucketsIntervencion.completado;
  // Prueba (campo `estadoPrueba`, propiedad del Encargado Prueba — mismas 4 categorías).
  const bucketsPrueba = agruparPorEstado("encargado", "estadoPrueba");
  const pruebaPendientes = bucketsPrueba.pendiente;
  const pruebaEnProgreso = bucketsPrueba["en progreso"];
  const pruebaTerminadas = bucketsPrueba.terminado;
  const pruebaCompletadas = bucketsPrueba.completado;

  // Servicio "pendiente" = sin técnico asignado (estadoGeneral, ver
  // Backend/src/utils/estadoGeneralOT.js) — mismo criterio de duplicar por
  // sub-OT: la OT padre puede tener técnico asignado mientras una sub-OT suya
  // sigue sin nadie (o al revés).
  const noAsignadas = [];
  abiertas.forEach((o) => {
    const subsSinAsignar = (o.subOTs || []).filter((s) => s.estadoGeneral === "pendiente");
    if (o.estadoGeneral === "pendiente" || subsSinAsignar.length) {
      noAsignadas.push({ ...o, subOTs: subsSinAsignar });
    }
  });

  const facturadas = filtradas.filter((o) => esFacturada(o));

  // Vista simplificada del planner: una tabla por estado del servicio en vez
  // del split Prueba/Intervención — agrupa directo por `estadoGeneral`
  // (calculado y persistido en el backend, ver estadoGeneralOT.js). Un solo
  // cálculo, una sola fuente de verdad. "pendiente" usa `noAsignadas` (que
  // además separa las sub-OTs sin asignar).
  const tablasPlanner = ESTADOS_SERVICIO.map((e) => ({
    ...e,
    ordenes: e.valor === "pendiente" ? noAsignadas : filtradas.filter((o) => o.estadoGeneral === e.valor),
  }));

  // Tabla "Todas las Órdenes de Trabajo": una sola lista global (sin separar
  // por track ni por asignación) sobre la que responde el filtro de Estado —
  // misma categorización que las tablas de la vista simplificada.
    const todasOTs = filtradas.filter(
    (o) => filtroEstadoPlanner === "todos" || o.estadoGeneral === filtroEstadoPlanner
  );

  const hayFiltro = Object.values(filtros).some(Boolean);
  // Con qué categoría se queda la vista simplificada — "todos" o fuera de
  // esa vista no filtra nada (todas las tablas se muestran igual que antes).
  const mostrarPlanner = (clave) => !esVistaSimplificada || filtroEstadoPlanner === "todos" || filtroEstadoPlanner === clave;
  // Igual que `mostrarPlanner` pero para técnico — aplica a las tablas de
  // ambos tracks (Prueba e Intervención) por igual.
  const mostrarTecnico = (clave) => !esTecnicoRol || filtroEstadoTecnico === "todos" || filtroEstadoTecnico === clave;

  // Mismas columnas que TablaOTs (ver el nuevo orden ahí) — una hoja por
  // cada tabla visible.
  const filaOT = (o) => ({
    "N° OT":          o.numeroOT || "—",
    "Sub-OTs":        o.subOTs?.map((s) => s.numeroOT).join(", ") || "—",
    ...(!sinComercial() && { "N° Cotización": o.cotizacion?.numeroCotizacion || "—" }),
    "Servicio":       o.estadoGeneral || "—",
    "Empresa":        o.empresa?.razonSocial || "—",
    "Contacto":       o.personaContacto || o.contactoNombre || "—",
    "Descripción":    o.titulo || "—",
    "Prueba":         o.estadoPrueba || "—",
    "Técnico de prueba":        o.encargado || "—",
    "Intervención":             o.estado || "—",
    "Técnico de intervención":  o.encargado2 || "—",
    "Estado Informes":          o.estadoInformes || "—",
    "Días desde recibido":      diasDesdeRecibido(o.fechaRecibida) ?? "—",
    "Fecha de Ingreso":         o.fechaRecibida ? formatearFecha(o.fechaRecibida) : "—",
    "Fecha de Salida":          o.fechaSalida ? formatearFecha(o.fechaSalida) : "—",
  });

  const alternarSortFechaSalida = () =>
    setSortBy(sortBy === "fechaSalidaDesc" ? "fechaSalidaAsc" : "fechaSalidaDesc");

  const exportarExcel = () => {
    const wb = XLSX.utils.book_new();
    [
      ["Sin asignar", noAsignadas],
      ["Prueba - Pendientes", pruebaPendientes],
      ["Prueba - En progreso", pruebaEnProgreso],
      ["Prueba - Terminadas", pruebaTerminadas],
      ["Prueba - Completadas", pruebaCompletadas],
      ["Intervención - Pendientes", pendientes],
      ["Intervención - En progreso", enProgreso],
      ["Intervención - Terminadas", terminadas],
      ["Intervención - Completadas", completadas],
      ["Facturadas", facturadas],
    ].forEach(([nombre, lista]) => {
      const ws = XLSX.utils.json_to_sheet(lista.map(filaOT));
      XLSX.utils.book_append_sheet(wb, ws, nombre);
    });
    XLSX.writeFile(wb, "ordenes-de-trabajo.xlsx");
  };

  return (
    <>
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-semibold text-gray-800">Órdenes de Trabajo</h2>
          <span className="text-sm text-gray-400">{filtradas.length} orden{filtradas.length !== 1 ? "es" : ""}</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportarExcel}
            className="border border-gray-300 text-gray-600 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition"
          >
            Exportar Excel
          </button>
          {rolActual === "admin" && (
            <button
              onClick={() => setImportarOpen(true)}
              className="border border-gray-300 text-gray-600 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition"
            >
              Importar OTs
            </button>
          )}
          {!esTecnicoRol && (
            <button
              onClick={() => setCrearOTOpen(true)}
              className="bg-gray-900 text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-700 transition"
            >
              + Crear Orden de Trabajo
            </button>
          )}
        </div>
      </div>

      <BarraFiltros
        busqueda={
          <input
            name="busqueda"
            value={filtros.busqueda}
            onChange={handleFiltro}
            placeholder={esTecnicoRol ? "Buscar por N° OT, título o empresa…" : "Buscar por N° OT, cotización, OC, factura, título, empresa o RUC…"}
            className={`${SELECT} w-full`}
          />
        }
        acciones={<>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={`${SELECT} ${ANCHO_FILTRO}`}>
            {SORTS.map(({ valor, label }) => (
              <option key={valor} value={valor}>Ordenar: {label}</option>
            ))}
          </select>

          {/* Botón dedicado (a pedido del usuario) — planner/coordinadora/
              asistente comparten esta misma vista de OTs, y las 3 lo usan para
              priorizar por antigüedad en todas las tablas de un solo click. */}
          <button
            type="button"
            onClick={() => setSortBy(sortBy === "diasRecibido" ? "fecha" : "diasRecibido")}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition whitespace-nowrap ${
              sortBy === "diasRecibido"
                ? "bg-gray-900 text-white"
                : "border border-gray-300 text-gray-600 hover:bg-gray-50"
            }`}
          >
            Días desde recibido ↓
          </button>

          <button
            onClick={() => { setFiltros(FILTROS_VACIO); setFiltroEstadoPlanner("todos"); setFiltroEstadoTecnico("todos"); }}
            className="text-sm text-gray-400 hover:text-gray-700 transition"
          >
            Limpiar
          </button>
        </>}
      >
        <select name="empresa" value={filtros.empresa} onChange={handleEmpresa} className={`${SELECT} ${ANCHO_FILTRO}`}>
          <option value="">Toda empresa</option>
          {empresasLista.map((e) => (
            <option key={e._id} value={e._id}>
              {e.alias ? `${e.alias} — ` : ""}{e.razonSocial}
            </option>
          ))}
        </select>

        <select name="planta" value={filtros.planta} onChange={handleFiltro} disabled={!plantasLista.length}
          className={`${SELECT} ${ANCHO_FILTRO} disabled:opacity-50`}>
          <option value="">Toda planta</option>
          {plantasLista.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-gray-400">Ingreso</span>
          <input type="date" name="fechaDesde" value={filtros.fechaDesde} onChange={handleFiltro}
            className={`${SELECT} ${ANCHO_FECHA}`} title="Fecha de ingreso desde" />
          <span className="text-gray-400 text-xs">a</span>
          <input type="date" name="fechaHasta" value={filtros.fechaHasta} onChange={handleFiltro}
            className={`${SELECT} ${ANCHO_FECHA}`} title="Fecha de ingreso hasta" />
        </div>

        <select name="estadoInformes" value={filtros.estadoInformes} onChange={handleFiltro} className={`${SELECT} ${ANCHO_FILTRO}`}>
          <option value="">Todo estado de informes</option>
          {ESTADOS_INFORMES.map((e) => (
            <option key={e} value={e} className="capitalize">{e}</option>
          ))}
        </select>

        <select name="origen" value={filtros.origen} onChange={handleFiltro} aria-label="Origen" className={`${SELECT} ${ANCHO_FILTRO}`}>
          <option value="">Todo origen</option>
          <option value="servicio">Servicio</option>
          <option value="preventivo">Preventivo</option>
        </select>

        {esVistaSimplificada && (
          <select value={filtroEstadoPlanner} onChange={(e) => setFiltroEstadoPlanner(e.target.value)} className={`${SELECT} ${ANCHO_FILTRO}`}>
            <option value="todos">Todo estado de servicio</option>
            {ESTADOS_SERVICIO.map(({ valor, label }) => (
              <option key={valor} value={valor}>{label}</option>
            ))}
          </select>
        )}

        {esTecnicoRol && !esVistaSimplificada && (
          <select value={filtroEstadoTecnico} onChange={(e) => setFiltroEstadoTecnico(e.target.value)} className={`${SELECT} ${ANCHO_FILTRO}`}>
            <option value="todos">Todo estado</option>
            <option value="pendiente">Pendiente</option>
            <option value="enProgreso">En progreso</option>
            <option value="terminado">Terminado</option>
            <option value="completado">Completado</option>
            <option value="facturada">Facturada</option>
          </select>
        )}
      </BarraFiltros>

      {!esVistaSimplificada && !esTecnicoPrueba && !esTecnicoIntervencion && (
        <div className="flex gap-2 mb-5">
          {[
            { valor: "todos", label: "Todos los grupos" },
            { valor: "prueba", label: "Órdenes de prueba" },
            { valor: "intervencion", label: "Órdenes de intervención" },
          ].map((g) => (
            <button
              key={g.valor}
              type="button"
              onClick={() => setGrupo(g.valor)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                grupo === g.valor
                  ? "bg-gray-900 text-white"
                  : "border border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      )}

      {/* Una OT sin ningún técnico asignado (p.ej. recién importada del Excel)
          no cae en la tabla de Prueba ni en la de Intervención abajo —
          ambas exigen encargado/encargado2. Sin esta tabla quedaría
          invisible para admin y roles no-técnico/no-planner. Tecnico_prueba/
          tecnico_intervencion no la ven (su vista sigue acotada a lo suyo);
          el rol "tecnico" sí, porque ahora ve todas las OTs igual que planner. */}
      {!esVistaSimplificada && !esTecnicoRestringido && (
        <TablaOTs
          titulo="Órdenes no asignadas"
          acento="bg-red-500"
          ordenes={noAsignadas}
          onSelect={setSeleccionada}
          sortBy={sortBy}
          onSortFechaSalida={alternarSortFechaSalida}
          vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes por asignar"}
        />
      )}

      {esVistaSimplificada ? (
        <>
          {/* Vista global: todas las OTs juntas (sin separar por asignación
              ni track), respondiendo al mismo filtro de Estado de arriba —
              "Todo estado" muestra la unión exacta de las tablas de abajo.
              Solo se muestra con "Todo estado": si se elige una categoría
              puntual, esta tabla (que ya no filtra nada) quedaba mostrando
              siempre TODAS las OTs por encima de la tabla ya filtrada de
              abajo — reportado por el usuario, 2026-09-15. */}
          {filtroEstadoPlanner === "todos" && (
            <TablaOTs
              titulo="Todas las Órdenes de Trabajo"
              acento="bg-indigo-500"
              ordenes={todasOTs}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de trabajo"}
            />
          )}

          {tablasPlanner.filter((t) => mostrarPlanner(t.valor)).map((t) => (
            <TablaOTs
              key={t.valor}
              titulo={TITULO_TABLA_SERVICIO[t.valor]}
              acento={t.dot}
              ordenes={t.ordenes}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : `Sin ${TITULO_TABLA_SERVICIO[t.valor].toLowerCase()}`}
            />
          ))}
        </>
      ) : !esTecnicoIntervencion && grupo !== "intervencion" && (
        <>
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 mt-2">Órdenes de Prueba</h3>

          {mostrarTecnico("pendiente") && (
            <TablaOTs
              titulo="Órdenes de prueba pendientes"
              acento="bg-amber-500"
              ordenes={pruebaPendientes}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de prueba pendientes"}
            />
          )}

          {mostrarTecnico("enProgreso") && (
            <TablaOTs
              titulo="Órdenes de prueba en progreso"
              acento="bg-blue-500"
              ordenes={pruebaEnProgreso}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de prueba en progreso"}
            />
          )}

          {mostrarTecnico("terminado") && (
            <TablaOTs
              titulo="Órdenes de prueba terminadas"
              acento="bg-green-500"
              ordenes={pruebaTerminadas}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de prueba terminadas"}
            />
          )}

          {mostrarTecnico("completado") && (
            <TablaOTs
              titulo="Órdenes de prueba completadas"
              acento="bg-teal-500"
              ordenes={pruebaCompletadas}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de prueba completadas"}
            />
          )}
        </>
      )}

      {!esVistaSimplificada && !esTecnicoPrueba && grupo !== "prueba" && (
        <>
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 mt-6">Órdenes de Intervención</h3>

          {mostrarTecnico("pendiente") && (
            <TablaOTs
              titulo="Órdenes de intervención pendientes"
              acento="bg-amber-500"
              ordenes={pendientes}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de intervención pendientes"}
            />
          )}

          {mostrarTecnico("enProgreso") && (
            <TablaOTs
              titulo="Órdenes de intervención en progreso"
              acento="bg-blue-500"
              ordenes={enProgreso}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de intervención en progreso"}
            />
          )}

          {mostrarTecnico("terminado") && (
            <TablaOTs
              titulo="Órdenes de intervención terminadas"
              acento="bg-green-500"
              ordenes={terminadas}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de intervención terminadas"}
            />
          )}

          {mostrarTecnico("completado") && (
            <TablaOTs
              titulo="Órdenes de intervención completadas"
              acento="bg-teal-500"
              ordenes={completadas}
              onSelect={setSeleccionada}
              sortBy={sortBy}
              onSortFechaSalida={alternarSortFechaSalida}
              vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes de intervención completadas"}
            />
          )}
        </>
      )}

      {!esVistaSimplificada && mostrarTecnico("facturada") && (
        <TablaOTs
          titulo="Órdenes facturadas"
          acento="bg-gray-500"
          ordenes={facturadas}
          onSelect={setSeleccionada}
          sortBy={sortBy}
          onSortFechaSalida={alternarSortFechaSalida}
          vacioMsg={hayFiltro ? "Sin resultados para los filtros aplicados" : "Sin órdenes facturadas"}
        />
      )}
    </div>

    {abierta && (
      <DetalleDocumento
        tipo="ot"
        data={abierta}
        onClose={cerrarDetalle}
        onGuardadaOT={(actualizada) => {
          setOrdenes((prev) =>
            prev.map((o) => (o._id === actualizada._id ? actualizada : o))
          );
        }}
      />
    )}

    {crearOTOpen && (
      <ModalNuevaOT
        onClose={() => setCrearOTOpen(false)}
        onCreada={() => { setCrearOTOpen(false); cargar(); }}
      />
    )}

    {importarOpen && (
      <ModalImportarExcel
        tipo="Órdenes de Trabajo"
        columnas={COLS_OT}
        endpoint="/ordenes-trabajo/importar"
        color="blue"
        nombreColeccion="todas las Órdenes de Trabajo"
        instrucciones={
          <>1. Descarga la plantilla, rellena tus datos y súbela. La <strong>Empresa</strong> se busca por
          <strong>RUC</strong> (11 dígitos); si no existe, se crea sola con la razón social en blanco (edítala
          después desde Empresas para completarla vía SUNAT). <strong>Estado de la orden</strong>: No asignado, En proceso,
          Terminado, Completado o Entregado (se carga como Completado) — sin un técnico asignado, el servicio de la OT queda "Pendiente" en las tablas
          hasta que alguien lo asigne a mano.</>
        }
        onClose={() => setImportarOpen(false)}
        onImportado={cargar}
      />
    )}
    </>
  );
}
