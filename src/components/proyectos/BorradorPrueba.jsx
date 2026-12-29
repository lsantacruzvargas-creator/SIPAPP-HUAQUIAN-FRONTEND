import { useState } from "react";
import ConfirmacionAccion from "../ConfirmacionAccion";
import { avisar } from "../../utils/avisar";
import { fechaHoyLima } from "../../utils/fecha";
import { cuantos, RESULTADOS } from "../../utils/proyectos";
import { useBorrador } from "../../utils/useBorrador";
import { Campo } from "../mantenimiento/Modal";
import CampoGuardado from "./CampoGuardado";
import ResultadoPunto from "./ResultadoPunto";

const ELEGIDO = { conforme: "bg-green-700 text-white border-green-700", no_conforme: "bg-red-600 text-white border-red-600", no_aplica: "bg-gray-600 text-white border-gray-600" };

function Punto({ punto, numero, ruta, cambiar, puede }) {
  const [marcando, setMarcando] = useState(null); // lo que se ve mientras el servidor confirma
  const [anota, setAnota] = useState(false);
  const [quitando, setQuitando] = useState(false);
  const resultado = marcando || punto.resultado;
  const marcar = async (nuevo) => {
    if (nuevo === resultado) return;
    setMarcando(nuevo);
    try {
      await cambiar(ruta, "PATCH", { resultado: nuevo });
    } catch (e) {
      avisar(`No se guardó el resultado de "${punto.texto}". ${e.message}`, { error: true });
    }
    setMarcando(null);
  };
  const quitar = async () => {
    setQuitando(true);
    try {
      await cambiar(ruta, "DELETE");
      avisar(`Se quitó "${punto.texto}" de la prueba.`);
    } catch (e) {
      avisar(e.message, { error: true });
      setQuitando(false);
    }
  };
  const conObservacion = anota || punto.observacion || resultado === "no_conforme";
  if (!puede) {
    return (
      <li className="py-3 text-sm flex flex-wrap justify-between gap-x-4">
        <span className="text-gray-800 break-words min-w-0">{numero}. {punto.texto}</span><ResultadoPunto resultado={punto.resultado} />
        {punto.observacion && <span className="basis-full text-gray-600 whitespace-pre-line break-words">{punto.observacion}</span>}
      </li>
    );
  }
  return (
    <li className="py-4 space-y-2">
      <fieldset>
        <legend className="text-sm text-gray-800 break-words mb-2">{numero}. {punto.texto}</legend>
        <div className="grid grid-cols-3 gap-2 max-w-md">
          {Object.entries(RESULTADOS).map(([k, n]) => (
            <label key={k} className={`cursor-pointer flex items-center justify-center rounded-lg border px-2 py-2.5 text-sm font-medium text-center focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-1 ${resultado === k ? ELEGIDO[k] : "bg-white text-gray-700 border-gray-300"}`}>
              <input type="radio" name={`punto-${punto._id}`} className="sr-only" checked={resultado === k} onChange={() => marcar(k)} />{n}
            </label>
          ))}
        </div>
      </fieldset>
      {conObservacion
        ? <CampoGuardado label={resultado === "no_conforme" ? "Qué se observó (obligatorio)" : "Observación"} valor={punto.observacion} filas={2} maxLength={1000} guardar={(observacion) => cambiar(ruta, "PATCH", { observacion })} />
        : (
          <p className="flex flex-wrap gap-x-4">
            <button type="button" onClick={() => setAnota(true)} aria-label={`Agregar observación: ${punto.texto}`} className="text-sm text-blue-600 hover:underline py-1">Agregar observación</button>
            {!resultado && <button type="button" onClick={quitar} disabled={quitando} aria-label={`Quitar: ${punto.texto}`} className="text-sm text-blue-600 hover:underline py-1">{quitando ? "Quitando…" : "Quitar"}</button>}
          </p>
        )}
    </li>
  );
}

