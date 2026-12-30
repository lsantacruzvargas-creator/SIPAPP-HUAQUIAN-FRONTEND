import { useEffect, useRef, useState } from "react";
import { avisar } from "../../utils/avisar";
import { formatearFechaHora } from "../../utils/fecha";
import { bloquesEnBlanco, bloquesIniciales } from "../../utils/informeBloques";
import { tipoInformePorValor } from "../../utils/informesTecnicos";
import { nombreEquipo, ordenConEquipo } from "../../utils/knowHow";
import { api } from "../../utils/mantenimiento";
import { useDescartar } from "../../utils/useDescartar";
import { useInforme } from "../../utils/useInforme";
import CamposInforme from "../CamposInforme";
import ConfirmacionAccion from "../ConfirmacionAccion";
import CuerpoInforme from "../CuerpoInforme";
import ElegirGuia from "./ElegirGuia";
import GuiaPasos from "./GuiaPasos";
import MarcarPasos from "./MarcarPasos";

const enlace = "text-sm text-blue-600 hover:underline whitespace-nowrap";
const TABS = { guia: "Guía", trabajo: "Mi trabajo" };
const nuevaClave = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

// Dos paneles: lo que se hizo, solo para leer, y un informe en blanco del mismo tipo.
// Se parte de un informe (`guia`) o de un procedimiento (`plantilla`, de comoGuia), que además trae pasos para marcar.
// `informe`: el que se dejó en curso. `onListo` se llama al terminar o cancelar; `onClose`, al salir.
export default function PanelRepetir({ orden, equipo, guia: informeGuia, plantilla, informe, onClose, onListo }) {
  const guiaInicial = plantilla || informeGuia;
  const tipo = informe?.tipo || plantilla?.tipoInforme || informeGuia.tipo;
  const [ot] = useState(() => ordenConEquipo(orden, equipo));
  const [partida] = useState(() => (informe ? undefined : bloquesEnBlanco(guiaInicial.bloques?.length ? guiaInicial.bloques : bloquesIniciales(tipo, ot), tipo, ot)));
  const form = useInforme({ ordenTrabajo: ot, tipo, informe, bloquesDePartida: partida });
  const [pasos, setPasos] = useState(plantilla?.pasos || []);
  const [clave] = useState(nuevaClave);
  const [intentado, setIntentado] = useState(false); // si falló el primer guardado, el informe pudo quedar creado
  const [guia, setGuia] = useState(guiaInicial);
  const [viendoGuia, setViendoGuia] = useState(!!guiaInicial);
  const [tab, setTab] = useState(guiaInicial ? "guia" : "trabajo");
  const [guardado, setGuardado] = useState(informe && { _id: informe._id, codigo: informe.codigo, cuando: informe.fechaHoraGuardado });
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  const [cancelando, setCancelando] = useState(false);
  const [eligiendo, setEligiendo] = useState(false);

  // Lo último guardado, o cómo se abrió: los recuadros de fotos se agregan solos al mostrarse.
  const actual = JSON.stringify([form.contenido, pasos]);
  const [base, setBase] = useState(null);
  const ultimo = useRef(actual);
  useEffect(() => { ultimo.current = actual; }, [actual]);
  useEffect(() => { const t = setTimeout(() => setBase(ultimo.current), 0); return () => clearTimeout(t); }, []);
  const sucio = base !== null && actual !== base;
  const salir = () => { if (!ocupado) onClose(!!guardado); };
  const { cerrar, dialogo, ventana } = useDescartar(sucio, salir);
  useEffect(() => {
    if (!sucio) return undefined;
    const avisarAlSalir = (e) => e.preventDefault();
    window.addEventListener("beforeunload", avisarAlSalir);
    return () => window.removeEventListener("beforeunload", avisarAlSalir);
  }, [sucio]);
  const botonSalir = useRef(null);
  useEffect(() => { botonSalir.current.focus(); }, []);

  const guardar = async (terminar) => {
    setOcupado(terminar ? "terminar" : "guardar");
    setError("");
    try {
      const cuerpo = { ...form.contenido, pasos: pasos.map(({ clave: c, estado, motivo }) => ({ clave: c, estado, motivo })), terminar };
      setIntentado(true);
      const r = guardado ? await api(`/know-how/repeticiones/${guardado._id}`, "PUT", cuerpo)
        : await api("/know-how/repeticiones", "POST", { ...cuerpo, clave, equipo: equipo._id, orden: orden._id, ...(plantilla ? { procedimiento: plantilla._id } : { guia: informeGuia._id }) });
      if (terminar) {
        avisar(`Se terminó el informe ${r.codigo}. Queda por aprobar.`);
        onListo(r);
        return;
      }
      setGuardado({ _id: r._id, codigo: r.codigo, cuando: r.fechaHoraGuardado });
      setPasos(r.pasos);
      setBase(JSON.stringify([form.contenido, r.pasos]));
    } catch (e) {
      if (e.datos?.pasos) { setPasos(e.datos.pasos); setTab("trabajo"); }
      setError(e.datos?.pasos ? e.message : `${e.message} Lo que escribiste sigue en pantalla.`);
    }
    setOcupado("");
  };
  const cancelar = async () => {
    setOcupado("cancelar");
    setError("");
    try {
      const r = guardado ? await api(`/know-how/repeticiones/${guardado._id}/cancelar`, "POST")
        : intentado ? await api("/know-how/repeticiones/cancelar", "POST", { clave }) : {};
      avisar(r.codigo ? `Se canceló. El informe ${r.codigo} quedó anulado.` : "Se canceló. No se guardó nada.");
      onListo(null);
    } catch (e) { setError(e.message); setOcupado(""); }
  };

  const conGuia = viendoGuia && guia;
  // En pantallas angostas los dos siguen en su sitio, uno encima del otro: cambiar de pestaña conserva lo escrito y hasta dónde se leyó.
  const panel = (cual) => `absolute inset-0 lg:static lg:flex-1 min-w-0 overflow-y-auto ${conGuia && tab !== cual ? "invisible lg:visible" : ""}`;
  return (
    <div className="fixed inset-0 z-[70] bg-gray-50 flex flex-col" role="dialog" aria-modal="true" aria-label="Repetir procedimiento" ref={ventana}
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } }}>
      <header className="shrink-0 bg-white border-b border-gray-200 px-4 lg:px-6 py-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-semibold text-gray-800">{tipoInformePorValor(tipo)?.label || "Informe técnico"}{guardado && `, ${guardado.codigo}`}</h2>
          <p className="text-sm text-gray-600 break-words">{equipo.marca} {equipo.modelo} · {nombreEquipo(equipo)} · OT {orden.numeroOT || orden.codigo}</p>
        </div>
        <button type="button" ref={botonSalir} onClick={cerrar} className="btn-secondary shrink-0">Salir</button>
      </header>

      {conGuia && (
        <div role="tablist" className="lg:hidden shrink-0 flex bg-white border-b border-gray-200">
          {Object.entries(TABS).map(([k, n]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`flex-1 py-3 text-sm font-medium border-b-2 ${tab === k ? "border-blue-600 text-blue-600" : "border-transparent text-gray-500"}`}>{n}</button>
          ))}
        </div>
      )}

      <div className="relative flex-1 min-h-0 flex">
        {conGuia && (
          <section key={guia._id} aria-label="Guía" className={`${panel("guia")} bg-gray-100 lg:border-r-2 border-gray-300`}>
            <div className="sticky top-0 z-10 bg-gray-100 border-b border-gray-200 px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              <p className="text-sm text-gray-700 mr-auto"><b className="font-semibold">Guía: {guia.codigo || guia.nombre}</b><span className="hidden sm:inline">, solo para leer</span></p>
              <button type="button" onClick={() => setEligiendo(true)} className={enlace}>Cambiar guía</button>
              <button type="button" onClick={() => { setViendoGuia(false); setTab("trabajo"); }} className={enlace}>Quitar guía</button>
            </div>
            <div className="p-4">{guia.codigo ? <CuerpoInforme informe={guia} /> : <GuiaPasos recursos={guia.recursos} pasos={guia.pasos} />}</div>
          </section>
        )}
        <section aria-label="Mi trabajo" className={panel("trabajo")}>
          <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="text-sm text-gray-700 mr-auto"><b className="font-semibold">Mi trabajo</b></p>
            {!viendoGuia && <button type="button" className={enlace} onClick={() => { if (guia) { setViendoGuia(true); setTab("guia"); } else setEligiendo(true); }}>Ver guía</button>}
          </div>
          <div className={`p-4 mx-auto ${form.porBloques ? "max-w-6xl" : "max-w-4xl"}`}>{pasos.length > 0 && <MarcarPasos pasos={pasos} onChange={setPasos} bloqueado={!!ocupado} />}<CamposInforme form={form} soloLectura={!!ocupado} /></div>
        </section>
      </div>

      <footer className="shrink-0 bg-white border-t border-gray-200 px-4 lg:px-6 py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={() => { setError(""); setCancelando(true); }} disabled={!!ocupado} className="text-sm text-red-600 hover:underline py-2 mr-auto disabled:opacity-50">Cancelar todo</button>
        {error && !cancelando && <p role="alert" className="text-sm text-red-600 basis-full order-first">{error}</p>}
        {!error && guardado && <p role="status" className="text-xs text-gray-500 basis-full order-first sm:basis-auto sm:order-none">{sucio ? "Hay cambios sin guardar" : `Avance guardado: ${formatearFechaHora(guardado.cuando)}`}</p>}
        <button type="button" onClick={() => guardar(false)} disabled={!!ocupado} className="btn-secondary disabled:opacity-50">{ocupado === "guardar" ? "Guardando…" : "Guardar avance"}</button>
        <button type="button" onClick={() => guardar(true)} disabled={!!ocupado} className="btn-primary">{ocupado === "terminar" ? "Terminando…" : "Terminar"}</button>
      </footer>

      {eligiendo && <ElegirGuia equipo={equipo} plantilla={plantilla} actual={viendoGuia ? guia?._id : undefined} onClose={() => setEligiendo(false)} onElegir={(otra) => { setGuia(otra); setViendoGuia(true); setTab("guia"); setEligiendo(false); }} />}
      {cancelando && (
        <ConfirmacionAccion textoConfirmar="Cancelar todo" textoCancelar="Seguir trabajando" procesando={ocupado === "cancelar"} error={error} onCancelar={() => { setCancelando(false); setError(""); }} onConfirmar={cancelar}
          mensaje={guardado ? `¿Cancelar todo? El informe ${guardado.codigo} quedará anulado y se perderá lo que llenaste. El informe de guía no cambia.` : "¿Cancelar todo? Se perderá lo que llenaste. El informe de guía no cambia."} />
      )}
      {dialogo}
    </div>
  );
}
