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

La primera ejecución analiza en el navegador el color dominante, luminosidad, contraste de bordes y simetría de cada foto. Después prioriza variedad, crea un recorrido cromático y orienta las piezas radialmente, siempre dentro del stock bueno. El resultado ya es utilizable; fotos recortadas, enderezadas y con color normalizado harán que la clasificación visual sea más precisa en una siguiente fase.
