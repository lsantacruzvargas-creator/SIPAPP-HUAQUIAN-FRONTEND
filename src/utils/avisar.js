// Aviso fijo en pantalla (components/Avisos.jsx): se ve sin importar dónde esté la página ni si la
// ventana que lo lanzó ya se cerró. `accion`: { texto, hacer }. Uno de error queda hasta cerrarlo.
export const avisar = (texto, { error = false, accion } = {}) =>
  window.dispatchEvent(new CustomEvent("app:aviso", { detail: { texto, error, accion } }));

// Para una `accion` con `local: true`, que solo sirve mientras siga abierta la pantalla que la ofreció
// (Deshacer en un formulario): al desmontarse, retira el aviso. Uso: useEffect(() => olvidarLocal, []).
export const olvidarLocal = () => window.dispatchEvent(new CustomEvent("app:aviso", { detail: { olvidarLocal: true } }));
