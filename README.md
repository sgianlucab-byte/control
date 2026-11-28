# Control v1.1 · Tu dinero, tus decisiones

Para GitHub Pages, sigue [PUBLICACION.md](PUBLICACION.md). El workflow compila la ruta correcta y publica exclusivamente `dist/`, después de las pruebas y la auditoría. Las capturas e informes visuales mencionados en esta documentación se conservan localmente y se excluyen del repositorio público. Los datos de localhost no se trasladan automáticamente a otro dominio o dispositivo: exporta e importa el respaldo de forma privada.

PWA de finanzas personales en español, creada con React, TypeScript y Vite. Mobile-first, pesos chilenos sin decimales, fechas presupuestarias en `America/Santiago`. No requiere cuentas, API, servicios de pago ni conexiones bancarias. No utiliza analítica, fuentes remotas ni envía los datos financieros a servidores.

## Novedades de v1.1 y actualización

Se conserva la base **`control-local`, versión 1**, sus almacenes e identificadores anteriores. Los campos nuevos son opcionales y los respaldos v1 siguen siendo válidos. No se elimina ni reinicializa la base para actualizar. Publica la compilación en el mismo origen y ruta; cierra las pestañas anteriores y vuelve a abrir para activar el service worker. No borres los datos del navegador.

- Fondo, tarjetas y encabezados coherentes con el tema, con mayor contraste de textos secundarios.
- Encabezado móvil compacto, saldo/diario/semanal al principio y deseos pendientes antes de las categorías. El registro rápido ocupa una franja propia sobre la navegación, sin superponerse al área desplazable. Etiquetas de 12 px y áreas seguras iOS.
- **Saldo inicial real:** se configura en Inicio o Ajustes. Registra la diferencia con el saldo calculado como conciliación, sin añadir otro ingreso ni inventar gastos pasados. No borra movimientos. Se establece una vez; para corregir después, usa un ajuste.
- **Ingresos extraordinarios y ajustes:** separados del ingreso mensual y del consumo. Se crean desde Movimientos o Ajustes y tienen un historial con edición y eliminación. Se aplican al ciclo y la fecha del registro.
- **Simulador de compras:** muestra saldo, categoría, compromisos, reserva esencial y referencias diaria/semanal después de una compra hipotética. No escribe datos.
- **Categorías esenciales:** marca la opción al editar una categoría. Su presupuesto restante queda protegido para calcular el margen discrecional, sin reservar dos veces los recurrentes.
- **Reflexión estricta opcional:** impide confirmar deseos antes del plazo, incluso con omisión. Puede desactivarse en Ajustes y no impide anotar gastos ya realizados. El modo normal conserva la omisión con confirmación adicional.
- **Estadísticas por mes o ciclo:** cantidad e importe de compras impulsivas y planificadas. Los períodos vacíos muestran «Sin datos» o «—». Un período con gastos planificados pero ninguna compra impulsiva muestra correctamente 0 compras impulsivas y $0. Los descartes siguen separados del ahorro real.

La conciliación inicial no estima lo gastado antes de usar Control ni modifica ficticiamente los límites de categorías. Revisa los presupuestos esenciales si empiezas avanzado el ciclo.

```text
Disponible = ingreso habitual + ingresos extraordinarios + conciliación y ajustes − gastos
Libre = disponible − compromisos pendientes hasta el próximo ingreso, incluidos vencidos
Reserva esencial = suma de max(0, presupuesto esencial restante − compromisos de esa categoría)
Discrecional = libre − reserva esencial
Diario = libre / días restantes, redondeado hacia abajo
Semanal = libre / días restantes × min(7, días restantes), redondeado hacia abajo
```

Los días incluyen hoy. Las referencias diaria/semanal descuentan los compromisos; la reserva esencial adicional se muestra en el margen discrecional. Los valores negativos reflejan falta de margen. Se conserva la política v1: no hay arrastre automático de saldo, ingresos extra ni ajustes al siguiente ciclo.

## Instalar y ejecutar

Requiere Node.js 22.12 o superior (se utilizó Node 26) y npm.

