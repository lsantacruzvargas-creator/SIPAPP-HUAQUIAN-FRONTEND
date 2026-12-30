import { useCallback, useEffect, useState } from "react";
import { Navigate, NavLink, useParams } from "react-router-dom";
import ErrorCarga from "../components/ErrorCarga";
import Catalogo from "../components/knowHow/Catalogo";
import Equipos from "../components/knowHow/Equipos";
import Pendientes from "../components/knowHow/Pendientes";
import { nombreEmpresa } from "../utils/activos";
import { getUsuario } from "../utils/fetchAuth";
import { puedeOrdenar } from "../utils/knowHow";
import { api } from "../utils/mantenimiento";

const SECCIONES = { equipos: "Equipos", "por-clasificar": "Por clasificar", catalogo: "Catálogo" };

export default function KnowHow() {
  const { seccion } = useParams();
  const ordena = puedeOrdenar(getUsuario()?.rol);
  const [catalogo, setCatalogo] = useState(null);
  const [empresas, setEmpresas] = useState([]);
  const [errores, setErrores] = useState({}); // { catalogo, empresas }

  const cargar = useCallback((cual, ruta, guardar) => api(ruta)
    .then((d) => { guardar(d); setErrores((prev) => ({ ...prev, [cual]: "" })); })
    .catch((e) => setErrores((prev) => ({ ...prev, [cual]: e.message }))), []);
  const recargar = useCallback(() => cargar("catalogo", "/know-how/arbol", setCatalogo), [cargar]);
  const cargarEmpresas = useCallback(() => cargar("empresas", "/empresas",
    (d) => setEmpresas(d.sort((a, b) => nombreEmpresa(a).localeCompare(nombreEmpresa(b), "es")))), [cargar]);
  useEffect(() => { recargar(); }, [recargar, seccion]); // otra persona pudo agregar algo mientras tanto
  useEffect(() => { cargarEmpresas(); }, [cargarEmpresas]);

  if (!SECCIONES[seccion] || (seccion !== "equipos" && !ordena)) return <Navigate to="/know-how/equipos" replace />;
  return (
    <div className="md:h-screen flex flex-col">
      <header className="px-4 md:px-6 pt-4 bg-white border-b border-gray-200 space-y-3 shrink-0">
        <h1 className={`text-xl font-semibold text-gray-800 ${ordena ? "" : "pb-3"}`}>Know-How</h1>
        {ordena && (
          <nav aria-label="Secciones de Know-How" className="flex flex-wrap gap-x-6 gap-y-2">
            {Object.entries(SECCIONES).map(([k, n]) => (
              <NavLink key={k} to={`/know-how/${k}`} className={({ isActive }) => `pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${isActive ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>{n}</NavLink>
            ))}
          </nav>
        )}
      </header>
      {errores.empresas && <ErrorCarga mensaje={`No se cargaron las empresas. ${errores.empresas}`} onReintentar={cargarEmpresas} />}
      {errores.catalogo && <ErrorCarga mensaje={errores.catalogo} onReintentar={recargar} />}
      {!catalogo && !errores.catalogo && <p className="text-sm text-gray-500 p-6">Cargando…</p>}
      {catalogo && seccion === "equipos" && <Equipos catalogo={catalogo} empresas={empresas} ordena={ordena} recargar={recargar} />}
      {catalogo && seccion === "por-clasificar" && <Pendientes catalogo={catalogo} empresas={empresas} recargar={recargar} />}
      {catalogo && seccion === "catalogo" && <Catalogo catalogo={catalogo} recargar={recargar} />}
    </div>
  );
}
