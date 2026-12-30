import { useEffect, useRef } from "react";

// Mientras una ventana de pantalla completa está abierta, el botón Atrás del teléfono la cierra a ella
// (con `alVolver`, que puede preguntar antes) en vez de salir de la página y perder lo escrito.
export function useAtras(alVolver) {
  const volver = useRef(alVolver);
  useEffect(() => { volver.current = alVolver; });
  useEffect(() => {
    const { history, location } = window;
    const pagina = location.href;
    const marcar = () => history.pushState({ ...history.state, ventana: true }, "");
    const alCambiar = () => { if (location.href === pagina && !history.state?.ventana) { marcar(); volver.current(); } };
    const t = setTimeout(() => { marcar(); window.addEventListener("popstate", alCambiar); }, 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener("popstate", alCambiar);
      if (history.state?.ventana) history.back(); // si ya se fue a otra página, no hay nada que deshacer
    };
  }, []);
}
