import { cuandoToca } from "../../utils/mantenimiento";
import { fechaHoyLima } from "../../utils/fecha";

// Próximos mantenimientos. `onAbrir` (opcional) lleva a la ficha del equipo.
export default function Proximos({ proximos, plantas = [], onAbrir }) {
  return (
    <ul className="divide-y divide-gray-100">
      {proximos.map((p) => {
        const planta = plantas.length > 1 && plantas.find((x) => x._id === p.equipo.planta)?.nombre;
        return (
          <li key={p._id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="min-w-0 basis-48 flex-1">
              {onAbrir
                ? <button type="button" onClick={() => onAbrir(p.equipo._id)} className="text-sm font-medium text-blue-700 hover:underline text-left break-words">{p.equipo.nombre}</button>
                : <p className="text-sm font-medium text-gray-900 break-words">{p.equipo.nombre}</p>}
              <p className="text-sm text-gray-600 break-words">{[p.paquete ? `${p.plan}: ${p.paquete}` : p.plan, planta].filter(Boolean).join(", ")}</p>
            </div>
            <span className="text-sm font-semibold text-gray-900">{p.proximo.objetivo == null && p.proximo.fecha < fechaHoyLima() && "Por programar, desde "}{cuandoToca(p.proximo, p.unidad)}</span>
          </li>
        );
      })}
    </ul>
  );
}
