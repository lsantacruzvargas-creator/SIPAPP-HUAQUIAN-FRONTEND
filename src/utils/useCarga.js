import { useCallback, useEffect, useState } from "react";
import { api } from "./mantenimiento";

// Datos de una ruta del servidor. Al cambiar de ruta no muestra los de la anterior.
export function useCarga(ruta) {
  const [estado, setEstado] = useState({});
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!ruta) return undefined;
    let vigente = true;
    api(ruta).then((datos) => vigente && setEstado({ ruta, datos }), (e) => vigente && setEstado((prev) => ({ ruta, error: e.message, datos: prev.ruta === ruta ? prev.datos : undefined })));
    return () => { vigente = false; };
  }, [ruta, intento]);
  const reintentar = useCallback(() => { setEstado({}); setIntento((n) => n + 1); }, []);
  // Vuelve a leer sin quitar lo que se ve: para cuando hay algo abierto dentro que no debe perderse.
  const refrescar = useCallback(() => setIntento((n) => n + 1), []);
  const actual = estado.ruta === ruta ? estado : {};
  return { datos: actual.datos, error: actual.error, reintentar, refrescar };
}
