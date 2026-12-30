import { useEffect, useState } from "react";

const DURACION = 7000;

// Muestra el último mensaje de `avisar()`. z-[210]: por encima de las confirmaciones.
export default function Avisos() {
  const [aviso, setAviso] = useState(null);
  const cerrar = () => setAviso(null);

  useEffect(() => {
    const recibir = ({ detail }) => setAviso((actual) => (!detail.olvidarLocal ? detail : actual?.accion?.local ? null : actual));
    window.addEventListener("app:aviso", recibir);
    return () => window.removeEventListener("app:aviso", recibir);
  }, []);
  useEffect(() => {
    if (!aviso || aviso.error) return undefined;
    const reloj = setTimeout(cerrar, aviso.accion ? DURACION * 2 : DURACION);
    return () => clearTimeout(reloj);
  }, [aviso]);

  return (
    <div className="fixed top-4 inset-x-4 z-[210] flex justify-center pointer-events-none" role={aviso?.error ? "alert" : "status"}>
      {aviso && (
        <div className={`pointer-events-auto max-w-xl flex items-start gap-4 rounded-xl px-4 py-3 text-sm text-white shadow-lg ${aviso.error ? "bg-red-700" : "bg-slate-800 border border-slate-600"}`}>
          <p className="break-words min-w-0">{aviso.texto}</p>
          {aviso.accion && <button type="button" onClick={() => { cerrar(); aviso.accion.hacer(); }} className="font-semibold underline shrink-0">{aviso.accion.texto}</button>}
          <button type="button" onClick={cerrar} aria-label="Cerrar aviso" className="shrink-0 opacity-80 hover:opacity-100">✕</button>
        </div>
      )}
    </div>
  );
}
