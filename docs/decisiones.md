# Decisiones

## Decidido

| Decisión | Porqué |
| --- | --- |
| Nombre: **¡Apunta!** (repositorio `apunta`) | Lo que se grita desde la cocina cuando se acaba algo. Como `quereseres`, sin el prefijo `domo-`, que ata una aplicación familiar al servidor domótico |
| Varias listas, en una tira de pestañas a la derecha del título (RF-40) | Al principio bastaba una, pero la farmacia o la ferretería no pintan nada entre la compra del súper. Se probaron un desplegable, una hoja desde abajo y un menú lateral; la tira gana porque se ven las listas y se cambia con un toque, sin abrir nada. Solo la abierta lleva estrella, contador, lápiz y papelera, para no recargar la tira, y el + queda fijo para crear sin desplazarse. Título, pestañas y + forman una sola barra de celdas rectas de borde a borde, para aprovechar todo el ancho del móvil |
| Al cambiar de lista, la línea de la pestaña se desliza y el contenido pasa como una página, hacia el lado de la nueva lista | Se entiende hacia dónde se ha ido sin leer el nombre: las dos listas se mueven a la vez, como en un carrusel. Dura medio segundo, arrancando y frenando con suavidad, y sin fundidos: lo que se mueve se ve entero todo el rato |
| Una lista predeterminada para toda la casa, y la abierta en la dirección (RF-44) | Antes cada dispositivo recordaba la última abierta, y al abrir la aplicación no se sabía qué lista saldría. Ahora sin nada en la dirección sale siempre la de la casa, *Atrás* funciona entre listas y se puede enviar el enlace de una. La dirección lleva el id y no el nombre, para que los enlaces sigan valiendo si se renombra |
| Cada lista tiene sus propias sugerencias (RF-20) | Lo que se compra en la farmacia no tiene que salir al apuntar en la del súper |
| Siempre queda al menos una lista, y borrarla pide confirmación (RF-43) | Sin lista no hay dónde apuntar. Borrar se lleva todo lo que tiene y no se puede deshacer, a diferencia de quitar un producto |
| Los datos de antes pasan a una lista llamada *Compra* | Quien ya la usaba no nota el cambio hasta que crea otra |
| Cantidad entera, 1 por defecto, con − y + en la barra y en cada producto (RF-16) | Cambiarla es un toque, en casa o en el súper, sin abrir ningún formulario. Sustituye a la cantidad en texto libre de la primera versión (*1 kg*, *la grande*): escribirla costaba más que tocar + y casi siempre era un número. Si hace falta una unidad, va en el nombre |
| Un toque en el producto lo tacha; el lápiz, pegado al final del nombre, solo cambia el nombre (RF-10, RF-12) | En el súper, con una mano y el carro en la otra, tachar es lo que más se hace. Junto al nombre se entiende que el lápiz es para él, y la última palabra va unida al lápiz para que nunca quede solo en otra línea |
| La lista son filas rectas de borde a borde, separadas por una línea, con la cantidad como una celda más a la derecha | Sigue el estilo de la barra de arriba y aprovecha todo el ancho del móvil: caben nombres más largos y más productos a la vista |
| *Por coger* y *En el carro* son filas como las demás, de otro color; lo del carro mantiene el mismo diseño con la cantidad desactivada | Todo queda alineado en las mismas columnas, y *Vaciar* ocupa la celda de la cantidad. Se ve de un vistazo qué falta y qué ya está cogido |
| La barra para añadir, abajo y siempre visible (RNF-01), en celdas rectas como el resto: sugerencias en una tira que se desliza, y debajo el nombre, la cantidad y el botón verde | Al alcance del pulgar, sin abrir ningún formulario. La cantidad y el botón están en la misma columna que las cantidades de la lista |
| Con el teclado abierto, la página se encoge en vez de desplazarse (`interactive-widget=resizes-content`) | Si no, el navegador subía toda la página para enseñar el campo y la barra de arriba se salía de la pantalla. Así la barra de listas queda arriba, la de añadir justo encima del teclado y la lista se desplaza entre las dos |
| Sugerencias por uso y un toque para apuntar (RF-20) | La compra se repite: lo habitual se apunta sin escribir. Se guardan las 500 más recientes para que el fichero no crezca sin límite |
| Sin duplicados: si ya está pendiente, se avisa; si está en el carro, vuelve (RF-03, RF-04) | Dos personas apuntando *leche* es lo más habitual en una lista compartida |
| El orden se cambia arrastrando por un asa (RF-15), con `vue-draggable-plus` como en `quereseres` | Tocar el producto ya lo tacha, y en el móvil arrastrar la fila se confundiría con desplazar la pantalla. El asa no desplaza, así que arrastrar con el dedo no tiene ambigüedad |
| Ordenar envía la lista de ids en su nuevo orden y el servidor numera 1, 2, 3… | Se puede repetir desde la cola sin conexión sin efectos dobles. Lo apuntado entretanto en otro dispositivo, que no viene en la lista, queda detrás |
| Lo tachado se queda en *En el carro* hasta vaciarlo (RF-11, RF-13) | Se ve lo ya cogido, un toque por error se arregla, y al volver a casa se vacía de una vez |
| Funciona sin conexión con una cola de cambios en el dispositivo (RF-30) | En el súper la cobertura suele ser mala, y es justo cuando más se usa. `quereseres` se quedó en solo lectura sin conexión; aquí no basta |
| Mientras se envían cambios, el título se cambia por un indicador de carga en el mismo sitio, con un fundido cruzado; solo aparece si el envío tarda más de un cuarto de segundo (RF-30) | Un aviso de texto movía toda la lista arriba y abajo en cada cambio, y un círculo en el centro de la pantalla tapaba la lista. En el sitio del logo se ve sin estorbar, no mueve nada y, si el envío es rápido, ni aparece. El aviso *Sin conexión* sí se queda como texto: dura y conviene leerlo |
| El cliente genera los ids (ULID) y todas las escrituras se pueden repetir | Crear sin conexión y reenviar la cola sin duplicar. `PUT` crea o sustituye, `DELETE` de algo que no existe no falla y *Vaciar* manda los ids concretos |
| Sin control de versiones: gana el último cambio | En una lista de la compra los choques son raros y poco dañinos. Con `If-Match`, como en `quereseres`, la cola sin conexión tendría que resolver conflictos |
| Lo que muestra la pantalla es la última lista del servidor más la cola pendiente aplicada encima | El servidor siempre manda, y lo pendiente no desaparece al recargar. La lógica es una función pura (`app/utils/ops.ts`) con pruebas |
| Misma base técnica que `quereseres` | Ver [Tecnología](#tecnología) |

## Tecnología

Igual que `quereseres`, para no mantener dos formas de hacer lo mismo:

- **Nuxt** (Vue) con TypeScript, en modo SPA (`ssr: false`): frontend y backend en un proyecto, un lenguaje y un contenedor.
- **Zod** para los esquemas, compartidos por cliente y servidor.
- **PWA con `@vite-pwa/nuxt`**: manifiesto y *service worker*. La página base se prerenderiza para que abra sin conexión. El *service worker* no guarda las respuestas de la API, porque la aplicación ya guarda su propia copia de la lista.
- **Fichero JSON** con escritura atómica detrás de una interfaz de almacenamiento, con todos los datos en memoria.
- **Arrastre con `vue-draggable-plus`** (SortableJS), con eventos de puntero también con ratón (`forceFallback`), para que se comporte igual con ratón, dedo y lápiz.
- **CSS propio con variables**, sin librerías: la interfaz es una pantalla.
- **Vitest** para las pruebas.
- **Imagen Docker** sobre Node 24 en Alpine, publicada en GitHub Container Registry al etiquetar. La imagen base se descarga de la réplica oficial de Docker Hub en Amazon ECR Public, y se construye con el Docker del propio runner: al publicar la primera versión, los runners de GitHub no conseguían descargar nada de Docker Hub.

## Pendiente

### HTTPS

Instalarla de verdad en Android (RNF-03) y que abra sin conexión necesitan HTTPS: el *service worker* solo se activa así o en `localhost`. Sin HTTPS funciona en el navegador y se puede añadir a la pantalla de inicio como acceso directo; la cola sin conexión funciona mientras la aplicación siga abierta, pero no abre sin conexión.

### Base de datos

Como en `quereseres`: el fichero JSON basta para una lista. Si hiciera falta, SQLite en el mismo volumen es lo más simple.
