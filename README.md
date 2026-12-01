# SportApp

Agenda de entrenamiento diaria. Cada día muestra la sesión que toca (fuerza, cardio o descanso), la franja libre según el turno de trabajo y los ejercicios con series, repeticiones y carga de la fase. Se pueden marcar los ejercicios y la sesión como completados, y la sección **Historial** resume lo hecho por semana, mes, fase y ejercicio.

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | La app: calendario, detalle del día e historial. HTML, CSS y JavaScript sin dependencias. |
| `data/plan.json` | El plan como datos: fecha de inicio, semanas A/B, fases, horario, sesiones, ejercicios por fase, festivos y semana de descarga. |

El plan está separado de la interfaz a propósito: el siguiente paso es un motor que genere `data/plan.json` a partir de un contexto (perfil, horario, material, fecha de inicio).

## Plan actual

- Inicio: lunes 7/09/2026, semana tipo A; las semanas A y B se alternan.
- Fases: F1 Adaptación (sem. 1-2), F2 Consolidación (3-5), F3 Progresión (6-8), F4 Consolidación y extensión (9 en adelante).
- Semana de descarga: 21-27/12/2026.
- Material: mancuernas regulables 2-10 kg, gomas de resistencia y kettlebell de 12 kg.

## Cómo usarla

La app lee `data/plan.json` con `fetch`, así que hay que abrirla desde un servidor web (no haciendo doble clic en el archivo):

```bash
python3 -m http.server 8000
# y abre http://localhost:8000
```

También funciona tal cual en GitHub Pages si se activa para este repositorio.

## Dónde se guarda el progreso

- **En esta versión del repositorio**: en el navegador (`localStorage`). Solo se ve en ese navegador y ese dispositivo, y se pierde si se borran los datos del navegador.
- **En la versión publicada en claude.ai**: además se guarda en la base de datos del artifact, así que se ve igual desde cualquier dispositivo con la cuenta de Claude. Esa base de datos solo existe dentro de claude.ai; fuera de ella la app usa automáticamente el guardado local.

## Próximos pasos

1. Motor que genere el plan a partir de un contexto.
2. Resumen semanal/mensual más completo (posible integración con Strava).
