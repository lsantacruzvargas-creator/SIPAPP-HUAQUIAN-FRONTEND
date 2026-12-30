import { abrirArchivoProtegido } from "../utils/fetchAuth";
import { formatearFecha } from "../utils/fecha";
import { tipoInformePorValor, claveChecklist } from "../utils/informesTecnicos";
import ImagenProtegida from "./ImagenProtegida";
import TablaScroll from "./TablaScroll";
import BloquesInforme from "./BloquesInforme";
import PasosHechos from "./PasosHechos";

function Campo({ label, valor }) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-0.5">{label}</p>
      <p className="text-sm text-gray-700">{valor || <span className="text-gray-300">—</span>}</p>
    </div>
  );
}

function BloqueSeccion({ seccion, campos }) {
  if (seccion.tipo === "campos") {
    return (
      <div className="grid grid-cols-2 gap-4">
        {seccion.campos.map((c) => <Campo key={c.clave} label={c.label} valor={campos[c.clave]} />)}
      </div>
    );
  }
  if (seccion.tipo === "checklist") {
    const claveHechoPor = `${claveChecklist(seccion.titulo)}__hechoPor`;
    const claveFecha = `${claveChecklist(seccion.titulo)}__fecha`;
    return (
      <div className="space-y-3">
        {seccion.hechoPor && (
          <div className="grid grid-cols-2 gap-4 pb-2 border-b border-gray-100">
            <Campo label="Hecho por" valor={campos[claveHechoPor]} />
            <Campo label="Fecha" valor={campos[claveFecha]} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          {seccion.items.map((it) => <Campo key={it.clave} label={it.label} valor={campos[it.clave]} />)}
        </div>
      </div>
    );
  }
  if (seccion.tipo === "bullets") {
    const lineas = (campos[seccion.clave] || []).filter(Boolean);
    return lineas.length ? (
      <ul className="space-y-1">
        {lineas.map((l, i) => (
          <li key={i} className="text-sm text-gray-700 flex items-start gap-1.5">
            <span className="text-gray-300 shrink-0">{seccion.simbolo || "▫"}</span>{l}
          </li>
        ))}
      </ul>
    ) : <span className="text-sm text-gray-300">Sin registros</span>;
  }
  if (seccion.tipo === "filas") {
    const filas = (campos[seccion.clave] || []).filter((f) => f.cantidad || f.descripcion);
    const [colUno, colDos] = seccion.columnas;
    return filas.length ? (
      <TablaScroll className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-left px-2 py-1 text-xs text-gray-400 font-medium w-20">{colUno.label}</th>
              <th className="text-left px-2 py-1 text-xs text-gray-400 font-medium">{colDos.label}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filas.map((f, i) => (
              <tr key={i}>
                <td className="px-2 py-1.5 text-gray-700">{f[colUno.clave] || "—"}</td>
                <td className="px-2 py-1.5 text-gray-700">{f[colDos.clave] || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TablaScroll>
    ) : <span className="text-sm text-gray-300">Sin registros</span>;
  }
  if (seccion.tipo === "tabla") {
    const valores = campos[seccion.clave] || {};
    const claveHechoPor = `${claveChecklist(seccion.titulo)}__hechoPor`;
    const claveFecha = `${claveChecklist(seccion.titulo)}__fecha`;
    return (
      <div className="space-y-3">
        {seccion.hechoPor && (
          <div className="grid grid-cols-2 gap-4 pb-2 border-b border-gray-100">
            <Campo label="Hecho por" valor={campos[claveHechoPor]} />
            <Campo label="Fecha" valor={campos[claveFecha]} />
          </div>
        )}
        <TablaScroll className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="text-left px-2 py-1 text-xs text-gray-400"></th>
                {seccion.columnas.map((c) => <th key={c.clave} className="text-center px-2 py-1 text-xs text-gray-400 font-medium">{c.label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {seccion.filas.map((f) => (
                <tr key={f.clave}>
                  <td className="px-2 py-1.5 text-xs text-gray-600 whitespace-nowrap">{f.label}</td>
                  {seccion.columnas.map((c) => (
                    <td key={c.clave} className="px-2 py-1.5 text-center font-mono text-gray-700">
                      {valores[`${f.clave}__${c.clave}`] || "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TablaScroll>
      </div>
    );
  }
  if (seccion.tipo === "evidencias") {
    const grupos = campos[seccion.clave] || [];
    // Con slotsFijos, `titulo` es la clave interna del slot (ej.
    // "vistaFrontal"), no el texto para mostrar — se resuelve contra la
    // definición de la sección (ver slotsFijos en informesTecnicos.js).
    const etiqueta = (g) => seccion.slotsFijos?.find((s) => s.clave === g.titulo)?.label ?? g.titulo;
    return grupos.length ? (
      <div className="space-y-3">
        {grupos.map((g, i) => (
          <div key={i} className="bg-gray-50 rounded-xl p-3 space-y-2">
            {g.titulo && <p className="text-sm font-semibold text-gray-700">{etiqueta(g)}</p>}
            <div className="flex flex-wrap gap-2">
              {(g.imagenes || []).map((img, j) => (
                <ImagenProtegida key={j} src={img} onClick={() => abrirArchivoProtegido(img)}
                  className="w-24 h-24 object-cover rounded-lg border border-gray-200 cursor-pointer hover:opacity-80 transition" />
              ))}
            </div>
          </div>
        ))}
      </div>
    ) : <span className="text-sm text-gray-300">Sin fotos</span>;
  }
  return null;
}

// Lo que dice un informe, en solo lectura: en su OT, en el portal y como guía en Know-How.
export default function CuerpoInforme({ informe }) {
  const def = tipoInformePorValor(informe.tipo);
  const campos = informe.campos || {};
  const porBloques = def?.formato === "bloques";
  return (
    <div className={`${porBloques ? "max-w-6xl" : "max-w-4xl"} mx-auto space-y-5 @container`}>
      {informe.pasos?.length > 0 && <PasosHechos procedimiento={informe.procedimiento} pasos={informe.pasos} />}
      {porBloques && (
        <fieldset disabled className="min-w-0">
          <BloquesInforme bloques={informe.bloques || []} soloLectura />
        </fieldset>
      )}
      {def?.secciones.map((seccion, i) => (
        <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">{seccion.titulo}</h3>
          <BloqueSeccion seccion={seccion} campos={campos} />
        </div>
      ))}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="grid grid-cols-2 @md:grid-cols-3 gap-4">
          <Campo label="Hecho por" valor={informe.hechoPor} />
          <Campo label="V.B." valor={informe.vB} />
          <Campo label="Fecha" valor={informe.fecha ? formatearFecha(informe.fecha) : ""} />
        </div>
      </div>
    </div>
  );
}
