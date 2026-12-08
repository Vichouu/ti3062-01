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