```powershell
npm ci
npm run dev
```

Abre la dirección Local que imprime Vite. Para probar el funcionamiento PWA real:

```powershell
npm run build
npm run preview
```

La vista previa usa normalmente `http://localhost:4173`. El service worker solo se registra en la compilación de producción. La primera carga necesita conexión para descargar y almacenar todos los archivos. Después de que se active, se puede cerrar y volver a abrir sin internet. Una nueva versión se activa al cerrar las pestañas de la versión anterior y abrir de nuevo. Los datos de IndexedDB sobreviven a estas actualizaciones.

## Acceder desde iPhone e instalar

1. Para revisar el diseño durante desarrollo, conecta el PC y el iPhone a la misma red Wi-Fi. Ejecuta `npm run dev`, consulta la IPv4 del PC con `ipconfig` y abre en Safari `http://IP-DEL-PC:5173`. Permite el acceso de Node en el firewall para tu red privada si es necesario.
2. Ese acceso HTTP por IP sirve para revisar la interfaz, pero **no habilita el service worker ni garantiza las funciones PWA**. Para probar instalación y modo sin conexión en iPhone, usa una publicación HTTPS o un certificado local confiable instalado en ambos dispositivos. `localhost` en el iPhone apunta al propio teléfono.
3. En Safari, abre la URL HTTPS, pulsa Compartir y **Agregar a inicio**; según la versión de iOS, activa **Abrir como app web** y confirma Agregar.
4. Abre Control desde el icono y espera su primera carga con conexión. Luego prueba modo avión, cierre, reapertura y registro de un gasto.

Safari y la aplicación instalada pueden tener almacenamiento separado. Exporta e importa el respaldo al cambiar de contexto. También son independientes distintos navegadores, dispositivos, dominios y puertos. No hay sincronización.

## Publicar en alojamiento estático HTTPS

Ejecuta `npm run build` y publica **todo el contenido de `dist/`**, incluidos `sw.js`, `manifest.webmanifest`, iconos y `assets/`, en cualquier alojamiento estático HTTPS; por ejemplo GitHub Pages o Cloudflare Pages, usando sus modalidades gratuitas si están disponibles. No necesitas backend. Puedes usar un dominio gratuito del alojamiento.

Configura el comando de compilación como `npm ci && npm run build` y la carpeta de salida como `dist`. Vite utiliza rutas relativas, por lo que admite subdirectorios. Sirve `sw.js` e `index.html` con revalidación (`Cache-Control: no-cache`), los assets con hash pueden tener caché prolongada. El manifiesto debe servirse como JSON o `application/manifest+json`; `sw.js` como JavaScript. Evita autenticación del servidor que impida cachear los archivos de la app. Los enlaces dentro de la aplicación no necesitan reglas de reescritura SPA.

No se ha publicado automáticamente este proyecto ni se ha contratado alojamiento.

## Funciones

- Inicio con ingreso, saldo total, dinero libre después de compromisos, gasto, porcentaje, días hasta el próximo ciclo, referencias diarias/semanales y aviso amable sobre el ritmo de gasto.
- Categorías editables, creación, eliminación con conservación del historial y reordenación mediante el botón Subir. Colores y límites por categoría. No hay ahorro obligatorio.
- Registro rápido, edición y eliminación de movimientos, nota, fecha, método y tipo de compra; búsqueda, filtro por categoría y mes. Los gastos futuros se muestran en el historial y afectan el saldo cuando llega su fecha.
- Antes de comprar: deseos, enlace opcional, motivos, cuenta regresiva, cinco preguntas, impacto presupuestario, posponer, descartar y confirmar. La omisión del plazo requiere una confirmación adicional y registra una compra impulsiva. Una decisión finalizada no puede volver a generar un gasto, incluso si luego eliminas ese movimiento.
- Los descartes se acumulan como dinero que decidiste no gastar, sin aumentar el saldo ni tratarse como ahorro.
- Recurrentes semanales, mensuales y anuales, activos/inactivos; cada ocurrencia tiene una identidad única. Se marcan pagados manualmente cuando llega la fecha. No se cargan automáticamente al abrir la app. El día 31 se ajusta al fin de mes y vuelve a su día original cuando corresponde.
- Gráficos de categorías, seis meses o ciclos, gasto diario y bloques de siete días del período, comparación con el período anterior, compras planificadas/impulsivas y ciclos con límites superados.
- Temas claro, oscuro y sistema, navegación inferior móvil, áreas seguras, foco en diálogos y respeto por la preferencia de movimiento reducido. Iconos Lucide.

