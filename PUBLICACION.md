# Publicación de Control en GitHub Pages

El repositorio público contiene únicamente código, pruebas con datos ficticios y documentación. La página publicada contiene únicamente `dist/`: HTML, JavaScript, CSS, manifiesto, service worker e iconos. No contiene los datos financieros que están en IndexedDB, respaldos JSON, capturas, credenciales ni archivos locales del equipo.

La lista exacta de código autorizado está en `scripts/publication-files.mjs`. `scripts/check-publication.mjs` verifica esa lista, limita los archivos de `public/` y de `dist/` y busca patrones de credenciales. Es una comprobación preventiva, no una garantía universal de detección de secretos.

## Activación

1. Crear el repositorio público `control` en la cuenta del usuario, sin servicios de pago.
2. Subir solo la lista de archivos autorizados, conservando el lockfile.
3. En GitHub: Settings → Pages → Build and deployment → Source → GitHub Actions.
4. El flujo `Publicar Control en GitHub Pages` ejecuta pruebas, compilación, auditoría y pruebas de PWA antes de desplegar exclusivamente `dist/`.
5. Esperar a que el job `deploy` finalice correctamente. La URL definitiva se obtiene de su salida `page_url`, no de una dirección supuesta.

El workflow utiliza el token temporal de GitHub Actions y OIDC. No necesita PAT, claves privadas ni secretos personales. Las acciones se fijan a commits y los permisos de escritura de Pages se limitan al job de despliegue. `configure-pages` proporciona la base a Vite, admitiendo páginas de proyecto (`/control/`) y de usuario (`/`).

## Instalar en iPhone y trasladar datos

Abre la URL HTTPS definitiva en Safari. Compartir → Agregar a inicio → abrir como app web si aparece esa opción. Abre Control desde su icono con conexión una vez y luego comprueba modo avión y reapertura.

**Antes de pasar de localhost al dominio de GitHub Pages, exporta un respaldo desde la aplicación actual.** Cada origen/dispositivo tiene su propia IndexedDB: la información de localhost o del PC no aparece automáticamente en la nueva URL del iPhone. Transfiere el archivo JSON de forma privada al iPhone y restaura desde Ajustes dentro de la app instalada. No subas el respaldo al repositorio ni a `public/`. Safari y la app instalada pueden tener almacenamiento separado.

## Actualizaciones

Mantén el mismo dominio, nombre de repositorio, ruta, ID del manifiesto (`./`) y base `control-local` versión 1. El service worker solo renueva sus archivos estáticos en CacheStorage, dentro del alcance de esta aplicación. No borra ni migra IndexedDB. No fuerza la activación mientras haya pestañas anteriores abiertas: cierra todas las ventanas de Control y vuelve a abrir para usar la versión nueva. No borres los datos del navegador para actualizar.

La prueba automatizada de Pages cambia de versión del service worker y comprueba igualdad completa del estado IndexedDB, conservación de cachés de otras aplicaciones y recarga offline. Esta prueba no elimina el riesgo de pérdida por limpieza del navegador, falta de espacio o fallo del dispositivo. Conserva respaldos externos.

## Comprobar localmente

```powershell
npm test
$env:VITE_BASE_PATH='/control/'
npm run build
npm run test:e2e
npm run test:pages
```

No se modifican el diseño ni las funciones financieras. La instalación en un iPhone físico debe verificarse manualmente con la URL publicada.
