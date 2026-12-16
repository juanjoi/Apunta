# ¡Apunta!

La lista de la compra de casa: SPA instalable como PWA y API REST que la sirve. Repositorio público: no debe contener datos de ninguna casa concreta (nombres de personas, dominios, IPs ni secretos).

## Convenciones

- En español: documentación, mensajes de commit y textos de la interfaz.
- En inglés: el código (identificadores, comentarios, ficheros, variables de entorno) y la API (rutas, campos, parámetros y códigos de error). El glosario español–inglés está en `docs/modelo-datos.md`.
- Nuxt con TypeScript, en modo SPA (`ssr: false`). La API va en `server/api/`, y el almacenamiento en `server/`, detrás de una interfaz.
- Los esquemas de Zod son la única definición de las entidades: de ellos salen los tipos y la validación en el cliente y en el servidor.
- La prioridad es que sea lo más sencilla de usar: cada función nueva debe justificar el sitio que ocupa en la pantalla.
- Cualquier dependencia nueva necesita un motivo claro.
- Los requisitos viven en `docs/requisitos.md` con identificadores (`RF-xx`, `RNF-xx`). Un cambio de alcance se refleja ahí antes que en el código.
- Las decisiones, tomadas o pendientes, van en `docs/decisiones.md` con su porqué.
- Fechas en UTC con formato ISO 8601.
- Versiones con etiquetas `vX.Y.Z`.

## Estructura

- `README.md`: qué es, funciones y su estado, desarrollo y configuración.
- `docs/`: requisitos, modelo de datos, API y decisiones.
- `shared/`: esquemas de Zod, el generador de identificadores y el orden de la lista, comunes a cliente y servidor.
- `server/domain/`: reglas de negocio, sin HTTP; `server/storage/`: almacenamiento; `server/api/` y `server/http/`: la API.
- `app/`: la SPA. `app/composables/useList.ts` lleva la lista y la cola de cambios sin conexión; `app/utils/ops.ts`, la lógica pura de esa cola.
- `test/`: pruebas de Vitest.
