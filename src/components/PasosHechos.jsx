// Los pasos del procedimiento con que se hizo un informe. Son internos: el portal no los recibe y no van en el PDF ni el Excel.
const ESTADO = { hecho: ["✓", "text-green-700", "Hecho"], noAplica: ["–", "text-gray-500", "No aplica"], "": ["○", "text-amber-700", "Sin marcar"] };

export default function PasosHechos({ procedimiento, pasos }) {
  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
      <div>
        <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Pasos del procedimiento</h3>
        <p className="text-xs text-gray-500 mt-0.5">{procedimiento?.nombre}. Solo se ven dentro de SIPAPP: no salen en el PDF, el Excel ni el portal.</p>
      </div>
      <ol className="space-y-1.5">{pasos.map((p) => {
        const [icono, color, nombre] = ESTADO[p.estado] || ESTADO[""];
        return (
          <li key={p.clave} className="flex gap-2 text-sm text-gray-700">
            <span aria-hidden="true" className={`shrink-0 w-4 text-center font-semibold ${color}`}>{icono}</span>
            <span className="min-w-0 break-words">{p.texto} <span className={`text-xs ${color}`}>{p.estado === "noAplica" ? `${nombre}: ${p.motivo}` : nombre}</span></span>
          </li>
        );
      })}</ol>
    </section>
  );
}
