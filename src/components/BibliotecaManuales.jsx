import { useState, useEffect, useCallback, useId } from "react";
import { fetchAuth, uploadAuth, mensajeError } from "../utils/fetchAuth";
import { formatearFecha } from "../utils/fecha";
import TablaScroll from "./TablaScroll";
import ConfirmacionAccion from "./ConfirmacionAccion";
import {
  TIPOS_DOCUMENTO, etiquetaEstado, filtrarBiblioteca, firmaProceso, sugerenciasEquipo, tituloSugerido, validarArchivoPdf,
} from "../utils/manuales";

const SONDEO_MS = 5_000;
const SONDEO_LENTO_MS = 60_000;
const SIN_CAMBIO_MS = 10 * 60_000;
const SIN_CONEXION = "No pude conectarme con el servidor. Revisa tu conexión e intenta de nuevo.";
const FOCO = "outline-none focus-visible:ring-2 focus-visible:ring-blue-500";
const ETIQUETA_TIPO = Object.fromEntries(TIPOS_DOCUMENTO.map((t) => [t.valor, t.etiqueta]));
const IDIOMAS = [
  { valor: "es", etiqueta: "Español", corto: "ES" },
  { valor: "en", etiqueta: "Inglés", corto: "EN" },
  { valor: "otro", etiqueta: "Otro", corto: "Otro" },
];
const IDIOMA_CORTO = Object.fromEntries(IDIOMAS.map((i) => [i.valor, i.corto]));

const fmtFecha = (d) => (d ? formatearFecha(d, { day: "2-digit", month: "2-digit", year: "numeric" }) : "—");

const claseEstado = (m) => {
  if (m.estado === "error") return "bg-red-50 text-red-700 border-red-200";
  if (m.estado === "procesando" || m.progreso) return "bg-sky-50 text-sky-800 border-sky-200";
  return "bg-emerald-50 text-emerald-800 border-emerald-200";
};

// El 409 trae el documento que ya está, para que el técnico sepa con qué título buscarlo. El de "biblioteca llena" no
// trae documento: queda solo el mensaje.
async function mensajeConflicto(res) {
  const datos = await res.json().catch(() => ({}));
  const mensaje = datos.mensaje || "Ese documento ya está en la biblioteca.";
  const titulo = typeof datos.manual?.titulo === "string" ? datos.manual.titulo : "";
  return titulo ? `${mensaje} Está como «${titulo}».` : mensaje;
}

