import { Link } from "react-router-dom";
import { useCarga } from "../../utils/useCarga";
import ErrorCarga from "../ErrorCarga";
import Documento from "./Documento";
import Proximos from "./Proximos";

function Tarjeta({ titulo, vacio, hay, children, className = "" }) {
  return (
    <section className={`card ${className}`}>
      <h2 className="text-base font-semibold text-gray-900 mb-1">{titulo}</h2>
      {hay ? children : <p className="text-sm text-gray-600 py-2">{vacio}</p>}
    </section>
  );
}

export default function Inicio({ onEquipo }) {
  const { datos, error, reintentar } = useCarga("/portal/resumen");
  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Mantenimiento de tus equipos</h1>
      {error && <ErrorCarga mensaje={error} onReintentar={reintentar} className="py-3" />}
      {!error && !datos && <p className="text-sm text-gray-500 mt-2">Cargando…</p>}
      {datos && (
        <>
          <p className="text-sm text-gray-600 mb-4">
            {datos.empresa}, {datos.limitado ? datos.plantas.map((p) => p.nombre).join(", ") || "sin plantas asignadas" : "todas las plantas"}. {datos.equipos === 1 ? "1 equipo registrado." : `${datos.equipos} equipos registrados.`}
          </p>
          <div className="grid gap-4 lg:grid-cols-2 items-start">
            <Tarjeta titulo="Próximos mantenimientos" hay={datos.proximos.length > 0} vacio="No hay mantenimientos previstos para los próximos 12 meses.">
              <Proximos proximos={datos.proximos} plantas={datos.plantas} onAbrir={onEquipo} />
              {datos.totalProximos > datos.proximos.length && <p className="text-sm text-gray-600 pt-2">Se muestran los {datos.proximos.length} más cercanos de {datos.totalProximos}. Los demás están en la ficha de cada equipo.</p>}
            </Tarjeta>
            <Tarjeta titulo="Trabajos programados y en curso" hay={datos.enCurso.length > 0} vacio="No hay trabajos programados ni en curso.">
              <ul className="divide-y divide-gray-100">{datos.enCurso.slice(0, 10).map((d) => <Documento key={d._id} doc={d} />)}</ul>
              {datos.enCurso.length > 10 && <Link to="/portal/documentos" className="text-sm text-blue-700 hover:underline">Ver los {datos.enCurso.length} en Documentos</Link>}
            </Tarjeta>
            <Tarjeta titulo="Documentos recientes" hay={datos.recientes.length > 0} vacio="Todavía no hay cotizaciones, órdenes de compra ni informes de tus equipos." className="lg:col-span-2">
              <ul className="divide-y divide-gray-100">{datos.recientes.map((d) => <Documento key={d._id} doc={d} />)}</ul>
              <Link to="/portal/documentos" className="text-sm text-blue-700 hover:underline inline-block pt-2">Ver todos los documentos</Link>
            </Tarjeta>
          </div>
        </>
      )}
    </>
  );
}
