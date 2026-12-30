import { useState } from "react";
import { uploadAuth, abrirArchivoProtegido } from "../utils/fetchAuth";
import { comprimirFoto } from "../utils/comprimirFoto";
import ImagenProtegida from "./ImagenProtegida";
import { esFotoInforme } from "../utils/informeBloques";

// Renderer de informes por bloques (ver utils/informeBloques.js): cada bloque
// se dibuja como la tabla que saldrá en el PDF y se llena sobre ella. Lo usan
// FormInformeTecnico (editable) y VistaInformeTecnico (`soloLectura`).

const AZUL = "bg-[#002060] text-white";
const BORDE = "border border-gray-400";
const CELDA = "w-full min-w-0 bg-transparent px-2 py-1.5 text-sm focus:outline-none focus:bg-amber-50";
const ETIQUETA = "w-full min-w-0 bg-transparent px-2 py-1.5 text-xs font-semibold text-white focus:outline-none focus:bg-white/15";
// Las columnas dependen del ancho del informe, no del de la ventana: en Know-How ocupa media pantalla.
const SPAN = {
  2: "@min-[58rem]:col-span-2", 3: "@min-[58rem]:col-span-3", 4: "@min-[58rem]:col-span-4", 5: "@min-[58rem]:col-span-5", 6: "@min-[58rem]:col-span-6",
  7: "@min-[58rem]:col-span-7", 8: "@min-[58rem]:col-span-8", 9: "@min-[58rem]:col-span-9", 10: "@min-[58rem]:col-span-10", 12: "@min-[58rem]:col-span-12",
};

const reemplazar = (lista, i, nuevo) => lista.map((x, j) => (j === i ? nuevo : x));
const colorOkNok = (v) => (v === "OK" ? "text-green-600" : v === "NOK" ? "text-red-600" : "");

// Selector angosto pegado a un campo de texto: al elegir un texto
// predeterminado lo escribe en el campo, que sigue siendo editable.
function Predeterminados({ ops, onElegir, claro }) {
  if (!ops?.length) return null;
  return (
    <select value="" onChange={(e) => onElegir(e.target.value)}
      title="Textos predeterminados" aria-label="Textos predeterminados"
      className={`w-6 shrink-0 self-stretch bg-transparent cursor-pointer focus:outline-none ${claro ? "text-white" : "text-gray-500"}`}>
      <option value="" hidden></option>
      {ops.map((op) => <option key={op} value={op} className="text-gray-800">{op}</option>)}
    </select>
  );
}

function Valor({ c, onV, centro }) {
  if (c.t === "s") {
    return (
      <select value={c.v} onChange={(e) => onV(e.target.value)}
        className={`${CELDA} text-center font-semibold ${colorOkNok(c.v)}`}>
        <option value="">—</option>
        {(c.ops || []).map((op) => <option key={op} value={op}>{op}</option>)}
      </select>
    );
  }
  return (
    <div className="flex items-center">
      <input value={c.v ?? ""} onChange={(e) => onV(e.target.value)} className={`${CELDA} ${centro ? "text-center" : ""}`} />
      {c.u && <span className="text-xs text-gray-500 pr-2 shrink-0">{c.u}</span>}
      <Predeterminados ops={c.ops} onElegir={onV} />
    </div>
  );
}

function TituloParte({ titulo }) {
  if (!titulo) return null;
  return <div className={`${AZUL} ${BORDE} border-b-0 px-2 py-1.5 text-xs font-bold text-center`}>{titulo}</div>;
}

