import { useEffect, useState } from "react";
import { getUsuario } from "./fetchAuth";

// Texto a medio escribir que sobrevive a cambiar de pestaña o de página, hasta cerrar la aplicación.
// Es de cada usuario: otra persona en el mismo equipo no lo ve.
export function useBorrador(clave) {
  const [llave] = useState(() => `borrador:${getUsuario()?.id}:${clave}`);
  const [texto, setTexto] = useState(() => sessionStorage.getItem(llave) || "");
  useEffect(() => {
    if (texto) sessionStorage.setItem(llave, texto);
    else sessionStorage.removeItem(llave);
  }, [llave, texto]);
  return [texto, setTexto];
}
