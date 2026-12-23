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

Por defecto, el generador elige un motivo para cada parte del dibujo (fondo, franjas, esquinas o centro) y lo repite mientras haya existencias. [Comparación visual de los siete estilos antes y después](docs/smart-comparison.jpg).

Para introducir más motivos, activa **Diversidad**. El generador reparte los diseños adicionales entre grupos de piezas y procura conservar los módulos completos.

Al activar **Dirección de color**, tanto **Inteligente** como **Aleatorio** priorizan las dos familias elegidas. La proporción se redondea a piezas enteras. Si una familia se agota, se usa primero la otra y solo después se añaden otros colores. El contador indica las cantidades reales en el tablero y avisa cuando faltan existencias.

Las familias de color se asignaron a mano según el motivo visible de cada foto en `src/data/palette.ts`. Los diseños nuevos sin clasificar usan el análisis automático.

## Colocación manual

- En móvil, desliza el inventario en horizontal. Toca un diseño y luego una casilla para colocarlo. Cancela la selección para girar o quitar piezas.
- En tableros de siete o más filas o columnas, **Ampliar** permite recorrer el mosaico con celdas más grandes.
- Toca una casilla vacía para pedir ideas en ese punto. El recuadro discontinuo muestra una propuesta que solo descuenta existencias al pulsar **Colocar**. Usa **⟳** para ver alternativas.
- Las sugerencias buscan simetrías, alternancias o relaciones de color con las piezas vecinas. Para las propuestas de color se comparan los cuatro giros según la luminosidad de los bordes. El encaje es aproximado y depende del recorte de las fotos.


## Pruebas

Con Node.js 24 se pueden comprobar la geometría, las existencias y las proporciones de color con `node --test tests/*.mjs`.
