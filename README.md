# Taller hidráulico

Aplicación Vue 3 + TypeScript para componer mosaicos con el inventario de baldosas hidráulicas de 20 × 20 cm.

## Ejecutar

```bash
npm install
npm run dev
```

Para comprobar la compilación de producción:

```bash
npm run build
npm run preview
```

## Criterios de inventario

- Los datos proceden de `Inventario hidráulicos.xlsx`.
- Solo las unidades de **Buenos** se pueden colocar.
- **Malos** y **Restaurar** se muestran como información, pero nunca entran en una composición.
- Cada diseño conserva todos los códigos de caja presentes en la hoja original.
- El estado del mosaico y el análisis visual se guardan localmente en el navegador.

El catálogo usa los [nombres valencianos seleccionados](docs/seleccio-armand.md). Se puede buscar por el nombre comercial, el nombre original del inventario o el código de caja.

## Compartir una composición

Para compartir la composición, copia la dirección del navegador. La ruta indica el estilo, el número de variante y, si difiere de 6 × 6, el tamaño en filas por columnas. La composición inicial se llama `/frames/studio`.

| Ejemplo | Resultado |
| --- | --- |
| `/arcade/5` | Variante 5 de Arcada |
| `/arcade/5/8x6` | La misma variante con 8 filas y 6 columnas |
| `/arcade/5?colour=red.blue.70` | Dirección de color con un 70 % de rojo y un 30 % de azul |
| `/arcade/5?designs=14` | Objetivo de 14 diseños distintos en 36 piezas |
| `/arcade/5?grout=0.5` | Juntas de 0,5 mm |
| `/arcade/5#e000n` | Un cuarto de vuelta en la primera pieza |

Los ajustes pendientes se guardan por separado de los aplicados. La URL omite los controles desactivados salvo que sean necesarios para reconstruir el mosaico actual. El fragmento tras `#` recoge solo las casillas modificadas o la cuadrícula compacta si ocupa menos. También permite deshacer el ajuste de bordes.

Las rutas sin `v` siempre designan la versión 1. Para reproducirlas, conserva el algoritmo de `src/composition.ts` y los datos de `src/data/generator-v1.ts`, que fijan el orden, las existencias, las familias de color y las mediciones de las fotos. Si cambia el algoritmo o alguno de esos datos, añade una nueva versión con un parámetro explícito como `?v=2` y mantén la anterior. El alojamiento estático debe servir la aplicación al abrir directamente una ruta de composición.

Cada edición actualiza la dirección sin cambiar los enlaces que ya se han compartido. Abrir un enlace conserva el borrador local hasta que se edita la composición recibida. Los nombres de las piezas pueden cambiar sin afectar a los enlaces porque la cuadrícula usa los identificadores del inventario.

## Composición inteligente

Al entrar por primera vez aparece un mosaico de 6 × 6. Si ya hay un tablero guardado, se conserva incluso cuando está vacío.

Los controles **Filas** y **Columnas** permiten elegir de 1 a 24 piezas por lado. El mosaico se recompone al moverlos con la misma variante y los ajustes activos. Para colocar piezas a mano, marca **Conservar las baldosas y dejar las casillas nuevas vacías**. Se mantiene la zona común desde la esquina superior izquierda. Si vuelves a ampliar el tablero antes de editar las piezas, generar otra composición o recargar la página, recuperas las piezas que quedaban fuera. El **Ancho de junta** va de 0 a 2 mm en pasos de 0,5 mm. El valor inicial es 1 mm. El botón de la regla junto a **Ajustar bordes** muestra u oculta las cotas. Las cotas suman las juntas interiores a las piezas de 200 mm.

El navegador analiza el color, la luminosidad, la simetría y los bordes de las fotos. Al seleccionar un **Estilo** o pulsar las flechas se genera una composición al instante. **Inteligente** recorre las variantes del estilo seleccionado y **Aleatorio** elige una variante distinta al azar. El estilo se guarda con el tablero.

