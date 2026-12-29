import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import ErrorCarga from "../components/ErrorCarga";
import ListaProyectos from "../components/proyectos/ListaProyectos";
import ModalNuevoProyecto from "../components/proyectos/ModalNuevoProyecto";
import { avisar } from "../utils/avisar";
import { getUsuario } from "../utils/fetchAuth";
import { api } from "../utils/mantenimiento";
import { ESTADOS, ROLES_CREAN } from "../utils/proyectos";

export default function Proyectos() {
  // Los filtros van en la dirección: al volver de un proyecto la lista queda como estaba.
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const estado = ESTADOS[params.get("estado")] ? params.get("estado") : "activo";
  const [lista, setLista] = useState({ estado: "", proyectos: null, conteo: {} });
  const [error, setError] = useState("");
  const [creando, setCreando] = useState(!!params.get("equipo")); // desde la ficha de un equipo
  const crea = ROLES_CREAN.includes(getUsuario()?.rol);

  const cargar = useCallback((cual, vigente = () => true) => api(`/proyectos?estado=${cual}`)
    .then((d) => { if (vigente()) { setLista({ estado: cual, ...d }); setError(""); } })
    .catch((e) => { if (vigente()) setError(e.message); }), []);
  useEffect(() => {
    let vivo = true; // la respuesta de la pestaña anterior no pisa la de esta
    cargar(estado, () => vivo);
    return () => { vivo = false; };
  }, [estado, cargar]);

  const filtrar = (cambios) => {
    const p = new URLSearchParams(params);
    Object.entries(cambios).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    setParams(p, { replace: true });
  };
  const creado = (p) => {
    avisar(p.yaExistia ? `${p.codigo} ya se había creado en el intento anterior. Revisa sus datos: lo que cambiaste después no se guardó.` : `Se creó ${p.codigo}.`);
    navigate(`/proyectos/${p._id}`, { state: { volver: search } });
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-800">Proyectos</h1>
        {crea && (
          <div className="flex items-center gap-4">
            <Link to="/proyectos/plantillas" className="text-sm text-blue-600 hover:underline">Plantillas de tareas</Link>
            <button type="button" onClick={() => setCreando(true)} className="btn-primary">Nuevo proyecto</button>
          </div>
        )}
      </div>
      <nav aria-label="Estado de los proyectos" className="flex flex-wrap gap-x-6 gap-y-2 border-b border-gray-200">
        {Object.entries(ESTADOS).map(([k, n]) => (
          <button key={k} type="button" onClick={() => filtrar({ estado: k === "activo" ? "" : k, atrasados: "" })} aria-current={k === estado ? "page" : undefined}
            className={`pb-2.5 text-sm font-medium border-b-2 whitespace-nowrap ${k === estado ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
            {n}{lista.conteo[k] ? ` ${lista.conteo[k]}` : ""}
          </button>
        ))}
      </nav>
      {error ? <ErrorCarga mensaje={error} onReintentar={() => cargar(estado)} className="" /> : (
        <ListaProyectos proyectos={lista.estado === estado ? lista.proyectos : null} estado={estado} params={params} filtrar={filtrar} volver={search}
          onNuevo={crea ? () => setCreando(true) : undefined} />
      )}
      {creando && <ModalNuevoProyecto equipo={params.get("equipo")} onClose={() => { setCreando(false); filtrar({ equipo: "" }); }} onListo={creado} />}
    </div>
  );
}
