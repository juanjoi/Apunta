# ¡Apunta!

La lista de la compra de casa, lo más sencilla posible: se apunta lo que falta, se tacha en el súper y se vacía el carro al volver. Varias listas compartidas por toda la familia (súper, farmacia…), desde el móvil, la tablet o el ordenador, e instalable en el móvil como una aplicación más.

## Funciones

| Función | Estado |
| --- | --- |
| Varias listas compartidas por toda la casa, en una tira de pestañas junto al título: un toque cambia de lista, + crea otra, y la abierta se marca como predeterminada, se renombra o se borra desde su pestaña | Hecho |
| La lista abierta va en la dirección, así que *Atrás* vuelve a la anterior y se puede enviar el enlace de una lista | Hecho |
| Añadir un producto; la cantidad es 1 salvo que se cambie con − y + antes de añadirlo | Hecho |
| Sin duplicados: si ya está apuntado, se avisa; si estaba en el carro, vuelve a la lista | Hecho |
| Tachar y destachar tocando el producto; lo tachado baja a *En el carro* | Hecho |
| Cambiar el orden de la lista arrastrando cada producto por su asa, con ratón o con el dedo | Hecho |
| Cambiar la cantidad en cualquier momento con − y + en el propio producto | Hecho |
| Cambiar el nombre con el lápiz que hay junto a él, y quitar un producto con *Deshacer* | Hecho |
| Vaciar el carro de una vez, con *Deshacer* | Hecho |
| Sugerencias de lo comprado otras veces: un toque y está apuntado | Hecho |
| Funciona sin conexión: los cambios se guardan en el móvil y se envían al volver la conexión | Hecho; sin HTTPS, solo con la aplicación ya abierta |
| Los cambios hechos en otro dispositivo aparecen sin recargar | Hecho |
| Instalable en el móvil (PWA) | Hecho; necesita HTTPS en el servidor |
| Modo oscuro según el sistema | Hecho |

## Documentación

| Documento | Contenido |
| --- | --- |
| [Requisitos](docs/requisitos.md) | Qué debe hacer la aplicación y con qué calidad |
| [Modelo de datos](docs/modelo-datos.md) | Listas, sus productos, sugerencias y el fichero JSON |
| [API](docs/api.md) | La API REST |
| [Decisiones](docs/decisiones.md) | Lo decidido, lo pendiente y la tecnología elegida |

## Arquitectura

Un único proyecto **Nuxt** con TypeScript, en una sola imagen Docker, con dos partes:

- **Frontend** (`app/`): aplicación de una sola página (SPA) con Vue, pensada para el móvil e instalable como PWA. Guarda en el dispositivo la última lista y una cola con los cambios pendientes de enviar.
- **Backend** (`server/`): API REST en JSON con las rutas de servidor de Nuxt, que también sirve el frontend, así que todo va por el mismo origen. Las reglas de negocio están en `server/domain/`, sin depender de HTTP, y el almacenamiento en `server/storage/`, detrás de una interfaz.

Los esquemas de Zod de `shared/schemas/` definen las entidades para el cliente y el servidor. Los datos se guardan en un fichero JSON en un volumen.

## Desarrollo

Necesita Node 24 (la versión está en `.nvmrc`).

```sh
npm install
npm run dev        # servidor de desarrollo con recarga
npm test           # pruebas
npm run lint       # estilo del código
npm run typecheck  # tipos
npm run build      # compila en .output/
npm run preview    # arranca lo compilado
```

Los iconos de `public/` se generan con `node scripts/generate-icons.mjs`.

## Configuración

Por variables de entorno:

| Variable | Por defecto | Para qué |
| --- | --- | --- |
| `PORT` | `3000` | Puerto en el que escucha |
| `NUXT_DATA_DIR` | `./data` (`/data` en la imagen) | Carpeta del fichero de datos |
| `NUXT_ALLOWED_ORIGINS` | vacío | Orígenes desde los que se aceptan cambios, separados por comas. Vacío: el del nombre por el que llega la petición |

## Despliegue

Al etiquetar una versión `vX.Y.Z`, GitHub Actions publica la imagen `ghcr.io/juanjoi/apunta` en GitHub Container Registry. La imagen escucha en el puerto 3000, guarda los datos en el volumen `/data`, corre con el usuario `node` y tiene *healthcheck* sobre `/health`.

En [`deploy/`](deploy/) hay dos configuraciones de Docker Compose detrás de Traefik, con HTTPS para que la PWA se pueda instalar:

| Fichero | Para qué |
| --- | --- |
| `compose.yaml` | Servidor sin proxy: levanta Traefik, que pide el certificado a Let's Encrypt y redirige HTTP a HTTPS. Necesita un nombre DNS público que apunte al servidor y los puertos 80 y 443 abiertos |
| `compose.existing-traefik.yaml` | Servidor que ya tiene Traefik: solo la aplicación, con sus etiquetas, en la red de Traefik |

Pasos:

1. Copiar `deploy/.env.example` a `deploy/.env` y rellenarlo: el nombre de la aplicación y, según el caso, el email para Let's Encrypt o la red, el *entrypoint* y el *certresolver* del Traefik que ya existe.
2. Desde `deploy/`, `docker compose up -d`, o `docker compose -f compose.existing-traefik.yaml up -d`.

Los datos quedan en el volumen `apunta_data`, que conviene incluir en las copias de seguridad.

## Instalarla en Android

Con el servidor en HTTPS, abrir la aplicación en Chrome y elegir *Instalar aplicación* (o *Añadir a pantalla de inicio*) en el menú. Queda como una aplicación más, a pantalla completa y con su icono, y abre aunque no haya conexión.

Sin inicio de sesión, cualquiera que llegue a la aplicación puede usarla: publicarla en Internet sin protegerla delante, por ejemplo con un *middleware* de autenticación de Traefik o una VPN, la deja abierta a todos.
