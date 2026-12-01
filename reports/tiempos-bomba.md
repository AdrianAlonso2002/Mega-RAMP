# Tiempos de bomba y desafíos de etapa

Edita `src/levels/StageTimeLimits.json` y vuelve a compilar/publicar el proyecto. Los valores no se guardan en el navegador.

- `seconds`: duración de la bomba. Se conservan tus límites anteriores.
- `challengeSeconds`: objetivo de rapidez de esa etapa. Llegar estrictamente antes activa más cohetes, el cartel ¡RAPIDÍSIMO! y una fanfarria propia. Si llegas justo a ese tiempo o después, la celebración es la normal. Un valor 0 desactiva el desafío.

El desafío usa el tiempo del intento actual: se reinicia al perder una vida y no cuenta la introducción, la pausa ni la celebración. No exige recoger todos los objetos, no cambia medallas ni récords y no modifica el tiempo objetivo de platino del nivel completo.

Los objetivos iniciales son estimaciones por recorrido y esperas; no son tiempos verificados completando manualmente las 320 etapas. Puedes ajustar ambos campos libremente. El generador conserva sus valores al ejecutarse normalmente; `--recalibrate` vuelve a estimarlos. `properties.bombTimeLimit` sigue teniendo prioridad sólo para la bomba de una etapa personalizada. Los campos antiguos `estimatedRoute` y `mechanismAllowance` ya no se escriben.

Los cohetes reutilizan el lienzo de la meta, con una sola animación temporal y un máximo de cinco cohetes; Efectos reducidos limita la cantidad. El sonido usa el volumen de efectos y respeta Silenciar.

## Mundo 1

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M1-N1 | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s |
| M1-N2 | 90 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s |
| M1-N3 | 60 s | 60 s | 60 s | 60 s | 75 s | 60 s | 60 s | 60 s | 60 s | 75 s |
| M1-N4 | 60 s | 60 s | 60 s | 60 s | 75 s | 60 s | 60 s | 60 s | 60 s | 60 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M1-N1 | 15 s | 15 s | 25 s | 20 s | 30 s | 20 s | 25 s | 20 s | 20 s | 20 s |
| M1-N2 | 60 s | 20 s | 20 s | 25 s | 30 s | 25 s | 30 s | 20 s | 20 s | 35 s |
| M1-N3 | 30 s | 25 s | 25 s | 25 s | 40 s | 20 s | 20 s | 20 s | 15 s | 35 s |
| M1-N4 | 15 s | 30 s | 25 s | 20 s | 35 s | 20 s | 25 s | 20 s | 30 s | 30 s |

## Mundo 2

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M2-N1 | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s |
| M2-N2 | 60 s | 60 s | 60 s | 60 s | 75 s | 60 s | 60 s | 60 s | 75 s | 60 s |
| M2-N3 | 60 s | 60 s | 60 s | 60 s | 75 s | 60 s | 60 s | 60 s | 60 s | 60 s |
| M2-N4 | 90 s | 60 s | 75 s | 60 s | 75 s | 60 s | 60 s | 60 s | 60 s | 60 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M2-N1 | 15 s | 20 s | 20 s | 25 s | 30 s | 25 s | 20 s | 25 s | 25 s | 20 s |
| M2-N2 | 20 s | 30 s | 30 s | 30 s | 40 s | 40 s | 20 s | 35 s | 40 s | 30 s |
| M2-N3 | 20 s | 25 s | 25 s | 40 s | 45 s | 20 s | 20 s | 30 s | 25 s | 30 s |
| M2-N4 | 45 s | 25 s | 35 s | 25 s | 45 s | 30 s | 30 s | 25 s | 20 s | 30 s |

## Mundo 3

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M3-N1 | 60 s | 60 s | 60 s | 60 s | 75 s | 60 s | 75 s | 60 s | 60 s | 60 s |
| M3-N2 | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 75 s |
| M3-N3 | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 75 s | 60 s | 60 s |
| M3-N4 | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 120 s | 60 s | 60 s | 60 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M3-N1 | 15 s | 20 s | 20 s | 20 s | 35 s | 20 s | 45 s | 25 s | 25 s | 20 s |
| M3-N2 | 20 s | 25 s | 35 s | 25 s | 30 s | 25 s | 35 s | 25 s | 25 s | 45 s |
| M3-N3 | 25 s | 35 s | 25 s | 25 s | 30 s | 30 s | 20 s | 40 s | 20 s | 30 s |
| M3-N4 | 30 s | 25 s | 20 s | 25 s | 30 s | 30 s | 70 s | 20 s | 20 s | 35 s |

## Mundo 4

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M4-N1 | 60 s | 60 s | 60 s | 60 s | 75 s | 60 s | 60 s | 60 s | 75 s | 60 s |
| M4-N2 | 60 s | 60 s | 60 s | 75 s | 60 s | 60 s | 60 s | 60 s | 60 s | 75 s |
| M4-N3 | 60 s | 60 s | 60 s | 60 s | 60 s | 60 s | 105 s | 60 s | 60 s | 60 s |
| M4-N4 | 60 s | 75 s | 60 s | 75 s | 75 s | 105 s | 60 s | 60 s | 60 s | 105 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M4-N1 | 15 s | 30 s | 35 s | 25 s | 35 s | 25 s | 20 s | 20 s | 40 s | 30 s |
| M4-N2 | 35 s | 35 s | 30 s | 40 s | 35 s | 20 s | 25 s | 25 s | 25 s | 50 s |
| M4-N3 | 25 s | 25 s | 35 s | 25 s | 25 s | 35 s | 55 s | 35 s | 35 s | 25 s |
| M4-N4 | 30 s | 45 s | 30 s | 40 s | 45 s | 60 s | 30 s | 35 s | 30 s | 75 s |

