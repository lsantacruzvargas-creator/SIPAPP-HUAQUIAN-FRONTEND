// Mismos grupos que Backend/src/middleware/permisos.js.
export const ROLES_TECNICO = ["tecnico", "tecnico_prueba", "tecnico_intervencion"];
// El servidor no les entrega cotizaciones, OC, facturas ni servicios externos.
export const sinComercial = (rol) => [...ROLES_TECNICO, "proyectos"].includes(rol);
