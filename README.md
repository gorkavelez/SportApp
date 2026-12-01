# SportApp

**👉 Abrir la app: [gorkavelez.github.io/SportApp](https://gorkavelez.github.io/SportApp/)** · también en Netlify: [sportapp-k6m9.netlify.app](https://sportapp-k6m9.netlify.app)

Agenda de entrenamiento diaria pensada para el móvil. Cada día muestra la sesión que toca (fuerza, cardio o descanso), si conviene entrenar por la mañana o por la tarde según el turno de trabajo, y los ejercicios con series, repeticiones y carga de la fase. Se marcan los ejercicios y la sesión como completados, y la sección **Historial** resume lo hecho por semana, mes, fase y ejercicio.

## Cómo funciona

```
contexto/contexto.json  ─┐
                         ├─►  motor/generar.js  ─►  data/plan.json  ─►  index.html (la app)
motor/biblioteca.json   ─┘                                              └─ progreso en el navegador
```

1. **El contexto** (`contexto/contexto.json`) describe la situación: nivel, fecha de inicio, turnos de las semanas A y B, viernes de tarde, material, semanas de descarga, festivos locales y cuántas semanas generar.
2. **La biblioteca** (`motor/biblioteca.json`) guarda el conocimiento del plan: fases, sesiones y ejercicios con series, repeticiones y cargas por fase, y qué usar si falta algún material.
3. **El motor** (`motor/generar.js`) combina los dos y escribe `data/plan.json`, que incluye el **calendario precalculado**: un registro por día con la semana, si es A o B, la fase, la sesión, la franja para entrenar, el turno, y si es festivo, semana de descarga, viernes de tarde o martes de intervalos.
4. **La app** (`index.html`) solo lee ese plan y lo muestra. No calcula fechas ni fases: si el plan cambia, se regenera y la app lo refleja.
5. **El progreso** (qué ejercicios y sesiones se han hecho) se guarda en el navegador del dispositivo donde se usa la app.

### Qué decide el motor

- **Fases**: su duración depende del nivel (`sedentario`: F1 2 semanas, F2 3, F3 3; `activo`: 1, 2 y 3). F4 sigue hasta el final.
- **Franja para entrenar**: si ese día trabaja de tarde, entrena por la mañana, y al revés. Sábado, domingo y los días `libre` son "todo el día". El viernes de tarde pasa la sesión a la mañana.
- **Material**: las cargas se recortan al peso de las mancuernas disponible. Sin kettlebell, la sentadilla goblet y el farmer carry pasan a mancuernas. Sin gomas, el remo con goma, el face pull y el pallof press se sustituyen.
- **Festivos**: calcula los nacionales de España (con Viernes Santo) del año de inicio y el siguiente. Los autonómicos o locales van en `festivosExtra`.
- **Descargas y viernes de tarde**: se copian del contexto y se comprueba que caen en lunes y viernes.

## Cambiar el plan

Requiere Node.js 18 o superior (sin dependencias).

```bash
# 1. Edita contexto/contexto.json (por ejemplo, añade un viernes de tarde o una descarga)
npm run generar   # 2. Regenera data/plan.json
npm test          # 3. Comprueba que todo sigue bien
# 4. Sube los cambios a main: la web se actualiza sola (ver más abajo)
```

Un viernes de tarde puntual también se puede marcar desde la propia app, sin tocar el contexto.

## Probarla en el ordenador

La app lee `data/plan.json`, así que hay que abrirla desde un servidor web (no con doble clic en el archivo):

```bash
npm start         # o: python3 -m http.server 8000
# y abre http://localhost:8000
```

## Acceder desde cualquier dispositivo

La forma más sencilla es publicarla con **GitHub Pages**. El flujo `.github/workflows/publicar.yml` ya está preparado: en cada cambio en `main` pasa las pruebas, regenera el plan y publica **solo** `index.html` y `data/plan.json` (el contexto y el motor no se publican).

Pasos (una sola vez):

1. GitHub Pages en un repositorio **privado** necesita un plan de pago (GitHub Pro o superior). Con la cuenta gratuita hay que hacer el repositorio **público** (Settings → General → Danger Zone → Change visibility).
2. Settings → Pages → *Build and deployment* → Source: **GitHub Actions**.
3. Actions → *Publicar en GitHub Pages* → *Run workflow* (o sube cualquier cambio a `main`).
4. La web queda en [gorkavelez.github.io/SportApp](https://gorkavelez.github.io/SportApp/).

Ten en cuenta que la web de GitHub Pages es pública: cualquiera con el enlace puede ver el plan de ejercicios (no hay datos personales en él). El progreso **no** se publica: se queda en el móvil de quien la usa.

### También en Netlify

La app está publicada además en [sportapp-k6m9.netlify.app](https://sportapp-k6m9.netlify.app). El sitio de Netlify está enlazado a este repositorio y se publica solo con cada cambio en `main`, usando `netlify.toml` (sin paso de compilación).

El progreso se guarda por dirección web: lo marcado en la versión de GitHub Pages no aparece en la de Netlify y al revés. Conviene usar siempre la misma, o pasar el progreso con *Exportar progreso* / *Importar progreso*.

### Instalarla en el móvil como una app

- **iPhone (Safari)**: abre la web → botón Compartir → *Añadir a pantalla de inicio*.
- **Android (Chrome)**: abre la web → menú ⋮ → *Añadir a pantalla de inicio* (o *Instalar aplicación*).

Se abre a pantalla completa con su propio icono, como cualquier otra app.

## ¿Hace falta gestión de usuarios?

No, si la usa una sola persona en su móvil. El progreso se guarda en el navegador de ese móvil (`localStorage`) y nadie más puede verlo ni cambiarlo, aunque tenga el enlace: cada dispositivo tiene su propio progreso.

Lo que no cubre este modelo:

- **Cambiar de móvil o usar dos dispositivos**: no se sincroniza solo. Para eso está **Historial → Copia de seguridad**: *Exportar progreso* descarga un archivo y *Importar progreso* lo carga en otro dispositivo. Conviene exportar de vez en cuando.
- **Borrar los datos del navegador** borra el progreso (salvo que haya una copia exportada).

Si en el futuro hiciera falta sincronizar entre dispositivos sin copias manuales, entonces sí habría que añadir usuario e inicio de sesión con un servicio de base de datos (por ejemplo Supabase o Firebase).

La versión publicada en claude.ai sí sincroniza entre dispositivos, porque usa la cuenta de Claude de quien la abre como usuario y guarda el progreso en la base de datos del artifact. Solo funciona dentro de claude.ai.

## Estructura

| Archivo | Qué es |
|---|---|
| `index.html` | La app: calendario, detalle del día, historial y copia de seguridad. HTML, CSS y JavaScript sin dependencias. |
| `data/plan.json` | El plan con el calendario precalculado. **No se edita a mano**: lo genera el motor. |
| `contexto/contexto.json` | Datos de entrada del motor. |
| `motor/biblioteca.json` | Fases, sesiones y ejercicios. |
| `motor/generar.js` | El motor. |
| `test/` | Pruebas del motor (`npm test`). |
| `.github/workflows/pruebas.yml` | Pasa las pruebas en cada cambio y avisa si `data/plan.json` no está al día. |
| `.github/workflows/publicar.yml` | Publica la app en GitHub Pages. |
| `netlify.toml` | Configuración de la publicación en Netlify. |

## Próximos pasos

1. Ajustar el plan según el progreso registrado (repetir fase, adelantar descarga).
2. Resumen semanal/mensual más completo (posible integración con Strava).
