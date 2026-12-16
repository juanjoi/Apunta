# Decisiones

## Decidido

| Decisión | Porqué |
| --- | --- |
| Nombre: **¡Apunta!** (repositorio `apunta`) | Lo que se grita desde la cocina cuando se acaba algo. Como `quereseres`, sin el prefijo `domo-`, que ata una aplicación familiar al servidor domótico |
| Una sola lista (RF-01) | Es lo que se usa en casa. Varias listas complican cada pantalla; quedan como ampliación |
| Cantidad en texto libre | *2*, *1 kg* o *la grande* se escriben igual de rápido y no obligan a elegir unidades |
| Un toque en el producto lo tacha; editar va en un botón aparte (RF-10, RF-12) | En el súper, con una mano y el carro en la otra, tachar es lo que más se hace |
| La barra para añadir, abajo y siempre visible (RNF-01) | Al alcance del pulgar, sin abrir ningún formulario |
| Sugerencias por uso y un toque para apuntar (RF-20) | La compra se repite: lo habitual se apunta sin escribir. Se guardan las 500 más recientes para que el fichero no crezca sin límite |
| Sin duplicados: si ya está pendiente, se avisa; si está en el carro, vuelve (RF-03, RF-04) | Dos personas apuntando *leche* es lo más habitual en una lista compartida |
| El orden se cambia arrastrando por un asa (RF-15), con `vue-draggable-plus` como en `quereseres` | Tocar el producto ya lo tacha, y en el móvil arrastrar la fila se confundiría con desplazar la pantalla. El asa no desplaza, así que arrastrar con el dedo no tiene ambigüedad |
| Ordenar envía la lista de ids en su nuevo orden y el servidor numera 1, 2, 3… | Se puede repetir desde la cola sin conexión sin efectos dobles. Lo apuntado entretanto en otro dispositivo, que no viene en la lista, queda detrás |
| Lo tachado se queda en *En el carro* hasta vaciarlo (RF-11, RF-13) | Se ve lo ya cogido, un toque por error se arregla, y al volver a casa se vacía de una vez |
| Funciona sin conexión con una cola de cambios en el dispositivo (RF-30) | En el súper la cobertura suele ser mala, y es justo cuando más se usa. `quereseres` se quedó en solo lectura sin conexión; aquí no basta |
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
