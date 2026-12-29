# Plan: mejora de interfaz

**Goal:** corregir los 15 problemas del diseño sin cambiar flujos, permisos ni datos.
**Architecture:** cuatro piezas comunes; cada pantalla las usa en lugar de su propio manejo de errores.
**Spec:** `docs/superpowers/specs/2026-12-28-mejora-interfaz-design.md`

## Global Constraints
- Rama `modulo-proyectos`; nada a main. Sin dependencias nuevas.
- Español simple; los tres temas y 390 px de ancho deben seguir legibles.
- El frontend no tiene corredor de pruebas: cada tarea se comprueba con un recorrido en Chromium contra una base local de prueba. En el servidor, `npm test`.

## Review Focus
- Error y éxito seguidos: el aviso nuevo reemplaza al anterior y no se borra con el reloj del anterior.
- Esc con una confirmación abierta cierra solo la confirmación, no el formulario.
- Un formulario abierto y sin cambios se cierra sin preguntar.
- Reintentar después de una caída limpia el error y muestra los datos.
- Quitar equipos o generar OT dos veces por doble clic no repite la acción.

### Tarea 1: piezas comunes
- Crear `src/utils/avisar.js`: `avisar(texto, { error, accion: { texto, hacer } })`; `src/components/Avisos.jsx` (montado en `App`).
- Crear `src/components/ErrorCarga.jsx`: `{ mensaje, onReintentar }`.
- Crear `src/utils/useDescartar.jsx`: `useDescartar(sucio, onClose)` devuelve `{ cerrar, dialogo }`; `useCambios(valores)` devuelve si difieren de los iniciales.
- Modificar `ConfirmacionAccion` (Esc, foco en Cancelar, `textoCancelar`), `PromptAccion` (Esc), `AlertaGlobal` (abajo a la derecha).

### Tarea 2: Mantenimiento (4 a 7, 9, 10, 12 a 15)
- `mantenimiento/*`, `pages/Mantenimiento.jsx`. `Modal` recibe `valores` para saber si hay cambios.
- Servidor: `mensajeValidacion(err)` en `src/utils/mensajeValidacion.js`, usado por `mantenimiento.js` y `activos.js`, con prueba unitaria.

### Tarea 3: Activos (4, 7, 8, 11, 12)
- `pages/Activos.jsx`, `DetalleActivo`, `ModalActivo`, `ModalTrasladarActivo`, `ModalImportarActivos`, `SelectorActivos`.

### Tarea 4: Servicios (1 a 4, 10)
- `ModalNuevaCotizacion`, `ModalNuevaOT`, `ModalNuevaSubOT`, `ListaEquipos`, `TarjetaEquipos`, buscador de `ListaOrdenesTrabajo`.

### Tarea 5: revisión final
- Recorrido por rol, celular y oscuro; ESLint, compilación y pruebas del servidor; revisión del diff completo.
