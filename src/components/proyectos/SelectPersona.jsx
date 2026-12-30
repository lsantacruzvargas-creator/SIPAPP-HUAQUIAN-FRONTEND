// `valor`: la persona asignada ({ _id, nombre }), que se muestra aunque ya no esté en la lista de activas.
export default function SelectPersona({ personas, valor, onCambio, vacio = "Sin asignar", ...resto }) {
  const lista = !valor?._id || personas.some((p) => p._id === valor._id) ? personas : [valor, ...personas];
  return (
    <select value={valor?._id || ""} onChange={(e) => onCambio(lista.find((p) => p._id === e.target.value) || null)} className="input-field" {...resto}>
      <option value="">{vacio}</option>
      {lista.map((p) => <option key={p._id} value={p._id}>{p.nombre}</option>)}
    </select>
  );
}
