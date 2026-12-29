import { useState, useEffect } from "react";
import CampoSupervisorSolicitante from "./CampoSupervisorSolicitante";
import { fetchAuth, getUsuario, mensajeError } from "../utils/fetchAuth";
import { avisar } from "../utils/avisar";
import { useCambios, useDescartar } from "../utils/useDescartar";
import { calcSubtotalGloria, calcularGloria, calcularAlicorp, itemInvalido, equiposDeItem, RUC_GLORIA, esFormatoAlicorp } from "../utils/cotizacionItems";
import TablaItemsCotizacion from "./TablaItemsCotizacion";
import TablaItemsCotizacionGloria from "./TablaItemsCotizacionGloria";
import TablaItemsCotizacionAlicorp from "./TablaItemsCotizacionAlicorp";
import SelectorEmpresas from "./SelectorEmpresas";
import ListaEquipos from "./ListaEquipos";
import { FlujoNegocio, TarjetaRelacion, money } from "./detalleShared";
import { fechaHoyLima } from "../utils/fecha";
import { r2 } from "../utils/redondeo";

const INP = "border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-300 w-full transition";

// Descuento global sobre la suma de subtotales (no por ítem) — se aplica
// antes del IGV, mismo criterio en DetalleCotizacion.jsx/Cotizaciones.jsx.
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

const FORM_VACIO = {
  empresa: "", tipo: "servicio", afectoIgv: true, numeroCotizacion: "", atencion: "",
  fecha: fechaHoyLima(), fechaRecibida: "",
  // Estos van con su valor por defecto YA cargado en el estado (no solo
  // mostrado en el input) — antes el input mostraba "2 días hábiles"/etc.
  // como mero placeholder visual (`value={form.x || "default"}`) pero el
  // estado real quedaba en "" si el técnico no lo tocaba, así que se
  // guardaba vacío y el PDF (sin ese mismo fallback) imprimía "—" aunque en
  // pantalla se viera lleno. Reportado por el usuario, 2026-09-04 y
  // 2026-09-12 (validezOferta/asesorComercial/numeroCelular/area quedaron
  // fuera de la primera ronda).
  titulo: "", encargado: "", planta: "", personaContacto: "", condicionPago: "Factura 30 días",
  plazoEntrega: "2 días hábiles", lugarEntrega: "", validezOferta: "15 días",
  numeroGuiaEmision: "", numeroGuiaRemision: "", codigoSap: "", fechaSalida: "",
  asesorComercial: "Jose Mateo", numeroCelular: "+51 966 757 528", numeroSolicitudPedido: "",
  numeroPeticionOferta: "", tiempoGarantia: "6 meses",
  area: "INGENIERIA DE MANTENIMIENTO", omAviso: "", numeroGuia: "", jefeSupervisorSolicitante: "", compradorResponsable: "",
  textoBreveServicio: "",
  subtotal: "", descuentoPorcentaje: "", gastosGeneralesPorcentaje: "5", utilidadPorcentaje: "10", moneda: "PEN",
};

const PASOS_VACIOS = [
  { tipo: "ot", activo: false },
  { tipo: "informe", activo: false },
  { tipo: "oc", activo: false },
  { tipo: "factura", activo: false },
];

