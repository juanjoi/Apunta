# Requisitos

La idea: una lista de la compra para la familia que se use sin pensar. Apuntar algo debe costar un gesto, y tacharlo en el súper, otro.

## Funcionales

### Lista

| Id | Requisito |
| --- | --- |
| RF-01 | Hay una sola lista, compartida por todos los que usan la aplicación |
| RF-02 | Se añade un producto con su nombre y, si se quiere, una cantidad en texto libre (*2*, *1 kg*, *la grande*) |
| RF-03 | Si el producto ya está pendiente, no se repite: se avisa y se señala en la lista. Si se escribió una cantidad, sustituye a la que tenía |
| RF-04 | Si el producto está en el carro, al añadirlo vuelve a la lista de pendientes |

Dos productos son el mismo aunque cambien mayúsculas, tildes o espacios: *Café* y *cafe* son el mismo.

### En la compra

| Id | Requisito |
| --- | --- |
| RF-10 | Un toque en el producto lo tacha o lo destacha |
| RF-11 | Lo pendiente se muestra arriba, en su orden (RF-15); lo tachado, debajo, en *En el carro*, lo último tachado primero |
| RF-12 | Se puede cambiar el nombre y la cantidad de un producto, y quitarlo |
| RF-13 | *Vaciar* quita de una vez todo lo que está en el carro |
| RF-14 | Quitar un producto y vaciar el carro se pueden deshacer desde el aviso que aparece; lo quitado vuelve a su sitio |
| RF-15 | El orden de lo pendiente se cambia arrastrando cada producto por su asa, con ratón o con el dedo, y es el mismo en todos los dispositivos. Lo nuevo, y lo que vuelve del carro, va al final |

### Sugerencias

| Id | Requisito |
| --- | --- |
| RF-20 | La aplicación recuerda lo que se ha apuntado y lo sugiere al escribir, con la última cantidad usada. Sin texto, sugiere lo que más se compra. Un toque en la sugerencia lo apunta |
| RF-21 | Se puede dejar de sugerir un producto |

### Conexión

| Id | Requisito |
| --- | --- |
| RF-30 | Sin conexión se sigue usando con normalidad: los cambios se ven al momento, se guardan en el dispositivo y se envían en orden al recuperar la conexión. Se indica cuántos quedan por enviar |
| RF-31 | Los cambios hechos desde otro dispositivo aparecen sin recargar |

## No funcionales

| Id | Requisito |
| --- | --- |
| RNF-01 | Pensada para el móvil y una mano: lo que se toca mide al menos 44 px, y la barra para añadir está abajo, al alcance del pulgar |
| RNF-02 | Modo claro y oscuro según el sistema |
| RNF-03 | Instalable como PWA, y abre sin conexión una vez instalada |
| RNF-04 | Carga inicial ligera: sin librerías de componentes |
| RNF-10 | Los datos se guardan en un fichero JSON con escritura atómica y copia de la versión anterior |
| RNF-11 | Los cambios solo se aceptan en JSON y desde los orígenes permitidos |
| RNF-12 | Sin datos de ninguna casa en el repositorio |

## Ampliaciones posibles

- Ordenar por pasillos o secciones del súper de forma automática.
- Varias listas (súper, farmacia, ferretería).
- Ver quién apuntó cada producto, cuando el servidor tenga inicio de sesión.
- Notificar a la familia cuando alguien sale a comprar.
