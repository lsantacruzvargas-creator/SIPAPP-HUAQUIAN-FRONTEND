import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { fetchAuth, getUsuario } from "../utils/fetchAuth";
import { formatearFecha } from "../utils/fecha";
import { useAbrirDocumento } from "../utils/useAbrirDocumento";
import TablaScroll from "../components/TablaScroll";
import BarraFiltros, { ANCHO_FILTRO, ANCHO_FECHA } from "../components/BarraFiltros";
import {
  TIPO_DOC_CPE,
  ESTADO_COMPROBANTE,
  estadoComprobanteClase,
} from "../utils/catalogosSunat";
import { generarComprobantePdf } from "../utils/comprobantePdf";
import { generarFacturaPdf } from "../utils/facturaPdf";

const FILTROS_VACIO = { tipoDoc: "", estado: "", desde: "", hasta: "", q: "" };
const SELECT = "input-field";

const TIPO_DOC_CLASE = {
  "01": "bg-blue-100 text-blue-700",
  "03": "bg-purple-100 text-purple-700",
  "07": "bg-amber-100 text-amber-700",
  "08": "bg-rose-100 text-rose-700",
};

const tipoDocTexto = (v) => TIPO_DOC_CPE.find((t) => t.valor === v)?.label.split(" — ")[1] ?? v;
const simboloMoneda = (m) => (m === "USD" ? "US$" : !m || m === "PEN" ? "S/" : m);
// ANULADO sin llegar a SUNAT: la emisión chocó con otro comprobante que ya reservaba las partidas
// de la OC (el correlativo se consumió y quedó registrado así, ver emitirFacturaBoleta).
const noEnviado = (c) => c.estado === "ANULADO" && /^No enviado/i.test(c.sunat?.mensaje || "");
const CLASE_NO_ENVIADO = "bg-orange-50 text-orange-700 border border-orange-200";

