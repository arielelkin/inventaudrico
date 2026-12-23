# Alojamiento del taller

[El taller](https://hidraulicos.espigola.com/) se publica en el proyecto independiente de Cloudflare Pages `espigola-hidraulicos`. El dominio personalizado usa un CNAME con proxy hacia `espigola-hidraulicos.pages.dev`. El sitio principal de Espigola tiene otro proyecto y otro repositorio.

Cada envío a `main` ejecuta `.github/workflows/pages.yml` con Node 24. GitHub Actions instala las dependencias, ejecuta las pruebas, compila la aplicación y publica solo `dist/` con el identificador del commit. La variable `CLOUDFLARE_ACCOUNT_ID` y el secreto `CLOUDFLARE_API_TOKEN` se usan solo en el paso de publicación. Para renovar el secreto, usa un token con permiso de escritura de Pages limitado a la cuenta de Espigola.

Cloudflare Pages sirve la aplicación en rutas como [Arcada 5](https://hidraulicos.espigola.com/arcade/5). Mantén `dist/` sin un archivo `404.html` en la raíz para conservar este comportamiento. El archivo `public/_headers` mantiene la política de prepublicación de Espigola, con `noindex, nofollow`.

Para comprobar un despliegue, compara el commit de producción en Cloudflare con el de GitHub Actions y abre una composición directamente en una ventana nueva. Para recuperar una versión anterior, usa la opción de reversión del proyecto en Cloudflare Pages y corrige `main` antes de la siguiente publicación.
