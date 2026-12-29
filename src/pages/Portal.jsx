import { NavLink, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getUsuario, logout } from "../utils/fetchAuth";
import Avisos from "../components/Avisos";
import Inicio from "../components/portal/Inicio";
import Equipos from "../components/portal/Equipos";
import Documentos from "../components/portal/Documentos";

const SECCIONES = { inicio: "Inicio", equipos: "Equipos", documentos: "Documentos" };

// Portal de clientes: solo consulta. Tiene su propio marco, sin el menú ni los avisos del personal.
export default function Portal() {
  const { seccion = "inicio" } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  if (!SECCIONES[seccion]) return <Navigate to="/portal" replace />;
  const salir = () => { logout(); navigate("/login"); };

  return (
    <div className="min-h-screen bg-gray-50">
      <Avisos />
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-2.5">
            <img src={`${import.meta.env.BASE_URL}assets/logos/logo_huaquian.jpg`} alt="" className="w-9 h-9 rounded-lg object-contain" />
            <p className="font-bold text-gray-900 leading-tight">Huaquian<span className="block text-xs font-normal text-gray-600">Portal de clientes</span></p>
          </div>
          <nav aria-label="Secciones" className="flex gap-1 order-3 sm:order-none w-full sm:w-auto">
            {Object.entries(SECCIONES).map(([k, nombre]) => (
              <NavLink key={k} to={k === "inicio" ? "/portal" : `/portal/${k}`} end
                className={({ isActive }) => `flex-1 sm:flex-none text-center text-sm font-medium px-3 py-2.5 rounded-lg ${isActive ? "bg-blue-700 text-white" : "text-gray-700 hover:bg-gray-100"}`}>{nombre}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 min-w-0">
            <span className="text-sm text-gray-600 truncate max-w-40">{getUsuario()?.nombre}</span>
            <button type="button" onClick={salir} className="text-sm text-blue-700 hover:underline min-h-11">Salir</button>
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        {seccion === "inicio" && <Inicio onEquipo={(id) => navigate(`/portal/equipos?equipo=${id}`)} />}
        {seccion === "equipos" && <Equipos seleccion={params.get("equipo") || ""} onElegir={(id) => setParams(id ? { equipo: id } : {})} />}
        {seccion === "documentos" && <Documentos />}
      </main>
    </div>
  );
}
