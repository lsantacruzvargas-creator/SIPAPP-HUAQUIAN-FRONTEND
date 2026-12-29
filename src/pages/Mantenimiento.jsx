import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, NavLink, useParams } from "react-router-dom";
import ErrorCarga from "../components/ErrorCarga";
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
  const [errores, setErrores] = useState({}); // por catálogo, y "empresas"

  const cargar = useCallback((cual, ruta, guardar) => api(ruta)
    .then((d) => { guardar(d); setErrores((prev) => ({ ...prev, [cual]: "" })); })
    .catch((e) => setErrores((prev) => ({ ...prev, [cual]: e.message }))), []);
  const recargar = useCallback((cual) => cargar(cual, `/mantenimiento/${cual}`, (d) => setDatos((prev) => ({ ...prev, [cual]: d }))), [cargar]);
  const cargarEmpresas = useCallback(() => cargar("empresas", "/empresas",
    (d) => setEmpresas(d.sort((a, b) => nombreEmpresa(a).localeCompare(nombreEmpresa(b), "es")))), [cargar]);
  const cargarTodo = useCallback(() => { CATALOGOS.forEach(recargar); cargarEmpresas(); }, [recargar, cargarEmpresas]);
  useEffect(() => { cargarTodo(); }, [cargarTodo]);

  const { planes, "hojas-ruta": hojas, estrategias, tecnicos } = datos;
  const especialidades = useMemo(() => [...new Set([
    ...(tecnicos || []).map((t) => t.especialidad), ...(hojas || []).flatMap((h) => h.tareas.map((t) => t.especialidad)),
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")), [tecnicos, hojas]);

  // Lo que falta de otras secciones deja formularios incompletos; el error de la propia sale en su tabla.
  const apoyo = Object.entries(errores).find(([k, e]) => e && k !== seccion)?.[1];
  const de = (cual) => ({ error: errores[cual], recargar: () => recargar(cual) });

  if (!SECCIONES[seccion]) return <Navigate to="/mantenimiento/planes" replace />;
  return (
    <div className="p-4 md:p-6 space-y-5">
      <h1 className="text-xl font-semibold text-gray-800">Mantenimiento</h1>
      <nav aria-label="Secciones de mantenimiento" className="flex flex-wrap gap-x-6 gap-y-2 border-b border-gray-200">
        {Object.entries(SECCIONES).map(([k, n]) => (
          <NavLink key={k} to={`/mantenimiento/${k}`} className={({ isActive }) => `pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${isActive ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>{n}</NavLink>
        ))}
      </nav>
      {apoyo && <ErrorCarga mensaje={`No se cargaron todos los datos de apoyo. ${apoyo}`} onReintentar={cargarTodo} className="" />}
      {seccion === "planes" && <Planes datos={planes} hojas={hojas} estrategias={estrategias} empresas={empresas} {...de("planes")} />}
      {seccion === "hojas-ruta" && <HojasRuta datos={hojas} estrategias={estrategias || []} especialidades={especialidades} {...de("hojas-ruta")} />}
      {seccion === "estrategias" && <Estrategias datos={estrategias} {...de("estrategias")} />}
      {seccion === "tecnicos" && <Tecnicos datos={tecnicos} especialidades={especialidades} {...de("tecnicos")} />}
      {seccion === "documentos" && <DocumentosAnteriores empresas={empresas} />}
    </div>
  );
}