function ModalDocumento({ manual, manuales, onCerrar, onGuardado }) {
  const esEdicion = Boolean(manual);
  const ids = useId();
  const [form, setForm] = useState({
    archivo: null,
    titulo: manual?.titulo ?? "",
    tipoDocumento: manual?.tipoDocumento ?? "manual",
    marca: manual?.marca ?? "",
    modelo: manual?.modelo ?? "",
    idioma: manual?.idioma ?? "",
    tituloTocado: esEdicion,
    enviando: false,
    error: "",
  });
  const { marcas, modelos } = sugerenciasEquipo(manuales, form.marca);
  const sinEquipo = !form.marca.trim() && !form.modelo.trim();

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    let valor = files ? files[0] ?? null : value;
    let error = "";
    if (name === "archivo" && valor) {
      error = validarArchivoPdf(valor) ?? "";
      if (error) {
        valor = null;
        e.target.value = "";
      }
    }
    setForm((f) => {
      const s = { ...f, [name]: valor, error };
      // Mientras el técnico no escriba su propio título, se propone uno a partir del archivo, la marca y el modelo.
      if (name === "titulo") s.tituloTocado = valor.trim() !== "";
      else if (!esEdicion && !s.tituloTocado) {
        s.titulo = tituloSugerido({ nombreArchivo: s.archivo?.name, marca: s.marca, modelo: s.modelo, tipoDocumento: s.tipoDocumento });
      }
      return s;
    });
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (form.enviando) return;
    const titulo = form.titulo.trim();
    if (!esEdicion && !form.archivo) return setForm((f) => ({ ...f, error: "Elige un archivo PDF." }));
    if (esEdicion && !titulo) return setForm((f) => ({ ...f, error: "Escribe un título para el documento." }));
    setForm((f) => ({ ...f, enviando: true, error: "" }));
    let error;
    try {
      let res;
      if (esEdicion) {
        const cuerpo = { titulo, tipoDocumento: form.tipoDocumento, marca: form.marca.trim(), modelo: form.modelo.trim() };
        if (form.idioma) cuerpo.idioma = form.idioma;
        res = await fetchAuth(`/ia/manuales/${manual._id}`, { method: "PUT", body: JSON.stringify(cuerpo) });
      } else {
        const datos = new FormData();
        datos.append("archivo", form.archivo);
        if (titulo) datos.append("titulo", titulo);
        datos.append("tipoDocumento", form.tipoDocumento);
        datos.append("marca", form.marca.trim());
        datos.append("modelo", form.modelo.trim());
        res = await uploadAuth("/ia/manuales", datos);
      }
      if (res.ok) return onGuardado();
      error = res.status === 409 && !esEdicion
        ? await mensajeConflicto(res)
        : await mensajeError(res, esEdicion ? "No se pudieron guardar los cambios." : "No se pudo subir el documento.");
    } catch {
      error = SIN_CONEXION;
    }
    setForm((f) => ({ ...f, enviando: false, error }));
  };

  // En el documento y no en el modal: Escape cierra aunque el foco haya quedado fuera (p. ej. tras el diálogo de archivos).
  useEffect(() => {
    const alTeclear = (e) => { if (e.key === "Escape" && !form.enviando) onCerrar(); };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [form.enviando, onCerrar]);

  const cerrar = () => { if (!form.enviando) onCerrar(); };
  const textoBoton = esEdicion
    ? (form.enviando ? "Guardando…" : "Guardar cambios")
    : (form.enviando ? "Subiendo…" : "Subir");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form role="dialog" aria-modal="true" aria-labelledby={`${ids}-titulo-modal`} onSubmit={guardar} noValidate
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 id={`${ids}-titulo-modal`} className="font-semibold text-gray-800">
            {esEdicion ? "Editar documento" : "Subir PDF"}
          </h3>
          <button type="button" onClick={cerrar} disabled={form.enviando} aria-label="Cerrar"
            className={`text-gray-400 hover:text-gray-700 text-xl leading-none rounded disabled:opacity-50 ${FOCO}`}>✕</button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          {esEdicion ? (
            <p className="text-xs text-gray-500 break-words">Archivo: {manual.nombreOriginal}</p>
          ) : (
            <div>
              <label htmlFor={`${ids}-archivo`} className="label">Archivo PDF (máximo 50 MB)</label>
              <input id={`${ids}-archivo`} type="file" name="archivo" accept="application/pdf,.pdf" onChange={handleChange}
                disabled={form.enviando} autoFocus
                className="block w-full text-sm text-gray-700 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200" />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor={`${ids}-marca`} className="label">Marca</label>
              <input id={`${ids}-marca`} name="marca" value={form.marca} onChange={handleChange} maxLength={100}
                list={`${ids}-marcas`} autoComplete="off" placeholder="Ej.: Siemens" disabled={form.enviando}
                className="input-field" />
              <datalist id={`${ids}-marcas`}>
                {marcas.map((m) => <option key={m} value={m} />)}
              </datalist>
            </div>
            <div className="min-w-0">
              <label htmlFor={`${ids}-modelo`} className="label">Modelo</label>
              <input id={`${ids}-modelo`} name="modelo" value={form.modelo} onChange={handleChange} maxLength={100}
                list={`${ids}-modelos`} autoComplete="off" placeholder="Ej.: MICROMASTER 420" disabled={form.enviando}
                className="input-field" />
              <datalist id={`${ids}-modelos`}>
                {modelos.map((m) => <option key={m} value={m} />)}
              </datalist>
            </div>
          </div>
          {sinEquipo && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              Sin marca ni modelo, el documento será más difícil de encontrar.
            </p>
          )}

          <div className={`grid grid-cols-1 gap-3 ${esEdicion ? "sm:grid-cols-2" : ""}`}>
            <div className="min-w-0">
              <label htmlFor={`${ids}-tipo`} className="label">Tipo de documento</label>
              <select id={`${ids}-tipo`} name="tipoDocumento" value={form.tipoDocumento} onChange={handleChange}
                disabled={form.enviando} className="input-field">
                {TIPOS_DOCUMENTO.map((t) => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
              </select>
            </div>
            {esEdicion && (
              <div className="min-w-0">
                <label htmlFor={`${ids}-idioma`} className="label">Idioma</label>
                <select id={`${ids}-idioma`} name="idioma" value={form.idioma} onChange={handleChange}
                  disabled={form.enviando} className="input-field">
                  {!manual.idioma && <option value="">Sin detectar</option>}
                  {IDIOMAS.map((i) => <option key={i.valor} value={i.valor}>{i.etiqueta}</option>)}
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor={`${ids}-titulo`} className="label">Título</label>
            <input id={`${ids}-titulo`} name="titulo" value={form.titulo} onChange={handleChange} maxLength={200}
              autoFocus={esEdicion} disabled={form.enviando} aria-describedby={`${ids}-ayuda-titulo`}
              className="input-field" />
            <p id={`${ids}-ayuda-titulo`} className="mt-1 text-[11px] text-gray-400">
              Un título claro (equipo y tipo de documento) ayuda a encontrarlo.
            </p>
          </div>

          {form.error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 break-words">
              {form.error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
          <button type="button" onClick={cerrar} disabled={form.enviando}
            className={`text-sm border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition disabled:opacity-50 ${FOCO}`}>
            Cancelar
          </button>
          <button type="submit" disabled={form.enviando || (!esEdicion && !form.archivo)} className={`btn-primary ${FOCO}`}>
            {textoBoton}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function BibliotecaManuales({ manuales, cargando, error, recargar }) {
  const [vista, setVista] = useState({ busqueda: "", modal: null, borrar: null });
  const ids = useId();
  const firma = firmaProceso(manuales);

  // Cada avance de un documento en proceso reinicia la cuenta. Un revectorizado que falló deja el documento en
  // «Actualizando» hasta el próximo arranque del servidor: tras 10 minutos sin cambios se consulta cada minuto.
  useEffect(() => {
    if (!firma) return;
    let intervalo = setInterval(recargar, SONDEO_MS);
    const espaciar = setTimeout(() => {
      clearInterval(intervalo);
      intervalo = setInterval(recargar, SONDEO_LENTO_MS);
    }, SIN_CAMBIO_MS);
    return () => {
      clearInterval(intervalo);
      clearTimeout(espaciar);
    };
  }, [firma, recargar]);

  const visibles = filtrarBiblioteca(manuales, vista.busqueda);

  const cerrarModal = useCallback(() => setVista((v) => ({ ...v, modal: null })), []);

  const alGuardar = () => {
    cerrarModal();
    recargar();
  };

  const eliminar = async () => {
    const { manual } = vista.borrar;
    setVista((v) => ({ ...v, borrar: { ...v.borrar, procesando: true, error: "" } }));
    let fallo = "";
    try {
      const res = await fetchAuth(`/ia/manuales/${manual._id}`, { method: "DELETE" });
      // 404: otro usuario ya lo eliminó; basta con recargar la lista.
      if (!res.ok && res.status !== 404) fallo = await mensajeError(res, "No se pudo eliminar el documento.");
    } catch {
      fallo = SIN_CONEXION;
    }
    if (fallo) return setVista((v) => ({ ...v, borrar: { ...v.borrar, procesando: false, error: fallo } }));
    setVista((v) => ({ ...v, borrar: null }));
    recargar();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex-1 min-w-[14rem] max-w-md">
          <label htmlFor={`${ids}-buscar`} className="sr-only">Buscar en la biblioteca</label>
          <input id={`${ids}-buscar`} type="search" value={vista.busqueda} autoComplete="off"
            onChange={(e) => setVista((v) => ({ ...v, busqueda: e.target.value }))}
            placeholder="Buscar por título, marca, modelo o archivo" className="input-field" />
        </div>
        <button type="button" onClick={() => setVista((v) => ({ ...v, modal: { manual: null } }))}
          className={`btn-primary ${FOCO}`}>
          Subir PDF
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <TablaScroll className="overflow-x-auto" fija>
          <table className="w-full text-sm min-w-[960px]">
            <thead className="bg-gray-500 text-white text-xs uppercase">
              <tr>
                <th className="px-4 py-3 text-left">Título</th>
                <th className="px-4 py-3 text-left">Marca</th>
                <th className="px-4 py-3 text-left">Modelo</th>
                <th className="px-4 py-3 text-left">Tipo</th>
                <th className="px-4 py-3 text-center">Idioma</th>
                <th className="px-4 py-3 text-right">Páginas</th>
                <th className="px-4 py-3 text-left">Estado</th>
                <th className="px-4 py-3 text-left">Subido por</th>
                <th className="px-4 py-3 text-left">Fecha</th>
                <th className="px-4 py-3"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {cargando ? (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-400">Cargando…</td></tr>
              ) : visibles.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-gray-400">
                    {manuales.length === 0
                      ? "La biblioteca está vacía. Sube el primer manual con «Subir PDF»."
                      : "Ningún documento coincide con la búsqueda."}
                  </td>
                </tr>
              ) : visibles.map((m) => (
                <tr key={m._id} className="align-top hover:bg-gray-50">
                  <td className="px-4 py-3 max-w-[18rem]">
                    <p className="font-medium text-gray-800 break-words">{m.titulo}</p>
                    <p className="text-xs text-gray-400 break-all">{m.nombreOriginal}</p>
                  </td>
                  <td className="px-4 py-3 min-w-[8rem] text-gray-700 break-words">{m.marca || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3 min-w-[8rem] text-gray-700 break-words">{m.modelo || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{ETIQUETA_TIPO[m.tipoDocumento] ?? m.tipoDocumento}</td>
                  <td className="px-4 py-3 text-center text-gray-700">{IDIOMA_CORTO[m.idioma] ?? <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3 text-right text-gray-700 tabular-nums">{m.paginas || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3 max-w-[16rem]">
                    <span className={`inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full border text-xs font-medium ${claseEstado(m)}`}>
                      {etiquetaEstado(m)}
                    </span>
                    {m.estado === "listo" && m.progreso && (
                      <p className="mt-1 text-xs text-gray-500">Ya se puede consultar.</p>
                    )}
                    {m.estado === "error" && m.errorDetalle && (
                      <p className="mt-1 text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1 break-words">{m.errorDetalle}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-700 break-words">{m.subidoPor || <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{fmtFecha(m.createdAt)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                    <button type="button" onClick={() => setVista((v) => ({ ...v, modal: { manual: m } }))}
                      aria-label={`Editar ${m.titulo}`}
                      className={`text-xs font-medium text-blue-700 hover:underline enlace-asistente rounded ${FOCO}`}>
                      Editar
                    </button>
                    {m.puedeEliminar && (
                      <button type="button" onClick={() => setVista((v) => ({ ...v, borrar: { manual: m, procesando: false, error: "" } }))}
                        aria-label={`Eliminar ${m.titulo}`}
                        className={`text-xs font-medium text-red-600 hover:underline rounded ${FOCO}`}>
                        Eliminar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaScroll>
      </div>
      {!cargando && manuales.length > 0 && (
        <p className="text-xs text-gray-400">
          {visibles.length === manuales.length
            ? `${manuales.length} documento${manuales.length === 1 ? "" : "s"}`
            : `${visibles.length} de ${manuales.length} documentos`}
        </p>
      )}

      {vista.modal && (
        <ModalDocumento key={vista.modal.manual?._id ?? "nuevo"} manual={vista.modal.manual} manuales={manuales}
          onCerrar={cerrarModal} onGuardado={alGuardar} />
      )}
      {vista.borrar && (
        <ConfirmacionAccion
          mensaje={`¿Eliminar «${vista.borrar.manual.titulo}»? Se borran el PDF y su contenido de la búsqueda; no se puede deshacer.`}
          textoConfirmar="Eliminar" procesando={vista.borrar.procesando} error={vista.borrar.error}
          onCancelar={() => setVista((v) => ({ ...v, borrar: null }))} onConfirmar={eliminar} />
      )}
    </div>
  );
}