function PartePares({ parte, onParte, soloLectura }) {
  const setFila = (i, cambio) => onParte({ ...parte, filas: reemplazar(parte.filas, i, { ...parte.filas[i], ...cambio }) });
  return (
    <div>
      <TituloParte titulo={parte.titulo} />
      <table className="w-full table-fixed border-collapse">
        <colgroup><col style={{ width: "44%" }} /><col /></colgroup>
        <tbody>
          {parte.filas.map((f, i) => (
            <tr key={i}>
              <td className={`${BORDE} ${AZUL} p-0`}>
                <input value={f.l} onChange={(e) => setFila(i, { l: e.target.value })} aria-label="Etiqueta"
                  placeholder={f.x ? "ETIQUETA" : undefined} className={`${ETIQUETA} placeholder:text-white/50`} />
              </td>
              <td className={`${BORDE} bg-white p-0`}>
                <div className="flex items-center">
                  <div className="flex-1 min-w-0"><Valor c={{ ...f, t: "v" }} onV={(v) => setFila(i, { v })} /></div>
                  {f.x && !soloLectura && (
                    <button type="button" title="Quitar fila" aria-label="Quitar fila"
                      onClick={() => onParte({ ...parte, filas: parte.filas.filter((_, k) => k !== i) })}
                      className="shrink-0 text-red-400 hover:text-red-600 px-2">✕</button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {parte.libre && !soloLectura && (
        <button type="button" onClick={() => onParte({ ...parte, filas: [...parte.filas, { l: "", v: "", x: 1 }] })}
          className="text-xs text-gray-500 hover:text-amber-600 transition mt-2">+ agregar fila</button>
      )}
    </div>
  );
}

function ParteTabla({ parte, onParte, soloLectura, itemsRequerimientos }) {
  const { heads = [], sobre, filas } = parte;
  const setCelda = (i, j, v) =>
    onParte({ ...parte, filas: reemplazar(filas, i, reemplazar(filas[i], j, { ...filas[i][j], v })) });
  const th = `${BORDE} ${AZUL} px-2 py-1.5 text-xs font-bold text-center`;
  const filaVacia = () => filas[0].map((c) => ({ ...c, v: "" }));
  // Mismo criterio que "Piezas a reemplazar" del formulario clásico: trae los
  // ítems atendidos de los requerimientos de la OT que aún no estén en la
  // tabla, llenando primero las filas vacías.
  const traerDeRequerimientos = () => {
    const llenas = filas.filter((f) => f.some((c) => String(c.v ?? "").trim()));
    const existentes = new Set(llenas.map((f) => `${f[0].v}__${f[1].v}`));
    const nuevas = itemsRequerimientos
      .filter((it) => !existentes.has(`${it.cantidad}__${it.descripcion}`))
      .map((it) => [{ ...filas[0][0], v: String(it.cantidad ?? "") }, { ...filas[0][1], v: it.descripcion }]);
    if (!nuevas.length) return;
    const todas = [...llenas, ...nuevas];
    while (todas.length < filas.length) todas.push(filaVacia());
    onParte({ ...parte, filas: todas });
  };
  return (
    <div>
      <TituloParte titulo={parte.titulo} />
      <div className="overflow-x-auto">
        <table className="w-full table-fixed border-collapse min-w-[420px]">
          <colgroup>
            {parte.anchos.map((a, j) => <col key={j} style={a ? { width: a } : undefined} />)}
            {parte.libre && !soloLectura && <col style={{ width: 36 }} />}
          </colgroup>
          {heads.length > 0 && (
            <thead>
              {sobre ? (
                <>
                  <tr>
                    {heads.slice(0, sobre.desde).map((h, j) => <th key={j} rowSpan={2} className={th}>{h}</th>)}
                    <th colSpan={sobre.span} className={th}>{sobre.texto}</th>
                  </tr>
                  <tr>
                    {heads.slice(sobre.desde, sobre.desde + sobre.span).map((h, j) => <th key={j} className={th}>{h}</th>)}
                  </tr>
                </>
              ) : (
                <tr>
                  {heads.map((h, j) => <th key={j} className={th}>{h}</th>)}
                  {parte.libre && !soloLectura && <th className={th}></th>}
                </tr>
              )}
            </thead>
          )}
          <tbody>
            {filas.map((fila, i) => (
              <tr key={i}>
                {fila.map((c, j) => {
                  if (c.t === "n") return <td key={j} className={`${BORDE} bg-white px-2 py-1.5 text-sm text-center`}>{c.v}</td>;
                  if (c.t === "e") {
                    return (
                      <td key={j} className={`${BORDE} p-0 ${c.o ? AZUL : "bg-white"}`}>
                        <input value={c.v} onChange={(e) => setCelda(i, j, e.target.value)} aria-label="Etiqueta"
                          className={c.o ? ETIQUETA : CELDA} />
                      </td>
                    );
                  }
                  return (
                    <td key={j} className={`${BORDE} bg-white p-0`}>
                      <Valor c={c} onV={(v) => setCelda(i, j, v)} centro={!parte.libre} />
                    </td>
                  );
                })}
                {parte.libre && !soloLectura && (
                  <td className={`${BORDE} bg-white text-center`}>
                    {filas.length > 1 && (
                      <button type="button" title="Quitar fila" aria-label="Quitar fila"
                        onClick={() => onParte({ ...parte, filas: filas.filter((_, k) => k !== i) })}
                        className="text-red-400 hover:text-red-600 px-2">✕</button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {parte.libre && !soloLectura && (
        <div className="flex items-center gap-4 mt-2">
          <button type="button" onClick={() => onParte({ ...parte, filas: [...filas, filaVacia()] })}
            className="text-xs text-gray-500 hover:text-amber-600 transition">+ agregar fila</button>
          {parte.clave === "piezas" && itemsRequerimientos?.length > 0 && (
            <button type="button" onClick={traerDeRequerimientos}
              className="text-xs text-amber-600 hover:text-amber-700 font-medium transition">↓ Traer de requerimientos</button>
          )}
        </div>
      )}
    </div>
  );
}

function ParteFotos({ parte, onParte, soloLectura }) {
  // Un recuadro que comparte fila con otras partes toma el alto de la fila y
  // muestra la foto entera; los de ancho completo son 4:3 con la foto recortada.
  const llenaFila = parte.span < 12;
  const [subiendo, setSubiendo] = useState(null);
  const [error, setError] = useState("");
  // Forma funcional: la subida es asíncrona y el técnico puede seguir
  // escribiendo mientras tanto — con el `parte` del closure se pisarían esos cambios.
  const setSlot = (i, cambio) => onParte((p) => ({ ...p, slots: reemplazar(p.slots, i, { ...p.slots[i], ...cambio }) }));

  const subir = async (i, file) => {
    if (!file) return;
    setSubiendo(i);
    setError("");
    try {
      const fd = new FormData();
      fd.append("imagen", await comprimirFoto(file));
      const res = await uploadAuth("/informes-tecnicos/subir-imagen", fd);
      const data = await res.json().catch(() => ({}));
      if (res.ok) setSlot(i, { img: data.url });
      else setError(`${file.name}: ${data.mensaje || "no se pudo subir"}`);
    } catch {
      setError(`${file.name}: no se pudo conectar con el servidor`);
    } finally {
      setSubiendo(null);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <TituloParte titulo={parte.titulo} />
      {error && <p className="text-xs text-red-500 mb-2">{error}</p>}
      <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${parte.slots.length}, minmax(0, 1fr))` }}>
        {parte.slots.map((s, i) => (
          <div key={i} className={`${BORDE} bg-white flex flex-col -ml-px first:ml-0`}>
            <div className={`relative m-2 aspect-[4/3] ${llenaFila ? "@min-[58rem]:aspect-auto @min-[58rem]:flex-1 @min-[58rem]:min-h-56" : ""}`}>
              <div className="absolute inset-0">
              {esFotoInforme(s.img) ? (
                <>
                  <ImagenProtegida src={s.img} onClick={() => abrirArchivoProtegido(s.img)}
                    className={`w-full h-full cursor-pointer ${llenaFila ? "object-contain" : "object-cover"}`} />
                  {!soloLectura && (
                    <button type="button" title="Eliminar foto" aria-label="Eliminar foto" onClick={() => setSlot(i, { img: "" })}
                      className="absolute top-1 right-1 w-7 h-7 rounded-full bg-red-500 text-white text-sm leading-none flex items-center justify-center hover:bg-red-600 shadow">✕</button>
                  )}
                </>
              ) : soloLectura ? (
                <div className="w-full h-full flex items-center justify-center text-xs text-gray-400 bg-gray-50">Sin foto</div>
              ) : (
                <div className="w-full h-full flex gap-2">
                  {["environment", null].map((capture) => (
                    <label key={capture || "galeria"}
                      className={`flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-lg transition text-gray-500 select-none
                        ${subiendo === i ? "opacity-50 cursor-wait border-gray-200" : "cursor-pointer border-gray-300 hover:border-amber-400 hover:text-amber-600"}`}>
                      <span className="text-xl leading-none">{capture ? "📷" : "🖼️"}</span>
                      <span className="text-xs mt-1">{subiendo === i ? "Subiendo…" : capture ? "Cámara" : "Galería"}</span>
                      <input type="file" accept="image/*" className="hidden" capture={capture || undefined}
                        disabled={subiendo === i}
                        onChange={(e) => { subir(i, e.target.files[0]); e.target.value = ""; }} />
                    </label>
                  ))}
                </div>
              )}
              </div>
            </div>
            <div className={`${AZUL} border-t border-gray-400 mt-auto`}>
              <input value={s.l} onChange={(e) => setSlot(i, { l: e.target.value })} aria-label="Rótulo de la foto"
                className={`${ETIQUETA} text-center`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ParteTexto({ parte, onParte }) {
  return (
    <div>
      <div className={`${AZUL} ${BORDE} border-b-0 flex items-center`}>
        <input value={parte.l} onChange={(e) => onParte({ ...parte, l: e.target.value })} aria-label="Etiqueta"
          className={`${ETIQUETA} text-center`} />
        <Predeterminados ops={parte.ops} onElegir={(v) => onParte({ ...parte, v })} claro />
      </div>
      <textarea value={parte.v} onChange={(e) => onParte({ ...parte, v: e.target.value })} rows={3}
        aria-label={parte.l} className={`${CELDA} ${BORDE} bg-white block resize-y leading-relaxed`} />
    </div>
  );
}

function Parte(props) {
  const { parte } = props;
  if (parte.tipo === "pares") return <PartePares {...props} />;
  if (parte.tipo === "tabla") return <ParteTabla {...props} />;
  if (parte.tipo === "fotos") return <ParteFotos {...props} />;
  if (parte.tipo === "texto") return <ParteTexto {...props} />;
  if (parte.tipo === "imagen") {
    return <div className="h-full flex items-center justify-center"><img src={parte.src} alt="" className="max-h-56 object-contain" /></div>;
  }
  return null;
}

export default function BloquesInforme({ bloques, onChange, soloLectura = false, itemsRequerimientos }) {
  const setBloque = (i, cambio) => onChange((prev) => reemplazar(prev, i, { ...prev[i], ...cambio }));
  const setParte = (i, j, nueva) => onChange((prev) => {
    const partes = prev[i].partes;
    return reemplazar(prev, i, { ...prev[i], partes: reemplazar(partes, j, typeof nueva === "function" ? nueva(partes[j]) : nueva) });
  });
  const quitados = bloques.filter((b) => b.oculto && !b.fijo).length;

  return (
    <div className="@container space-y-5">
      {!soloLectura && (
        <p className="text-xs text-gray-500">
          {bloques.length - quitados} bloques en el informe · {quitados} {quitados === 1 ? "quitado" : "quitados"}.
          Las etiquetas y descripciones vienen predefinidas y se pueden editar.
        </p>
      )}
      {bloques.map((b, i) => {
        if (b.oculto && !b.fijo) {
          if (soloLectura) return null;
          return (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-2 border-dashed border-gray-300 rounded-xl px-4 py-2.5">
              <p className="text-sm text-gray-500">
                <span className="font-semibold text-gray-700">{b.titulo}</span> · bloque quitado, no saldrá en el informe. Lo que escribiste se conserva.
              </p>
              <button type="button" onClick={() => setBloque(i, { oculto: false })}
                className="text-sm border border-amber-500 text-amber-700 px-4 py-2 rounded-lg hover:bg-amber-50 transition font-medium">
                Restaurar bloque
              </button>
            </div>
          );
        }
        return (
          <section key={b.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
            <div className="flex items-stretch">
              <h3 className="flex-1 bg-black text-white text-xs font-bold tracking-wide text-center px-3 py-2">{b.titulo}</h3>
              {!soloLectura && !b.fijo && (
                <button type="button" onClick={() => setBloque(i, { oculto: true })}
                  className="ml-3 shrink-0 text-xs border border-gray-200 text-red-600 px-3 rounded-lg hover:bg-red-50 transition font-medium">
                  ✕ Quitar bloque
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 @min-[58rem]:grid-cols-12 gap-3 items-start">
              {b.partes.map((parte, j) => (
                <div key={j} className={`min-w-0 ${SPAN[parte.span] || "@min-[58rem]:col-span-12"} ${parte.tipo === "fotos" && parte.span < 12 ? "@min-[58rem]:self-stretch" : ""}`}>
                  <Parte parte={parte} soloLectura={soloLectura} itemsRequerimientos={itemsRequerimientos}
                    onParte={(nueva) => setParte(i, j, nueva)} />
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
