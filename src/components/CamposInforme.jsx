import { useState, useEffect } from "react";
import { uploadAuth } from "../utils/fetchAuth";
import { claveChecklist } from "../utils/informesTecnicos";
import { comprimirFoto } from "../utils/comprimirFoto";
import ImagenProtegida from "./ImagenProtegida";
import TablaScroll from "./TablaScroll";
import BloquesInforme from "./BloquesInforme";

const INP = "border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-300 w-full transition";

function Seccion({ titulo, children }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">{titulo}</h3>
      {children}
    </div>
  );
}

function SeccionCampos({ seccion, campos, onCampo }) {
  return (
    <Seccion titulo={seccion.titulo}>
      <div className="grid grid-cols-2 gap-4">
        {seccion.campos.map((c) => (
          <div key={c.clave}>
            <label className="text-xs text-gray-500 block mb-1">{c.label}</label>
            <input value={campos[c.clave] ?? ""} onChange={(e) => onCampo(c.clave, e.target.value)} placeholder={c.placeholder} className={INP} />
          </div>
        ))}
      </div>
    </Seccion>
  );
}

function SeccionChecklist({ seccion, campos, onCampo }) {
  const claveHechoPor = `${claveChecklist(seccion.titulo)}__hechoPor`;
  const claveFecha = `${claveChecklist(seccion.titulo)}__fecha`;
  return (
    <Seccion titulo={seccion.titulo}>
      {seccion.hechoPor && (
        <div className="grid grid-cols-2 gap-4 pb-2 mb-2 border-b border-gray-100">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Hecho por</label>
            <input value={campos[claveHechoPor] ?? ""} onChange={(e) => onCampo(claveHechoPor, e.target.value)} className={INP} />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Fecha</label>
            <input type="date" value={campos[claveFecha] ?? ""} onChange={(e) => onCampo(claveFecha, e.target.value)} className={INP} />
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        {seccion.items.map((it) => (
          <div key={it.clave} className="flex items-center gap-2">
            <label className="text-xs text-gray-500 w-1/2 shrink-0">{it.label}</label>
            {seccion.opciones ? (
              <select value={campos[it.clave] ?? ""} onChange={(e) => onCampo(it.clave, e.target.value)}
                className={`${INP} py-1.5 font-medium ${
                  campos[it.clave] === "OK" ? "text-green-600" : campos[it.clave] === "NOK" ? "text-red-600" : "text-gray-500"
                }`}>
                <option value="">—</option>
                {seccion.opciones.map((op) => <option key={op} value={op}>{op}</option>)}
              </select>
            ) : (
              <input value={campos[it.clave] ?? ""} onChange={(e) => onCampo(it.clave, e.target.value)}
                className={`${INP} py-1.5`} />
            )}
          </div>
        ))}
      </div>
    </Seccion>
  );
}

function SeccionBullets({ seccion, campos, onCampos }) {
  const lineas = campos[seccion.clave] || [];
  const set = (nuevas) => onCampos(seccion.clave, nuevas);
  return (
    <Seccion titulo={seccion.titulo}>
      <div className="space-y-2">
        {lineas.map((linea, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="text-gray-300 shrink-0">{seccion.simbolo || "▫"}</span>
            <input value={linea} onChange={(e) => set(lineas.map((l, j) => (j === i ? e.target.value : l)))}
              className={INP} />
            <button type="button" onClick={() => set(lineas.filter((_, j) => j !== i))}
              className="text-red-300 hover:text-red-500 shrink-0">✕</button>
          </div>
        ))}
        <button type="button" onClick={() => set([...lineas, ""])}
          className="text-xs text-gray-400 hover:text-amber-600 transition">+ agregar línea</button>
      </div>
    </Seccion>
  );
}

// Lista dinámica de filas con 2 campos cada una (ej. Cantidad/Descripción)
// — mismo patrón "+ agregar" de SeccionBullets, pero cada línea guarda un
// objeto en vez de un string.
function SeccionFilas({ seccion, campos, onCampos, itemsRequerimientos }) {
  const filas = campos[seccion.clave] || [];
  const set = (nuevas) => onCampos(seccion.clave, nuevas);
  const [colUno, colDos] = seccion.columnas;
  const actualizar = (i, clave, valor) => set(filas.map((f, j) => (j === i ? { ...f, [clave]: valor } : f)));
  // "Traer de requerimientos" — solo en Piezas a reemplazar (pedido
  // explícito del usuario): agrega de una sola vez todos los ítems
  // "atendidos" de los requerimientos de esta OT/sub-OT que todavía no
  // estén en la tabla (comparados por cantidad+descripción exactos, para
  // no duplicar si se hace clic más de una vez).
  const traerDeRequerimientos = () => {
    const existentes = new Set(filas.map((f) => `${f[colUno.clave]}__${f[colDos.clave]}`));
    const nuevas = (itemsRequerimientos || [])
      .filter((it) => !existentes.has(`${it.cantidad}__${it.descripcion}`))
      .map((it) => ({ [colUno.clave]: it.cantidad, [colDos.clave]: it.descripcion }));
    if (nuevas.length) set([...filas, ...nuevas]);
  };
  return (
    <Seccion titulo={seccion.titulo}>
      <div className="space-y-2">
        {filas.map((f, i) => (
          <div key={i} className="flex items-center gap-2">
            <input value={f[colUno.clave] ?? ""} onChange={(e) => actualizar(i, colUno.clave, e.target.value)}
              placeholder={colUno.label} className={`${INP} !w-24 shrink-0`} />
            <input value={f[colDos.clave] ?? ""} onChange={(e) => actualizar(i, colDos.clave, e.target.value)}
              placeholder={colDos.label} className={`${INP} flex-1 min-w-0`} />
            <button type="button" onClick={() => set(filas.filter((_, j) => j !== i))}
              className="text-red-300 hover:text-red-500 shrink-0">✕</button>
          </div>
        ))}
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => set([...filas, { [colUno.clave]: "", [colDos.clave]: "" }])}
            className="text-xs text-gray-400 hover:text-amber-600 transition">+ agregar fila</button>
          {seccion.clave === "piezasAReemplazar" && itemsRequerimientos?.length > 0 && (
            <button type="button" onClick={traerDeRequerimientos}
              className="text-xs text-amber-600 hover:text-amber-700 font-medium transition">↓ Traer de requerimientos</button>
          )}
        </div>
      </div>
    </Seccion>
  );
}

function SeccionTabla({ seccion, campos, onCampo, onCampos }) {
  const valores = campos[seccion.clave] || {};
  const set = (filaClave, columnaClave, valor) =>
    onCampos(seccion.clave, { ...valores, [`${filaClave}__${columnaClave}`]: valor });
  const claveHechoPor = `${claveChecklist(seccion.titulo)}__hechoPor`;
  const claveFecha = `${claveChecklist(seccion.titulo)}__fecha`;
  return (
    <Seccion titulo={seccion.titulo}>
      {seccion.hechoPor && (
        <div className="grid grid-cols-2 gap-4 pb-2 mb-2 border-b border-gray-100">
          <div>
            <label className="text-xs text-gray-500 block mb-1">Hecho por</label>
            <input value={campos[claveHechoPor] ?? ""} onChange={(e) => onCampo(claveHechoPor, e.target.value)} className={INP} />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">Fecha</label>
            <input type="date" value={campos[claveFecha] ?? ""} onChange={(e) => onCampo(claveFecha, e.target.value)} className={INP} />
          </div>
        </div>
      )}
      <TablaScroll className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-left px-2 py-1 text-xs text-gray-400"></th>
              {seccion.columnas.map((c) => (
                <th key={c.clave} className="text-center px-2 py-1 text-xs text-gray-400 font-medium">{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {seccion.filas.map((f) => (
              <tr key={f.clave}>
                <td className="px-2 py-1 text-xs text-gray-600 whitespace-nowrap">{f.label}</td>
                {seccion.columnas.map((c) => {
                  // `c.opciones` (por columna) permite mezclar select y texto
                  // libre en la misma tabla (ej. medición de banco de
                  // capacitores: Valor/Valor real son texto, Tolerancia 20%
                  // es select OK/NOK/NA) — si la columna no trae las suyas,
                  // cae a `seccion.opciones` (checklists donde TODAS las
                  // columnas son select, comportamiento de siempre).
                  const opciones = c.opciones || seccion.opciones;
                  return (
                    <td key={c.clave} className="px-1 py-1">
                      {opciones ? (
                        <select value={valores[`${f.clave}__${c.clave}`] ?? ""}
                          onChange={(e) => set(f.clave, c.clave, e.target.value)}
                          className={`${INP} text-center py-1 font-medium ${
                            valores[`${f.clave}__${c.clave}`] === "OK" ? "text-green-600"
                              : valores[`${f.clave}__${c.clave}`] === "NOK" ? "text-red-600" : "text-gray-500"
                          }`}>
                          <option value="">—</option>
                          {opciones.map((op) => <option key={op} value={op}>{op}</option>)}
                        </select>
                      ) : (
                        <input value={valores[`${f.clave}__${c.clave}`] ?? ""}
                          onChange={(e) => set(f.clave, c.clave, e.target.value)}
                          className={`${INP} text-center py-1`} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </TablaScroll>
    </Seccion>
  );
}

function SeccionEvidencias({ seccion, campos, onCampos }) {
  const grupos = campos[seccion.clave] || [];
  const [subiendo, setSubiendo] = useState(null);
  const [errorSubida, setErrorSubida] = useState("");
  const set = (nuevos) => onCampos(seccion.clave, nuevos);

  // Slots fijos (ej. Servicio de Soporte: A/B/C/D, Diagnóstico de Equipo: 8
  // recuadros con nombre propio — uno por recuadro impreso en la plantilla,
  // ver SLOTS_FOTOS en informeTecnicoExcel.js, que ubica cada foto por la
  // `clave` del slot, no por orden de subida) — se crean una sola vez si
  // todavía no existen; a diferencia del modo genérico, acá no se pueden
  // agregar/quitar grupos, solo llenar los ya definidos. Cada slot es
  // { clave, label }: `clave` se guarda como `titulo` del grupo (identidad
  // para el matching en la exportación), `label` es el texto visible.
  useEffect(() => {
    if (!seccion.slotsFijos) return;
    const faltantes = seccion.slotsFijos.filter((slot) => !grupos.some((g) => g.titulo === slot.clave));
    if (faltantes.length) set([...grupos, ...faltantes.map((slot) => ({ _key: slot.clave, titulo: slot.clave, imagenes: [] }))]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seccion.slotsFijos]);

  const gruposAMostrar = seccion.slotsFijos
    ? seccion.slotsFijos.map((slot) => {
        const g = grupos.find((gr) => gr.titulo === slot.clave);
        return g ? { ...g, _label: slot.label, _separador: slot.separador, _campoTitulo: slot.campoTitulo } : null;
      }).filter(Boolean)
    : grupos;

  const agregarGrupo = () => set([...grupos, { _key: Date.now() + Math.random(), titulo: "", imagenes: [] }]);
  const actualizarTitulo = (key, titulo) => set(grupos.map((g) => (g._key === key ? { ...g, titulo } : g)));
  const eliminarGrupo = (key) => set(grupos.filter((g) => g._key !== key));
  const eliminarImagen = (key, indice) =>
    set(grupos.map((g) => (g._key === key ? { ...g, imagenes: g.imagenes.filter((_, i) => i !== indice) } : g)));

  const subir = async (key, files) => {
    // `maxImagenes` — tope opcional por sección (ver "adicional" y
    // "Fotos del mantenimiento" de arrancador en informesTecnicos.js): si el
    // cuadro ya llegó al tope, no sube nada más; si la selección múltiple
    // trae más archivos de los que caben, solo toma los primeros.
    const grupo = grupos.find((g) => g._key === key);
    const espacio = seccion.maxImagenes ? Math.max(0, seccion.maxImagenes - (grupo?.imagenes.length || 0)) : Infinity;
    const archivos = Array.from(files).slice(0, espacio);
    if (!archivos.length) return;
    setSubiendo(key);
    setErrorSubida("");
    const urls = [];
    const fallidas = [];
    for (const file of archivos) {
      const fd = new FormData();
      fd.append("imagen", await comprimirFoto(file));
      const res = await uploadAuth("/informes-tecnicos/subir-imagen", fd);
      if (res.ok) urls.push((await res.json()).url);
      else fallidas.push(`${file.name}: ${(await res.json().catch(() => null))?.mensaje || "no se pudo subir"}`);
    }
    // Mientras subían se pudo escribir o subir en otro cuadro.
    set((actuales) => actuales.map((g) => (g._key === key ? { ...g, imagenes: [...g.imagenes, ...urls] } : g)));
    if (fallidas.length) setErrorSubida(`No se subieron ${fallidas.length} foto(s) — ${fallidas.join(" · ")}`);
    setSubiendo(null);
  };

  // `columnas`/`miniaturaGrande` — opcionales por sección (ver definiciones
  // de "adicional" y "arrancador" en informesTecnicos.js): por defecto los
  // grupos se apilan en una sola columna con miniaturas chicas, igual que
  // siempre en el resto de tipos de informe. Clases Tailwind literales (no
  // generadas dinámicamente) para que el escaneo estático las detecte.
  const CLASES_COLUMNAS = { 2: "grid grid-cols-1 sm:grid-cols-2 gap-3 items-start", 3: "grid grid-cols-1 sm:grid-cols-3 gap-3 items-start" };
  // Ancho fijo (300px) se desbordaba de la card en columnas de 2/3 (el flex
  // no encoge un w-[300px] al hacer wrap) — "grande" ahora llena el ancho
  // disponible de la card (w-full, hasta 300px como tope) y mantiene 300px
  // de alto.
  const tamMiniatura = seccion.miniaturaGrande ? "w-full max-w-[300px] h-[300px]" : "w-16 h-16";
  return (
    <Seccion titulo={seccion.titulo}>
      {errorSubida && <p className="text-xs text-red-500 mb-2">{errorSubida}</p>}
      <div className={CLASES_COLUMNAS[seccion.columnas] || "space-y-3"}>
        {gruposAMostrar.map((g) => {
          const alcanzoLimite = seccion.maxImagenes && g.imagenes.length >= seccion.maxImagenes;
          return (
          <div key={g._key}>
            {g._separador && (
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2 mt-1 first:mt-0">{g._separador}</p>
            )}
            <div className="border border-gray-100 rounded-xl p-3 space-y-2 bg-gray-50/50">
              <div className="flex items-center gap-2">
                {seccion.slotsFijos ? (
                  // `campoTitulo` (ver definición del slot en informesTecnicos.js)
                  // — el rótulo de este cuadro tiene celda propia en la
                  // plantilla y es editable; si el técnico lo deja vacío,
                  // escribir() en informeTecnicoExcel.js no la toca y queda
                  // el texto impreso. Sin `campoTitulo`, el rótulo es fijo
                  // (comportamiento de siempre en el resto de tipos).
                  g._campoTitulo ? (
                    <input value={campos[g._campoTitulo] ?? ""} onChange={(e) => onCampos(g._campoTitulo, e.target.value)}
                      placeholder={g._label} className={`${INP} flex-1 text-sm font-semibold`} />
                  ) : (
                    <span className="flex-1 text-sm font-semibold text-gray-700">{g._label}</span>
                  )
                ) : (
                  <>
                    <input value={g.titulo} onChange={(e) => actualizarTitulo(g._key, e.target.value)}
                      placeholder="Leyenda (ej. Ingreso de equipo)" className={`${INP} flex-1`} />
                    <button type="button" onClick={() => eliminarGrupo(g._key)} className="text-red-300 hover:text-red-500 shrink-0">✕</button>
                  </>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {g.imagenes.map((img, i) => (
                  // El tamaño va en el wrapper (flex item real) — un
                  // w-full en la propia <img>, sin ancho definido en su
                  // padre, no tiene contra qué resolver el 100% y colapsa.
                  <div key={i} className={`relative ${seccion.miniaturaGrande ? tamMiniatura : `${tamMiniatura} shrink-0`}`}>
                    <ImagenProtegida src={img} className="w-full h-full object-cover rounded-lg border border-gray-200" />
                    <button type="button" onClick={() => eliminarImagen(g._key, i)}
                      title="Eliminar foto"
                      // Siempre visible (no solo en hover) — en tablet/touch no
                      // existe estado :hover, así que group-hover/foto nunca
                      // disparaba y el botón quedaba invisible e inalcanzable.
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white text-xs leading-none flex items-center justify-center hover:bg-red-600 transition shadow">
                      ✕
                    </button>
                  </div>
                ))}
                {/* maxImagenes: 1 foto por cuadro (adicional / fotos del
                    mantenimiento) — al llegar al tope se ocultan los botones
                    de subida; hay que borrar la foto actual para poder subir
                    otra. */}
                {!alcanzoLimite && ["environment", null].map((capture) => (
                  <label key={capture || "galeria"}
                    className={`${tamMiniatura} flex flex-col items-center justify-center border-2 border-dashed rounded-lg cursor-pointer transition text-gray-400 select-none
                      ${subiendo === g._key ? "opacity-50 cursor-wait border-gray-200" : "border-gray-300 hover:border-amber-400 hover:text-amber-500"}`}>
                    <span className="text-lg leading-none">{capture ? "📷" : "🖼️"}</span>
                    <span className="text-[10px] mt-0.5">{capture ? "Cámara" : "Galería"}</span>
                    <input type="file" accept="image/*" multiple={seccion.maxImagenes !== 1} className="hidden"
                      capture={capture || undefined}
                      disabled={subiendo === g._key}
                      onChange={(e) => subir(g._key, e.target.files)} />
                  </label>
                ))}
              </div>
            </div>
          </div>
          );
        })}
        {!seccion.slotsFijos && (
          <button type="button" onClick={agregarGrupo}
            className="w-full text-sm border-2 border-dashed border-gray-200 text-gray-400 py-2.5 rounded-xl hover:border-amber-300 hover:text-amber-600 transition">
            + Agregar grupo de fotos
          </button>
        )}
      </div>
    </Seccion>
  );
}

// Los campos de un informe técnico. `form`: lo que devuelve useInforme. Se acomodan al ancho de donde se ponen.
export default function CamposInforme({ form, soloLectura }) {
  const renderSeccion = (seccion, key) => {
    if (seccion.tipo === "campos") return <SeccionCampos key={key} seccion={seccion} campos={form.campos} onCampo={form.setCampo} />;
    if (seccion.tipo === "checklist") return <SeccionChecklist key={key} seccion={seccion} campos={form.campos} onCampo={form.setCampo} />;
    if (seccion.tipo === "bullets") return <SeccionBullets key={key} seccion={seccion} campos={form.campos} onCampos={form.setCampo} />;
    if (seccion.tipo === "filas") return <SeccionFilas key={key} seccion={seccion} campos={form.campos} onCampos={form.setCampo} itemsRequerimientos={form.itemsAtendidos} />;
    if (seccion.tipo === "tabla") return <SeccionTabla key={key} seccion={seccion} campos={form.campos} onCampo={form.setCampo} onCampos={form.setCampo} />;
    if (seccion.tipo === "evidencias") return <SeccionEvidencias key={key} seccion={seccion} campos={form.campos} onCampos={form.setCampo} />;
    return null;
  };

  // `parPosicion: "izquierda"/"derecha"` en 2 secciones consecutivas (ej.
  // Informe Arrancador: "Protocolo de prueba inicial" + su foto) — pedido
  // explícito del usuario para romper el apilado lineal por defecto y
  // ponerlas lado a lado. El resto de tipos de informe no lo usa y sigue
  // apilándose una card debajo de otra, igual que siempre.
  const gruposSecciones = [];
  for (let i = 0; i < form.def.secciones.length; i++) {
    const actual = form.def.secciones[i];
    const siguiente = form.def.secciones[i + 1];
    if (actual.parPosicion === "izquierda" && siguiente?.parPosicion === "derecha") {
      gruposSecciones.push([actual, siguiente]);
      i += 1;
    } else {
      gruposSecciones.push([actual]);
    }
  }

  return (
    <div className="@container">
      <fieldset disabled={soloLectura} className="space-y-5 min-w-0">
        {form.porBloques && (
          <BloquesInforme bloques={form.bloques} onChange={form.setBloques} soloLectura={soloLectura} itemsRequerimientos={form.itemsAtendidos} />
        )}
        {gruposSecciones.map((grupo, i) => grupo.length === 2 ? (
          <div key={i} className="grid grid-cols-1 @3xl:grid-cols-2 gap-5 items-start">
            {grupo.map((seccion, j) => renderSeccion(seccion, j))}
          </div>
        ) : renderSeccion(grupo[0], i))}

        <Seccion titulo="Firma">
          <div className="grid @md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Hecho por</label>
              <input value={form.hechoPor} onChange={(e) => form.setHechoPor(e.target.value)} className={INP} />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">V.B.</label>
              <input value={form.vB} onChange={(e) => form.setVB(e.target.value)} className={INP} />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Fecha</label>
              <input type="date" value={form.fecha} onChange={(e) => form.setFecha(e.target.value)} className={INP} />
            </div>
          </div>
        </Seccion>
      </fieldset>
    </div>
  );
}