function ChipEstado({ c }) {
  if (noEnviado(c)) {
    return (
      <span title={c.sunat.mensaje} className={`px-2.5 py-0.5 rounded-full text-xs font-medium cursor-help ${CLASE_NO_ENVIADO}`}>
        No enviado
      </span>
    );
  }
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${estadoComprobanteClase(c.estado)}`}>
      {c.estado}
    </span>
  );
}

const nombreMoneda = (m) => (m === "USD" ? "Dólares (USD)" : !m || m === "PEN" ? "Soles (PEN)" : m);

const leerBase64 = (archivo) => !archivo ? Promise.resolve(undefined) : new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(",")[1]);
  r.onerror = reject;
  r.readAsDataURL(archivo);
});

// Anulación hecha directamente en SUNAT (NC en SOL o en el panel de SmartPSE, comunicación de baja):
// el ERP no puede detectarla, así que se registra a mano con el documento que la sustenta.
function ModalAnulacionExterna({ comprobante, onClose, onRegistrada }) {
  const [form, setForm] = useState({ documento: "", motivo: "" });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const guardar = async () => {
    if (!form.documento.trim() || !form.motivo.trim()) return setError("Indica el documento de anulación y el motivo.");
    setGuardando(true);
    setError("");
    try {
      const res  = await fetchAuth(`/cpe/${comprobante._id}/anulacion-externa`, { method: "PATCH", body: JSON.stringify(form) });
      const data = await res.json();
      if (!data.ok) { setError(data.error || data.mensaje || "No se pudo registrar la anulación."); return; }
      onRegistrada(data);
    } catch {
      setError("Error de conexión");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <h3 className="font-semibold text-gray-800 mb-1">Registrar anulación hecha en SUNAT</h3>
        <p className="text-sm text-gray-500 mb-4">
          Úsalo solo si <span className="font-mono">{comprobante.serie}-{String(comprobante.correlativo).padStart(8, "0")}</span> ya
          figura anulado en SUNAT (consulta de validez de CPE). El comprobante y su factura interna pasarán a ANULADO; no se envía nada a SUNAT.
        </p>
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2 mb-4">{error}</div>
        )}
        <label className="block text-xs font-medium text-gray-500 mb-1">Documento de anulación</label>
        <input name="documento" value={form.documento} onChange={handleChange} maxLength={100}
          placeholder="Ej. NC FC02-00000003 o baja RA-20261103-1" className="w-full input-field w-auto mb-4" />
        <label className="block text-xs font-medium text-gray-500 mb-1">Motivo</label>
        <textarea name="motivo" value={form.motivo} onChange={handleChange} maxLength={500} rows={3}
          className="w-full input-field w-auto mb-5" />
        <div className="flex justify-end gap-3">
          <button onClick={onClose} disabled={guardando}
            className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition">
            Cancelar
          </button>
          <button onClick={guardar} disabled={guardando}
            className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700 transition disabled:opacity-50">
            {guardando ? "Registrando…" : "Registrar anulación"}
          </button>
        </div>
      </div>
    </div>
  );
}

// SmartPSE no permite recuperar por API el XML firmado de un documento ya emitido: cuando la
// emisión se cortó y se resolvió con "Reintentar" en su panel, XML y CDR se bajan de ahí.
function ModalAdjuntarSunat({ comprobante, onClose, onAdjuntado }) {
  const [archivos, setArchivos] = useState({ xml: null, cdr: null });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const numero = `${comprobante.serie}-${String(comprobante.correlativo).padStart(8, "0")}`;

  const handleArchivo = (e) => setArchivos({ ...archivos, [e.target.name]: e.target.files[0] || null });

  const guardar = async () => {
    if (!archivos.xml && !archivos.cdr) return setError("Selecciona el XML firmado, el CDR o ambos.");
    setGuardando(true);
    setError("");
    try {
      const [xmlBase64, cdrBase64] = await Promise.all([leerBase64(archivos.xml), leerBase64(archivos.cdr)]);
      const res  = await fetchAuth(`/cpe/${comprobante._id}/adjuntar-sunat`, {
        method: "POST",
        body: JSON.stringify({ xmlBase64, cdrBase64 }),
      });
      const data = await res.json();
      if (!data.ok) { setError(data.error || data.mensaje || "No se pudieron adjuntar los archivos."); return; }
      onAdjuntado(data);
    } catch {
      setError("Error de conexión");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <h3 className="font-semibold text-gray-800 mb-1">Adjuntar XML/CDR de SmartPSE</h3>
        <p className="text-sm text-gray-500 mb-4">
          Descarga del panel de SmartPSE el XML firmado y el CDR de <span className="font-mono">{numero}</span> y súbelos aquí
          (.xml o .zip). El estado del comprobante se toma del CDR.
        </p>
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2 mb-4">{error}</div>
        )}
        <label className="block text-xs font-medium text-gray-500 mb-1">XML firmado</label>
        <input type="file" name="xml" accept=".xml,.zip" onChange={handleArchivo} className="w-full text-sm mb-4" />
        <label className="block text-xs font-medium text-gray-500 mb-1">CDR (constancia de SUNAT)</label>
        <input type="file" name="cdr" accept=".xml,.zip" onChange={handleArchivo} className="w-full text-sm mb-5" />
        <div className="flex justify-end gap-3">
          <button onClick={onClose} disabled={guardando}
            className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition">
            Cancelar
          </button>
          <button onClick={guardar} disabled={guardando}
            className="bg-gray-900 text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-700 transition disabled:opacity-50">
            {guardando ? "Adjuntando…" : "Adjuntar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ListaComprobantes() {
  const navigate = useNavigate();
  const [comprobantes, setComprobantes] = useState([]);
  const [filtros, setFiltros] = useState(FILTROS_VACIO);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_VACIO);
  const [pagina, setPagina] = useState(1);
  const [paginacion, setPaginacion] = useState({ total: 0, pages: 1 });
  const [seleccionado, setSeleccionado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [cargado, setCargado] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState("");
  const [consultando, setConsultando] = useState(false);
  const [adjuntando, setAdjuntando] = useState(false);
  const [registrandoAnulacion, setRegistrandoAnulacion] = useState(false);
  const puedeAdjuntar = ["admin", "facturacion", "jefatura"].includes(getUsuario()?.rol);

  const cargar = async () => {
    setCargando(true);
    const params = new URLSearchParams();
    Object.entries(filtrosAplicados).forEach(([k, v]) => v && params.set(k, v));
    params.set("page", pagina);
    params.set("limit", 20);
    const res  = await fetchAuth(`/cpe?${params.toString()}`);
    const data = await res.json();
    if (data.ok) { setComprobantes(data.data); setPaginacion(data.pagination); }
    setCargando(false);
  };

  useEffect(() => { cargar().then(() => setCargado(true)); }, [filtrosAplicados, pagina]);

  // La lista pagina en el servidor: el comprobante enlazado puede no estar en la página cargada.
  useAbrirDocumento(cargado, async (id) => {
    const comprobante = comprobantes.find((c) => c._id === id)
      ?? await fetchAuth(`/cpe/${id}`).then((r) => r.json()).then((d) => (d.ok ? d.data : null)).catch(() => null);
    if (comprobante) setSeleccionado(comprobante);
  });

  const handleFiltro = (e) => setFiltros({ ...filtros, [e.target.name]: e.target.value });

  const buscar = () => {
    setFiltrosAplicados(filtros);
    setPagina(1);
  };

  const limpiar = () => {
    setFiltros(FILTROS_VACIO);
    setFiltrosAplicados(FILTROS_VACIO);
    setPagina(1);
  };

  // Las facturas salen con la plantilla nueva (la misma del detalle de
  // factura); boletas y notas siguen con el formato anterior, porque la
  // plantilla es solo de factura. Conformidad y dirección fiscal viven en la
  // Factura interna y en la Empresa, no en el comprobante.
  // Trae de nuevo el comprobante tras consultar/adjuntar: tieneXml/tieneCdr pueden haber cambiado.
  const refrescarSeleccionado = async (id) => {
    const data = await fetchAuth(`/cpe/${id}`).then((r) => r.json()).catch(() => null);
    if (data?.ok) setSeleccionado((prev) => (prev?._id === id ? { ...prev, ...data.data } : prev));
  };

  const descargarPdf = async () => {
    if (!seleccionado.tieneXml) return;
    if (seleccionado.tipoDoc !== "01") return generarComprobantePdf(seleccionado);
    setErrorDescarga("");
    try {
      const [facturas, empresas] = await Promise.all([
        fetchAuth("/facturas").then((r) => (r.ok ? r.json() : [])),
        fetchAuth("/empresas").then((r) => (r.ok ? r.json() : [])),
      ]);
      const numero = `${seleccionado.serie}-${seleccionado.correlativo}`;
      const factura =
        facturas.find((f) => f._id === seleccionado.facturaInterna || f.comprobante === seleccionado._id) ||
        facturas.find((f) => f.numeroFactura === numero && !f.comprobante);
      await generarFacturaPdf({
        factura: factura || {},
        comprobante: seleccionado,
        empresa: empresas.find((e) => e.ruc === seleccionado.receptor?.numDoc),
      });
    } catch {
      setErrorDescarga("No se pudo generar el PDF.");
    }
  };

  const descargar = async (tipo) => {
    setErrorDescarga("");
    const res = await fetchAuth(`/cpe/${seleccionado._id}/${tipo}`);
    if (!res.ok) { setErrorDescarga(`${tipo.toUpperCase()} no disponible para este comprobante.`); return; }
    const blob = await res.blob();
    const url  = URL.createObjectURL(blob);
    // El nombre y la extensión real (.xml o .zip) los decide el backend según el contenido —
    // SmartPSE no siempre envuelve el XML firmado en un ZIP.
    const cd     = res.headers.get("Content-Disposition") || "";
    const nombre = cd.match(/filename="([^"]+)"/)?.[1] || seleccionado.nombreArchivo;
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Reconsulta el resultado en el hub SUNAT — necesario porque un "Reintentar" hecho
  // directamente en el panel del hub (SmartPSE) no le avisa a este ERP; sin este botón
  // el estado guardado acá se queda pegado en RECHAZADO/EN_PROCESO para siempre. Mismo
  // patrón que forzarActualizacion() en ModalDetalleGuia.jsx.
  const consultarEstado = async () => {
    setConsultando(true);
    setErrorDescarga("");
    try {
      const res  = await fetchAuth(`/cpe/${seleccionado._id}/consultar`);
      const data = await res.json();
      if (!data.ok) { setErrorDescarga(data.error || "No se pudo consultar el estado en SUNAT."); return; }
      setSeleccionado((prev) => ({ ...prev, estado: data.estado, sunat: { ...prev.sunat, mensaje: data.mensaje } }));
      if (data.aviso) setErrorDescarga(data.aviso);
      await Promise.all([cargar(), refrescarSeleccionado(seleccionado._id)]);
    } catch {
      setErrorDescarga("Error de conexión al consultar SUNAT.");
    } finally {
      setConsultando(false);
    }
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-5">
        <div>
          <h2 className="text-xl font-semibold text-gray-800">Comprobantes SUNAT</h2>
          <span className="text-sm text-gray-400">{paginacion.total} comprobante{paginacion.total !== 1 ? "s" : ""}</span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/facturacion-electronica/guias")}
            className="text-sm text-blue-600 hover:text-blue-800 underline">
            Ver Guías de Remisión
          </button>
          <button onClick={() => navigate("/facturacion-electronica/emitir")} className="btn-primary">
            + Emitir comprobante
          </button>
        </div>
      </div>

      {/* Filtros */}
      <BarraFiltros
        busqueda={
          <input
            name="q"
            value={filtros.q}
            onChange={handleFiltro}
            onKeyDown={(e) => e.key === "Enter" && buscar()}
            placeholder="RUC, serie-correlativo, receptor o emisión (dd/mm/aaaa)…"
            className={`${SELECT} w-full`}
          />
        }
        acciones={<>
          <button onClick={buscar} className="btn-primary">Buscar</button>
          <button onClick={limpiar} className="text-sm text-gray-400 hover:text-gray-800 transition">Limpiar</button>
        </>}
      >
        <select name="tipoDoc" value={filtros.tipoDoc} onChange={handleFiltro} className={`${SELECT} ${ANCHO_FILTRO}`}>
          <option value="">Todo tipo</option>
          {TIPO_DOC_CPE.map((t) => (
            <option key={t.valor} value={t.valor}>{t.label}</option>
          ))}
        </select>
        <select name="estado" value={filtros.estado} onChange={handleFiltro} className={`${SELECT} ${ANCHO_FILTRO}`}>
          <option value="">Todo estado</option>
          {ESTADO_COMPROBANTE.map((e) => (
            <option key={e.valor} value={e.valor}>{e.label}</option>
          ))}
        </select>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-gray-400">Emisión</span>
          <input type="date" name="desde" value={filtros.desde} onChange={handleFiltro} className={`${SELECT} ${ANCHO_FECHA}`} title="Emisión desde" />
          <span className="text-gray-400 text-xs">a</span>
          <input type="date" name="hasta" value={filtros.hasta} onChange={handleFiltro} className={`${SELECT} ${ANCHO_FECHA}`} title="Emisión hasta" />
        </div>
      </BarraFiltros>

      {/* Tabla */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <TablaScroll className="overflow-x-auto" fija>
        <table className="erp-table w-full text-sm min-w-[700px]">
          <thead className="bg-gray-50 text-xs uppercase tracking-wide border-b-2 border-gray-100">
            <tr>
              <th className="px-4 py-3 text-left">Serie-Correlativo</th>
              <th className="px-4 py-3 text-center">Tipo</th>
              <th className="px-4 py-3 text-left">Receptor</th>
              <th className="px-4 py-3 text-right">Total S/</th>
              <th className="px-4 py-3 text-right">Total US$</th>
              <th className="px-4 py-3 text-center">Emisión</th>
              <th className="px-4 py-3 text-center">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {cargando ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">Cargando…</td></tr>
            ) : comprobantes.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">Sin comprobantes para los filtros aplicados</td></tr>
            ) : (
              comprobantes.map((c) => (
                <tr key={c._id} className="hover:bg-gray-50 cursor-pointer transition-colors" onClick={() => setSeleccionado(c)}>
                  <td className="px-4 py-3 font-mono text-xs">{c.serie}-{String(c.correlativo).padStart(4, "0")}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TIPO_DOC_CLASE[c.tipoDoc] ?? "bg-gray-100 text-gray-700"}`}>
                      {tipoDocTexto(c.tipoDoc)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-800">{c.receptor?.nombre || "—"}</td>
                  <td className="px-4 py-3 text-right font-medium">
                    {c.totales?.moneda !== "USD" ? (c.totales?.totalPagar?.toFixed(2) ?? "—") : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-blue-700">
                    {c.totales?.moneda === "USD" ? (c.totales?.totalPagar?.toFixed(2) ?? "—") : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-500">{formatearFecha(c.fechaEmision)}</td>
                  <td className="px-4 py-3 text-center">
                    <ChipEstado c={c} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </TablaScroll>
        {paginacion.pages > 1 && (
          <div className="flex justify-between items-center px-4 py-3 border-t border-gray-100 text-sm">
            <button
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              disabled={pagina <= 1}
              className="text-gray-500 hover:text-gray-800 disabled:opacity-30 disabled:cursor-not-allowed transition"
            >
              ← Anterior
            </button>
            <span className="text-gray-400">Página {pagina} de {paginacion.pages}</span>
            <button
              onClick={() => setPagina((p) => Math.min(paginacion.pages, p + 1))}
              disabled={pagina >= paginacion.pages}
              className="text-gray-500 hover:text-gray-800 disabled:opacity-30 disabled:cursor-not-allowed transition"
            >
              Siguiente →
            </button>
          </div>
        )}
      </div>

      {seleccionado && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-6xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-semibold text-gray-800">
                  {tipoDocTexto(seleccionado.tipoDoc)} {seleccionado.serie}-{String(seleccionado.correlativo).padStart(4, "0")}
                  <span className={`ml-2 align-middle px-2 py-0.5 rounded-full text-xs font-medium ${seleccionado.totales?.moneda === "USD" ? "bg-blue-50 text-blue-700 border border-blue-200" : "bg-gray-100 text-gray-700 border border-gray-200"}`}>
                    {nombreMoneda(seleccionado.totales?.moneda)}
                  </span>
                </h3>
                <span className="font-mono text-xs text-gray-400">{seleccionado.nombreArchivo}</span>
              </div>
              <ChipEstado c={seleccionado} />
            </div>

            {(seleccionado.estado === "RECHAZADO" || seleccionado.estado === "ERROR") && seleccionado.sunat?.mensaje && (
              seleccionado.estado === "ERROR" || /^\[HTTP\]/i.test(seleccionado.sunat.mensaje) ? (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-lg px-4 py-3 mb-4">
                  <p className="font-medium">{seleccionado.sunat.mensaje} — SUNAT no respondió; no es un rechazo.</p>
                  <p className="mt-1">
                    No emitas otra factura por lo mismo. Revisa este número en el panel de SmartPSE: si aparece con
                    “Reintentar”, reinténtalo ahí y luego usa “Adjuntar XML/CDR” con los archivos que descargues.
                    También puedes probar “Consultar estado en SUNAT”.
                  </p>
                </div>
              ) : (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3 mb-4 whitespace-pre-wrap">
                  {seleccionado.sunat.mensaje}
                </div>
              )
            )}
            {seleccionado.estado === "ANULADO" && (
              <div className="bg-gray-50 border border-gray-200 text-gray-700 text-sm rounded-lg px-4 py-3 mb-4">
                {noEnviado(seleccionado) ? (
                  <>
                    <strong>No enviado a SUNAT.</strong> {seleccionado.sunat.mensaje.replace(/^No enviado:?\s*/i, "")}
                    <span className="block text-xs text-gray-400 mt-1">
                      El correlativo se consumió pero el comprobante nunca se envió: no existe en SUNAT ni reserva partidas.
                    </span>
                  </>
                ) : seleccionado.anulacionExterna?.documento ? (
                  <>
                    Anulado en SUNAT con <strong>{seleccionado.anulacionExterna.documento}</strong>: {seleccionado.anulacionExterna.motivo}
                    <span className="block text-xs text-gray-400 mt-1">
                      Registrado por {seleccionado.anulacionExterna.usuario} el {formatearFecha(seleccionado.anulacionExterna.fecha)}
                    </span>
                  </>
                ) : (
                  "Anulado por una Nota de Crédito emitida desde el ERP."
                )}
              </div>
            )}
            {errorDescarga && (
              <div className="bg-amber-50 border border-amber-200 text-amber-700 text-sm rounded-lg px-4 py-2 mb-4">
                {errorDescarga}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-gray-400 mb-1">Emisor</p>
                <p className="text-sm text-gray-800">{seleccionado.emisor?.nombre}</p>
                <p className="text-xs text-gray-400">{seleccionado.emisor?.numDoc}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-400 mb-1">Receptor</p>
                <p className="text-sm text-gray-800">{seleccionado.receptor?.nombre}</p>
                <p className="text-xs text-gray-400">{seleccionado.receptor?.numDoc}</p>
              </div>
            </div>

            {(seleccionado.tipoDoc === "07" || seleccionado.tipoDoc === "08") && seleccionado.referencia && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-4">
                <p className="text-xs font-medium text-amber-700 mb-1">Documento afectado</p>
                <p className="text-sm text-gray-800">{seleccionado.referencia.docId}</p>
                <p className="text-xs text-gray-400 mt-1">
                  Motivo {seleccionado.referencia.motivoCodigo}: {seleccionado.referencia.motivoDesc}
                </p>
              </div>
            )}

            <table className="erp-table w-full text-sm mb-4">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide border-b-2 border-gray-100">
                <tr>
                  <th className="px-3 py-2 text-left">Descripción</th>
                  <th className="px-3 py-2 text-right">Cant.</th>
                  <th className="px-3 py-2 text-right">P. Unit. ({simboloMoneda(seleccionado.totales?.moneda)})</th>
                  <th className="px-3 py-2 text-right">Total ({simboloMoneda(seleccionado.totales?.moneda)})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {seleccionado.items?.map((it, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">{it.descripcion}</td>
                    <td className="px-3 py-2 text-right">{it.cantidad} {it.unidad}</td>
                    <td className="px-3 py-2 text-right">{Number(it.precioUnitario).toFixed(2)}</td>
                    <td className="px-3 py-2 text-right font-medium">{Number(it.total).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-gray-100 bg-gray-50">
                <tr>
                  <td colSpan={3} className="px-3 py-2 text-right text-xs text-gray-500">Base imponible</td>
                  <td className="px-3 py-2 text-right font-medium">{simboloMoneda(seleccionado.totales?.moneda)} {seleccionado.totales?.baseImponible?.toFixed(2)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-3 py-2 text-right text-xs text-gray-500">IGV</td>
                  <td className="px-3 py-2 text-right font-medium">{simboloMoneda(seleccionado.totales?.moneda)} {seleccionado.totales?.totalIGV?.toFixed(2)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-3 py-2 text-right text-sm font-semibold text-gray-800">Total</td>
                  <td className="px-3 py-2 text-right font-bold text-gray-800">{simboloMoneda(seleccionado.totales?.moneda)} {seleccionado.totales?.totalPagar?.toFixed(2)}</td>
                </tr>
              </tfoot>
            </table>

            {seleccionado.detraccion?.aplica && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-4">
                <p className="text-xs font-medium text-amber-700 mb-1">Detracción</p>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-800">
                  <span>Bien/servicio: {seleccionado.detraccion.codigoBien}</span>
                  <span>Porcentaje: {seleccionado.detraccion.porcentaje}%</span>
                  <span className="font-semibold">Monto detracción: S/ {Number(seleccionado.detraccion.montoSoles ?? seleccionado.detraccion.montoNeto).toFixed(2)}</span>
                  {seleccionado.detraccion.tipoCambio && (
                    <span>{simboloMoneda(seleccionado.totales?.moneda)} {Number(seleccionado.detraccion.montoNeto).toFixed(2)} × TC {seleccionado.detraccion.tipoCambio}</span>
                  )}
                </div>
              </div>
            )}

            {seleccionado.retencion?.aplica && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-4">
                <p className="text-xs font-medium text-amber-700 mb-1">Retención del IGV</p>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-800">
                  <span>Porcentaje: {seleccionado.retencion.porcentaje}%</span>
                  <span className="font-semibold">Monto retención: {simboloMoneda(seleccionado.totales?.moneda)} {Number(seleccionado.retencion.monto).toFixed(2)}</span>
                  <span>Neto a cobrar: {simboloMoneda(seleccionado.totales?.moneda)} {(Number(seleccionado.totales?.totalPagar) - Number(seleccionado.retencion.monto)).toFixed(2)}</span>
                </div>
              </div>
            )}

            {seleccionado.formaPago === "Credito" && !!seleccionado.cuotas?.length && (
              <table className="erp-table w-full text-sm mb-4">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide border-b-2 border-gray-100">
                  <tr>
                    <th className="px-3 py-2 text-left">Cuota</th>
                    <th className="px-3 py-2 text-right">Total a pagar</th>
                    <th className="px-3 py-2 text-right">Vencimiento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {seleccionado.cuotas.map((c, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">Cuota {String(c.numero ?? idx + 1).padStart(3, "0")}</td>
                      <td className="px-3 py-2 text-right font-medium">{simboloMoneda(seleccionado.totales?.moneda)} {Number(c.monto).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right text-gray-500">{formatearFecha(c.fechaVencimiento)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="flex flex-wrap justify-end gap-3 pt-2 [&>button]:whitespace-nowrap">
              {(seleccionado.estado === "RECHAZADO" || seleccionado.estado === "ERROR" || seleccionado.estado === "EN_PROCESO") && (
                <button
                  onClick={consultarEstado}
                  disabled={consultando}
                  className="border border-blue-300 text-blue-700 px-4 py-2 rounded-lg text-sm hover:bg-blue-50 transition disabled:opacity-50"
                >
                  {consultando ? "Consultando…" : "Consultar estado en SUNAT"}
                </button>
              )}
              {seleccionado.estado === "ACEPTADO" && (seleccionado.tipoDoc === "01" || seleccionado.tipoDoc === "03") && (
                <button
                  onClick={() => navigate("/facturacion-electronica/emitir", { state: { comprobante: seleccionado } })}
                  className="border border-amber-300 text-amber-700 px-4 py-2 rounded-lg text-sm hover:bg-amber-50 transition"
                >
                  Emitir Nota de Crédito/Débito
                </button>
              )}
              {puedeAdjuntar && (seleccionado.tipoDoc === "01" || seleccionado.tipoDoc === "03") && seleccionado.estado === "ACEPTADO" && (
                <button onClick={() => setRegistrandoAnulacion(true)} className="border border-red-300 text-red-700 px-4 py-2 rounded-lg text-sm hover:bg-red-50 transition">
                  Registrar anulación en SUNAT
                </button>
              )}
              {puedeAdjuntar && (seleccionado.tipoDoc === "01" || seleccionado.tipoDoc === "03") && seleccionado.estado !== "ANULADO" && (
                <button onClick={() => setAdjuntando(true)} className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition">
                  Adjuntar XML/CDR
                </button>
              )}
              <button onClick={() => descargar("cdr")} disabled={!seleccionado.tieneCdr}
                title={seleccionado.tieneCdr ? undefined : "Este comprobante no tiene CDR guardado"}
                className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition disabled:opacity-40 disabled:cursor-not-allowed">
                Descargar CDR
              </button>
              <button onClick={() => descargar("xml")} disabled={!seleccionado.tieneXml}
                title={seleccionado.tieneXml ? undefined : "Este comprobante no tiene XML firmado guardado"}
                className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition disabled:opacity-40 disabled:cursor-not-allowed">
                Descargar XML
              </button>
              <button onClick={descargarPdf} disabled={!seleccionado.tieneXml}
                title={seleccionado.tieneXml ? undefined : "Sin XML firmado no hay PDF: súbelo con “Adjuntar XML/CDR” (descárgalo del panel del PSE)"}
                className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg text-sm hover:bg-gray-50 transition disabled:opacity-40 disabled:cursor-not-allowed">
                Descargar PDF
              </button>
              <button onClick={() => { setSeleccionado(null); setErrorDescarga(""); }} className="bg-gray-900 text-white px-4 py-2 rounded-lg text-sm hover:bg-gray-700 transition">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {seleccionado && registrandoAnulacion && (
        <ModalAnulacionExterna
          comprobante={seleccionado}
          onClose={() => setRegistrandoAnulacion(false)}
          onRegistrada={(data) => {
            setSeleccionado((prev) => ({ ...prev, estado: data.estado, anulacionExterna: data.anulacionExterna }));
            setErrorDescarga(data.aviso || "");
            setRegistrandoAnulacion(false);
            cargar();
          }}
        />
      )}

      {seleccionado && adjuntando && (
        <ModalAdjuntarSunat
          comprobante={seleccionado}
          onClose={() => setAdjuntando(false)}
          onAdjuntado={(data) => {
            setSeleccionado((prev) => ({ ...prev, estado: data.estado, sunat: data.sunat, facturaInterna: data.facturaInterna }));
            setErrorDescarga("");
            setAdjuntando(false);
            cargar();
            refrescarSeleccionado(seleccionado._id);
          }}
        />
      )}
    </div>
  );
}
