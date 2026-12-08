# CloudSentinel — Proyecto Integrador de Seguridad Cloud y Redes

**Autor:** Vicente Esteban Aguirre Campos — Ingeniería en Informática, INACAP La Serena.
**Proyecto:** 01 — Titan Security.
**Sitio:** [CloudSentinel](https://ti3062-01.pages.dev/).

## Descripción
Sistema de gestión del proyecto TI3062: planificación, requerimientos, comparación cloud, controles NIST SP 800-53 Rev. 5, topología, inventario AWS de lectura puntual, bitácora, evidencias, pruebas, riesgos, trazabilidad e informe PDF dinámico. InfraGuard es la aplicación del caso, desplegada por separado en AWS.

## Uso
1. Acceder al sitio autorizado y revisar el resumen.
2. Editar los módulos y seleccionar las evidencias que se imprimirán.
3. En Datos del proyecto, exportar/importar archivos JSON. Los cambios se conservan en IndexedDB en cada navegador.
4. En Informe PDF, generar el documento desde los datos actuales; no es un PDF estático.

El archivo inicial público está en `data/proyecto-01.json`. Las capturas privadas se restauran mediante el JSON completo entregado al estudiante; no publicar credenciales, claves ni códigos MFA. La API AWS usa secretos configurados en el servidor y no certifica controles ni disponibilidad continua. Los costos de Azure son referenciales, no una tarifa oficial confirmada.

## Cierre y demostración (10 de diciembre de 2026)

Desde Resumen, el panel **Cierre técnico y preparación de defensa** verifica primero el ciclo JSON, IndexedDB y generación dinámica de PDF. Después comprueba la versión publicada y consulta AWS; el estudiante confirma el repositorio y que InfraGuard abre con sesión e inventario operativo. Se registran las fechas y resultados reales, no se simula una verificación de producción ni se certifica disponibilidad futura.

La comparación técnica AWS/Azure está revisada con referencias oficiales; el costo de Azure permanece referencial, sin cotización confirmada. Las ocho pruebas P1–P8 se conservaron aprobadas según evidencias y una prueba adicional fallida se preserva como hallazgo corregido. Los riesgos y controles parcialmente comprobados no se declaran cerrados por el avance de planificación.

**Datos y protección:** el JSON público contiene el modelo y registros de gestión, sin capturas privadas. Si se usa otro navegador, importar el JSON completo privado (no agregarlo al repositorio público). La selección esencial del informe conserva 16 capturas sin eliminar el resto.

**Defensa:** el 10 de diciembre repetir el acceso a ambas aplicaciones, comprobar AWS y demostrar una prueba de seguridad, la edición de un dato y la regeneración del PDF. No exponer llaves privadas, credenciales ni códigos MFA.
