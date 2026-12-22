import { createContext, useContext, useState, useEffect } from "react";
import { fetchAuth, getToken, getUsuario } from "../utils/fetchAuth";

const IaContext = createContext(null);

export function IaProvider({ children }) {
  const usuarioId = getUsuario()?.id;
  const hayToken = Boolean(getToken());
  // `para` ata la respuesta al usuario que la pidió: al cambiar de sesión, la anterior deja de valer.
  const [respuesta, setRespuesta] = useState({ para: null, disponible: false });

  useEffect(() => {
    if (!hayToken) return;
    let vigente = true;
    fetchAuth("/ia/estado")
      .then(async (res) => (res.ok ? (await res.json()).disponible === true : false))
      .catch(() => false)
      .then((disponible) => {
        if (vigente) setRespuesta({ para: usuarioId, disponible });
      });
    return () => { vigente = false; };
  }, [usuarioId, hayToken]);

  const vigente = hayToken && respuesta.para === usuarioId;
  const valor = { disponible: vigente && respuesta.disponible, cargando: hayToken && !vigente };

  return <IaContext.Provider value={valor}>{children}</IaContext.Provider>;
}

// Mismo patrón que useSidebar: provider y hook en un archivo.
// eslint-disable-next-line react-refresh/only-export-components
export function useIa() {
  const ctx = useContext(IaContext);
  if (!ctx) throw new Error("useIa debe usarse dentro de <IaProvider>");
  return ctx;
}