- **Ondas** crea franjas en zigzag y **Trenzado** alterna parejas horizontales y verticales.
- **Retales** agrupa las piezas en molinillos de 2 × 2 y **Degradado** ordena las diagonales de oscuro a claro.
- **Marcos**, **Rombos** y **Diagonales cruzadas** usan simetría central y, en tableros cuadrados, también giros de 90° para marcos y rombos.
- **Espiral** enlaza anillos con un camino continuo, **Arcada** alterna columnas de distintas alturas y **Falla** separa dos campos con una diagonal escalonada.
- **Molino** gira cuatro aspas alrededor de un eje. **Escamas** alterna hileras de semicírculos desplazadas una casilla.
- **Reloj de arena** une dos triángulos escalonados. **Síncopa** alterna barras de distintas longitudes con una pieza de acento en cada extremo interior.
- **Portales** encaja marcos de tres lados y deja abierto el paso por el cuarto.
- **Eclipse** superpone dos discos para formar una media luna. **Tartán** marca los cruces de las bandas con una baldosa de acento.
- **Meandro** traza una cinta con giros en ángulo recto. **Taller** reparte cuatro paneles desiguales a ambos lados de un eje vertical.
- **Dunas** superpone dos crestas escalonadas bajo un sol de cuatro baldosas.

Por defecto, el generador elige un motivo para cada parte del dibujo (fondo, franjas, esquinas o centro) y lo repite mientras haya existencias. [Comparación visual de los siete estilos originales antes y después](docs/smart-comparison.jpg).

Activa **Fijar el número de diseños distintos** para ajustar cuántos motivos se usarán en la próxima composición. El valor es aproximado y depende de las existencias. Cuantos menos diseños elijas, más se repetirá cada uno. Esta opción y la dirección de color se excluyen entre sí.

Al activar **Aplicar la dirección de color al generar**, tanto **Inteligente** como **Aleatorio** priorizan las dos familias elegidas. La proporción se redondea a piezas enteras. Si una familia se agota, se usa primero la otra y solo después se añaden otros colores. El contador indica las cantidades reales en el tablero y avisa cuando faltan existencias.

Las familias de color se asignaron a mano según el motivo visible de cada foto en `src/data/palette.ts`. Los diseños nuevos sin clasificar usan el análisis automático.

## Ajustar bordes

El ajuste es opcional. **Ajustar bordes** prueba giros individuales y en grupos de piezas iguales. Mantiene el diseño de cada casilla y compara perfiles de color a dos distancias de cada junta. El porcentaje indica cuánto ha disminuido la diferencia entre perfiles. Una puntuación mejor puede alterar un motivo intencionado. **Deshacer ajuste** recupera los giros anteriores hasta la próxima edición, incluso si se recarga la página.

## Vistas

En **Perspectiva**, justo encima de **En la composición**, **Planta** permite editar y medir el mosaico. **Suelo** muestra cómo se vería en perspectiva y **Isométrica** mantiene las líneas paralelas. En **Interactiva**, arrastra en horizontal para girar o en vertical para inclinar. Usa las flechas del teclado para ajustar el ángulo e Inicio para restablecer la vista. En móvil, al ampliar la vista interactiva puedes deslizar el mosaico. Desactiva **Desplazar** para volver a girarlo. Al copiar la dirección se conserva el ángulo sin cambiar las piezas.

## Colocación manual

- Toca o pulsa una pieza para seleccionarla. Repite el gesto sobre la misma pieza para quitar la selección.
- En móvil, desliza el inventario en horizontal. Toca un diseño y luego una casilla para colocarlo. Cancela la selección para girar o quitar piezas.
- En escritorio, usa la rueda del ratón sobre el mosaico para acercarte a la zona del puntero o alejarte.
- En tableros de siete o más filas o columnas, **Ampliar** permite recorrer el mosaico con celdas más grandes.
- Toca una casilla vacía para pedir ideas en ese punto. El recuadro discontinuo muestra una propuesta que solo descuenta existencias al pulsar **Colocar**. Usa **⟳** para ver alternativas.
- Las sugerencias buscan simetrías, alternancias o relaciones de color con las piezas vecinas. La opción **Continúa el dibujo** compara los cuatro giros de cada diseño disponible con los bordes contiguos. El encaje es aproximado y depende del recorte de las fotos.


## Pruebas

Con Node.js 24 se pueden comprobar la geometría, las existencias y las proporciones de color con `node --test tests/*.mjs`.

## Estilo de Espigola

La interfaz usa el tema de Tailwind generado a partir de `DESIGN.md` en el repositorio de Espigola. Ejecuta `npm run sync:espigola` para actualizar desde `../website` o `npm run sync:espigola -- /ruta/al/sitio` para indicar otra ubicación. El script transforma el bloque `@theme` en variables CSS de `:root` y copia las fuentes Jost y su licencia. Guarda los archivos generados en Git para que el despliegue sea independiente del sitio Hugo.

[El taller](https://hidraulicos.espigola.com/) se publica automáticamente en Cloudflare Pages al enviar cambios a `main`. Consulta la [guía de alojamiento](docs/hosting-plan.md).
