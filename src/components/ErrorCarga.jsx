// Una carga que falló no es lo mismo que "sin registros": dice la causa y deja intentar de nuevo.
export default function ErrorCarga({ mensaje, onReintentar, className = "p-3" }) {
  return (
    <div role="alert" className={`text-sm text-left flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      <p className="text-red-600">{mensaje}</p>
      <button type="button" onClick={onReintentar} className="btn-secondary">Reintentar</button>
    </div>
  );
}
