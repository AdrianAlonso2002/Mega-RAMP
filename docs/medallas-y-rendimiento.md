# Medallas y rendimiento

## Ajustar tiempos

Los 32 objetivos de platino están en `src/config/medal-times.json`. La clave es `mundo-nivel` y el valor son **segundos para las diez etapas**, incluidos los reintentos. `"1-1": 100` significa 1 minuto y 40 segundos. Son objetivos iniciales de diseño; requieren calibración jugando las etapas.

Las medallas son independientes y permanentes:

- Bronce: completar las diez etapas en el mismo intento.
- Plata: completar con los 100 objetos de ese intento.
- Oro: completar sin perder ninguna vida; las vidas extra no borran las muertes.
- Platino: completar dentro del tiempo objetivo, sin obligación de recoger todo.

Probar desde una etapa avanzada del editor no concede medallas. Diez medallas distintas de un metal desbloquean su bola para todos los personajes. La selección y las medallas forman parte de las copias exportadas.

Las partidas antiguas acreditan bronce y plata desde sus récords por intento. Oro y platino requieren un intento completo con las reglas nuevas: no se inventan datos históricos de muertes o intentos parciales.

## Organización

| Carpeta | Responsabilidad |
|---|---|
| `src/features/rewards/` | Reglas, iconos vectoriales y bolas |
| `src/config/` | Parámetros editables |
| `src/progression/` | Persistencia y validación |
| `src/core/` | Planificación y diagnóstico |
| `src/rendering/` | Materiales, instancias, efectos y GPU |
| `scripts/qa/` | Servidor aislado y comprobaciones |
| `reports/qa/` | Resultados técnicos |
| `reports/ui-review/` | Capturas de interfaz |
| `art/` / `public/` | Originales / recursos del juego |

Se conservan las rutas del editor y de los mundos para mantener su publicación. La entrada anterior `scripts/check-responsive.mjs` continúa funcionando.

## Carga y memoria

El menú no inicializa Rapier ni importa el constructor 3D completo. Ambos se preparan al pulsar Mundos o solicitar una etapa. Esto no excluye que algunos módulos compartidos de modelos ya formen parte de las dependencias iniciales. Las definiciones se importan por nivel. Se anticipa el siguiente en reposo tras completar el anterior, excepto con ahorro de datos o pestaña oculta.

Se precargan los datos de las diez etapas y sus recursos comunes. Cada escena se construye y compila detrás de la transición al entrar. No se conservan diez escenas físicas simultáneas: multiplicaría la memoria móvil. El diagnóstico mantiene cuarenta muestras locales, sin enviar datos:

```js
console.table(window.megaRampDiagnostics.loading())
```

Incluye preparación/construcción, compilación, llamadas de dibujo, geometrías, texturas y dibujos ahorrados por instancias. `buildMs` incluye los datos y recursos solicitados por esa entrada; `totalMs` no incluye la duración artística mínima de la pantalla de carga.

Límites: doce imágenes compartidas de interfaz, 48 retratos y 96 texturas procedurales al entrar a una etapa. Las texturas todavía utilizadas y las pequeñas texturas permanentes de bolas/objetos están protegidas y pueden superar el límite. Las instancias solo agrupan decoraciones estáticas permitidas con geometrías/materiales iguales; sus fuentes de raycast y colisiones permanecen disponibles.

## Gráficos

Las paletas diferencian los ocho mundos. Se han retirado las siluetas poligonales añadidas al horizonte. El fondo panorámico conserva el cielo y aplica desenfoque progresivo y bruma sólo hacia la parte inferior; un velo suave refuerza la profundidad sin colisión ni nuevas luces. Las montañas originales de las escenas se conservan. Los efectos de interacción usan un conjunto fijo de 48 partículas. La preferencia del sistema de movimiento reducido disminuye emisiones y partículas ambientales; no hay una opción independiente de efectos visuales en el menú.

Ante una pérdida de WebGL se liberan los recursos GPU antiguos manteniendo físicas y datos de escena. La partida queda pausada. Al restaurarse, se recompila y el jugador decide cuándo reanudar. QA comprueba también el cambio posterior de etapa sin errores del contexto anterior.

Estos ajustes son comunes al motor. La revisión artística individual de todas las decoraciones y las 320 etapas sigue siendo una comprobación distinta.

## Comprobar

```powershell
npm run qa:serve
# Otra terminal:
npm run qa:ui
npm run qa:runtime
npm run lint
npm run build
```

QA utiliza el puerto 5178, caché independiente y Chrome oculto con perfil temporal. La interfaz incluye pruebas a 1366×726, 1366×600 y 1366×520 y recompensas simultáneas en móvil horizontal y vertical. Las tarjetas de personajes ajustan sus contenidos al espacio real de cada tarjeta mediante consultas de contenedor. Los consejos de carga explican las cuatro medallas y el desbloqueo de bolas tras diez medallas del mismo metal.

`reports/qa/tests-comparison.json` compara con el commit anterior: 205 fallos anteriores frente a 104 actuales, sin nuevos casos fallidos. Hay expectativas antiguas de coordenadas, cantidades y revisiones que ya no coinciden con los mapas guardados. No se cambian los mapas para hacerlas pasar.

Esa comparación es histórica. La revisión posterior de aquellos 104 casos está descrita en [revision-pruebas.md](revision-pruebas.md) y aquel resultado se encuentra en `reports/qa/tests-after-review.json`. Para el estado actual consulta [auditoria-2026-12-09.md](auditoria-2026-12-09.md).

La compilación conserva el aviso de tamaño de Rapier compat porque incorpora WebAssembly en un archivo grande. Ahora se carga de forma diferida y no entra con el menú. No se aumenta el umbral para ocultar ese aviso.
