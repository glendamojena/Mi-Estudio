# Mi Estudio

Mi Estudio es una aplicación web sencilla para ayudar a estudiantes a organizar asignaturas, tareas y sesiones de estudio.

## Funcionalidades
- Crear asignaturas y asignarles un color.
- Añadir tareas con asignatura, fecha de entrega y prioridad.
- Marcar tareas como completadas y filtrar la lista.
- Planificar sesiones de estudio con fecha y duración.
- Consultar un resumen de tareas y el porcentaje de progreso.
- Guardar la información en el almacenamiento local del navegador (`localStorage`).
- Interfaz adaptable a computadoras y dispositivos móviles.

## Cambios en la versión 1.1

- Evita tareas y sesiones duplicadas por nombre, asignatura y fecha.
- Permite editar y eliminar tareas, asignaturas y sesiones.
- Incluye 12 colores para identificar asignaturas.
- Añade filtros de estado para sesiones y ordenación de tareas por asignatura, fecha o prioridad.
- Incorpora temporizador con iniciar, pausar y finalizar; al llegar a cero completa la sesión automáticamente.
- Acepta fechas en formato `dd/mm/yyyy` y bloquea fechas anteriores al día actual.
- Permite crear subtareas vinculadas a una tarea principal.
- Mejora el rendimiento mediante eventos delegados y cálculos agrupados de estadísticas.

## ## Cambios en la versión 1.2

- Incluye un indicador visual de los colores de las asignaturas.
- Temporizador por sesión con inicio, pausa y finalización. Al llegar a cero, la sesión se marca como completada automáticamente. Si se finaliza antes, se pregunta si se desea completarla; al responder que no, se conserva como pendiente y se ajusta su duración al tiempo restante.
- Fechas introducidas como `dd/mm/yyyy`, con botón para abrir el calendario.
- Eventos delegados para las listas dinámicas y un único intervalo de temporizador para reducir trabajo innecesario.

## Cómo ejecutar
1. Descarga o clona este repositorio.
2. Abre `index.html` en un navegador moderno.
3. No requiere instalación de dependencias ni servidor.

## Almacenamiento
Los datos se guardan en el navegador donde se utiliza la aplicación. No existe una base de datos remota ni sincronización entre dispositivos. Si se borran los datos del navegador, la información guardada puede perderse.

## Tecnologías
HTML5, CSS3 y JavaScript. La aplicación utiliza `localStorage` para persistencia local.

## Uso de inteligencia artificial
La primera versión y sus mejoras se generaron con asistencia de la herramienta de  IA ChatGPT, a partir de instrucciones en lenguaje natural. El código debe revisarse y probarse antes de utilizarse en un entorno real.

## Limitaciones conocidas
- Los datos no se sincronizan entre dispositivos.
- No hay inicio de sesión ni copias de seguridad.
- Es una herramienta de organización personal, no un sistema académico institucional.