// Cotización "en frío": se crea sin partir de ninguna Orden de Trabajo (se
// cotiza antes de inspeccionar el equipo). Reutiliza TablaItemsCotizacion
// para el catálogo de servicios; "Generar OT" queda deshabilitado aquí
// (seleccionables=false) porque la cotización aún no tiene `_id`.
//
// El shell (header degradado + stepper + panel de Relaciones) replica el
// de DetalleCotizacion.jsx a propósito, para que crear y ver/editar una
// cotización se sientan como la misma pantalla — antes esto era un modal
// centrado sin ese diseño.
//
// `inicial`: al crearla desde un proyecto, { proyecto, codigo, empresa, planta, titulo, equipos }. La empresa queda fija.
export default function ModalNuevaCotizacion({ onClose, onCreada, inicial }) {
  const [form, setForm] = useState({ ...FORM_VACIO, ...(inicial && { empresa: inicial.empresa._id, planta: inicial.planta, titulo: inicial.titulo }) });
  const [items, setItems] = useState([]);
  // Valen para la empresa en la que se eligieron: al cambiarla se vuelven a elegir.
  const [eleccion, setEleccion] = useState({ empresa: inicial?.empresa._id || "", equipos: inicial?.equipos || [] });
  const equipos = form.empresa && eleccion.empresa === form.empresa ? eleccion.equipos : [];
  const [empresas, setEmpresas] = useState([]);
  const [empresasOpen, setEmpresasOpen] = useState(false);
  // Texto libre además del selector (ver SelectorEmpresas.jsx) — si el
  // usuario escribe un nombre que no coincide con ninguna empresa ya
  // registrada, se manda como `empresaNombre` y el backend la crea sola
  // (mismo criterio que ModalNuevaOT.jsx).
  const [busquedaEmpresa, setBusquedaEmpresa] = useState(inicial?.empresa.razonSocial || "");
  const [listaEmpresaAbierta, setListaEmpresaAbierta] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [intentoGuardar, setIntentoGuardar] = useState(false);
  const [error, setError] = useState("");
  // Precios: información sensible, solo Admin/Facturación/Jefatura los ven —
  // ni Asistente ni Planner, aunque puedan crear la cotización.
  const puedeVerPrecios = ["admin", "facturacion", "jefatura"].includes(getUsuario()?.rol);

  const cargarEmpresas = () =>
    fetchAuth("/empresas").then(r => r.ok && r.json()).then(d => { setEmpresas(d || []); return d || []; });

  useEffect(() => {
    cargarEmpresas().then((lista) => {
      // Desde un proyecto la planta ya viene elegida: se propone su supervisor, como al elegirla a mano.
      const supervisor = inicial && lista.find(e => e._id === inicial.empresa._id)?.plantas?.find(p => p.nombre === inicial.planta)?.supervisor?.nombre;
      if (supervisor) setForm(f => ({ ...f, jefeSupervisorSolicitante: f.jefeSupervisorSolicitante || supervisor }));
    });
    fetchAuth("/cotizaciones/siguiente-numero-cotizacion").then(r =>
      r.ok && r.json().then(d => setForm(f => ({ ...f, numeroCotizacion: f.numeroCotizacion || d.siguiente })))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const empresaSel = empresas.find(e => e._id === form.empresa);
  const plantasEmpresa = empresaSel?.plantas ?? [];
  const plantaSel = plantasEmpresa.find(p => p.nombre === form.planta);
  const contactosPlanta = plantaSel?.contactos ?? [];
  const contactoSel = contactosPlanta.find(c => c.nombre === form.personaContacto);
  const esGloria = empresaSel?.ruc === RUC_GLORIA;
  const esAlicorp = esFormatoAlicorp(empresaSel?.ruc);

  // Los defaults de Gastos/Utilidad difieren por formato (Gloria 2%/10%,
  // Alicorp 10%/5%) — como acá la empresa recién se elige durante el
  // llenado (a diferencia de DetalleCotizacion.jsx, que ya la conoce al
  // montar), se ajustan reactivamente al detectar el formato, pero solo si
  // el usuario no los tocó a mano (siguen en alguno de los 2 sets de default).
  useEffect(() => {
    const gastosEsDefault = ["5", "10", ""].includes(form.gastosGeneralesPorcentaje);
    const utilidadEsDefault = ["5", "10", ""].includes(form.utilidadPorcentaje);
    if (!gastosEsDefault || !utilidadEsDefault) return;
    if (esAlicorp) setForm(f => ({ ...f, gastosGeneralesPorcentaje: "5", utilidadPorcentaje: "10" }));
    else if (esGloria) setForm(f => ({ ...f, gastosGeneralesPorcentaje: "5", utilidadPorcentaje: "10" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [esAlicorp, esGloria]);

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

  // Sin lo que el formulario llena solo.
  const cambios = useCambios({ ...form, numeroCotizacion: "", gastosGeneralesPorcentaje: "", utilidadPorcentaje: "", busquedaEmpresa, equipos: equipos.length, items: items.length });
  const { cerrar, dialogo } = useDescartar(cambios, onClose);

  const guardar = async () => {
    setIntentoGuardar(true);
    if (!form.titulo.trim()) return setError("El título de la cotización es obligatorio.");
    // Formato Gloria: 3 de los 5 grupos no son obligatorios (ver
    // TablaItemsCotizacionGloria.jsx) y "mano_obra" no usa cantidad/precio,
    // así que la validación genérica de ítems no aplica — solo se exige que
    // ningún ítem quede sin descripción.
    const itemsInvalidos = esGloria ? items.some(i => !i.descripcion?.trim()) : items.some(itemInvalido);
    if (itemsInvalidos) {
      return setError(esGloria
        ? "Hay ítems sin descripción. Complétala antes de guardar."
        : "Hay ítems con campos obligatorios sin completar (descripción, cantidad o precio). Corrígelos antes de guardar — resaltados en rojo.");
    }
    setError(""); setGuardando(true);

    const payload = {
      tipo: form.tipo,
      condicionPago: form.condicionPago,
      titulo: form.titulo,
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
      gastosGeneralesPorcentaje: form.gastosGeneralesPorcentaje,
      utilidadPorcentaje: form.utilidadPorcentaje,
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
      activos: equipos.map((e) => e._id),
      proyecto: inicial?.proyecto,
      items: items.map(i => {
        const it = {
          activos: equiposDeItem(i, equipos),
          descripcion: i.descripcion, unidad: i.unidad || "und", cantidad: i.cantidad, precio: i.precio,
          moneda: i.moneda, subtotal: calcSubtotalGloria(i),
        };
        if (i.subItems?.length > 0) it.subItems = i.subItems.map(s => s.texto).filter(Boolean);
        if (i.grupo) { it.grupo = i.grupo; it.personas = i.personas; it.horas = i.horas; it.tarifaHora = i.tarifaHora; }
        return it;
      }),
    };
    if (form.empresa) payload.empresa = form.empresa;
    else if (busquedaEmpresa.trim()) payload.empresaNombre = busquedaEmpresa.trim();
    if (form.fecha) payload.fecha = form.fecha;
    if (form.fechaRecibida) payload.fechaRecibida = form.fechaRecibida;

    try {
      const res = await fetchAuth("/cotizaciones", { method: "POST", body: JSON.stringify(payload) });
      if (res.ok) {
        const nueva = await res.json();
        avisar(`Se creó la cotización ${nueva.numeroCotizacion || nueva.codigo}.`);
        if (nueva.avisoProyecto) avisar(`La cotización se creó, pero no entró al proyecto. ${nueva.avisoProyecto}`, { error: true });
        return onCreada?.(nueva);
      }
      setError(await mensajeError(res, "No se pudo crear la cotización."));
    } catch {
      setError("No hay conexión con el servidor. Lo que escribiste sigue aquí: intenta de nuevo.");
    }
    setGuardando(false);
  };

  const pasos = [{ tipo: "cotizacion", activo: true, codigo: "Nueva" }, ...PASOS_VACIOS];

  return (
    <div className="fixed inset-0 z-50 bg-gray-50 flex flex-col">
      {/* Header degradado */}
      <div className="shrink-0 bg-gradient-to-r from-sky-600 to-indigo-700 text-white">
        <div className="max-w-6xl mx-auto px-8 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={cerrar}
              className="text-sm text-white/80 hover:text-white transition flex items-center gap-1.5 group shrink-0">
              <span className="group-hover:-translate-x-0.5 transition">←</span> {inicial ? inicial.codigo : "Cotizaciones"}
            </button>
            <span className="w-px h-8 bg-white/20" />
            <div>
              <p className="text-lg font-bold text-white uppercase tracking-widest leading-none">Cotización</p>
              <h1 className="text-lg font-bold font-mono leading-tight">
                {form.numeroCotizacion || "Nueva Cotización"}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {puedeVerPrecios && (
              <div className="text-right">
                <p className="text-[10px] text-white/60 uppercase tracking-widest leading-none">Total</p>
                <p className="text-lg font-bold leading-tight">{money(totalesMostrados.total, form.moneda)}</p>
              </div>
            )}
            <button onClick={guardar} disabled={guardando}
              className="bg-white text-sky-700 text-sm px-5 py-2 rounded-lg hover:bg-sky-50 disabled:opacity-60 transition font-semibold shadow-sm shrink-0">
              {guardando ? "Creando…" : "Crear Cotización"}
            </button>
          </div>
        </div>
      </div>

      {error && <p role="alert" className="shrink-0 bg-red-50 border-b border-red-200 text-red-700 text-sm px-8 py-3"><span className="block max-w-6xl mx-auto">{error}</span></p>}

      {/* Stepper de flujo */}
      <div className="shrink-0 bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-4xl mx-auto px-8 py-5">
          <FlujoNegocio pasos={pasos} />
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-8 py-8 grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Datos editables */}
          <div className="lg:col-span-2 space-y-6 self-start">

            {/* Card 2: Detalle de cotización */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 rounded-full bg-blue-500" />
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Detalle de cotización</h2>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">N° Cotización</label>
                  <input name="numeroCotizacion" value={form.numeroCotizacion} onChange={handleChange} placeholder="—" className={INP} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Fecha</label>
                  <input type="date" name="fecha" value={form.fecha} onChange={handleChange} className={INP} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Tiempo de entrega de servicio</label>
                  <input name="plazoEntrega" value={form.plazoEntrega} onChange={handleChange} placeholder="Ej. 2 días de recibida su O/C." className={INP} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Validez de la oferta</label>
                  <input name="validezOferta" value={form.validezOferta} onChange={handleChange} placeholder="Ej. 15 días" className={INP} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Asesor comercial</label>
                  <input name="asesorComercial" value={form.asesorComercial} onChange={handleChange} placeholder="Nombre del asesor" className={INP} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">N° Celular</label>
                  <input name="numeroCelular" value={form.numeroCelular} onChange={handleChange} placeholder="—" className={INP} />
                </div>
              </div>
            </div>

            {/* Card 1: Datos del cliente */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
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
                      disabled={!!inicial}
                      onChange={cambiarBusquedaEmpresa}
                      onFocus={() => setListaEmpresaAbierta(true)}
                      onBlur={() => setListaEmpresaAbierta(false)}
                      placeholder="Escribe el nombre de la empresa…"
                      className={`${INP} disabled:bg-gray-50 disabled:text-gray-500`}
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
                  {!inicial && <button type="button" onClick={() => setEmpresasOpen(true)}
                    className="shrink-0 text-xs border border-gray-300 px-3 rounded-lg hover:bg-gray-50 transition">
                    Empresas
                  </button>}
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
                    {plantasEmpresa.map((p, i) => <option key={i} value={p.nombre}>{p.nombre}</option>)}
                  </select>
                ) : (
                  <input name="planta" value={form.planta} onChange={handleChange} placeholder="Planta o sede" className={INP} />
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
                  <input name="area" value={form.area} onChange={handleChange} placeholder="—" className={INP} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">OM / Aviso</label>
                  <input name="omAviso" value={form.omAviso} onChange={handleChange} placeholder="—" className={INP} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">N° de guía</label>
                  <input name="numeroGuia" value={form.numeroGuia} onChange={handleChange} placeholder="—" className={INP} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Jefe / Supervisor solicitante</label>
                  <CampoSupervisorSolicitante planta={plantaSel} value={form.jefeSupervisorSolicitante} onChange={handleChange} className={INP} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Comprador responsable</label>
                  <input name="compradorResponsable" value={form.compradorResponsable} onChange={handleChange} placeholder="—" className={INP} />
                </div>
                <div hidden>
                  <label className="text-xs text-gray-500 block mb-1">Encargado</label>
                  <input name="encargado" value={form.encargado} onChange={handleChange} placeholder="Nombre del encargado" className={INP} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">N° de solicitud de pedido</label>
                  <input name="numeroSolicitudPedido" value={form.numeroSolicitudPedido} onChange={handleChange} placeholder="—" className={INP} />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">N° de petición de oferta</label>
                  <input name="numeroPeticionOferta" value={form.numeroPeticionOferta} onChange={handleChange} placeholder="—" className={INP} />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 rounded-full bg-teal-500" />
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Equipos</h2>
              </div>
              <ListaEquipos equipos={equipos} empresaId={form.empresa} planta={form.planta}
                onCambio={(lista) => setEleccion({ empresa: form.empresa, equipos: lista })} />
              {equipos.length > 1 && !esGloria && !esAlicorp && <p className="text-xs text-gray-500">En cada ítem puedes indicar a cuáles corresponde.</p>}
            </div>

            {/* Card 3: Términos y condiciones */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 rounded-full bg-amber-500" />
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Términos y condiciones</h2>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Tiempo de garantía</label>
                <input name="tiempoGarantia" value={form.tiempoGarantia} onChange={handleChange} placeholder="Ej. 12 meses" className={INP} />
              </div>
            </div>

            {/* Otros datos — no forman parte de las 3 cards pedidas; se
                mantienen acá para no perder campos que ya se estaban usando. */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 rounded-full bg-gray-400" />
                <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Otros datos</h2>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Título cotización</label>
                <input name="titulo" value={form.titulo} onChange={handleChange} placeholder="Título de la cotización" className={INP} />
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
                  <input name="atencion" value={form.atencion} onChange={handleChange} placeholder="Ej. Área de Compras" className={INP} />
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
                  <select name="moneda" value={form.moneda} onChange={handleChange} className={INP}>
                    <option value="PEN">Soles (S/)</option>
                    <option value="USD">Dólares (US$)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Forma de pago</label>
                  <input name="condicionPago" value={form.condicionPago} onChange={handleChange} placeholder="Factura 30 días" className={INP} />
                </div>
              </div>

              <div hidden>
                <label className="text-xs text-gray-500 block mb-1">Lugar de entrega</label>
                <input name="lugarEntrega" value={form.lugarEntrega} onChange={handleChange} placeholder="Ej. Planta Chilca" className={INP} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div hidden>
                  <label className="text-xs text-gray-500 block mb-1">Fecha recibida</label>
                  <input type="date" name="fechaRecibida" value={form.fechaRecibida} onChange={handleChange} className={INP} />
                </div>
                <div hidden>
                  <label className="text-xs text-gray-500 block mb-1">N° guía de llegada</label>
                  <input name="numeroGuiaEmision" value={form.numeroGuiaEmision} onChange={handleChange} placeholder="—" className={INP} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div hidden>
                  <label className="text-xs text-gray-500 block mb-1">N° guía de salida</label>
                  <input name="numeroGuiaRemision" value={form.numeroGuiaRemision} onChange={handleChange} placeholder="—" className={INP} />
                </div>
                <div hidden>
                  <label className="text-xs text-gray-500 block mb-1">Fecha de salida</label>
                  <input type="date" name="fechaSalida" value={form.fechaSalida} onChange={handleChange} className={INP} />
                </div>
              </div>

              <div hidden>
                <label className="text-xs text-gray-500 block mb-1">Código SAP</label>
                <input name="codigoSap" value={form.codigoSap} onChange={handleChange} placeholder="—" className={INP} />
              </div>
            </div>

            {/* Cálculos — precios, información sensible: oculto sin privilegio */}
            {puedeVerPrecios && (
            <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
              <div className="rounded-xl bg-gradient-to-br from-gray-50 to-sky-50/40 border border-gray-100 p-4 space-y-4">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">
                    Subtotal sin IGV
                    {usarTotalesDeItems && <span className="text-gray-400 font-normal"> (calculado desde Ítems)</span>}
                  </label>
                  {usarTotalesDeItems ? (
                    <p className={`${INP} text-lg font-semibold bg-gray-50 text-gray-700 border-transparent`}>
                      {totalesMostrados.subtotal.toFixed(2)}
                    </p>
                  ) : (
                    <input type="number" name="subtotal" value={form.subtotal} onChange={handleChange}
                      step="0.01" min="0" placeholder="0.00" className={`${INP} text-lg font-semibold`} />
                  )}
                </div>
                {esGloria ? (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Gastos generales (%)</label>
                        <input type="number" name="gastosGeneralesPorcentaje" value={form.gastosGeneralesPorcentaje} onChange={handleChange}
                          step="0.01" min="0" max="100" className={INP} />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Utilidad (%)</label>
                        <input type="number" name="utilidadPorcentaje" value={form.utilidadPorcentaje} onChange={handleChange}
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
                        <input type="number" name="gastosGeneralesPorcentaje" value={form.gastosGeneralesPorcentaje} onChange={handleChange}
                          step="0.01" min="0" max="100" className={INP} />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Utilidad (%)</label>
                        <input type="number" name="utilidadPorcentaje" value={form.utilidadPorcentaje} onChange={handleChange}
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
                      <input type="number" name="descuentoPorcentaje" value={form.descuentoPorcentaje} onChange={handleChange}
                        step="0.01" min="0" max="100" placeholder="0" className={INP} />
                      {totalesMostrados.descuento > 0 && (
                        <p className="text-xs text-gray-400 mt-1">
                          −{totalesMostrados.descuento.toFixed(2)} · Subtotal con descuento: {totalesMostrados.subtotalConDescuento.toFixed(2)}
                        </p>
                      )}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                      <input type="checkbox" name="afectoIgv" checked={form.afectoIgv} onChange={handleChange}
                        className="rounded border-gray-300" />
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

          </div>

          {/* Relaciones */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-5 rounded-full bg-indigo-500" />
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Relaciones</h2>
            </div>

            <TarjetaRelacion tipo="cotizacion" codigo="Nueva" numero={form.numeroCotizacion} actual>
              <p className="text-sm text-gray-600 line-clamp-2">{form.titulo || "—"}</p>
            </TarjetaRelacion>
            <TarjetaRelacion tipo="ot" vacio />
            <TarjetaRelacion tipo="informe" vacio />
            <TarjetaRelacion tipo="oc" vacio />
            <TarjetaRelacion tipo="factura" vacio />
          </section>
        </div>

        {/* Ítems — ancho completo, debajo de Datos + Relaciones */}
        <div className="max-w-6xl mx-auto px-8 pb-8">
          {esGloria ? (
            <TablaItemsCotizacionGloria
              items={items}
              onItemsChange={setItems}
              puedeEditar
              disabled={false}
              puedeVerPrecios={puedeVerPrecios}
            />
          ) : esAlicorp ? (
            <TablaItemsCotizacionAlicorp
              items={items}
              onItemsChange={setItems}
              puedeEditar
              disabled={false}
              puedeVerPrecios={puedeVerPrecios}
            />
          ) : (
            <TablaItemsCotizacion
              equipos={equipos}
              items={items}
              onItemsChange={setItems}
              tipo={form.tipo}
              puedeEditar
              disabled={false}
              intentoGuardar={intentoGuardar}
              totalesMostrados={totalesMostrados}
              seleccionables={false}
              puedeVerPrecios={puedeVerPrecios}
            />
          )}
        </div>
      </div>

      {dialogo}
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
    </div>
  );
}
