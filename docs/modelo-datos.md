# Modelo de datos

## Entidades

### Lista (`ShoppingList`)

| Campo | Tipo | Para qué |
| --- | --- | --- |
| `id` | ULID | Lo genera el cliente, como el de los productos |
| `name` | texto, 1–40 | Nombre de la lista (RF-40) |
| `position` | entero | Orden en el selector; las nuevas van al final |
| `createdAt` | fecha | Creación |

Siempre hay al menos una (RF-43). Borrar una lista borra sus productos y sus sugerencias.

El fichero guarda además `defaultListId`, la lista predeterminada (RF-44). Si falta o la lista ya no existe, lo es la primera.

### Producto de la lista (`Item`)

| Campo | Tipo | Para qué |
| --- | --- | --- |
| `id` | ULID | Lo genera el cliente, para poder crear sin conexión y reenviar sin duplicar |
| `listId` | ULID | Lista a la que pertenece |
| `name` | texto, 1–80 | Nombre tal como se escribió |
| `quantity` | entero, 1–99 | Cuántos comprar; 1 por defecto (RF-16) |
| `checked` | booleano | Tachado: está en el carro |
| `position` | entero | Orden entre lo pendiente de su lista, de menor a mayor (RF-15) |
| `createdAt`, `updatedAt` | fecha | Creación y último cambio |
| `checkedAt` | fecha o `null` | Cuándo se tachó; ordena *En el carro* |

### Sugerencia (`Product`)

Lo que se ha apuntado alguna vez en una lista, para sugerirlo otra vez en ella (RF-20).

| Campo | Tipo | Para qué |
| --- | --- | --- |
| `id` | ULID | Para olvidarla (RF-21) |
| `listId` | ULID | Lista en la que se sugiere |
| `name` | texto | Último nombre con que se apuntó |
| `key` | texto | Nombre normalizado: minúsculas, sin tildes y con espacios simples. Único dentro de cada lista |
| `uses` | entero | Veces que se ha apuntado o ha vuelto del carro |
| `lastUsedAt` | fecha | Última vez; se guardan las 500 más recientes de cada lista |

## Fichero

Todo vive en `apunta.json`, en la carpeta de datos:

```json
{ "schemaVersion": 3, "lists": [], "defaultListId": null, "items": [], "products": [] }
```

Un fichero de una versión anterior se convierte al abrirlo, y el original queda junto a él con la extensión `.pre-migration`. De la versión 1 a la 2, cada producto recibe su posición según el orden en que se apuntó, la cantidad en texto pasa a número (*2 barras* → 2; sin número, 1) y las sugerencias dejan de guardar cantidad. De la 2 a la 3, se crea la lista *Compra*, que queda como predeterminada, y todo lo que había pasa a ella. Un fichero nuevo empieza también con la lista *Compra*, vacía.

Cada escritura va a un fichero temporal que sustituye al anterior, y la versión previa queda como `apunta.json.bak`.

## Glosario

| Español | Inglés |
| --- | --- |
| lista | list |
| producto de la lista | item |
| sugerencia | product |
| cantidad | quantity |
| tachado, en el carro | checked |
| vaciar el carro | clear |
| orden | order, position |
| olvidar una sugerencia | forget |