El saldo inicial es $500.000 por ciclo, distribuido en Bencina $100.000, Hobbies y videojuegos $80.000, Salidas nocturnas y carrete $120.000 y Otros gastos $200.000. Cada nuevo ciclo vuelve al ingreso configurado; **no arrastra saldos**. Se conserva el historial de movimientos y las configuraciones de los ciclos visitados. Los ajustes de ingreso/categorías actualizan la configuración del ciclo actual; no reescriben las configuraciones anteriores. Si cambias el día de inicio, los movimientos se agrupan según las nuevas fechas y se mantiene el registro de configuraciones anteriores.

Los próximos cobros incluyen los vencidos impagos de recurrentes activos de ciclos anteriores. Permanecen visibles y comprometidos en Inicio y Ajustes. En v1.1 se pagan con la **fecha efectiva de pago**, conservando la identidad de la ocurrencia y su vencimiento original en la nota. El saldo baja cuando pagas y el compromiso se libera una vez. Las fechas de pagos anteriores de v1 no se reescriben; sus identidades siguen impidiendo duplicados. Desactivar o eliminar una programación excluye sus compromisos pendientes; los gastos pagados se conservan.

## Respaldar y restaurar

En Ajustes, **Exportar JSON** descarga un respaldo completo de movimientos, categorías, deseos, recurrentes, configuraciones, ciclos históricos e ingresos/conciliaciones/ajustes de v1.1. Las estadísticas se derivan de estos registros. Guarda copias fuera del navegador en una ubicación segura: son archivos financieros sin cifrado. Restaura los respaldos v1.1 con esta versión o una posterior para interpretar los campos nuevos.

**Importar JSON** valida estructura, versión, importes enteros, fechas, colores, referencias a categorías e identificadores duplicados. Límite: 20 MB. Presenta un resumen antes de reemplazar los datos. Descarga primero el respaldo actual. La sustitución se guarda en una transacción y mantiene una copia local anterior; **Recuperar copia anterior** permite revisar y restaurar esa copia. La recuperación es local y no sustituye un respaldo externo. Si la escritura falla no se aplican los cambios en pantalla. Si otra pestaña escribió antes, se pide recargar para evitar sobrescribirla.

Eliminar todos los datos requiere confirmación y escribir `ELIMINAR`. Reinicia la aplicación y conserva una copia de recuperación previa. Los respaldos internos permanecen en IndexedDB; para eliminar también estos archivos locales, borra los datos del sitio desde el navegador después de exportar lo que quieras conservar.

**Borrar los datos del navegador puede eliminar toda la información.** El almacenamiento persistente puede solicitarse desde Ajustes, pero su concesión depende del navegador. Navegación privada, falta de espacio, pérdida del dispositivo o limpieza del navegador pueden causar pérdida de datos. No hay garantía de conservación indefinida.

## Pruebas

