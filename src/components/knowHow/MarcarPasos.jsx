// Los pasos junto al informe en blanco: hecho, o no aplica con su motivo.
export default function MarcarPasos({ pasos, onChange, bloqueado }) {
  const cambiar = (clave, cambio) => onChange(pasos.map((p) => (p.clave === clave ? { ...p, ...cambio } : p)));
  const listos = pasos.filter((p) => p.estado === "hecho" || (p.estado === "noAplica" && p.motivo.trim())).length;
  return (
    <fieldset disabled={bloqueado} className="bg-white rounded-2xl border border-gray-200 p-4 mb-5 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-sm font-semibold text-gray-800">Pasos</h3>
        <p role="status" className="text-xs text-gray-500">{listos} de {pasos.length} listos</p>
      </div>
      <p className="text-xs text-gray-500">Son internos: no salen en el informe del cliente.</p>
      <ol className="mt-2 divide-y divide-gray-100">{pasos.map((p, i) => (
        <li key={p.clave} className="py-2 space-y-2">
          <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
            <label className="flex-1 min-w-48 flex gap-3 cursor-pointer py-1">
              <input type="checkbox" checked={p.estado === "hecho"} onChange={(e) => cambiar(p.clave, { estado: e.target.checked ? "hecho" : "", motivo: "" })} className="mt-0.5 w-5 h-5 shrink-0" />
              <span className="text-sm text-gray-800 break-words min-w-0">{i + 1}. {p.texto}{!p.obligatorio && <span className="ml-1 text-xs text-gray-500">(opcional)</span>}</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer py-1">
              <input type="checkbox" checked={p.estado === "noAplica"} onChange={(e) => cambiar(p.clave, { estado: e.target.checked ? "noAplica" : "", motivo: "" })} aria-label={`El paso ${i + 1} no aplica`} />No aplica
            </label>
          </div>
          {p.estado === "noAplica" && <input value={p.motivo} maxLength={500} onChange={(e) => cambiar(p.clave, { motivo: e.target.value })} aria-label={`Por qué no aplica el paso ${i + 1}`} placeholder="Por qué no aplica" className="input-field" />}
        </li>
      ))}</ol>
    </fieldset>
  );
}
