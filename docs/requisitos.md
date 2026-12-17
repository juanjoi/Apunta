# Requisitos

La idea: una lista de la compra para la familia que se use sin pensar. Apuntar algo debe costar un gesto, y tacharlo en el súper, otro.

## Funcionales

### Lista

| Id | Requisito |
| --- | --- |
| RF-01 | Las listas son compartidas por todos los que usan la aplicación (RF-40) |
| RF-02 | Se añade un producto con su nombre y una cantidad, que es 1 salvo que se cambie antes de añadirlo (RF-16) |
| RF-03 | Si el producto ya está pendiente, no se repite: se avisa y se señala en la lista. Si se eligió una cantidad distinta de 1, sustituye a la que tenía |
| RF-04 | Si el producto está en el carro, al añadirlo vuelve a la lista de pendientes |

Dos productos son el mismo aunque cambien mayúsculas, tildes o espacios: *Café* y *cafe* son el mismo.

### En la compra

| Id | Requisito |
| --- | --- |
| RF-10 | Un toque en el producto lo tacha o lo destacha |
| RF-11 | Lo pendiente se muestra arriba, bajo *Por coger*, en su orden (RF-15); lo tachado, debajo, bajo *En el carro*, lo último tachado primero. Cada parte empieza con una fila de la misma altura que los productos, con su nombre y cuántos hay. En el carro los productos se ven igual, con su cantidad, pero no se puede cambiar |
| RF-12 | Con el lápiz que hay junto al nombre se cambia el nombre, y desde ahí también se quita el producto |
| RF-13 | *Vaciar* quita de una vez todo lo que está en el carro |
| RF-14 | Quitar un producto y vaciar el carro se pueden deshacer desde el aviso que aparece; lo quitado vuelve a su sitio |
| RF-15 | El orden de lo pendiente se cambia arrastrando cada producto por su asa, con ratón o con el dedo, y es el mismo en todos los dispositivos. Lo nuevo, y lo que vuelve del carro, va al final |
| RF-16 | La cantidad es un número entero entre 1 y 99. Se cambia con − y +, a ambos lados del número, tanto en la barra para añadir como en cada producto pendiente, en cualquier momento. En el carro se ve igual, pero no se puede cambiar |
| RF-17 | En un producto pendiente con cantidad 1, el − se cambia por una papelera que lo quita de la lista, sin pasar por el carro; se puede deshacer desde el aviso (RF-14) |

### Sugerencias

| Id | Requisito |
| --- | --- |
| RF-20 | La aplicación recuerda lo que se ha apuntado y lo sugiere al escribir. Sin texto, sugiere lo que más se compra. Un toque en la sugerencia lo apunta con la cantidad elegida en la barra |
| RF-21 | Se puede dejar de sugerir un producto |

### Listas

| Id | Requisito |
| --- | --- |
| RF-40 | Puede haber varias listas (súper, farmacia, ferretería…). Cada una tiene sus productos, su orden y sus sugerencias. La barra de arriba ocupa todo el ancho y son celdas rectas contiguas: el título, fijo a la izquierda; una pestaña por lista, que se desliza de lado; y el +, fijo a la derecha. Un toque en una pestaña abre esa lista. La abierta se marca con una línea debajo y muestra lo que le queda pendiente en un círculo y sus acciones; las demás, solo el nombre. Al cambiar de lista, la línea se desliza hasta la nueva pestaña, sus acciones aparecen y el contenido pasa como una página: si la nueva lista está a la derecha, lo actual sale por la izquierda y lo nuevo entra por la derecha; si está a la izquierda, al revés |
| RF-41 | El + fijo al final de la tira crea una lista nueva: se escribe el nombre en la propia tira y pasa a ser la abierta |
| RF-42 | El lápiz de la lista abierta cambia su nombre en la propia pestaña |
| RF-43 | La papelera de la lista abierta la borra con todo lo que tiene, tras confirmarlo. Siempre queda al menos una, así que con una sola no aparece |
| RF-44 | Una lista es la predeterminada, la misma para toda la casa: la estrella a la izquierda del nombre, rellena si lo es, la marca. Sin nada en la dirección se abre esa; al cambiar de lista, la dirección lleva `?lista=<id>`, así que *Atrás* vuelve a la anterior y un enlace abre esa lista. Si la predeterminada se borra, pasa a serlo la primera |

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
- Ver quién apuntó cada producto, cuando el servidor tenga inicio de sesión.
- Notificar a la familia cuando alguien sale a comprar.
