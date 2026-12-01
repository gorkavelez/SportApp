# SportApp

Agenda de entrenamiento diaria. Cada día muestra la sesión que toca (fuerza, cardio o descanso), la franja libre según el turno de trabajo y los ejercicios con series, repeticiones y carga de la fase. Se pueden marcar los ejercicios y la sesión como completados, y la sección **Historial** resume lo hecho por semana, mes, fase y ejercicio.

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | La app: calendario, detalle del día e historial. HTML, CSS y JavaScript sin dependencias. |
| `data/plan.json` | El plan que lee la app. **No se edita a mano**: lo genera el motor. |
| `contexto/contexto.json` | Lo que cambia de una persona a otra: perfil y nivel, fecha de inicio, turnos de las semanas A y B, viernes de tarde, material, semanas de descarga y festivos locales. |
| `motor/biblioteca.json` | El conocimiento del plan: fases, sesiones y ejercicios con sus series, repeticiones y cargas por fase, y qué usar si falta algún material. |
| `motor/generar.js` | El motor: combina contexto y biblioteca y escribe `data/plan.json`. |
| `test/` | Pruebas del motor. |

## Generar el plan

Requiere Node.js 18 o superior (sin dependencias).

```bash
# 1. Edita contexto/contexto.json
# 2. Genera el plan
npm run generar        # o: node motor/generar.js --contexto otro.json --salida data/plan.json
# 3. Comprueba que todo sigue bien
npm test
```

Qué decide el motor:

- **Fases**: su duración depende de `perfil.nivel` (`sedentario`: F1 2 semanas, F2 3, F3 3; `activo`: 1, 2 y 3). F4 sigue hasta el final.
- **Franja para entrenar**: si ese día trabaja de tarde, entrena por la mañana, y al revés. Sábado, domingo y los días `libre` son "todo el día".
- **Material**: las cargas se recortan al peso de las mancuernas disponible. Sin kettlebell, la sentadilla goblet y el farmer carry pasan a mancuernas; sin gomas, el remo con goma, el face pull y el pallof press se sustituyen por ejercicios con mancuernas o de suelo.
- **Festivos**: calcula los nacionales de España (con Viernes Santo) del año de inicio y el siguiente. Los autonómicos o locales se añaden en `festivosExtra`.
- **Descargas y viernes de tarde**: se copian del contexto y se validan (lunes y viernes, respectivamente).

## Plan actual

- Inicio: lunes 7/09/2026, semana tipo A; las semanas A y B se alternan.
- Fases: F1 Adaptación (sem. 1-2), F2 Consolidación (3-5), F3 Progresión (6-8), F4 Consolidación y extensión (9 en adelante).
- Semana de descarga: 21-27/12/2026.
- Material: mancuernas regulables 2-10 kg, gomas de resistencia y kettlebell de 12 kg.

## Cómo usar la app

La app lee `data/plan.json` con `fetch`, así que hay que abrirla desde un servidor web (no haciendo doble clic en el archivo):

```bash
npm start              # o: python3 -m http.server 8000
# y abre http://localhost:8000
```

También funciona tal cual en GitHub Pages si se activa para este repositorio.

## Dónde se guarda el progreso

- **En esta versión del repositorio**: en el navegador (`localStorage`). Solo se ve en ese navegador y ese dispositivo, y se pierde si se borran los datos del navegador.
- **En la versión publicada en claude.ai**: además se guarda en la base de datos del artifact, así que se ve igual desde cualquier dispositivo con la cuenta de Claude. Esa base de datos solo existe dentro de claude.ai; fuera de ella la app usa automáticamente el guardado local.

## Próximos pasos

1. Resumen semanal/mensual más completo (posible integración con Strava).
2. Ajustar el plan según el progreso registrado (repetir fase, adelantar descarga).
