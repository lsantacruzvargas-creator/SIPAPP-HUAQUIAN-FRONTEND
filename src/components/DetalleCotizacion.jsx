import { useState, useEffect } from "react";
import CampoSupervisorSolicitante from "./CampoSupervisorSolicitante";
import { useNavigate } from "react-router-dom";
import { fetchAuth, getUsuario, mensajeError } from "../utils/fetchAuth";
import { formatearFecha, aInputFecha } from "../utils/fecha";
import { exportarCotizacionPdf } from "../utils/cotizacionPdf";
import { exportarCotizacionGloriaPdf } from "../utils/cotizacionGloriaPdf";
import { exportarCotizacionAlicorpPdf } from "../utils/cotizacionAlicorpPdf";
import {
  calcSubtotalGloria, calcularGloria, calcSubtotal, calcularAlicorp,
  itemDesdeDb, itemInvalido, equiposDeItem, indicesLibresOC, ocEsParcial, RUC_GLORIA, esFormatoAlicorp,
} from "../utils/cotizacionItems";
import { estadoComprobanteClase } from "../utils/catalogosSunat";
import ModalGenerarOC from "./ModalOrdenCompra";
import ModalDetalleGuia from "./ModalDetalleGuia";
import BuscadorOrdenTrabajo from "./BuscadorOrdenTrabajo";
import SelectorEmpresas from "./SelectorEmpresas";
import ConfirmacionAccion from "./ConfirmacionAccion";
import AvisoAccion from "./AvisoAccion";
import TablaItemsCotizacion from "./TablaItemsCotizacion";
import TablaItemsCotizacionGloria from "./TablaItemsCotizacionGloria";
import TablaItemsCotizacionAlicorp from "./TablaItemsCotizacionAlicorp";
import {
  FlujoNegocio, TarjetaRelacion, Chip, ParteConsolidada,
  badgePago, badgeGeneral, money, totalSinIgv, BotonAnular, BotonDesanular, BannerAnulado, bloqueadoPorPago, MensajeError,
} from "./detalleShared";
import { fusionarBloqueo } from "../utils/bloqueoPago";
import { r2 } from "../utils/redondeo";
import TarjetaObservaciones from "./TarjetaObservaciones";
import TarjetaEquipos from "./TarjetaEquipos";
import ProyectoDeDocumento from "./proyectos/ProyectoDeDocumento";

const INP = "border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-300 w-full transition";
const codigoDeGuia = (g) => `${g.serie}-${String(g.correlativo).padStart(4, "0")}`;

// El descuento global es sobre la SUMA de subtotales (no por ítem, ver
// items[].descuento) y se aplica antes del IGV — `subtotal` sigue siendo el
// bruto para mostrarlo tal cual, IGV/total ya salen sobre la base descontada.
// `afectoIgv: false` = venta al exterior: sin IGV, el total es la base (solo formato estándar).
function calcular(sub, descuentoPct = 0, afectoIgv = true) {
  const s = r2(Number(sub)) || 0;
  const pct = Math.min(100, Math.max(0, Number(descuentoPct) || 0));
  const descuento = r2(s * (pct / 100));
  const subtotalConDescuento = r2((s - descuento));
  const igv = afectoIgv ? r2(subtotalConDescuento * 0.18) : 0;
  return {
    afectoIgv,
    subtotal: s,
    descuentoPorcentaje: pct,
    descuento,
    subtotalConDescuento,
    igv,
    total: r2((subtotalConDescuento + igv)),
  };
}

