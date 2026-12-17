# API

API REST en JSON bajo `/api`. Los cambios necesitan `Content-Type: application/json` y, si llevan `Origin`, que sea uno de los permitidos (RNF-11). Los errores siguen *Problem Details* (RFC 9457), con un `code` estable que la interfaz traduce.

Todas las escrituras se pueden repetir sin efectos dobles, porque la aplicación reenvía su cola al recuperar la conexión (RF-30). Si dos dispositivos cambian lo mismo, gana el último en llegar.

| Método y ruta | Qué hace | Respuesta |
| --- | --- | --- |
| `GET /api/state` | Las listas, la predeterminada, sus productos, sus sugerencias y la revisión actual | `{ lists, defaultListId, items, products, revision }` |
| `GET /api/changes?since=<revision>` | Si algo cambió desde esa revisión (RF-31) | `{ revision, changed }` |
| `PUT /api/lists/{id}` | Crea la lista con ese id o le cambia el nombre (RF-41, RF-42). Cuerpo: `{ name }`; las nuevas van al final | `201` al crearla, `200` si ya existía |
| `DELETE /api/lists/{id}` | Borra la lista con sus productos y sugerencias (RF-43); si ya no existía, no es un error | `204`, o `409` si es la última |
| `PUT /api/default-list` | Marca la lista predeterminada (RF-44). Cuerpo: `{ listId }` | `204`, o `404` si la lista no existe |
| `PUT /api/items/{id}` | Crea el producto con ese id o lo sustituye entero. Cuerpo: `{ listId, name, quantity?, checked?, position? }`; la lista no cambia al sustituirlo; `quantity` es un entero de 1 a 99, 1 si no se indica; sin `position`, va al final | `201` al crearlo, `200` si ya existía, `404` si la lista no existe |
| `PATCH /api/items/{id}` | Cambia `name`, `quantity` o `checked` | `200`, o `404` si ya no existe |
| `DELETE /api/items/{id}` | Quita el producto; si ya no existía, no es un error | `204` |
| `POST /api/items/clear` | Quita los indicados que sigan tachados (RF-13). Cuerpo: `{ ids }` | `{ removed }` |
| `PUT /api/order` | Ordena lo pendiente de una lista (RF-15). Cuerpo: `{ listId, ids }` en el orden deseado; lo que no aparezca va detrás, en su orden | `204` |
| `DELETE /api/products/{id}` | Deja de sugerir un producto (RF-21) | `204` |
| `GET /health` | Estado del servicio y del almacenamiento | `{ status }` |

Ordenar manda la lista entera de ids en vez de mover un producto entre dos vecinos: así repetirla no cambia nada y no hay posiciones intermedias que se agoten.

Vaciar recibe los ids porque el carro de quien vacía puede estar desfasado: lo que otro destachó mientras tanto no se borra.

## Códigos de error

| `code` | Estado | Cuándo |
| --- | --- | --- |
| `validation_failed` | 400 | Datos no válidos |
| `not_found` | 404 | El producto o la ruta no existen |
| `list_not_found` | 404 | Se apunta en una lista que ya no existe |
| `last_list` | 409 | Se intenta borrar la última lista |
| `method_not_allowed` | 405 | Método no admitido en esa ruta |
| `unsupported_media_type` | 415 | El cambio no viene en JSON |
| `origin_not_allowed` | 403 | El cambio viene de otro origen |
| `internal_error` | 500 | Error inesperado |
