import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, NavLink, useParams } from "react-router-dom";
import { nombreEmpresa } from "../utils/activos";
import { api } from "../utils/mantenimiento";
import Planes from "../components/mantenimiento/Planes";
import HojasRuta from "../components/mantenimiento/HojasRuta";
import Estrategias from "../components/mantenimiento/Estrategias";
import DocumentosAnteriores from "../components/mantenimiento/DocumentosAnteriores";
import Tecnicos from "../components/mantenimiento/Tecnicos";

const CATALOGOS = ["planes", "hojas-ruta", "estrategias", "tecnicos"]; // rutas de /mantenimiento en el servidor
const SECCIONES = { planes: "Planes preventivos", "hojas-ruta": "Hojas de ruta", estrategias: "Estrategias", tecnicos: "Técnicos", documentos: "Documentos sin equipo" };

export default function Mantenimiento() {
  const { seccion } = useParams();
  const [datos, setDatos] = useState({});
  const [empresas, setEmpresas] = useState([]);
  const [error, setError] = useState("");

  const recargar = useCallback((cual) => api(`/mantenimiento/${cual}`).then((d) => setDatos((prev) => ({ ...prev, [cual]: d }))).catch((e) => setError(e.message)), []);
  useEffect(() => {
    CATALOGOS.forEach((c) => recargar(c));
    api("/empresas").then((d) => setEmpresas(d.sort((a, b) => nombreEmpresa(a).localeCompare(nombreEmpresa(b), "es")))).catch((e) => setError(e.message));
  }, [recargar]);

  const { planes, "hojas-ruta": hojas, estrategias, tecnicos } = datos;
  const especialidades = useMemo(() => [...new Set([
    ...(tecnicos || []).map((t) => t.especialidad), ...(hojas || []).flatMap((h) => h.tareas.map((t) => t.especialidad)),
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")), [tecnicos, hojas]);

  if (!SECCIONES[seccion]) return <Navigate to="/mantenimiento/planes" replace />;
  return (
    <div className="p-4 md:p-6 space-y-5">
      <h1 className="text-xl font-semibold text-gray-800">Mantenimiento</h1>
      <nav aria-label="Secciones de mantenimiento" className="flex gap-6 border-b border-gray-200 overflow-x-auto">
        {Object.entries(SECCIONES).map(([k, n]) => (
          <NavLink key={k} to={`/mantenimiento/${k}`} className={({ isActive }) => `pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${isActive ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>{n}</NavLink>
        ))}
      </nav>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {seccion === "planes" && <Planes datos={planes} hojas={hojas} estrategias={estrategias} empresas={empresas} recargar={() => recargar("planes")} />}
      {seccion === "hojas-ruta" && <HojasRuta datos={hojas} estrategias={estrategias || []} especialidades={especialidades} recargar={() => recargar("hojas-ruta")} />}
      {seccion === "estrategias" && <Estrategias datos={estrategias} recargar={() => recargar("estrategias")} />}
      {seccion === "tecnicos" && <Tecnicos datos={tecnicos} especialidades={especialidades} recargar={() => recargar("tecnicos")} />}
      {seccion === "documentos" && <DocumentosAnteriores empresas={empresas} />}
    </div>
  );
}
