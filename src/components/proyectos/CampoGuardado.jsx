import { useEffect, useRef, useState } from "react";
import { Campo } from "../mantenimiento/Modal";

const ESPERA = 1200;

// Un texto que se guarda solo: al dejar de escribir y al salir del campo. Si falla, lo escrito se queda y se puede reintentar.
// Mientras no se esté escribiendo muestra lo último del servidor, que puede venir de otra persona.
export default function CampoGuardado({ label, valor, guardar, filas, soloLectura, ...props }) {
  const [texto, setTexto] = useState(null); // null: sin cambios propios
  const [estado, setEstado] = useState(""); // guardando | guardado | o el error
  const espera = useRef(null);
  const enviado = useRef(valor);
  const pendiente = useRef(null);
  const enviar = async (t) => {
    clearTimeout(espera.current);
    pendiente.current = null;
    if (t.trim() === enviado.current.trim()) return true;
    const antes = enviado.current;
    enviado.current = t;
    setEstado("guardando");
    try {
      await guardar(t);
      setEstado("guardado");
      return true;
    } catch (e) {
      enviado.current = antes;
      setEstado(e.message);
      return false;
    }
  };
  // Al cambiar de pestaña con algo recién escrito, se guarda igual.
  const ultimo = useRef(enviar);
  useEffect(() => { ultimo.current = enviar; });
  useEffect(() => () => { if (pendiente.current !== null) ultimo.current(pendiente.current); }, []);

  const Control = filas ? "textarea" : "input";
  const falla = estado && !["guardando", "guardado"].includes(estado);
  return (
    <div>
      <Campo label={label}>
        <Control {...props} rows={filas} readOnly={soloLectura} value={texto ?? valor} className="input-field"
          onFocus={() => { if (texto === null) enviado.current = valor; }}
          onChange={(e) => {
            const t = e.target.value;
            setTexto(t);
            setEstado("");
            pendiente.current = t;
            clearTimeout(espera.current);
            espera.current = setTimeout(() => enviar(t), ESPERA);
          }}
          onBlur={async () => { if (texto !== null && await enviar(texto)) setTexto((t) => (t === texto ? null : t)); }} />
      </Campo>
      <p className="text-xs text-gray-500 min-h-4" role="status">{estado === "guardando" ? "Guardando…" : estado === "guardado" ? "Guardado" : ""}</p>
      {falla && <p role="alert" className="text-sm text-red-600">No se guardó. {estado} <button type="button" onClick={() => enviar(texto)} className="underline">Reintentar</button></p>}
    </div>
  );
}
