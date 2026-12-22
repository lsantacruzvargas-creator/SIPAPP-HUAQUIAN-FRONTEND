import { createContext, useContext, useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { fetchAuth, getToken } from "../utils/fetchAuth";
import { debeConsultarEstado } from "../utils/asistente";
import { liberarPdfs } from "../utils/pdfManuales";
import { olvidarConsulta } from "../utils/manuales";

const IaContext = createContext(null);

// Se monta una sola vez sobre <Routes>. Sin listeners ni temporizadores: cada cambio de ruta
// (login, logout y 401 también navegan) compara el token actual con el último consultado.
export function IaProvider({ children }) {
  const location = useLocation();
  const tokenActual = getToken();
  const tokenConsultado = useRef(null);
  // `token` ata la respuesta a la sesión que la pidió; si la sesión cambió, deja de valer.
  const [respuesta, setRespuesta] = useState({ token: null, disponible: false });

  useEffect(() => {
    const token = getToken();
    const accion = debeConsultarEstado({ tokenActual: token, tokenConsultado: tokenConsultado.current });
    // Las Object URL y la última consulta de manuales son de la sesión que las creó.
    if (accion === "limpiar" || (accion === "consultar" && tokenConsultado.current)) {
      liberarPdfs();
      olvidarConsulta();
    }
    if (accion === "limpiar") tokenConsultado.current = null;
    if (accion !== "consultar") return;
    tokenConsultado.current = token;
    fetchAuth("/ia/estado")
      .then(async (res) => (res.ok ? (await res.json()).disponible === true : false))
      .catch(() => false)
      .then((disponible) => {
        if (getToken() === token) setRespuesta({ token, disponible });
      });
  }, [location]);

  const vigente = Boolean(tokenActual) && respuesta.token === tokenActual;
  const valor = { disponible: vigente && respuesta.disponible, cargando: Boolean(tokenActual) && !vigente };

  return <IaContext.Provider value={valor}>{children}</IaContext.Provider>;
}

// Mismo patrón que useSidebar: provider y hook en un archivo.
// eslint-disable-next-line react-refresh/only-export-components
export function useIa() {
  const ctx = useContext(IaContext);
  if (!ctx) throw new Error("useIa debe usarse dentro de <IaProvider>");
  return ctx;
}
