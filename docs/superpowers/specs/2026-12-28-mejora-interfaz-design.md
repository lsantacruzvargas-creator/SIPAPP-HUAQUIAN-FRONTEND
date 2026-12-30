# Diseño: mejora de interfaz de Activos, Mantenimiento y Servicios

Aprobado por Luis el 2026-12-28 (enfoque A). Versión con el detalle de cada problema: https://claude.ai/artifact/PHDqU4xV5kG8AWTkKH6Axe

**Objetivo:** que la persona sepa siempre si algo se guardó, no pierda lo que escribió y corrija un error sin ayuda. No cambian flujos, permisos ni datos.

**Enfoques:** A, piezas comunes (elegido); B, rehacer las pantallas (descarta lo ya probado); C, solo lo grave (deja reglas distintas entre pantallas).

**Problemas (severidad):**
1. (3) Sin red, crear cotización, OT o Sub-OT deja el botón en "Creando…".
2. (3) El error de esos formularios sale lejos del botón.
3. (3) El aviso de notificaciones tapa "Crear Cotización": pasa abajo a la derecha.
4. (3) Esc, ✕ o Cancelar pierden un formulario con cambios.
5. (3) Eliminar una hoja de ruta o estrategia no pide confirmación.
6. (3) El resultado de crear una OT desde el calendario sale fuera de la vista.
7. (3) Una carga fallida queda en "Cargando…", sin Reintentar.
8. (3) El contador siempre propone Horas y no muestra la última lectura.
9. (2) Generar OT no dice cuántas creará.
10. (2) Quitar un equipo de un documento guardado, u horas de una OT, es inmediato.
11. (2) Guardar, importar y subir archivos no confirman el resultado.
12. (2) Se pierde la búsqueda al volver de un plan y la pestaña al cambiar de activo.
13. (2) Cambiar la empresa de un plan borra sus equipos; cambiar la estrategia de una hoja borra sus paquetes.
14. (2) Las pestañas de Mantenimiento quedan cortadas en celular.
15. (2) Mensajes con nombres internos y buscadores que no dicen qué buscan.

**Piezas comunes:** aviso fijo (éxito se va solo, error queda, puede llevar una acción), error de carga con Reintentar, protección al salir y confirmación con Esc para cancelar y el botón seguro enfocado. Esc nunca confirma. Al enlazar un documento antiguo no se confirma: el aviso ofrece Cambiar.

**Fuera:** avisos y formularios de pantallas anteriores, azules del tema oscuro en ellas, encierro del foco del teclado en las ventanas.
