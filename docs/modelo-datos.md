# Modelo de datos

## Entidades

### Producto de la lista (`Item`)

| Campo | Tipo | Para qué |
| --- | --- | --- |
| `id` | ULID | Lo genera el cliente, para poder crear sin conexión y reenviar sin duplicar |
| `name` | texto, 1–80 | Nombre tal como se escribió |
| `quantity` | texto, 0–30 | Cantidad libre; vacío si no tiene |
| `checked` | booleano | Tachado: está en el carro |
| `position` | entero | Orden entre lo pendiente, de menor a mayor (RF-15) |
| `createdAt`, `updatedAt` | fecha | Creación y último cambio |
| `checkedAt` | fecha o `null` | Cuándo se tachó; ordena *En el carro* |

### Sugerencia (`Product`)

Lo que se ha apuntado alguna vez, para sugerirlo otra vez (RF-20).

| Campo | Tipo | Para qué |
| --- | --- | --- |
| `id` | ULID | Para olvidarla (RF-21) |
| `name` | texto | Último nombre con que se apuntó |
| `key` | texto | Nombre normalizado: minúsculas, sin tildes y con espacios simples. Único |
| `lastQuantity` | texto | Última cantidad indicada |
| `uses` | entero | Veces que se ha apuntado o ha vuelto del carro |
| `lastUsedAt` | fecha | Última vez; se guardan las 500 más recientes |

## Fichero

Todo vive en `apunta.json`, en la carpeta de datos:

```json
{ "schemaVersion": 1, "items": [], "products": [] }
```

Un fichero anterior al orden recibe las posiciones al abrirlo, según el orden en que se apuntó cada producto.

Cada escritura va a un fichero temporal que sustituye al anterior, y la versión previa queda como `apunta.json.bak`.

## Glosario

| Español | Inglés |
| --- | --- |
| producto de la lista | item |
| sugerencia | product |
| cantidad | quantity |
| tachado, en el carro | checked |
| vaciar el carro | clear |
| orden | order, position |
| olvidar una sugerencia | forget |
