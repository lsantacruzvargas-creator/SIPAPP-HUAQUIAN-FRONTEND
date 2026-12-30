import { abrirArchivoProtegido } from "../../utils/fetchAuth";
import ImagenProtegida from "../ImagenProtegida";

// Un procedimiento para leer: qué hace falta y cómo se hace cada paso.
export default function GuiaPasos({ recursos = [], pasos }) {
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {recursos.length > 0 && (
        <section className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="text-sm font-semibold text-gray-800">Herramientas y repuestos</h3>
          <ul className="mt-2 list-disc pl-5 text-sm text-gray-700 space-y-0.5">{recursos.map((r, i) => <li key={i} className="break-words">{r}</li>)}</ul>
        </section>
      )}
      {!pasos.length && <p className="text-sm text-gray-600">Todavía no tiene pasos.</p>}
      <ol className="space-y-3">{pasos.map((p, i) => (
        <li key={p.clave || p._id} className="bg-white rounded-xl border border-gray-200 p-4 flex gap-3">
          <span className="shrink-0 w-7 h-7 rounded-full bg-blue-50 text-blue-700 text-sm font-semibold flex items-center justify-center">{i + 1}</span>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm font-medium text-gray-800 break-words pt-1">{p.texto}{!p.obligatorio && <span className="ml-2 text-xs font-normal text-gray-500">Opcional</span>}</p>
            {p.ayuda && <p className="text-sm text-gray-600 whitespace-pre-line break-words">{p.ayuda}</p>}
            {p.foto && <ImagenProtegida src={p.foto} alt={`Foto del paso ${i + 1}`} onClick={() => abrirArchivoProtegido(p.foto)} className="max-h-56 rounded-lg border border-gray-200 cursor-pointer" />}
          </div>
        </li>
      ))}</ol>
    </div>
  );
}
