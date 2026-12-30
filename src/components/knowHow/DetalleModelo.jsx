import { nombreEmpresa } from "../../utils/activos";
import { cuantos, familiasEnOrden, nombreEquipo } from "../../utils/knowHow";
import { useCarga } from "../../utils/useCarga";
import ErrorCarga from "../ErrorCarga";
import ArchivosKnowHow from "./ArchivosKnowHow";
import Procedimientos from "./Procedimientos";

export default function DetalleModelo({ modelo, catalogo, ordena, onVer, onRegistrar, alCambiar }) {
  const { datos, error, reintentar, refrescar } = useCarga(`/know-how/modelos/${modelo._id}`);
  const equipos = catalogo.equipos.filter((e) => e.modelo === modelo._id);
  const ruta = [catalogo.marcas.find((m) => m._id === modelo.marca)?.nombre, familiasEnOrden(catalogo.familias).find((f) => f._id === modelo.familia)?.ruta];
  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-gray-500">{ruta.filter(Boolean).join(" › ")}</p>
          <h2 className="text-2xl font-bold text-gray-900">{modelo.nombre}</h2>
          {modelo.porRevisar && <p className="text-sm text-amber-700">Lo agregó un técnico. Falta que un responsable lo revise en Catálogo.</p>}
        </div>
        <button type="button" onClick={onRegistrar} className="btn-secondary">+ Registrar otro equipo</button>
      </div>
      <section>
        <h3 className="text-sm font-semibold text-gray-800 mb-2">{equipos.length ? cuantos(equipos.length, "equipo", "equipos") : "Todavía no hay equipos de este modelo"}</h3>
        <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 empty:hidden">
          {equipos.map((e) => (
            <li key={e._id}>
              <button type="button" onClick={() => onVer(e._id)} className="w-full text-left px-4 py-3 hover:bg-gray-50">
                <span className="block text-sm font-medium text-blue-700">{nombreEquipo(e)}</span>
                <span className="block text-xs text-gray-500">{[nombreEmpresa(e.empresa), e.activo?.nombre].filter(Boolean).join(" · ") || "Sin cliente registrado"}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-800">Procedimientos</h3>
        <Procedimientos modelo={modelo} catalogo={catalogo} alCambiar={alCambiar} />
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-gray-800">Manuales del modelo</h3>
        {error && <ErrorCarga mensaje={error} onReintentar={reintentar} className="" />}
        {datos && !datos.archivos.length && <p className="text-sm text-gray-500">No hay manuales cargados.</p>}
        {datos && <ArchivosKnowHow archivos={datos.archivos} ruta={`/know-how/modelos/${modelo._id}`} editar={ordena} onCambio={refrescar} textoAgregar="Agregar manual" />}
      </section>
    </div>
  );
}
