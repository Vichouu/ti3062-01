
# CloudSentinel — Proyecto Integrador de Seguridad Cloud y Redes

Sistema web de gestión, planificación y documentación técnica de un proyecto de seguridad en infraestructura cloud y redes, desarrollado en el contexto de la asignatura TI3062 de Ingeniería en Informática.

| Información | Detalle |
|---|---|
| Autor | Vicente Esteban Aguirre Campos |
| Institución | INACAP — Sede La Serena |
| Carrera | Ingeniería en Informática |
| Asignatura | TI3062 |
| Proyecto | 01 — Titan Security |
| Plataforma cloud | Amazon Web Services (AWS) |
| Marco de seguridad | NIST SP 800-53 Rev. 5 |

**Sitio web:** [CloudSentinel](https://ti3062-01.pages.dev/)

## 1. Contexto de la empresa

Titan Security es una empresa ficticia dedicada a la prestación de servicios de soporte informático, mantenimiento de infraestructura tecnológica y seguridad de la información.

Debido a su crecimiento operativo, la empresa requiere centralizar la gestión de sus activos tecnológicos, vulnerabilidades y mantenimientos, garantizando la protección, disponibilidad y trazabilidad de la información utilizada por sus distintas áreas de trabajo.

El caso empresarial fue diseñado con fines académicos para representar necesidades y desafíos habituales en organizaciones que administran infraestructura tecnológica.

## 2. Problemática

Titan Security administra su información mediante planillas Excel independientes, sin una plataforma centralizada ni mecanismos uniformes de control de acceso, auditoría y respaldo.

Esta situación genera dificultades relacionadas con:

- Dispersión e inconsistencias de la información.
- Seguimiento de activos tecnológicos y vulnerabilidades.
- Planificación y registro de mantenimientos.
- Control de accesos y permisos.
- Trazabilidad de las operaciones.
- Protección y recuperación de la información.
- Continuidad operativa ante incidentes.

## 3. Objetivos del proyecto

### Objetivo general

Diseñar, implementar y validar una solución tecnológica segura en AWS que permita centralizar la gestión de activos, vulnerabilidades y mantenimientos de Titan Security, incorporando controles de seguridad alineados con NIST SP 800-53 Rev. 5.

### Objetivos específicos

- Centralizar la información tecnológica mediante una aplicación web.
- Implementar una infraestructura cloud segmentada en subredes públicas y privadas.
- Restringir el acceso a la base de datos mediante controles de red y mínimo privilegio.
- Implementar mecanismos de autenticación, autorización y auditoría.
- Proteger los respaldos mediante cifrado y mecanismos de recuperación.
- Evaluar alternativas de proveedores cloud considerando seguridad, disponibilidad y costos.
- Validar los controles implementados mediante pruebas técnicas.
- Automatizar la generación del documento técnico desde los datos del proyecto.

## 4. Solución desarrollada

El proyecto está compuesto por dos aplicaciones independientes y complementarias.

### CloudSentinel

Sistema web destinado a la gestión, planificación, seguimiento y documentación técnica del proyecto.

Sus principales funcionalidades son:

- Panel de indicadores y avance del proyecto.
- Gestión de hitos, tareas, responsables y dependencias.
- Contexto empresarial y análisis de requerimientos.
- Comparación de proveedores cloud.
- Gestión de controles NIST SP 800-53 Rev. 5.
- Visualización de la topología de red.
- Consulta puntual del inventario de AWS.
- Bitácora de implementación.
- Gestión de evidencias técnicas.
- Pruebas de validación y hallazgos.
- Análisis de confidencialidad, integridad y disponibilidad.
- Gestión de riesgos residuales y Gobierno TI.
- Trazabilidad entre requerimientos, controles y pruebas.
- Importación y exportación de datos en formato JSON.
- Generación dinámica del documento técnico en PDF.

CloudSentinel se encuentra publicado mediante Cloudflare Pages.

### InfraGuard

Aplicación web desarrollada para resolver la problemática operativa de Titan Security, desplegada sobre infraestructura AWS.

Permite centralizar la gestión de:

- Activos tecnológicos.
- Vulnerabilidades.
- Mantenimientos.
- Usuarios y permisos de acceso.

InfraGuard utiliza una base de datos MariaDB alojada en una instancia independiente dentro de una subred privada.

## 5. Arquitectura de infraestructura

La infraestructura fue implementada en AWS Academy mediante una VPC personalizada, con separación entre la capa de aplicación y la capa de datos.

| Componente | Configuración |
|---|---|
| VPC | VPC-01 — 10.1.0.0/16 |
| Subred pública | 10.1.1.0/24 |
| Subred privada | 10.1.2.0/24 |
| Servidor web | WEB-01 |
| Servidor de base de datos | BD-01 |
| Motor de base de datos | MariaDB |
| Base de datos | ti3062_01 |
| Acceso externo | Internet Gateway |
| Seguridad de red | Security Groups y UFW |
| Sistema operativo | Ubuntu Server |

La instancia WEB-01 aloja InfraGuard y actúa como punto de acceso autorizado hacia la instancia BD-01.

La instancia de base de datos no dispone de dirección IP pública ni de una ruta hacia Internet. Su acceso se restringe a las conexiones autorizadas desde el servidor web.

## 6. Controles de seguridad

La solución incorpora controles técnicos alineados con NIST SP 800-53 Rev. 5, distribuidos en las capas de identidad, red, aplicación e infraestructura cloud.

Entre las medidas implementadas se incluyen:

- Segmentación de red mediante subredes públicas y privadas.
- Security Groups bajo el principio de mínimo privilegio.
- Firewall de host mediante UFW.
- Control de acceso basado en roles.
- Permisos administrativos restringidos mediante sudoers.
- Autenticación SSH mediante llaves ED25519.
- Autenticación multifactor TOTP para accesos SSH administrativos.
- Restricción del acceso directo como usuario root.
- Usuario exclusivo de base de datos para la aplicación.
- Auditoría del sistema operativo mediante auditd.
- Cifrado de volúmenes de respaldo mediante LUKS.
- Respaldos automatizados mediante cron.
- Snapshots de los volúmenes de las instancias.
- Validación de restauración de respaldos.

Los resultados de las pruebas, hallazgos, limitaciones y riesgos residuales se documentan en CloudSentinel.

## 7. Tecnologías utilizadas

### Desarrollo web y gestión del proyecto

- HTML5
- CSS3
- JavaScript
- IndexedDB
- JSON
- Cloudflare Pages
- Git y GitHub

### Aplicación InfraGuard

- Python
- Flask
- Gunicorn
- Nginx
- MariaDB

### Infraestructura cloud

- Amazon EC2
- Amazon VPC
- Amazon EBS
- Elastic IP
- Internet Gateway
- Security Groups
- EBS Snapshots

### Seguridad y administración

- Ubuntu Server
- OpenSSH
- UFW
- auditd
- LUKS
- TOTP
- sudoers
- cron
- Nmap

## 8. Evaluación de proveedores cloud

El proyecto contempla un análisis comparativo entre Amazon Web Services (AWS) y Microsoft Azure, considerando:

- Servicios equivalentes.
- Capacidades de seguridad.
- Disponibilidad.
- Costos estimados.
- Beneficios y limitaciones.
- Riesgos asociados.
- Cumplimiento de los requerimientos del proyecto.

AWS fue seleccionado como proveedor para la implementación de la infraestructura.

Los costos de Azure se presentan como estimaciones referenciales y no constituyen una cotización oficial confirmada.

## 9. Instrucciones de uso

1. Acceder a CloudSentinel desde el sitio publicado.
2. Consultar el panel de resumen y los módulos del proyecto.
3. Revisar o modificar los registros según corresponda.
4. Gestionar las evidencias que formarán parte del documento técnico.
5. Importar o exportar los datos desde el módulo Datos del proyecto.
6. Generar el documento técnico desde el módulo Informe PDF.

Los cambios realizados se conservan localmente en el navegador mediante IndexedDB.

El documento PDF se genera dinámicamente a partir de los datos registrados en el sistema, permitiendo reflejar las modificaciones realizadas sin necesidad de editar un documento externo.

## 10. Persistencia y protección de datos

El archivo inicial del proyecto se encuentra disponible en:

`data/proyecto-01.json`

El archivo JSON permite restaurar los registros públicos de gestión del proyecto.

Las evidencias técnicas privadas se conservan por separado y pueden restaurarse mediante el archivo JSON completo del proyecto.

Por motivos de seguridad, el repositorio público no debe contener:

- Credenciales de acceso.
- Llaves privadas SSH.
- Secretos de autenticación multifactor.
- Códigos de recuperación.
- Credenciales de servicios cloud.
- Evidencias que contengan información sensible.

La integración con AWS utiliza credenciales gestionadas del lado del servidor. Las consultas representan el estado observado al momento de su ejecución y no constituyen una certificación continua de disponibilidad ni de cumplimiento de los controles de seguridad.

## 11. Alcance académico

Este proyecto fue desarrollado con fines académicos como parte de la Evaluación 4 de la asignatura TI3062 de Ingeniería en Informática en INACAP.

Titan Security es una organización ficticia. La infraestructura, las aplicaciones, las configuraciones de seguridad y las pruebas técnicas corresponden al entorno implementado para el proyecto.

## Autor

**Vicente Esteban Aguirre Campos**

Estudiante de Ingeniería en Informática  
INACAP — Sede La Serena, Chile.

**GitHub:** [Vichouu](https://github.com/Vichouu)
