import { useCallback, useEffect, useState } from "react";
import { api } from "./mantenimiento";

// Datos de una ruta del servidor. Al cambiar de ruta no muestra los de la anterior.
export function useCarga(ruta) {
  const [estado, setEstado] = useState({});
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!ruta) return undefined;
    let vigente = true;
    api(ruta).then((datos) => vigente && setEstado({ ruta, datos }), (e) => vigente && setEstado({ ruta, error: e.message }));
    return () => { vigente = false; };
  }, [ruta, intento]);
  const reintentar = useCallback(() => { setEstado({}); setIntento((n) => n + 1); }, []);
  const actual = estado.ruta === ruta ? estado : {};
  return { datos: actual.datos, error: actual.error, reintentar };
}
