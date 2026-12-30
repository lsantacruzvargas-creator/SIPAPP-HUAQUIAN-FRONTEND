import { useCallback, useEffect, useRef, useState } from "react";
import ErrorCarga from "../ErrorCarga";
import { avisar } from "../../utils/avisar";
import { formatearFechaHora } from "../../utils/fecha";
import { api } from "../../utils/mantenimiento";
import { useBorrador } from "../../utils/useBorrador";
import { etapaDe } from "../../utils/proyectos";

// `version`: cambia con cada cambio del proyecto, para traer lo que registró el sistema.
export default function BitacoraProyecto({ id, version }) {
  const [nota, setNota] = useBorrador(`nota:${id}`);
  const carga = useRef(0); // solo vale la última que se pidió
  const [eventos, setEventos] = useState(null);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(""); // nota | anteriores
  const [errorNota, setErrorNota] = useState("");

  const cargar = useCallback(() => {
    const esta = ++carga.current;
    return api(`/proyectos/${id}/bitacora`)
      .then((d) => { if (esta === carga.current) { setEventos(d.eventos); setHayMas(d.hayMas); setError(""); } })
      .catch((e) => { if (esta === carga.current) setError(e.message); });
  }, [id]);
  useEffect(() => { cargar(); }, [cargar, version]);

  const anteriores = async () => {
    setOcupado("anteriores");
    try {
      const d = await api(`/proyectos/${id}/bitacora?antes=${eventos.at(-1)._id}`);
      setEventos((prev) => [...prev, ...d.eventos]);
      setHayMas(d.hayMas);
    } catch (e) {
      avisar(e.message, { error: true });
    }
    setOcupado("");
  };
  const guardar = async (e) => {
    e.preventDefault();
    setOcupado("nota");
    setErrorNota("");
    try {
      await api(`/proyectos/${id}/notas`, "POST", { texto: nota });
      setNota("");
      await cargar();
    } catch (err) {
      setErrorNota(err.message);
    }
    setOcupado("");
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <form onSubmit={guardar} className="space-y-2">
        <label className="block">
          <span className="text-xs text-gray-500 block mb-1">Nota nueva. La ven todos los que participan en el proyecto, también los técnicos: no escribas montos.</span>
          <textarea required rows={3} maxLength={2000} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Qué pasó, qué se acordó con el cliente" className="input-field" />
        </label>
        <button type="submit" disabled={!!ocupado || !nota.trim()} className="btn-primary">{ocupado === "nota" ? "Guardando…" : "Guardar nota"}</button>
        {errorNota && <p role="alert" className="text-sm text-red-600">{errorNota}</p>}
      </form>
      {error && <ErrorCarga mensaje={error} onReintentar={cargar} className="" />}
      {!eventos && !error && <p className="text-sm text-gray-500">Cargando…</p>}
      <ul className="divide-y divide-gray-100">
        {(eventos || []).map((ev) => (
          <li key={ev._id} className="py-3">
            <p className={`text-sm break-words whitespace-pre-line ${ev.tipo === "nota" ? "text-gray-800 bg-gray-50 rounded-lg px-3 py-2" : "text-gray-600"}`}>{ev.texto}</p>
            <p className="text-xs text-gray-500 mt-1">
              {[ev.tipo === "nota" && "Nota", ev.usuario, formatearFechaHora(ev.fecha, { dateStyle: "short", timeStyle: "short" }), etapaDe(ev.etapa)?.nombre].filter(Boolean).join(" · ")}
            </p>
          </li>
        ))}
      </ul>
      {hayMas && <button type="button" onClick={anteriores} disabled={!!ocupado} className="btn-secondary">{ocupado === "anteriores" ? "Cargando…" : "Ver anteriores"}</button>}
    </div>
  );
}
