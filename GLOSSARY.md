# Tutorías

Seguimiento de las tutorías de alumnos por semestre en la UPSLP.

## Language

**Periodo**:
Un semestre con fecha de inicio y fin, que está abierto o cerrado.
_Avoid_: ciclo, semestre (para el periodo; "semestre" es el grado que cursa el alumno)

**Periodo activo**:
El único **Periodo** abierto; no puede haber más de uno a la vez.
_Avoid_: periodo actual, periodo vigente

**Asignación**:
El vínculo entre un alumno y un docente dentro de un **Periodo**; cada alumno tiene a lo sumo una por periodo.

**Docente asignado**:
El docente de la **Asignación** vigente del alumno. Ve todas las **Tutorías** del alumno en ese **Periodo**, aunque las haya registrado otro; tras una reasignación, el docente anterior deja de verlas.
_Avoid_: tutor

**Tutoría**:
El registro de una sesión entre un alumno y un docente, que cumple uno de los **Contactos** del periodo. Solo quien la registró puede modificarla, mientras sea su **Docente asignado** y el periodo esté abierto.
_Avoid_: sesión, cita

**Contacto**:
Cada una de las tres sesiones (1, 2 o 3) que un alumno debe cumplir en un **Periodo**.

**Avance**:
Cuántos de los tres **Contactos** ha completado un alumno en un **Periodo**.
_Avoid_: progreso
