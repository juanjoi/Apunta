# API

API REST en JSON bajo `/api`. Los cambios necesitan `Content-Type: application/json` y, si llevan `Origin`, que sea uno de los permitidos (RNF-11). Los errores siguen *Problem Details* (RFC 9457), con un `code` estable que la interfaz traduce.

Todas las escrituras se pueden repetir sin efectos dobles, porque la aplicación reenvía su cola al recuperar la conexión (RF-30). Si dos dispositivos cambian lo mismo, gana el último en llegar.

| Método y ruta | Qué hace | Respuesta |
| --- | --- | --- |
| `GET /api/list` | La lista, las sugerencias y la revisión actual | `{ items, products, revision }` |
| `GET /api/changes?since=<revision>` | Si algo cambió desde esa revisión (RF-31) | `{ revision, changed }` |
| `PUT /api/items/{id}` | Crea el producto con ese id o lo sustituye entero. Cuerpo: `{ name, quantity?, checked?, position? }`; sin `position`, va al final | `201` al crearlo, `200` si ya existía |
| `PATCH /api/items/{id}` | Cambia `name`, `quantity` o `checked` | `200`, o `404` si ya no existe |
| `DELETE /api/items/{id}` | Quita el producto; si ya no existía, no es un error | `204` |
| `POST /api/items/clear` | Quita los indicados que sigan tachados (RF-13). Cuerpo: `{ ids }` | `{ removed }` |
| `PUT /api/order` | Ordena lo pendiente (RF-15). Cuerpo: `{ ids }` en el orden deseado; lo que no aparezca va detrás, en su orden | `204` |
| `DELETE /api/products/{id}` | Deja de sugerir un producto (RF-21) | `204` |
| `GET /health` | Estado del servicio y del almacenamiento | `{ status }` |

Ordenar manda la lista entera de ids en vez de mover un producto entre dos vecinos: así repetirla no cambia nada y no hay posiciones intermedias que se agoten.

Vaciar recibe los ids porque el carro de quien vacía puede estar desfasado: lo que otro destachó mientras tanto no se borra.

## Códigos de error

| `code` | Estado | Cuándo |
| --- | --- | --- |
| `validation_failed` | 400 | Datos no válidos |
| `not_found` | 404 | El producto o la ruta no existen |
| `method_not_allowed` | 405 | Método no admitido en esa ruta |
| `unsupported_media_type` | 415 | El cambio no viene en JSON |
| `origin_not_allowed` | 403 | El cambio viene de otro origen |
| `internal_error` | 500 | Error inesperado |
