# Taller de mosaicos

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

## Composición inteligente

Al entrar por primera vez aparece un mosaico de 6 × 6. Si ya hay un tablero guardado, se conserva incluso cuando está vacío.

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

Para introducir más motivos, activa **Diversidad**. El generador reparte los diseños adicionales entre grupos de piezas y procura conservar los módulos completos.

Al activar **Dirección de color**, tanto **Inteligente** como **Aleatorio** priorizan las dos familias elegidas. La proporción se redondea a piezas enteras. Si una familia se agota, se usa primero la otra y solo después se añaden otros colores. El contador indica las cantidades reales en el tablero y avisa cuando faltan existencias.

Las familias de color se asignaron a mano según el motivo visible de cada foto en `src/data/palette.ts`. Los diseños nuevos sin clasificar usan el análisis automático.

## Ajustar bordes

El ajuste es opcional. **Ajustar bordes** prueba giros individuales y en grupos de piezas iguales. Mantiene el diseño de cada casilla y compara perfiles de color a dos distancias de cada junta. El porcentaje indica cuánto ha disminuido la diferencia entre perfiles. Una puntuación mejor puede alterar un motivo intencionado. **Deshacer ajuste** recupera los giros anteriores hasta la próxima edición, incluso si se recarga la página.

## Colocación manual

- En móvil, desliza el inventario en horizontal. Toca un diseño y luego una casilla para colocarlo. Cancela la selección para girar o quitar piezas.
- En tableros de siete o más filas o columnas, **Ampliar** permite recorrer el mosaico con celdas más grandes.
- Toca una casilla vacía para pedir ideas en ese punto. El recuadro discontinuo muestra una propuesta que solo descuenta existencias al pulsar **Colocar**. Usa **⟳** para ver alternativas.
- Las sugerencias buscan simetrías, alternancias o relaciones de color con las piezas vecinas. La opción **Continúa el dibujo** compara los cuatro giros de cada diseño disponible con los bordes contiguos. El encaje es aproximado y depende del recorte de las fotos.


## Pruebas

Con Node.js 24 se pueden comprobar la geometría, las existencias y las proporciones de color con `node --test tests/*.mjs`.

## Estilo de Espigola

La interfaz usa el tema de Tailwind generado a partir de `DESIGN.md` en el repositorio de Espigola. Ejecuta `npm run sync:espigola` para actualizar desde `../website` o `npm run sync:espigola -- /ruta/al/sitio` para indicar otra ubicación. El script transforma el bloque `@theme` en variables CSS de `:root` y copia la marca, las fuentes Jost y su licencia. Guarda los archivos generados en Git para que el despliegue sea independiente del sitio Hugo.

El [plan de alojamiento](docs/hosting-plan.md) describe el traslado a Cloudflare Pages.
