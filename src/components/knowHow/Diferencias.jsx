// La ficha del activo y el equipo dicen cosas distintas: la persona elige qué queda. `valor`: { serie, aceptaModelo }.
export default function Diferencias({ diferencias: { serie, modelo }, valor, onCambio }) {
  return (
    <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3 text-sm text-gray-800">
      <p className="font-medium">La ficha del activo no coincide con este equipo.</p>
      {serie && (
        <fieldset className="space-y-1.5">
          <legend className="mb-1">¿Cuál es la serie correcta? Quedará en los dos lados.</legend>
          {[["Know-How", serie.knowHow], ["la ficha del activo", serie.activo]].map(([de, s]) => (
            <label key={de} className="flex items-center gap-2">
              <input type="radio" name="serie-correcta" checked={valor.serie === s} onChange={() => onCambio({ ...valor, serie: s })} />
              <span><strong>{s}</strong>, la de {de}</span>
            </label>
          ))}
        </fieldset>
      )}
      {modelo && (
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-0.5" checked={!!valor.aceptaModelo} onChange={(e) => onCambio({ ...valor, aceptaModelo: e.target.checked })} />
          <span>La ficha dice <strong>{modelo.activo}</strong>. Es el mismo equipo: cambiarla a <strong>{modelo.knowHow}</strong>.</span>
        </label>
      )}
    </div>
  );
}