```powershell
npm test
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

Vitest prueba cálculos, saldo, edición/eliminación, ciclos, fechas en Santiago, reflexión y límites de precio, decisiones, duplicados, recurrentes, validación de respaldos y persistencia IndexedDB con `fake-indexeddb`. Playwright inicia la compilación con `vite preview` y prueba Chromium escritorio, Chromium con viewport iPhone y WebKit con viewport iPhone. Verifica gastos y persistencia tras recarga, omisión de reflexión y recarga/registro con red desactivada y service worker activo.

v1.1 añade pruebas de compatibilidad con v1, conciliación inicial, ingresos extra, ajustes, esenciales, simulación sin escrituras, modo estricto, atrasos entre ciclos y estadísticas vacías. En navegador se comprueban ambos temas, tema del sistema, contraste al desplazar las cinco secciones y ausencia de desbordamiento a 320, 375 y 420 px.

Las **20 capturas finales de 420 × 912 píxeles** están en `artifacts/v1.1/`: cinco secciones × dos temas × dos motores. Se generan con escala CSS y datos ficticios en contextos aislados, nunca con la base del usuario. Consulta el [índice de capturas](artifacts/v1.1/README.md).

Las pruebas WebKit simulan características de un iPhone; **no equivalen a pruebas en un iPhone físico ni verifican la hoja Compartir, el teclado iOS o la instalación real**. Revisa manualmente en un dispositivo: teclado numérico, teclado abierto y diálogos, áreas seguras, VoiceOver, agregar a inicio, primera carga, modo avión y recuperación de respaldo. Los resultados están en `VALIDACION.md`.

## Arquitectura y límites

Todos los campos monetarios utilizan `MoneyInput`: muestran `$30.000` mientras escribes, conservan el teclado numérico (`inputmode="numeric"`) y mantienen el cursor por posición entre dígitos. La edición y el borrado de separadores funcionan también mediante `beforeinput`, para teclados virtuales. Aceptan pegado de pesos con puntos, espacios o agrupación internacional y centavos exclusivamente iguales a cero; las fracciones no nulas se rechazan para no transformar accidentalmente `30,50` en $3.050. Los campos requeridos y límites mantienen validación nativa. El texto formateado es solo presentación: los formularios entregan dígitos canónicos y los valores financieros se convierten a enteros antes de guardarse. No hay migración ni cambios en IndexedDB o en los cálculos. Los ajustes negativos siguen usando la opción Aumentar/Disminuir saldo.

La revisión de contraste conserva los fondos y acentos verdes. Define `--text-primary`, `--text-secondary` y `--text-muted` en `src/style.css`; `src/contrast.css` aplica la jerarquía a títulos, métricas, etiquetas, navegación, estados vacíos, foco y controles deshabilitados. El [informe de contraste](artifacts/contrast/README.md) incluye los colores finales y sus ratios; el [comparador antes/después](artifacts/contrast/index.html) permite elegir tema, sección, motor y resolución. Para repetir la comprobación específica: `npx playwright test --config=playwright.contrast.config.ts` y `node scripts/report-contrast.mjs`.

- `src/domain.ts`: funciones de calendario, presupuesto y operaciones financieras independientes de React.
- `src/storage.ts`: interfaz `FinanceRepository` y adaptador IndexedDB; escritura atómica, control de revisión y respaldo previo. Permite incorporar un adaptador de sincronización opcional en el futuro, aún sin implementar.
- `src/main.tsx`: interfaz, navegación, formularios, gráficos accesibles e importación/exportación.
- `src/features.tsx`: saldo inicial, ingresos/ajustes, simulador y análisis por período de v1.1.
- `src/refinements.css`: contraste, jerarquía y franja móvil de registro rápido sobre el diseño existente.
- `scripts/build-sw.mjs`: genera una caché versionada del build completo; sin dependencias PWA adicionales.

No hay conexiones bancarias, sincronización, cuentas, notificaciones de fondo, multiusuario ni contabilidad de deudas/cuotas de tarjetas. La fecha utiliza Santiago; la cuenta regresiva utiliza el reloj del dispositivo. Cambiarlo puede alterar los plazos. El modo estricto es voluntario y puede desactivarse; no bloquea el dispositivo ni controla compras externas. El método crédito descuenta el gasto una vez, sin simular el pago de la tarjeta. Los meses no visitados no tienen una configuración histórica nueva; sus movimientos se conservan y pueden analizarse por fechas del ciclo configurado. Los ciclos con configuración guardada utilizan su intervalo registrado. No se reconstruyen cambios de presupuestos nunca registrados.

Referencias de plataforma: [Vite](https://vite.dev/guide/), [apps web de Apple](https://developer.apple.com/videos/play/wwdc2023/10120/) y [política de almacenamiento de WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/).