## Mundo 5

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M5-N1 | 60 s | 105 s | 60 s | 60 s | 60 s | 75 s | 60 s | 90 s | 60 s | 75 s |
| M5-N2 | 120 s | 75 s | 60 s | 60 s | 60 s | 60 s | 75 s | 75 s | 60 s | 90 s |
| M5-N3 | 20 s | 40 s | 40 s | 210 s | 105 s | 150 s | 120 s | 285 s | 120 s | 240 s |
| M5-N4 | 135 s | 210 s | 195 s | 75 s | 60 s | 180 s | 120 s | 60 s | 120 s | 150 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M5-N1 | 20 s | 60 s | 35 s | 20 s | 30 s | 45 s | 30 s | 55 s | 25 s | 40 s |
| M5-N2 | 75 s | 45 s | 35 s | 40 s | 30 s | 30 s | 45 s | 40 s | 25 s | 55 s |
| M5-N3 | 10 s | 30 s | 15 s | 145 s | 70 s | 120 s | 80 s | 195 s | 80 s | 192 s |
| M5-N4 | 85 s | 130 s | 130 s | 40 s | 30 s | 144 s | 75 s | 25 s | 75 s | 95 s |

## Mundo 6

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M6-N1 | 60 s | 105 s | 195 s | 75 s | 75 s | 105 s | 120 s | 60 s | 150 s | 90 s |
| M6-N2 | 75 s | 75 s | 60 s | 105 s | 105 s | 105 s | 60 s | 105 s | 105 s | 210 s |
| M6-N3 | 150 s | 60 s | 210 s | 75 s | 90 s | 75 s | 75 s | 60 s | 120 s | 105 s |
| M6-N4 | 75 s | 75 s | 75 s | 75 s | 75 s | 135 s | 105 s | 165 s | 105 s | 300 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M6-N1 | 20 s | 60 s | 120 s | 45 s | 35 s | 65 s | 75 s | 25 s | 95 s | 45 s |
| M6-N2 | 35 s | 45 s | 15 s | 60 s | 60 s | 65 s | 35 s | 65 s | 60 s | 168 s |
| M6-N3 | 120 s | 40 s | 135 s | 40 s | 50 s | 50 s | 45 s | 40 s | 70 s | 60 s |
| M6-N4 | 40 s | 45 s | 45 s | 45 s | 35 s | 85 s | 65 s | 105 s | 70 s | 205 s |

## Mundo 7

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M7-N1 | 60 s | 135 s | 120 s | 90 s | 60 s | 90 s | 120 s | 105 s | 105 s | 120 s |
| M7-N2 | 135 s | 75 s | 90 s | 60 s | 60 s | 105 s | 90 s | 135 s | 105 s | 90 s |
| M7-N3 | 135 s | 135 s | 255 s | 75 s | 75 s | 120 s | 120 s | 105 s | 120 s | 90 s |
| M7-N4 | 90 s | 60 s | 75 s | 105 s | 75 s | 105 s | 105 s | 105 s | 165 s | 195 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M7-N1 | 20 s | 75 s | 75 s | 55 s | 25 s | 55 s | 65 s | 60 s | 65 s | 70 s |
| M7-N2 | 80 s | 40 s | 50 s | 35 s | 30 s | 60 s | 50 s | 85 s | 65 s | 55 s |
| M7-N3 | 80 s | 80 s | 160 s | 40 s | 40 s | 70 s | 75 s | 65 s | 75 s | 50 s |
| M7-N4 | 65 s | 20 s | 40 s | 65 s | 35 s | 65 s | 75 s | 60 s | 105 s | 135 s |

## Mundo 8

### Bomba

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M8-N1 | 60 s | 180 s | 120 s | 105 s | 75 s | 105 s | 120 s | 105 s | 90 s | 165 s |
| M8-N2 | 120 s | 75 s | 105 s | 120 s | 75 s | 90 s | 120 s | 120 s | 105 s | 135 s |
| M8-N3 | 120 s | 135 s | 255 s | 120 s | 75 s | 105 s | 120 s | 135 s | 150 s | 135 s |
| M8-N4 | 60 s | 90 s | 90 s | 105 s | 60 s | 75 s | 150 s | 60 s | 90 s | 135 s |

### Desafío de etapa

| Nivel | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 | E9 | E10 |
|---|---|---|---|---|---|---|---|---|---|---|
| M8-N1 | 15 s | 110 s | 70 s | 60 s | 35 s | 65 s | 90 s | 65 s | 50 s | 100 s |
| M8-N2 | 70 s | 45 s | 65 s | 80 s | 35 s | 50 s | 75 s | 75 s | 60 s | 95 s |
| M8-N3 | 80 s | 85 s | 165 s | 70 s | 45 s | 60 s | 70 s | 85 s | 90 s | 85 s |
| M8-N4 | 30 s | 55 s | 55 s | 70 s | 30 s | 45 s | 90 s | 35 s | 55 s | 75 s |