function AgregarPunto({ prueba, cambiar }) {
  const [texto, setTexto] = useBorrador(`punto:${prueba._id}`);
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  const agregar = async (que, body) => {
    setOcupado(que);
    setError("");
    try {
      await cambiar(`/pruebas/${prueba._id}/puntos`, "POST", body);
      if (que === "uno") setTexto("");
      avisar(que === "uno" ? "Punto agregado." : "Puntos agregados.");
    } catch (e) {
      setError(e.message);
    }
    setOcupado("");
  };
  return (
    <div className="space-y-2">
      <form onSubmit={(e) => { e.preventDefault(); agregar("uno", { texto }); }} className="flex flex-wrap items-center gap-3">
        <input required maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Punto nuevo" placeholder="Otra cosa que se va a probar" className="input-field basis-full sm:basis-0 sm:grow" />
        <button type="submit" disabled={!!ocupado || !texto.trim()} className="btn-secondary">{ocupado === "uno" ? "Agregando…" : "Agregar punto"}</button>
      </form>
      {prueba.puntosQueFaltan > 0 && (
        <button type="button" disabled={!!ocupado} onClick={() => agregar("todos", { todos: true })} className="text-sm text-blue-600 hover:underline py-1">
          {ocupado === "todos" ? "Agregando…" : prueba.puntosQueFaltan === 1 ? "Agregar el punto de la lista del proyecto que falta" : `Agregar los otros ${prueba.puntosQueFaltan} puntos de la lista del proyecto`}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

// Se llena en planta desde el celular, entre varios: cada respuesta se guarda sola.
export default function BorradorPrueba({ prueba, proyecto, cambiar, onDescartar }) {
  const [cerrando, setCerrando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [fecha, setFecha] = useState(prueba.fecha || "");
  const { puede } = proyecto;
  const ruta = `/pruebas/${prueba._id}`;
  const listos = prueba.puntos.filter((p) => p.resultado).length;
  const mal = prueba.puntos.filter((p) => p.resultado === "no_conforme").length;
  const guardarDato = (campo) => (valor) => cambiar(ruta, "PATCH", { [campo]: valor });
  const guardarFecha = async () => {
    if (fecha === prueba.fecha) return;
    try {
      await cambiar(ruta, "PATCH", { fecha });
    } catch (e) {
      avisar(e.message, { error: true });
      setFecha(prueba.fecha);
    }
  };
  const cerrar = async () => {
    setProcesando(true);
    setError("");
    try {
      await cambiar(`${ruta}/cerrar`, "POST");
      avisar(mal ? "Prueba cerrada con observaciones." : "Prueba cerrada: conforme.");
    } catch (e) {
      setError(e.message);
      setProcesando(false);
    }
  };

  return (
    <div className="rounded-lg border border-blue-200 p-4 space-y-4">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-800">Prueba {prueba.numero}, en curso</h3>
        <p className="text-sm text-gray-600">{listos} de {cuantos(prueba.puntos.length, "punto", "puntos")} con resultado</p>
      </div>
      {puede.probar && <p className="text-xs text-gray-500">Cada respuesta se guarda sola. Pueden llenarla varias personas a la vez.</p>}
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3">
        <Campo label="Fecha de la prueba"><input type="date" required max={fechaHoyLima()} readOnly={!puede.probar} value={fecha} onChange={(e) => setFecha(e.target.value)} onBlur={guardarFecha} className="input-field" /></Campo>
        <CampoGuardado label="Participantes" valor={prueba.participantes} maxLength={500} soloLectura={!puede.probar} guardar={guardarDato("participantes")} />
        <CampoGuardado label="Representante del cliente" valor={prueba.representanteCliente} maxLength={200} soloLectura={!puede.probar} guardar={guardarDato("representanteCliente")} />
      </div>
      {!prueba.puntos.length && <p className="text-sm text-gray-600">La lista está vacía: agrega lo que se va a probar.</p>}
      <ol className="divide-y divide-gray-100 border-y border-gray-100">
        {prueba.puntos.map((p, i) => <Punto key={p._id} punto={p} numero={i + 1} ruta={`${ruta}/puntos/${p._id}`} cambiar={cambiar} puede={puede.probar} />)}
      </ol>
      {puede.probar && <AgregarPunto prueba={prueba} cambiar={cambiar} />}
      {prueba.falta && <p className="text-sm text-gray-700">{prueba.falta}</p>}
      {puede.cerrarPrueba ? (
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" disabled={!!prueba.falta} onClick={() => { setError(""); setCerrando(true); }} className="btn-primary">Cerrar prueba</button>
          <button type="button" onClick={onDescartar} className="text-sm text-red-600 hover:underline py-1">Descartar borrador</button>
        </div>
      ) : puede.probar && <p className="text-sm text-gray-600">Cuando esté completa, la cierra quien lleva el proyecto.</p>}
      {cerrando && (
        <ConfirmacionAccion textoConfirmar="Cerrar prueba" procesando={procesando} error={error} onCancelar={() => setCerrando(false)} onConfirmar={cerrar}
          mensaje={`${mal ? `Quedará con observaciones en ${cuantos(mal, "punto", "puntos")} y hará falta otra prueba.` : "Quedará conforme."} Después no se puede cambiar; solo Jefatura puede reabrirla.`} />
      )}
    </div>
  );
}