export default function DetalleCotizacion({ cotizacion: inicial, onClose, onGuardada, onNavegar }) {
  const navigate = useNavigate();
  const [cot, setCot] = useState(inicial);
  const subtotalInicial = inicial.subtotal ?? 0;
  const [form, setForm] = useState({
    subtotal: subtotalInicial > 0 ? String(subtotalInicial) : "",
    descuentoPorcentaje: inicial.descuentoPorcentaje ? String(inicial.descuentoPorcentaje) : "",
    // Gastos administrativos 5% / Utilidad 10% es el default único para
    // Gloria y "Alicorp" (Alicorp/Intradevco/Masterbread) por igual — antes
    // Alicorp usaba 10%/5%, unificado a pedido explícito del usuario,
    // 2026-09-12.
    gastosGeneralesPorcentaje: inicial.gastosGeneralesPorcentaje != null ? String(inicial.gastosGeneralesPorcentaje) : "5",
    utilidadPorcentaje: inicial.utilidadPorcentaje != null ? String(inicial.utilidadPorcentaje) : "10",
    textoBreveServicio: inicial.textoBreveServicio || "",
    observacionesPdf: inicial.observacionesPdf || [],
    empresa: inicial.empresa?._id || "",
    tipo: inicial.tipo || "venta",
    moneda: inicial.moneda || "PEN",
    afectoIgv: inicial.afectoIgv !== false,
    // Mismo fix que ModalNuevaCotizacion.jsx: estos valores por defecto
    // van directo al estado, no solo mostrados con `|| "default"` en el
    // input — si no, quedaban vacíos al guardar aunque en pantalla se
    // vieran llenos, y el PDF (sin ese fallback) imprimía "—".
    // "Validez de la oferta"/"Asesor comercial"/"N° celular" (más abajo)
    // tenían el mismo bug, no se corrigieron en la primera ronda.
    condicionPago: inicial.condicionPago || "Factura 30 días",
    plazoEntrega: inicial.plazoEntrega || "2 días hábiles",
    lugarEntrega: inicial.lugarEntrega || "",
    validezOferta: inicial.validezOferta || "15 días",
    fecha: inicial.fecha ? aInputFecha(inicial.fecha) : "",
    fechaRecibida: inicial.fechaRecibida ? aInputFecha(inicial.fechaRecibida) : "",
    titulo: inicial.titulo || "",
    numeroCotizacion: inicial.numeroCotizacion || "",
    atencion: inicial.atencion || "",
    encargado: inicial.encargado || "",
    planta: inicial.planta || "",
    personaContacto: inicial.personaContacto || "",
    numeroGuiaEmision: inicial.numeroGuiaEmision || "",
    numeroGuiaRemision: inicial.numeroGuiaRemision || "",
    codigoSap: inicial.codigoSap || "",
    fechaSalida: inicial.fechaSalida ? aInputFecha(inicial.fechaSalida) : "",
    asesorComercial: inicial.asesorComercial || "Jose Mateo",
    numeroCelular: inicial.numeroCelular || "+51 966 757 528",
    numeroSolicitudPedido: inicial.numeroSolicitudPedido || "",
    numeroPeticionOferta: inicial.numeroPeticionOferta || "",
    tiempoGarantia: inicial.tiempoGarantia || "6 meses",
    area: inicial.area || "",
    omAviso: inicial.omAviso || "",
    numeroGuia: inicial.numeroGuia || "",
    jefeSupervisorSolicitante: inicial.jefeSupervisorSolicitante || "",
    compradorResponsable: inicial.compradorResponsable || "",
  });
  const [equipos, setEquipos] = useState(null); // los de la cotización; null mientras cargan
  const [items, setItems] = useState(() => (inicial.items || []).map(itemDesdeDb));
  const [intentoGuardar, setIntentoGuardar] = useState(false);
  const [empresas, setEmpresas] = useState([]);
  const [empresasOpen, setEmpresasOpen] = useState(false);
  // Texto libre además del selector (ver SelectorEmpresas.jsx) — si el
  // usuario escribe un nombre que no coincide con ninguna empresa ya
  // registrada, se manda como `empresaNombre` y el backend la crea sola
  // (mismo criterio que ModalNuevaOT.jsx).
  const [busquedaEmpresa, setBusquedaEmpresa] = useState(() =>
    inicial.empresa ? (inicial.empresa.alias ? `${inicial.empresa.alias} — ${inicial.empresa.razonSocial}` : inicial.empresa.razonSocial) : ""
  );
  const [listaEmpresaAbierta, setListaEmpresaAbierta] = useState(false);
  const [ots, setOts] = useState([]);
  const [gres, setGres] = useState([]);
  const [guiaDetalle, setGuiaDetalle] = useState(null);
  const [informes, setInformes] = useState([]);
  const [ocs, setOcs] = useState([]);
  const [facturas, setFacturas] = useState([]);
  const oc = ocs[0] || null;
  const factura = facturas[0] || null;
  const [servicios, setServicios] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState(null);
  const [buscadorOTOpen, setBuscadorOTOpen] = useState(false);
  const [confirmandoReasignarOT, setConfirmandoReasignarOT] = useState(null);
  const [reasignandoOT, setReasignandoOT] = useState(false);
  const [seleccionados, setSeleccionados] = useState(() => new Set());
  const [generandoOT, setGenerandoOT] = useState(false);
  const [seleccionadosOC, setSeleccionadosOC] = useState(() => new Set());
  const [indicesNuevaOC, setIndicesNuevaOC] = useState(null);
  const [confirmandoDuplicar, setConfirmandoDuplicar] = useState(false);
  const [duplicando, setDuplicando] = useState(false);
  const rolActual = getUsuario()?.rol;
  const puedeEditar = ["admin", "asistente", "facturacion", "jefatura", "coordinadora", "planner"].includes(rolActual);
  // Anular un documento queda reservado a Admin y Jefatura — Facturación ya
  // no puede. Desanular es exclusivo de admin.
  const puedeAnular = ["admin", "jefatura"].includes(rolActual);
  const esAdmin = rolActual === "admin";
  // Precios: información sensible, solo Admin/Facturación/Jefatura los ven —
  // ni Asistente ni Planner, aunque puedan editar/ver el resto de la cotización.
  const puedeVerPrecios = ["admin", "facturacion", "jefatura"].includes(rolActual);
  // Card de Servicios Externos — visible solo para este set de roles, a
  // pedido explícito del usuario.
  const puedeVerServicios = ["admin", "jefatura", "coordinadora", "planner", "asistente"].includes(rolActual);
  const puedeAprobar = ["admin", "jefatura"].includes(rolActual);
  const puedeEnviar = ["admin", "asistente", "jefatura"].includes(rolActual);
  const puedeConfirmarInformeEnviado = ["admin", "asistente", "facturacion", "jefatura"].includes(rolActual);
  // Generar OT desde un ítem es un set más amplio que `puedeEditar`: incluye
  // además a Planner (Coordinadora ya está en `puedeEditar`) — y a
  // diferencia de `puedeEditar`, sí se permite con la cotización ya
  // enviada/aprobada (mismo criterio que el backend, ver puedeGenerarOTDesdeItem).
  const puedeGenerarOT = ["admin", "asistente", "facturacion", "jefatura", "planner", "coordinadora"].includes(rolActual);
  // Quitar el vínculo ítem↔OT: mismos roles y, como generar, también con la
  // cotización aprobada/enviada/informe enviado (backend: PATCH .../quitar-ot).
  const bloqueada = bloqueadoPorPago(cot, rolActual);
  const puedeQuitarOT = puedeGenerarOT && !cot.anulado && !bloqueada;
  // Mismo set de roles que ve el card de GRE en DetalleOrdenTrabajo.jsx.
  // OC por ítems: mismos roles que crean OC (POST /ordenes-compra) y mismo
  // Las columnas OT y OC de los ítems están siempre visibles y operativas,
  // sin depender de aprobada/enviada/informe enviado (pedido 2026-11-12).
  const puedeGenerarOC = ["admin", "asistente", "facturacion", "jefatura", "coordinadora"].includes(rolActual)
    && !cot.anulado;
  // POST /ordenes-compra/partidas responde 400 con la cadena pagada (o cerrada en lo histórico).
  const ocBloqueada = rolActual !== "jefatura" && (!!cot.bloqueadoPorPago || cot.estadoCadena === "cerrado");
  const puedeGenerarGRE = ["admin", "asistente", "facturacion", "almacenero", "jefatura", "planner", "coordinadora"].includes(rolActual);
  // Asistente solo puede enviar cotizaciones ya aprobadas — Admin conserva
  // la potestad de enviar sin esperar la aprobación (ver mismo criterio en
  // el backend, PATCH /cotizaciones/:id/enviar).
  const bloqueadoPorAprobacion = rolActual === "asistente" && !cot.aprobado;
  // A diferencia de la aprobación, aquí SÍ se bloquea a todos los roles
  // (incluido Admin): el informe no puede confirmarse como enviado antes
  // de que la cotización misma se haya enviado.
  const bloqueadoPorInforme = !cot.enviado;
  // `indicesFacturados` son posiciones de los ítems guardados: se traducen a su partida para que el
  // bloqueo siga al ítem aunque cambie de posición en pantalla (al quitar uno libre de antes).
  // Rige también para Jefatura: lo facturado no cambia de monto (backend, errorEdicionFacturada).
  const partidasFacturadas = new Set((cot.bloqueo?.indicesFacturados || [])
    .map(i => cot.items?.[i]?.partidaOC).filter(Boolean).map(String));
  const esFacturado = (item) => !!item.partidaOC && partidasFacturadas.has(String(item.partidaOC));
  const montosBloqueados = partidasFacturadas.size > 0 || !!cot.bloqueo?.facturada || !!cot.bloqueo?.reservada;
  // Con alguna partida en una OC vigente, aunque no esté facturada, el receptor y la moneda ya son los de esa OC.
  const empresaMonedaFijas = montosBloqueados || !!cot.bloqueo?.enOC;
  // Sin ítems, la partida cubre la cotización entera: agregar uno cambiaría el monto facturado.
  const sinAgregarItems = (!!cot.bloqueo?.facturada || !!cot.bloqueo?.reservada) && (cot.items || []).length === 0;

  // Las respuestas de aprobar/enviar/anular/generar-ot/quitar-ot no traen el bloqueo. `base` es la
  // última versión con bloqueo: tras un PUT previo en el mismo flujo, el `cot` de esta closure es viejo.
  const aplicarRespuesta = (actualizada, { notificar = true, base = cot } = {}) => {
    const fusionada = fusionarBloqueo(base, actualizada);
    setCot(fusionada);
    if (notificar) onGuardada?.(fusionada);
    return fusionada;
  };

  const cargarRelaciones = () => {
    Promise.all([
      fetchAuth("/ordenes-trabajo").then(r => r.ok ? r.json() : []),
      fetchAuth("/ordenes-compra").then(r => r.ok ? r.json() : []),
      fetchAuth("/facturas").then(r => r.ok ? r.json() : []),
    ]).then(([otsData, ocs, facts]) => {
      const otsFound = otsData.filter(o => (o.cotizacion?._id || o.cotizacion) === cot._id);
      setOts(otsFound);
      if (puedeGenerarGRE && otsFound.length > 0) {
        const ids = otsFound.map(o => o._id);
        fetchAuth(`/guias?ordenesTrabajo=${ids.join(",")}&estado=ACEPTADO&limit=1000`)
          .then(r => r.ok && r.json())
          .then(data => setGres(data?.ok ? data.data : []));
      } else {
        setGres([]);
      }
      // Varias OCs por cotización (OCs parciales por ítems) — en orden de creación.
      const ocsFound = ocs
        .filter(o => (o.cotizacion?._id || o.cotizacion) === cot._id
          || (o.partidas || []).some(p => (p.cotizacion?._id || p.cotizacion) === cot._id))
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setOcs(ocsFound);
      const idsOC = new Set(ocsFound.map(o => o._id));
      setFacturas(facts.filter(f =>
        idsOC.has(f.ordenCompra?._id || f.ordenCompra) ||
        (cot.numeroDocumento != null && f.numeroDocumento === cot.numeroDocumento)
      ));
      if (otsFound.length > 0) {
        Promise.all(
          otsFound.map(o => fetchAuth(`/informes?ordenTrabajo=${o._id}`).then(r => r.ok ? r.json() : []))
        ).then(listas => setInformes(listas.flat()));
      } else {
        setInformes([]);
      }
      // Solo las OT padre (no sub-OTs, que ya heredan `cotizacion` del padre
      // — ver POST /:id/sub-ot) — `?ordenTrabajoPadre=` en el backend ya
      // agrega los servicios de sí misma + todas sus sub-OTs, así que pedirlo
      // también por cada sub-OT duplicaría filas.
      const otsPadre = otsFound.filter(o => !o.ordenPadre);
      if (puedeVerServicios && otsPadre.length > 0) {
        Promise.all(
          otsPadre.map(o => fetchAuth(`/servicios-externos?ordenTrabajoPadre=${o._id}`).then(r => r.ok ? r.json() : []))
        ).then(listas => setServicios(listas.flat()));
      } else {
        setServicios([]);
      }
    });
  };

  const cargarEmpresas = () =>
    fetchAuth("/empresas").then(r => r.ok && r.json()).then(emps => setEmpresas(emps || []));

  useEffect(() => {
    cargarEmpresas();
    cargarRelaciones();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cot._id]);

  const empresaSel = empresas.find(e => e._id === form.empresa);
  const plantasEmpresa = empresaSel?.plantas ?? [];
  const plantaSel = plantasEmpresa.find(p => p.nombre === form.planta);
  const contactosPlanta = plantaSel?.contactos ?? [];
  const contactoSel = contactosPlanta.find(c => c.nombre === form.personaContacto);
  const esGloria = empresaSel?.ruc === RUC_GLORIA;
  const esAlicorp = esFormatoAlicorp(empresaSel?.ruc);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: e.target.type === "checkbox" ? e.target.checked : value,
      ...(name === "empresa" ? { planta: "", personaContacto: "", jefeSupervisorSolicitante: "" } : {}),
      ...(name === "planta" ? {
        personaContacto: "",
        // Con plantas registradas se propone su supervisor; con planta en texto libre no se borra lo escrito.
        ...(plantasEmpresa.length ? { jefeSupervisorSolicitante: plantasEmpresa.find(p => p.nombre === value)?.supervisor?.nombre || "" } : {}),
      } : {}),
    }));
  };

  const qEmpresa = busquedaEmpresa.trim().toLowerCase();
  const empresasFiltradas = (qEmpresa
    ? empresas.filter(e => [e.razonSocial, e.alias, e.ruc].some(v => v?.toLowerCase().includes(qEmpresa)))
    : empresas
  ).slice(0, 50);

  const seleccionarEmpresa = (e) => {
    setForm(f => ({ ...f, empresa: e._id, planta: "", personaContacto: "", jefeSupervisorSolicitante: "" }));
    setBusquedaEmpresa(e.alias ? `${e.alias} — ${e.razonSocial}` : e.razonSocial);
    setListaEmpresaAbierta(false);
  };

  const cambiarBusquedaEmpresa = (e) => {
    setBusquedaEmpresa(e.target.value);
    setListaEmpresaAbierta(true);
    if (form.empresa) setForm(f => ({ ...f, empresa: "", planta: "", personaContacto: "", jefeSupervisorSolicitante: "" }));
  };

  // Copia fiel con N° nuevo y sin relaciones — ver POST /cotizaciones/:id/duplicar.
  const duplicar = async () => {
    setDuplicando(true);
    setError("");
    try {
      const res = await fetchAuth(`/cotizaciones/${cot._id}/duplicar`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (res.ok) onNavegar?.({ tipo: "cotizacion", data });
      else setError(data.mensaje || "Error al duplicar la cotización.");
    } catch {
      setError("Error de conexión con el servidor");
    } finally {
      setDuplicando(false);
      setConfirmandoDuplicar(false);
    }
  };

  // Vincula una OT elegida desde BuscadorOrdenTrabajo a esta cotización — si
  // esa OT ya pertenecía a otra cotización, el llamador confirma antes
  // (ver ConfirmacionAccion más abajo) que quiere reasignarla.
  const vincularOT = async (orden) => {
    setReasignandoOT(true);
    try {
      const res = await fetchAuth(`/ordenes-trabajo/${orden._id}/vincular-cotizacion`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cotizacion: cot._id }),
      });
      if (res.ok) {
        setBuscadorOTOpen(false);
        cargarRelaciones();
      } else {
        setAviso({ mensaje: await mensajeError(res, "No se pudo vincular la OT a esta cotización."), alCerrar: null });
      }
    } catch {
      setAviso({ mensaje: "No se pudo conectar con el servidor. Inténtalo de nuevo.", alCerrar: null });
    } finally {
      setReasignandoOT(false);
      setConfirmandoReasignarOT(null);
    }
  };

  // Solo tiene sentido cuando hay una sola OT vinculada a la cotización — con
  // más de una sería ambiguo a cuál atar la GRE desde este nivel (para ese
  // caso, crearla desde el detalle de la OT puntual).
  const crearGREDesdeCot = () => {
    const unicaOT = ots.length === 1 ? ots[0] : null;
    if (!unicaOT) return;
    navigate("/facturacion-electronica/guias/emitir", {
      state: {
        prellenarGRE: {
          items: [{ descripcion: unicaOT.titulo, cantidad: 1, unidad: "NIU" }],
          destinatario: unicaOT.empresa
            ? { schemeID: "6", numDoc: unicaOT.empresa.ruc || "", nombre: unicaOT.empresa.razonSocial || "" }
            : undefined,
          ordenesTrabajo: [unicaOT._id],
        },
      },
    });
  };

  // La factura de cada OC va por su enlace directo (`ordenCompra`); con una
  // sola OC se acepta además la de la cadena (facturas antiguas sin enlace).
  const facturaDeOC = (o) =>
    facturas.find(f => (f.ordenCompra?._id || f.ordenCompra) === o._id) ||
    (ocs.length === 1 ? facturas.find(f => !f.ordenCompra) : null) ||
    null;

  const abrirOC = (o) => {
    const full = ocs.find(x => x._id === o._id) || o;
    onNavegar?.({ tipo: "oc", data: full, extra: facturaDeOC(full) });
  };

  const toggleSeleccionOC = (idx) => setSeleccionadosOC(prev => {
    const next = new Set(prev);
    if (next.has(idx)) next.delete(idx); else next.add(idx);
    return next;
  });

  // La OC por ítems referencia los ítems por índice, igual que generar OT:
  // ahora que se puede generar con la cotización aún editable, primero se
  // persisten los cambios pendientes para que los índices coincidan.
  const abrirNuevaOC = async () => {
    const guardada = puedeEditar && !cot.enviado && !bloqueada ? await guardarCotizacion() : cot;
    if (!guardada) return;
    setIndicesNuevaOC([...seleccionadosOC].sort((a, b) => a - b));
  };

  // Atajo «OC completa»: marca todos los ítems que aún no están en una OC.
  const abrirOCCompleta = async () => {
    const guardada = puedeEditar && !cot.enviado && !bloqueada ? await guardarCotizacion() : cot;
    if (!guardada) return;
    setIndicesNuevaOC(indicesLibresOC(guardada));
  };

  const toggleSeleccion = (idx) => setSeleccionados(prev => {
    const next = new Set(prev);
    if (next.has(idx)) next.delete(idx); else next.add(idx);
    return next;
  });

  // Genera una OT por cada ítem seleccionado (uno a la vez, en secuencia).
  // Primero persiste los cambios pendientes: el backend identifica el ítem
  // por índice dentro de `cotizacion.items`, así que ese orden debe coincidir
  // exactamente con lo ya guardado antes de generar OT por índice.
  const generarOTSeleccionados = async () => {
    setGenerandoOT(true);
    // Solo hace falta persistir cambios pendientes primero si el rol puede
    // editar ítems (admin/asistente/facturación/jefatura) — Planner y
    // Coordinadora ven los ítems de solo lectura, así que nunca hay nada
    // pendiente que guardar y `cot` ya refleja exactamente lo persistido.
    // Enviada: los ítems ya están bloqueados y el PUT la rechaza (400).
    const guardada = puedeEditar && !cot.enviado && !bloqueada ? await guardarCotizacion() : cot;
    if (!guardada) { setGenerandoOT(false); return; }
    const indices = [...seleccionados].sort((a, b) => a - b);
    let ultimaCot = guardada;
    const fallidas = [];
    for (const idx of indices) {
      try {
        const res = await fetchAuth(`/cotizaciones/${ultimaCot._id}/items/${idx}/generar-ot`, { method: "PATCH" });
        if (res.ok) {
          const data = await res.json();
          ultimaCot = data.cotizacion;
        } else {
          fallidas.push(`ítem ${idx + 1}: ${await mensajeError(res, "error al generar la OT")}`);
        }
      } catch {
        fallidas.push(`ítem ${idx + 1}: sin conexión con el servidor`);
      }
    }
    if (fallidas.length) {
      setError(`Se generaron ${indices.length - fallidas.length} de ${indices.length} OT. Fallaron — ${fallidas.join("; ")}`);
    }
    aplicarRespuesta(ultimaCot, { notificar: false, base: guardada });
    setItems((ultimaCot.items || []).map(itemDesdeDb));
    setSeleccionados(new Set());
    setGenerandoOT(false);
    cargarRelaciones();
  };

  // Desvincula la OT ya generada de un ítem — la OT sigue existiendo, solo
  // queda sin cotización asociada (ver Backend/src/routes/cotizaciones.js).
  const quitarOT = async (idx) => {
    const res = await fetchAuth(`/cotizaciones/${cot._id}/items/${idx}/quitar-ot`, { method: "PATCH" });
    if (res.ok) {
      const actualizada = await res.json();
      aplicarRespuesta(actualizada, { notificar: false });
      setItems((actualizada.items || []).map(itemDesdeDb));
      cargarRelaciones();
    } else {
      setError(await mensajeError(res, "No se pudo quitar la OT del ítem."));
    }
  };

  // calcSubtotalGloria degrada a calcSubtotal (cantidad×precio) para
  // cualquier ítem sin `grupo` — sirve igual para el flujo genérico y para
  // los 4 grupos de Gloria que no son "mano_obra".
  const subtotalItems = r2(items.reduce((acc, i) => acc + calcSubtotalGloria(i), 0));
  const usarTotalesDeItems = items.length > 0;
  const totalesMostrados = esGloria
    ? calcularGloria(usarTotalesDeItems ? subtotalItems : form.subtotal, form.gastosGeneralesPorcentaje, form.utilidadPorcentaje)
    : esAlicorp
    ? calcularAlicorp(usarTotalesDeItems ? subtotalItems : form.subtotal, form.gastosGeneralesPorcentaje, form.utilidadPorcentaje)
    : calcular(usarTotalesDeItems ? subtotalItems : form.subtotal, form.descuentoPorcentaje, form.afectoIgv);

  // Arma el objeto para el PDF con lo que hay en pantalla ahora mismo, sin
  // depender de que se haya guardado antes (Guardar cambios cierra el modal).
  const datosParaPdf = () => ({
    ...cot,
    empresa: empresaSel || cot.empresa,
    tipo: form.tipo,
    numeroCotizacion: form.numeroCotizacion,
    atencion: form.atencion,
    fecha: form.fecha,
    titulo: form.titulo,
    condicionPago: form.condicionPago,
    plazoEntrega: form.plazoEntrega,
    lugarEntrega: form.lugarEntrega,
    validezOferta: form.validezOferta,
    moneda: form.moneda,
    subtotal: totalesMostrados.subtotal,
    descuentoPorcentaje: totalesMostrados.descuentoPorcentaje,
    descuento: totalesMostrados.descuento,
    igv: totalesMostrados.igv,
    total: totalesMostrados.total,
    asesorComercial: form.asesorComercial,
    numeroCelular: form.numeroCelular,
    personaContacto: form.personaContacto,
    // No es un campo del form — sale del contacto de empresa ya seleccionado
    // (contactoSel), igual que el teléfono que ya se muestra debajo del
    // selector de "Persona de contacto". Pedido explícito del usuario,
    // 2026-09-15: "correo -> viene de la lista de contactos de empresas".
    correoContacto: contactoSel?.correo || "",
    numeroSolicitudPedido: form.numeroSolicitudPedido,
    numeroPeticionOferta: form.numeroPeticionOferta,
    tiempoGarantia: form.tiempoGarantia,
    area: form.area,
    omAviso: form.omAviso,
    numeroGuia: form.numeroGuia,
    jefeSupervisorSolicitante: form.jefeSupervisorSolicitante,
    compradorResponsable: form.compradorResponsable,
    textoBreveServicio: form.textoBreveServicio,
    observacionesPdf: form.observacionesPdf.map((o) => o.trim()).filter(Boolean),
    gastosGeneralesPorcentaje: form.gastosGeneralesPorcentaje,
    utilidadPorcentaje: form.utilidadPorcentaje,
    items: items.map(i => ({
      descripcion: i.descripcion,
      unidad: i.unidad || "und",
      cantidad: i.cantidad,
      precio: i.precio,
      moneda: i.moneda,
      subtotal: calcSubtotalGloria(i),
      subItems: (i.subItems || []).map(s => s.texto).filter(Boolean),
      grupo: i.grupo,
      personas: i.personas,
      horas: i.horas,
      tarifaHora: i.tarifaHora,
    })),
  });

  // Guarda el estado actual y devuelve la cotización guardada (o null si
  // falló), sin notificar al padre ni cerrar el modal — usado tanto por
  // "Guardar cambios" (a través de `persistir`) como por "Generar OT", ya
  // que esta última necesita que los índices de `items` coincidan
  // exactamente con lo persistido en el backend antes de generar OT por
  // índice, pero debe seguir generando las OT en el mismo modal abierto.
  const guardarCotizacion = async () => {
    setIntentoGuardar(true);
    // Formato Gloria: 3 de los 5 grupos no son obligatorios (ver
    // TablaItemsCotizacionGloria.jsx) y "mano_obra" no usa cantidad/precio,
    // así que la validación genérica de ítems no aplica — solo se exige que
    // ningún ítem quede sin descripción.
    const itemsInvalidos = esGloria ? items.some(i => !i.descripcion?.trim()) : items.some(itemInvalido);
    if (itemsInvalidos) {
      setError(esGloria
        ? "Hay ítems sin descripción. Complétala antes de guardar."
        : "Hay ítems con campos obligatorios sin completar (descripción, cantidad o precio). Corrígelos antes de guardar — resaltados en rojo.");
      return null;
    }
    setError("");
    const payload = {
      tipo: form.tipo,
      condicionPago: form.condicionPago,
      titulo: form.titulo || "por definir",
      numeroCotizacion: form.numeroCotizacion,
      atencion: form.atencion,
      encargado: form.encargado,
      planta: form.planta,
      personaContacto: form.personaContacto,
      plazoEntrega: form.plazoEntrega,
      lugarEntrega: form.lugarEntrega,
      validezOferta: form.validezOferta,
      moneda: form.moneda,
      subtotal: totalesMostrados.subtotal,
      descuentoPorcentaje: totalesMostrados.descuentoPorcentaje,
      afectoIgv: totalesMostrados.afectoIgv !== false,
      igv: totalesMostrados.igv,
      total: totalesMostrados.total,
      numeroGuiaEmision: form.numeroGuiaEmision,
      numeroGuiaRemision: form.numeroGuiaRemision,
      codigoSap: form.codigoSap,
      fechaSalida: form.fechaSalida || null,
      asesorComercial: form.asesorComercial,
      numeroCelular: form.numeroCelular,
      numeroSolicitudPedido: form.numeroSolicitudPedido,
      numeroPeticionOferta: form.numeroPeticionOferta,
      tiempoGarantia: form.tiempoGarantia,
      area: form.area,
      omAviso: form.omAviso,
      numeroGuia: form.numeroGuia,
      jefeSupervisorSolicitante: form.jefeSupervisorSolicitante,
      compradorResponsable: form.compradorResponsable,
      textoBreveServicio: form.textoBreveServicio,
    observacionesPdf: form.observacionesPdf.map((o) => o.trim()).filter(Boolean),
      gastosGeneralesPorcentaje: form.gastosGeneralesPorcentaje,
      utilidadPorcentaje: form.utilidadPorcentaje,
      items: items.map(i => {
        const it = {
          descripcion: i.descripcion,
          unidad: i.unidad || "und",
          cantidad: i.cantidad,
          precio: i.precio,
          moneda: i.moneda,
          subtotal: calcSubtotalGloria(i),
          // El backend los usa para que el vínculo siga a su ítem (no a su posición).
          otGenerada: i.otGenerada?._id ?? i.otGenerada ?? null,
          ocGenerada: i.ocGenerada?._id ?? i.ocGenerada ?? null,
          partidaOC: i.partidaOC ?? null,
          activos: equiposDeItem(i, equipos),
        };
        // Sin UI propia, pero entra en la firma de un ítem facturado: omitirlo lo pondría en 0 (400).
        if (i.descuento != null) it.descuento = i.descuento;
        if (i.fechaEntrega) it.fechaEntrega = i.fechaEntrega;
        if (i.subItems?.length > 0) it.subItems = i.subItems.map(s => s.texto).filter(Boolean);
        if (i.grupo) { it.grupo = i.grupo; it.personas = i.personas; it.horas = i.horas; it.tarifaHora = i.tarifaHora; }
        return it;
      }),
    };
    if (form.empresa) payload.empresa = form.empresa;
    else if (busquedaEmpresa.trim()) payload.empresaNombre = busquedaEmpresa.trim();
    if (form.fecha) payload.fecha = form.fecha;
    if (form.fechaRecibida) payload.fechaRecibida = form.fechaRecibida;

    const res = await fetchAuth(`/cotizaciones/${cot._id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const actualizada = await res.json();
      setCot(actualizada);
      setItems((actualizada.items || []).map(itemDesdeDb));
      setIntentoGuardar(false);
      if (actualizada.ocsActualizadas?.length) {
        const lista = actualizada.ocsActualizadas.join(", ");
        setAviso({
          mensaje: `Se actualizó el monto de ${actualizada.ocsActualizadas.length === 1 ? "la OC" : "las OC"} ${lista} con el nuevo precio de la cotización.`,
          alCerrar: null,
        });
      }
      return actualizada;
    }
    setError(await mensajeError(res, "Error al guardar los cambios."));
    return null;
  };

  // Guardado explícito del botón "Guardar cambios": además de persistir,
  // notifica al padre y cierra el modal (comportamiento esperado solo aquí).
  const persistir = async () => {
    const actualizada = await guardarCotizacion();
    if (!actualizada) return actualizada;
    // Con OCs actualizadas, el modal se cierra recién al aceptar el aviso.
    if (actualizada.ocsActualizadas?.length) setAviso((a) => ({ ...a, alCerrar: () => onGuardada?.(actualizada) }));
    else onGuardada?.(actualizada);
    return actualizada;
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      await persistir();
    } catch {
      setError("No se pudo conectar con el servidor. Tus cambios siguen en pantalla: inténtalo de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  const anular = async (motivo) => {
    const res = await fetchAuth(`/cotizaciones/${cot._id}/anular`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo }),
    });
    if (res.ok) {
      aplicarRespuesta(await res.json());
    } else {
      return mensajeError(res, "Error al anular el documento.");
    }
  };

  const desanular = async () => {
    const res = await fetchAuth(`/cotizaciones/${cot._id}/desanular`, { method: "PATCH" });
    if (res.ok) {
      aplicarRespuesta(await res.json());
    } else {
      return mensajeError(res, "Error al desanular el documento.");
    }
  };

  const toggleAprobar = async () => {
    const res = await fetchAuth(`/cotizaciones/${cot._id}/aprobar`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aprobado: !cot.aprobado }),
    });
    if (res.ok) {
      aplicarRespuesta(await res.json());
    } else {
      setError(await mensajeError(res, "No se pudo cambiar la aprobación."));
    }
  };

  const toggleEnviar = async () => {
    const res = await fetchAuth(`/cotizaciones/${cot._id}/enviar`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enviado: !cot.enviado }),
    });
    if (res.ok) {
      aplicarRespuesta(await res.json());
    } else {
      setError(await mensajeError(res, "No se pudo cambiar el estado de envío."));
    }
  };

  const toggleInformeEnviado = async () => {
    const res = await fetchAuth(`/cotizaciones/${cot._id}/informe-enviado`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ informeEnviado: !cot.informeEnviado }),
    });
    if (res.ok) {
      aplicarRespuesta(await res.json());
    } else {
      setError(await mensajeError(res, "No se pudo cambiar el estado del informe."));
    }
  };

  const ultimo = informes[informes.length - 1];

  const pasos = [
    { tipo: "cotizacion", activo: true, codigo: cot.codigo },
    { tipo: "ot", activo: ots.length > 0, codigo: ots.length > 1 ? `${ots.length} OTs` : ots[0]?.codigo },
    { tipo: "informe", activo: informes.length > 0, codigo: informes.length ? `${informes.length} av.` : "" },
    { tipo: "oc", activo: !!oc, codigo: oc?.codigo },
    { tipo: "factura", activo: !!factura, codigo: factura?.codigo },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col">
      {/* Header degradado */}
      <div className="shrink-0 bg-gradient-to-r from-sky-600 to-indigo-700 text-white">
        <div className="max-w-6xl mx-auto px-8 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={onClose}
              className="text-sm text-white/80 hover:text-white transition flex items-center gap-1.5 group shrink-0">
              <span className="group-hover:-translate-x-0.5 transition">←</span> Cotizaciones
            </button>
            <span className="w-px h-8 bg-white/20" />
            <div>
              <p className="text-lg font-bold text-white uppercase tracking-widest leading-none">Cotización</p>
              <h1 className="text-lg font-bold font-mono leading-tight">
                {form.numeroCotizacion || cot.codigo}
              </h1>
              <p className="text-xs font-normal text-white/60 leading-tight">
                {cot.codigo}{cot.numeroDocumento != null && ` · Doc. N° ${cot.numeroDocumento}`}
              </p>
              {cot.empresa && <p className="text-xs text-white/80 leading-tight">{cot.empresa.razonSocial}</p>}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              {puedeVerPrecios && (
                <>
                  <p className="text-[10px] text-white/60 uppercase tracking-widest leading-none">Total sin IGV</p>
                  <p className="text-lg font-bold leading-tight">{money(totalSinIgv(cot), cot.moneda)}</p>
                </>
              )}
              <Chip className="mt-0.5 bg-white/20 text-white">{cot.tipo}</Chip>
            </div>
            {!["asistente", "coordinadora", "planner"].includes(rolActual) && (
              <button onClick={() => (esGloria ? exportarCotizacionGloriaPdf : esAlicorp ? exportarCotizacionAlicorpPdf : exportarCotizacionPdf)(datosParaPdf())}
                className="bg-white/15 text-white text-sm px-4 py-2 rounded-lg hover:bg-white/25 transition font-medium shrink-0">
                Exportar PDF
              </button>
            )}
            {puedeEditar && (
              <button onClick={() => setConfirmandoDuplicar(true)} disabled={duplicando}
                className="bg-white/15 text-white text-sm px-4 py-2 rounded-lg hover:bg-white/25 disabled:opacity-50 transition font-medium shrink-0">
                Duplicar
              </button>
            )}
            {!cot.anulado && !bloqueada && puedeAnular && <BotonAnular onAnular={anular} />}
            {esAdmin && cot.anulado && <BotonDesanular onDesanular={desanular} />}
            {!cot.anulado && !cot.enviado && !bloqueada && puedeEditar && (
              <button onClick={guardar} disabled={guardando}
                className="bg-white text-sky-700 text-sm px-5 py-2 rounded-lg hover:bg-sky-50 disabled:opacity-60 transition font-semibold shadow-sm shrink-0">
                {guardando ? "Guardando…" : "Guardar cambios"}
              </button>
            )}
          </div>
        </div>
        {!cot.anulado && (
          <div className="bg-sky-800/40 border-t border-white/10">
            <div className="max-w-6xl mx-auto px-8 py-2.5 flex items-center gap-6 flex-wrap">
              <span className="text-xs text-white/70 uppercase tracking-wide font-semibold">Estado del documento</span>

              {puedeAprobar ? (
                <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
                  <input type="checkbox" checked={cot.aprobado} onChange={toggleAprobar} className="w-4 h-4" />
                  {cot.aprobado ? "Aprobada" : "Pendiente de aprobación"}
                  {cot.aprobado && cot.aprobadoPor && (
                    <span className="text-xs text-white/50">
                      — {cot.aprobadoPor}{cot.fechaAprobacion && ` · ${formatearFecha(cot.fechaAprobacion)}`}
                    </span>
                  )}
                </label>
              ) : (
                <span className="flex items-center gap-2 text-sm text-white">
                  <Chip className={cot.aprobado ? "bg-green-500/40 text-white" : "bg-white/20 text-white"}>
                    {cot.aprobado ? "Aprobada" : "Pendiente"}
                  </Chip>
                  {cot.aprobado && cot.aprobadoPor && (
                    <span className="text-xs text-white/50">
                      {cot.aprobadoPor}{cot.fechaAprobacion && ` · ${formatearFecha(cot.fechaAprobacion)}`}
                    </span>
                  )}
                </span>
              )}

              {puedeEnviar ? (
                <label className={`flex items-center gap-2 text-sm text-white select-none ${bloqueadoPorAprobacion && !cot.enviado ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                  <input type="checkbox" checked={cot.enviado}
                    disabled={bloqueadoPorAprobacion && !cot.enviado}
                    onChange={toggleEnviar} className="w-4 h-4" />
                  {cot.enviado ? "Enviada" : "No enviada"}
                  {cot.enviado && cot.enviadoPor && (
                    <span className="text-xs text-white/50">
                      — {cot.enviadoPor}{cot.fechaEnvio && ` · ${formatearFecha(cot.fechaEnvio)}`}
                    </span>
                  )}
                </label>
              ) : (
                <span className="flex items-center gap-2 text-sm text-white">
                  <Chip className={cot.enviado ? "bg-green-500/40 text-white" : "bg-white/20 text-white"}>
                    {cot.enviado ? "Enviada" : "No enviada"}
                  </Chip>
                </span>
              )}
              {bloqueadoPorAprobacion && !cot.enviado && (
                <span className="text-xs text-amber-200">Debe aprobarse antes de enviar</span>
              )}

              {puedeConfirmarInformeEnviado ? (
                <label className={`flex items-center gap-2 text-sm text-white select-none ${bloqueadoPorInforme && !cot.informeEnviado ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                  <input type="checkbox" checked={cot.informeEnviado}
                    disabled={bloqueadoPorInforme && !cot.informeEnviado}
                    onChange={toggleInformeEnviado} className="w-4 h-4" />
                  {cot.informeEnviado ? "Informe enviado" : "Informe no enviado"}
                  {cot.informeEnviado && cot.informeEnviadoPor && (
                    <span className="text-xs text-white/50">
                      — {cot.informeEnviadoPor}{cot.fechaInformeEnviado && ` · ${formatearFecha(cot.fechaInformeEnviado)}`}
                    </span>
                  )}
                </label>
              ) : (
                <span className="flex items-center gap-2 text-sm text-white">
                  <Chip className={cot.informeEnviado ? "bg-green-500/40 text-white" : "bg-white/20 text-white"}>
                    {cot.informeEnviado ? "Informe enviado" : "Informe no enviado"}
                  </Chip>
                </span>
              )}
              {bloqueadoPorInforme && !cot.informeEnviado && (
                <span className="text-xs text-amber-200">Debe enviarse antes de confirmar el informe</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stepper de flujo */}
      <div className="shrink-0 bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-4xl mx-auto px-8 py-5">
          <FlujoNegocio pasos={pasos} />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl xl:max-w-[96rem] mx-auto px-8 py-8 grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-4 gap-8">

          {/* Datos editables */}
          <div className="lg:col-span-2 space-y-6 self-start">
            {cot.anulado && (
              <BannerAnulado motivo={cot.motivoAnulacion} por={cot.anuladoPor} fecha={cot.fechaAnulacion} />
            )}

            {!cot.anulado && cot.enviado && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                Cotización enviada — de solo lectura. {puedeEnviar ? "Desmárcala como enviada (arriba) para poder editarla." : "Solo Admin, Administración o Jefatura pueden retirarla del estado enviado."}
              </p>
            )}

            {!cot.anulado && bloqueada && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                Cotización pagada — de solo lectura. Solo Jefatura puede editarla.
              </p>
            )}

            {!cot.anulado && !bloqueada && montosBloqueados && (
              <p className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2">
                {(cot.items || []).length > 0
                  ? "Tiene ítems facturados o en emisión: esos ítems, el descuento, los gastos, la utilidad, la empresa y la moneda no se pueden cambiar. Los ítems libres sí."
                  : "Cotización facturada o en emisión: sus montos, la empresa y la moneda no se pueden cambiar."}
              </p>
            )}

            {!cot.anulado && !bloqueada && !montosBloqueados && empresaMonedaFijas && (
              <p className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-lg px-3 py-2">
                Tiene partidas en una orden de compra: la empresa y la moneda no se pueden cambiar. Para cambiarlas, desvincula la partida o anula la OC.
              </p>
            )}

            {/* `contents` — el fieldset deshabilita todos los inputs de las 4
                cards de abajo sin imponer su propio layout (cada card sigue
                siendo un hijo directo de este space-y-6). */}
            <fieldset disabled={cot.anulado || cot.enviado || bloqueada || !puedeEditar} className="contents">

 {/* Card 2: Detalle de cotización */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-blue-500" />
                  <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Detalle de cotización</h2>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">N° Cotización</label>
                    <input name="numeroCotizacion" value={form.numeroCotizacion} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Fecha</label>
                    <input type="date" name="fecha" value={form.fecha} onChange={handleChange} className={INP} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Tiempo de entrega de servicio</label>
                    <input name="plazoEntrega" value={form.plazoEntrega} onChange={handleChange}
                      placeholder="Ej. 2 días de recibida su O/C." className={INP} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Validez de la oferta</label>
                    <input name="validezOferta" value={form.validezOferta} onChange={handleChange}
                      placeholder="Ej. 15 días" className={INP} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Asesor comercial</label>
                    <input name="asesorComercial" value={form.asesorComercial} onChange={handleChange}
                      placeholder="Nombre del asesor" className={INP} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">N° Celular</label>
                    <input name="numeroCelular" value={form.numeroCelular} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                </div>
              </div>

              {/* Card 1: Datos del cliente */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-sky-500" />
                  <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Datos del cliente</h2>
                </div>

                <div>
                  <label className="text-xs text-gray-500 block mb-1">Empresa</label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={busquedaEmpresa}
                        onChange={cambiarBusquedaEmpresa}
                        disabled={empresaMonedaFijas}
                        onFocus={() => setListaEmpresaAbierta(true)}
                        onBlur={() => setListaEmpresaAbierta(false)}
                        placeholder="Escribe el nombre de la empresa…"
                        className={INP}
                        autoComplete="off"
                      />
                      {listaEmpresaAbierta && empresasFiltradas.length > 0 && (
                        <div className="absolute z-10 mt-1 w-full max-h-64 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg">
                          {empresasFiltradas.map(e => (
                            <button type="button" key={e._id}
                              onMouseDown={() => seleccionarEmpresa(e)}
                              className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 transition border-b border-gray-50 last:border-0">
                              {e.alias ? `${e.alias} — ` : ""}{e.razonSocial}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={() => setEmpresasOpen(true)} disabled={empresaMonedaFijas}
                      className="shrink-0 text-xs border border-gray-300 px-3 rounded-lg hover:bg-gray-50 transition">
                      Empresas
                    </button>
                  </div>
                  {!form.empresa && busquedaEmpresa.trim() && (
                    <p className="text-[11px] text-amber-600 mt-1">Se creará una empresa nueva con este nombre.</p>
                  )}
                </div>

                <div>
                  <label className="text-xs text-gray-500 block mb-1">Planta</label>
                  {plantasEmpresa.length > 0 ? (
                    <select name="planta" value={form.planta} onChange={handleChange} className={INP}>
                      <option value="">— Seleccionar planta —</option>
                      {plantasEmpresa.map((p, i) => (
                        <option key={i} value={p.nombre}>{p.nombre}</option>
                      ))}
                    </select>
                  ) : (
                    <input name="planta" value={form.planta} onChange={handleChange}
                      placeholder="Planta o sede" className={INP} />
                  )}
                </div>

                <div>
                  <label className="text-xs text-gray-500 block mb-1">Persona de contacto</label>
                  <select name="personaContacto" value={form.personaContacto} onChange={handleChange} className={INP}>
                    <option value="">— Sin contacto —</option>
                    {contactosPlanta.map((c) => (
                      <option key={c.nombre} value={c.nombre}>{c.nombre}</option>
                    ))}
                  </select>
                  {contactoSel && (contactoSel.telefono || contactoSel.correo) && (
                    <p className="text-xs text-gray-400 mt-1">
                      {[contactoSel.telefono, contactoSel.correo].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Área</label>
                    <input name="area" value={form.area} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">OM / Aviso</label>
                    <input name="omAviso" value={form.omAviso} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">N° de guía</label>
                    <input name="numeroGuia" value={form.numeroGuia} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Jefe / Supervisor solicitante</label>
                    <CampoSupervisorSolicitante planta={plantaSel} value={form.jefeSupervisorSolicitante} onChange={handleChange} className={INP} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Comprador responsable</label>
                    <input name="compradorResponsable" value={form.compradorResponsable} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                  <div hidden>
                    <label className="text-xs text-gray-500 block mb-1">Encargado</label>
                    <input name="encargado" value={form.encargado} onChange={handleChange}
                      placeholder="Nombre del encargado" className={INP} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">N° de solicitud de pedido</label>
                    <input name="numeroSolicitudPedido" value={form.numeroSolicitudPedido} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">N° de petición de oferta</label>
                    <input name="numeroPeticionOferta" value={form.numeroPeticionOferta} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                </div>
              </div>

             

              {/* Card 3: Términos y condiciones */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-amber-500" />
                  <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Términos y condiciones</h2>
                </div>

                <div>
                  <label className="text-xs text-gray-500 block mb-1">Tiempo de garantía</label>
                  <input name="tiempoGarantia" value={form.tiempoGarantia} onChange={handleChange}
                    placeholder="Ej. 12 meses" className={INP} />
                </div>
              </div>

              {/* Otros datos — no forman parte de las 3 cards pedidas; se
                  mantienen acá para no perder campos que ya se estaban usando. */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-gray-400" />
                  <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Otros datos</h2>
                </div>

                <div>
                  <label className="text-xs text-gray-500 block mb-1">Título cotización</label>
                  <input name="titulo" value={form.titulo} onChange={handleChange}
                    placeholder="Título de la cotización" className={INP} />
                </div>

                {esAlicorp && (
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Texto breve del servicio</label>
                    <input name="textoBreveServicio" value={form.textoBreveServicio} onChange={handleChange}
                      placeholder="Ej. SERV. REP MANTTO ARRANC SIEMENS" className={INP} />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Atención</label>
                    <input name="atencion" value={form.atencion} onChange={handleChange}
                      placeholder="Ej. Área de Compras" className={INP} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Tipo</label>
                    <select name="tipo" value={form.tipo} onChange={handleChange} className={INP}>
                      <option value="venta">Venta</option>
                      <option value="servicio">Servicio</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Moneda de la cotización</label>
                    <select name="moneda" value={form.moneda} onChange={handleChange} disabled={empresaMonedaFijas} className={INP}>
                      <option value="PEN">Soles (S/)</option>
                      <option value="USD">Dólares (US$)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Forma de pago</label>
                    <input name="condicionPago" value={form.condicionPago} onChange={handleChange}
                      placeholder="Factura 30 días" className={INP} />
                  </div>
                </div>

                <div hidden>
                  <label className="text-xs text-gray-500 block mb-1">Lugar de entrega</label>
                  <input name="lugarEntrega" value={form.lugarEntrega} onChange={handleChange}
                    placeholder="Ej. Planta Chilca" className={INP} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div hidden>
                    <label className="text-xs text-gray-500 block mb-1">Fecha recibida</label>
                    <input type="date" name="fechaRecibida" value={form.fechaRecibida} onChange={handleChange} className={INP} />
                  </div>
                  <div hidden>
                    <label className="text-xs text-gray-500 block mb-1">N° guía de llegada</label>
                    <input name="numeroGuiaEmision" value={form.numeroGuiaEmision} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div hidden>
                    <label className="text-xs text-gray-500 block mb-1">N° guía de salida</label>
                    <input name="numeroGuiaRemision" value={form.numeroGuiaRemision} onChange={handleChange}
                      placeholder="—" className={INP} />
                  </div>
                  <div hidden>
                    <label className="text-xs text-gray-500 block mb-1">Fecha de salida</label>
                    <input type="date" name="fechaSalida" value={form.fechaSalida} onChange={handleChange} className={INP} />
                  </div>
                </div>

                <div hidden>
                  <label className="text-xs text-gray-500 block mb-1">Código SAP</label>
                  <input name="codigoSap" value={form.codigoSap} onChange={handleChange}
                    placeholder="—" className={INP} />
                </div>
              </div>

              {/* Observaciones del PDF: se imprimen después de las dos fijas (solo formato estándar). */}
              {!esGloria && !esAlicorp && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4 mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-5 rounded-full bg-amber-500" />
                  <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Observaciones del PDF</h2>
                </div>
                <p className="text-xs text-gray-400">
                  Se imprimen en el cuadro de observaciones del PDF, a continuación de las dos que salen siempre.
                </p>
                {form.observacionesPdf.map((obs, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-gray-400 pt-2">*</span>
                    <textarea value={obs} rows={2} maxLength={300} placeholder="Escribe la observación…" className={INP}
                      onChange={(e) => setForm((prev) => ({ ...prev, observacionesPdf: prev.observacionesPdf.map((o, k) => (k === i ? e.target.value : o)) }))} />
                    <button type="button" title="Quitar observación"
                      onClick={() => setForm((prev) => ({ ...prev, observacionesPdf: prev.observacionesPdf.filter((_, k) => k !== i) }))}
                      className="text-gray-400 hover:text-red-500 px-2 py-2 disabled:opacity-40">✕</button>
                  </div>
                ))}
                <button type="button" disabled={form.observacionesPdf.length >= 8}
                  onClick={() => setForm((prev) => ({ ...prev, observacionesPdf: [...prev.observacionesPdf, ""] }))}
                  className="text-sm text-sky-600 hover:text-sky-800 disabled:opacity-40">+ Agregar observación</button>
              </div>
              )}

              {/* Cálculos — precios, información sensible: oculto sin privilegio */}
              {puedeVerPrecios && (
              <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
                <div className="rounded-xl bg-gradient-to-br from-gray-50 to-sky-50/40 border border-gray-100 p-4 space-y-4">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">
                      Subtotal sin IGV
                      {usarTotalesDeItems && <span className="text-gray-400 font-normal"> (calculado desde Ítems / Servicios)</span>}
                    </label>
                    {usarTotalesDeItems ? (
                      <p className={`${INP} text-lg font-semibold bg-gray-50 text-gray-700 border-transparent`}>
                        {totalesMostrados.subtotal.toFixed(2)}
                      </p>
                    ) : (
                      <input type="number" name="subtotal" value={form.subtotal} onChange={handleChange} disabled={montosBloqueados}
                        step="0.01" min="0" placeholder="0.00" className={`${INP} text-lg font-semibold`} />
                    )}
                  </div>
                  {esGloria ? (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Gastos generales (%)</label>
                          <input type="number" name="gastosGeneralesPorcentaje" value={form.gastosGeneralesPorcentaje} onChange={handleChange} disabled={montosBloqueados}
                            step="0.01" min="0" max="100" className={INP} />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Utilidad (%)</label>
                          <input type="number" name="utilidadPorcentaje" value={form.utilidadPorcentaje} onChange={handleChange} disabled={montosBloqueados}
                            step="0.01" min="0" max="100" className={INP} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="text-center">
                          <p className="text-xs text-gray-400">Gastos generales</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.gastosGenerales.toFixed(2)}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-gray-400">Utilidad</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.utilidad.toFixed(2)}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="text-center">
                          <p className="text-xs text-gray-400">Total (antes de IGV)</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.totalPreIgv.toFixed(2)}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-gray-400">IGV 18%</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.igv.toFixed(2)}</p>
                        </div>
                      </div>
                      <div className="text-center border-t border-gray-100 pt-3">
                        <p className="text-xs text-gray-400">Valor total de la oferta</p>
                        <p className="font-bold text-gray-900 text-lg">{totalesMostrados.total.toFixed(2)}</p>
                      </div>
                    </>
                  ) : esAlicorp ? (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Gastos administrativos (%)</label>
                          <input type="number" name="gastosGeneralesPorcentaje" value={form.gastosGeneralesPorcentaje} onChange={handleChange} disabled={montosBloqueados}
                            step="0.01" min="0" max="100" className={INP} />
                        </div>
                        <div>
                          <label className="text-xs text-gray-500 block mb-1">Utilidad (%)</label>
                          <input type="number" name="utilidadPorcentaje" value={form.utilidadPorcentaje} onChange={handleChange} disabled={montosBloqueados}
                            step="0.01" min="0" max="100" className={INP} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="text-center">
                          <p className="text-xs text-gray-400">Gastos administrativos</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.gastosAdmin.toFixed(2)}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-gray-400">Utilidad</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.utilidad.toFixed(2)}</p>
                        </div>
                      </div>
                      {/* El PDF de Alicorp se corta acá (Total sin IGV) — IGV y
                          Valor total de la oferta se siguen mostrando en pantalla
                          (y guardando en cotizacion.total) para uso interno, pero
                          no se imprimen; confirmado explícitamente por el usuario. */}
                      <div className="text-center">
                        <p className="text-xs text-gray-400">Total (sin IGV)</p>
                        <p className="font-semibold text-gray-700">{totalesMostrados.totalSinIgv.toFixed(2)}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="text-center">
                          <p className="text-xs text-gray-400">IGV 18%</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.igv.toFixed(2)}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-gray-400">Valor total de la oferta</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.total.toFixed(2)}</p>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Descuento global (%)</label>
                        <input type="number" name="descuentoPorcentaje" value={form.descuentoPorcentaje} onChange={handleChange} disabled={montosBloqueados}
                          step="0.01" min="0" max="100" placeholder="0" className={INP} />
                        {totalesMostrados.descuento > 0 && (
                          <p className="text-xs text-gray-400 mt-1">
                            −{totalesMostrados.descuento.toFixed(2)} · Subtotal con descuento: {totalesMostrados.subtotalConDescuento.toFixed(2)}
                          </p>
                        )}
                      </div>
                      <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                        <input type="checkbox" name="afectoIgv" checked={form.afectoIgv} onChange={handleChange}
                          disabled={empresaMonedaFijas} className="rounded border-gray-300" />
                        Afecto a IGV
                        {!form.afectoIgv && <span className="text-xs text-amber-600">— venta al exterior, sin IGV</span>}
                      </label>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="text-center">
                          <p className="text-xs text-gray-400">{form.afectoIgv ? "IGV 18%" : "IGV (no afecto)"}</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.igv.toFixed(2)}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-gray-400">Total</p>
                          <p className="font-semibold text-gray-700">{totalesMostrados.total.toFixed(2)}</p>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
              )}
            </fieldset>

            <MensajeError mensaje={error} />
          </div>

          {/* Relaciones */}
          <section className="space-y-4 xl:order-last">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-5 rounded-full bg-indigo-500" />
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Relaciones</h2>
            </div>

            <TarjetaRelacion tipo="cotizacion" codigo={cot.codigo} numero={cot.numeroCotizacion} actual>
              <p className="text-sm text-gray-600 line-clamp-2">{cot.titulo}</p>
            </TarjetaRelacion>

            {ots.length === 0 ? (
              <TarjetaRelacion tipo="ot" vacio />
            ) : (
              ots.map(o => (
                <TarjetaRelacion key={o._id} tipo="ot" codigo={o.codigo} numero={o.numeroOT}
                  onClick={() => onNavegar?.({ tipo: "ot", data: o })}>
                  {o.estadoGeneral && <Chip className={badgeGeneral(o.estadoGeneral)}>{o.estadoGeneral}</Chip>}
                </TarjetaRelacion>
              ))
            )}
            {/* OT y OC se crean solo desde las columnas de la tabla de ítems (pedido 2026-11-12). */}
            {!cot.anulado && !cot.enviado && (!bloqueada || esAdmin) && (
              <div className="flex items-center gap-3 -mt-2 px-1">
                <button type="button" onClick={() => setBuscadorOTOpen(true)}
                  className="text-xs text-blue-600 hover:text-blue-800 underline">+ Vincular OT existente</button>
              </div>
            )}

            {puedeGenerarGRE && ots.length > 0 && (gres.length === 0 ? (
              <TarjetaRelacion tipo="gre" vacio
                onCrear={!cot.anulado && ots.length === 1 ? crearGREDesdeCot : undefined} crearLabel="GRE" />
            ) : (
              <TarjetaRelacion tipo="gre"
                codigo={gres.length === 1 ? codigoDeGuia(gres[0]) : `${gres.length} guías`}
                onClick={gres.length === 1 ? () => setGuiaDetalle(gres[0]) : undefined}>
                {gres.length === 1 ? (
                  <Chip className={estadoComprobanteClase(gres[0].estado)}>{gres[0].estado}</Chip>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {gres.map(g => (
                      <button key={g._id} type="button"
                        onClick={(e) => { e.stopPropagation(); setGuiaDetalle(g); }}
                        className="font-mono text-xs text-purple-700 bg-white rounded-lg px-2 py-0.5 shadow-sm hover:underline">
                        {codigoDeGuia(g)}
                      </button>
                    ))}
                  </div>
                )}
                {!cot.anulado && ots.length === 1 && (
                  <button type="button"
                    onClick={(e) => { e.stopPropagation(); crearGREDesdeCot(); }}
                    className="text-xs text-blue-600 hover:text-blue-800 underline mt-0.5">
                    + Crear otra GRE
                  </button>
                )}
              </TarjetaRelacion>
            ))}

            <TarjetaRelacion
              tipo="informe"
              codigo={informes.length ? `${informes.length} avance${informes.length !== 1 ? "s" : ""}` : null}
              vacio={informes.length === 0}>
              {ultimo?.fechaHoraGuardado && (
                <p className="text-xs text-gray-500">
                  Último: {formatearFecha(ultimo.fechaHoraGuardado)}
                </p>
              )}
            </TarjetaRelacion>

            {ocs.length === 0 ? (
              <TarjetaRelacion tipo="oc" vacio
                onCrear={puedeGenerarOC && !ocBloqueada ? abrirOCCompleta : undefined}
                crearLabel="OC completa" />
            ) : (
              ocs.map(o => (
                <TarjetaRelacion key={o._id} tipo="oc" codigo={o.codigo} numero={o.numeroOrden} onClick={() => abrirOC(o)}>
                  {ocEsParcial(o, cot) && <p className="text-sm text-gray-600 line-clamp-2">{o.titulo}</p>}
                  {puedeVerPrecios && o.monto > 0 && <p className="text-xs text-gray-500">{money(o.monto, cot.moneda)}</p>}
                  {o.anulado && <Chip className="bg-red-100 text-red-600">Anulada</Chip>}
                  <ParteConsolidada oc={o} cotizacionId={cot._id} moneda={cot.moneda} verPrecios={puedeVerPrecios} />
                </TarjetaRelacion>
              ))
            )}

            {rolActual !== "coordinadora" && (facturas.length === 0 ? (
              <TarjetaRelacion tipo="factura" vacio />
            ) : (
              facturas.map(f => (
                <TarjetaRelacion key={f._id} tipo="factura" codigo={f.codigo} numero={f.numeroFactura}
                  onClick={() => onNavegar?.({ tipo: "factura", data: f })}>
                  {puedeVerPrecios && (f.totalAPagar || f.total) > 0 && (
                    <p className="text-xs text-gray-500">{money(f.totalAPagar ?? f.total, f.moneda ?? cot.moneda)}</p>
                  )}
                  {f.estadoPago && <Chip className={badgePago(f.estadoPago)}>{f.estadoPago}</Chip>}
                  <ParteConsolidada oc={ocs.find(o => o._id === (f.ordenCompra?._id || f.ordenCompra))}
                    cotizacionId={cot._id} moneda={cot.moneda} verPrecios={puedeVerPrecios} />
                </TarjetaRelacion>
              ))
            ))}

            {puedeVerServicios && (
              <TarjetaRelacion
                tipo="servicio"
                codigo={servicios.length ? `${servicios.length} servicio${servicios.length !== 1 ? "s" : ""}` : null}
                vacio={servicios.length === 0}>
                {servicios.length > 0 && (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-gray-400">
                        <th className="text-left font-semibold pb-1">Descripción</th>
                        <th className="text-right font-semibold pb-1">Costo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {servicios.map(s => (
                        <tr key={s._id} className="border-t border-white/60">
                          <td className="py-1 pr-2 text-gray-600">
                            {s.rucProveedor ? `${s.rucProveedor} — ` : ""}{s.nombreProveedor} · {s.tipoTrabajo} ({s.cantidad})
                          </td>
                          <td className="py-1 text-right text-gray-700 tabular-nums whitespace-nowrap">{money(s.costo)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-white/60 font-semibold">
                        <td className="py-1 pr-2 text-gray-700">Total</td>
                        <td className="py-1 text-right text-gray-800 tabular-nums whitespace-nowrap">
                          {money(servicios.reduce((s, v) => s + (Number(v.costo) || 0), 0))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                )}
              </TarjetaRelacion>
            )}
          </section>

          <div className="lg:col-span-3 xl:col-span-1 space-y-8">
            <ProyectoDeDocumento tipo="cotizacion" id={cot._id} version={cot.updatedAt} />
            <TarjetaEquipos tipo="cotizacion" id={cot._id} version={cot.updatedAt} empresaId={cot.empresa?._id || cot.empresa} planta={cot.planta}
              editable={!cot.anulado && ["admin", "asistente", "facturacion", "jefatura", "planner", "coordinadora"].includes(rolActual)} onCarga={setEquipos}
              nota={esGloria || esAlicorp ? "" : "En cada ítem puedes indicar a cuáles corresponde."} />
            <TarjetaObservaciones endpoint={`/cotizaciones/${cot._id}/notas`} />
          </div>
        </div>

        {/* Ítems — ancho completo, debajo de Datos + Relaciones */}
        <div className="max-w-6xl xl:max-w-[96rem] mx-auto px-8 pb-8">
          {esGloria ? (
            <TablaItemsCotizacionGloria
              items={items}
              onItemsChange={setItems}
              puedeEditar={puedeEditar}
              disabled={cot.anulado || cot.enviado || bloqueada}
              esFacturado={esFacturado}
              sinAgregar={sinAgregarItems}
              ocBloqueada={ocBloqueada}
              puedeVerPrecios={puedeVerPrecios}
              seleccionables={puedeGenerarOT && !cot.anulado}
              seleccionados={seleccionados}
              onToggleSeleccion={toggleSeleccion}
              onGenerarOT={generarOTSeleccionados}
              generando={generandoOT}
              onVerOT={(o) => onNavegar?.({ tipo: "ot", data: ots.find(x => x._id === o._id) || o })}
              onQuitarOT={quitarOT}
              puedeQuitarOT={puedeQuitarOT}
              seleccionablesOC={puedeGenerarOC}
              seleccionadosOC={seleccionadosOC}
              onToggleSeleccionOC={toggleSeleccionOC}
              onGenerarOC={abrirNuevaOC}
              onVerOC={abrirOC}
            />
          ) : esAlicorp ? (
            <TablaItemsCotizacionAlicorp
              items={items}
              onItemsChange={setItems}
              puedeEditar={puedeEditar}
              disabled={cot.anulado || cot.enviado || bloqueada}
              esFacturado={esFacturado}
              sinAgregar={sinAgregarItems}
              ocBloqueada={ocBloqueada}
              puedeVerPrecios={puedeVerPrecios}
              seleccionables={puedeGenerarOT && !cot.anulado}
              seleccionados={seleccionados}
              onToggleSeleccion={toggleSeleccion}
              onGenerarOT={generarOTSeleccionados}
              generando={generandoOT}
              onVerOT={(o) => onNavegar?.({ tipo: "ot", data: ots.find(x => x._id === o._id) || o })}
              onQuitarOT={quitarOT}
              puedeQuitarOT={puedeQuitarOT}
              seleccionablesOC={puedeGenerarOC}
              seleccionadosOC={seleccionadosOC}
              onToggleSeleccionOC={toggleSeleccionOC}
              onGenerarOC={abrirNuevaOC}
              onVerOC={abrirOC}
            />
          ) : (
            <TablaItemsCotizacion
              equipos={equipos || undefined}
              items={items}
              onItemsChange={setItems}
              tipo={form.tipo}
              puedeEditar={puedeEditar}
              disabled={cot.anulado || cot.enviado || bloqueada}
              esFacturado={esFacturado}
              sinAgregar={sinAgregarItems}
              ocBloqueada={ocBloqueada}
              intentoGuardar={intentoGuardar}
              totalesMostrados={totalesMostrados}
              seleccionables={puedeGenerarOT && !cot.anulado}
              seleccionados={seleccionados}
              onToggleSeleccion={toggleSeleccion}
              onGenerarOT={generarOTSeleccionados}
              generando={generandoOT}
              onVerOT={(o) => onNavegar?.({ tipo: "ot", data: ots.find(x => x._id === o._id) || o })}
              onQuitarOT={quitarOT}
              puedeQuitarOT={puedeQuitarOT}
              seleccionablesOC={puedeGenerarOC}
              seleccionadosOC={seleccionadosOC}
              onToggleSeleccionOC={toggleSeleccionOC}
              onGenerarOC={abrirNuevaOC}
              onVerOC={abrirOC}
              puedeVerPrecios={puedeVerPrecios}
            />
          )}
        </div>
      </div>

      {empresasOpen && (
        <SelectorEmpresas
          empresas={empresas}
          onClose={() => setEmpresasOpen(false)}
          onSeleccionar={(e) => {
            seleccionarEmpresa(e);
            setEmpresasOpen(false);
          }}
          onCambio={async (guardada, { esNueva }) => {
            await cargarEmpresas();
            if (esNueva) {
              setForm(f => ({ ...f, empresa: guardada._id, planta: "", personaContacto: "", jefeSupervisorSolicitante: "" }));
              setBusquedaEmpresa(guardada.alias ? `${guardada.alias} — ${guardada.razonSocial}` : guardada.razonSocial);
            }
          }}
        />
      )}

      {buscadorOTOpen && (
        <BuscadorOrdenTrabajo
          onClose={() => setBuscadorOTOpen(false)}
          onSelect={(orden) => {
            const otraCot = orden.cotizacion && (orden.cotizacion._id || orden.cotizacion) !== cot._id
              ? orden.cotizacion : null;
            if (otraCot) {
              setConfirmandoReasignarOT({ orden, codigoOtra: otraCot.codigo || "otra cotización" });
            } else {
              vincularOT(orden);
            }
          }}
        />
      )}

      {aviso && (
        <AvisoAccion
          mensaje={aviso.mensaje}
          onCerrar={() => { const cerrar = aviso.alCerrar; setAviso(null); cerrar?.(); }}
        />
      )}

      {confirmandoDuplicar && (
        <ConfirmacionAccion
          mensaje={`¿Crear una copia de la cotización ${cot.numeroCotizacion || cot.codigo} con todos sus ítems? La copia tendrá numeración nueva y ninguna OT, OC ni factura vinculada.`}
          onCancelar={() => setConfirmandoDuplicar(false)}
          onConfirmar={duplicar}
          procesando={duplicando}
          textoConfirmar="Duplicar"
        />
      )}

      {confirmandoReasignarOT && (
        <ConfirmacionAccion
          mensaje={`Esta OT ya está vinculada a ${confirmandoReasignarOT.codigoOtra} — ¿deseas reasignarla a esta cotización?`}
          onCancelar={() => setConfirmandoReasignarOT(null)}
          onConfirmar={() => vincularOT(confirmandoReasignarOT.orden)}
          procesando={reasignandoOT}
          textoConfirmar="Reasignar"
        />
      )}


      {indicesNuevaOC && (
        <ModalGenerarOC
          cotizacion={cot}
          indices={indicesNuevaOC}
          onClose={() => setIndicesNuevaOC(null)}
          onCreada={async () => {
            setIndicesNuevaOC(null);
            setSeleccionadosOC(new Set());
            const res = await fetchAuth("/cotizaciones");
            const actualizada = res.ok ? (await res.json()).find(c => c._id === cot._id) : null;
            // Solo los ítems: GET /cotizaciones popula `empresa` con menos campos.
            if (actualizada) {
              setCot(prev => ({ ...prev, items: actualizada.items, bloqueadoPorPago: actualizada.bloqueadoPorPago, bloqueo: actualizada.bloqueo }));
              setItems((actualizada.items || []).map(itemDesdeDb));
            }
            cargarRelaciones();
          }}
        />
      )}

      {guiaDetalle && (
        <ModalDetalleGuia guia={guiaDetalle} onClose={() => setGuiaDetalle(null)} />
      )}

    </div>
  );
}
