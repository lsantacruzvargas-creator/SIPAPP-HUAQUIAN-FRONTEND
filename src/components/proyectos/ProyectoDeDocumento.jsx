import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ErrorCarga from "../ErrorCarga";
import { avisar } from "../../utils/avisar";
import { getUsuario } from "../../utils/fetchAuth";
import { api } from "../../utils/mantenimiento";
import { DOCUMENTOS, puedeVerProyectos, resumenEnlace } from "../../utils/proyectos";

// En el detalle de una cotización u OT (`tipo`: cotizacion | ot): su proyecto, o enlazarla a uno.
// `version` cambia cuando el documento se guardó por otro lado.
export default function ProyectoDeDocumento({ tipo, id, version }) {
  const [datos, setDatos] = useState(null);
  const [elegido, setElegido] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const ve = puedeVerProyectos(getUsuario()?.rol);

  useEffect(() => {
    if (!ve) return undefined;
    let vigente = true;
    api(`/proyectos/de/${tipo}/${id}`).then((d) => { if (vigente) { setDatos(d); setError(""); } }).catch((e) => { if (vigente) setError(e.message); });
    return () => { vigente = false; };
  }, [ve, tipo, id, version, intento]);

  if (!ve || (!datos && !error) || (datos && !datos.proyecto && !datos.enlaza)) return null;

  const enlazar = async () => {
    setGuardando(true);
    try {
      const p = await api(`/proyectos/${elegido}/documentos`, "POST", { tipo, documento: id });
      avisar(`La ${DOCUMENTOS[tipo].uno} quedó en ${p.codigo}. ${resumenEnlace(p.enlace)}`.trim());
      setElegido("");
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setIntento((n) => n + 1);
    setGuardando(false);
  };

  const p = datos?.proyecto;
  return (
    <section className="space-y-3" aria-busy={guardando}>
      <div className="flex items-center gap-2">
        <span className="w-1.5 h-5 rounded-full bg-blue-500" />
        <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Proyecto</h2>
      </div>
      {error && <ErrorCarga mensaje={error} onReintentar={() => setIntento((n) => n + 1)} className="" />}
      {p && (p.ver
        ? <Link to={`/proyectos/${p._id}?tab=servicios`} className="text-sm text-blue-600 hover:underline break-words">{p.codigo}, {p.titulo}</Link>
        : <p className="text-sm text-gray-700">{p.codigo}</p>)}
      {datos && !p && datos.motivo && <p className="text-sm text-gray-500">Sin proyecto. {datos.motivo}</p>}
      {datos && !p && !datos.motivo && (datos.opciones.length === 0
        ? <p className="text-sm text-gray-500">Sin proyecto. Este cliente no tiene proyectos activos.</p>
        : (
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Proyecto al que se enlaza" value={elegido} onChange={(e) => setElegido(e.target.value)} disabled={guardando} className="input-field flex-1 min-w-0">
              <option value="">Sin proyecto</option>
              {datos.opciones.map((o) => <option key={o._id} value={o._id}>{o.codigo}, {o.titulo}</option>)}
            </select>
            <button type="button" onClick={enlazar} disabled={!elegido || guardando} className="btn-secondary disabled:opacity-50">{guardando ? "Enlazando…" : "Enlazar"}</button>
          </div>
        ))}
    </section>
  );
}
