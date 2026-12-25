# Changelog

Registro de versiones y cambios de **Mega RAMP**, ordenados de la versión más reciente a la más antigua.

---

## 1.0.0 — 2026-12-25

- Versión final de Mega RAMP: 1.0.0.
- El mapa se conserva en capas explícitas (media, depth, markers, hud) con cámara rAF, HUD fijo, acabado atlas grabado, nubes con deriva y fuentes originales de los mapas.
- Se retira la proyección por pin de pantalla (`screenPins`) porque la transformación compartida da mejor rendimiento y calidad; se elimina el camino muerto asociado.
- Se añade la imagen de mapa móvil y el downsampling de los iconos de pines en dispositivos táctiles.
- La suite pasa con el comando por defecto (`npm test`) gracias a la configuración de timeout versionada; los tests .js se convierten a .ts.

> Nota: las versiones Beta 2.0.x eran desarrollo previo a 1.0.0.

## Beta 2.0.13 — 2026-12-24

- Corrección error gráfico de los efectos en pc.
- Optimización de las capas del mapa.
- Corrección del error de parpadeo en el mapa.

## Beta 2.0.12 — 2026-12-23

- Mapa dividido en capas explícitas (`media`, `depth`, `markers`, `hud`), con reconciliación DOM por `id` y repintado de nubes solo al cambiar su estado.
- Deriva suave de las nubes restaurada como una única animación del compositor (mismo vaivén de 10 s que 2.0.11, un poco más amplio, con escala suave para cubrir los bordes y sin repintado), pausada al ocultar la pestaña y desactivada en calidad baja, mapa estático y movimiento reducido.
- Acabado de «atlas grabado» en la capa de profundidad: grano fino de papel y tinta (textura estática 256×256, sin animación, filtros ni mezcla) más halación cálida y viñeta de tinta moduladas por `--map-dof`; queda sobre mapa y nubes y debajo de los marcadores, que siguen nítidos.
- Cámara del mapa unificada en un único `requestAnimationFrame`, escrituras CSS mínimas, foco cálido desplazable y atmósfera por zoom sin desenfoque global sobre el vídeo.
- Benchmark reproducible antes/después; mejoras en FPS, p95 y coste de estilo en las seis combinaciones de GPU, dispositivo y calidad.
- Corregido el tratamiento de color del vídeo para conservar el rendimiento en GPU integrada.

## Beta 2.0.11 — 2026-12-22

- Arreglos de la anterior versión.

## Beta 2.0.10 — 2026-12-22

- Atmósfera y viñeta del mapa con intensidad ajustada al zoom.
- Recuperación de música interrumpida y avisos de orientación en móviles y tabletas.
- Guardado sin escrituras redundantes y comprobaciones de publicación actualizadas.
- Corrección de efectos en el juego.

## Beta 2.0.9 — 2026-12-22

- Continuidad musical entre etapas y recuperación al completar la caché.
- Actualización de metadatos de etapas guardadas desde el editor.

## Beta 2.0.8 — 2026-12-22

- Bomba del HUD alineada con la mecha.
- Efectos atmosféricos en tres planos y ambientación por mundo.
- Actualización de metadatos de etapas guardadas desde el editor.

## Beta 2.0.7 — 2026-12-21

-Repaso gráfico al hud del juego.
-Revisión de los gráficos de efectos por distancia.
-Revisión de rendimiento del mapa.

## Beta 2.0.6 — 2026-12-21

-Optimización del juego.
-Arreglo de un bug en el movimiento de las transiciones.
-Revisión de los inicios de las etapas.

## Beta 2.0.5 — 2026-12-21

-Mejora de los gráficos.
-Optimización del juego.
-Optimización del audio.
-Limpieza de archivos.
-Documentación actualizada.
-Optimización para iphone y android.

## Beta 2.0.4 — 2026-12-20

- Optimización de las transiciones.
- Mejora visual de las nubes en las transiciones.
- Corrección de un error de test.

## Beta 2.0.3 — 2026-12-20

- Optimización del juego.

## Beta 2.0.2 — 2026-12-20

- Optimización del juego.
- Mejora de la carga de nivel.

## Beta 2.0.1 — 2026-12-19

- Optimización del juego.
- Mejora de la carga de nivel.

## Beta 2.0.0 — 2026-12-18

- Creación de changelog.
- Optimizaciones gráficas del juego.
- Mejoras de animaciones del personaje: (Caída, aterrizaje, meta)
- Nuevas partículas sobre el mapa.
- Mejoras gráficas del juego.
- Revisión de etapas.
- Cambio de tiempo bomba en M3-N3.

## Beta 1.10.2 — 2026-12-17

- Cambios y mejoras gráficas, y optimización del mapa del mundo.
- Mejora de la decoración del mapa del mundo.
- Imágenes de nivel en la descripción del mundo.
- Mejora visual de las aves del mapa del mundo.
- Animación de personajes corriendo en el menú de minijuegos.
- Mejoras gráficas y responsive en la selección de personaje.
- Rediseño gráfico del coleccionable de Misi.
- Mejora del color rojo en Opciones.

## Beta 1.10.1 — 2026-12-16

- Optimización responsive en el menú de pausa y en minijuegos.
- Mejora visual de los bordes de los personajes.
- Corrección de un bug visual con el confeti.
- Optimización de la pausa al pasar por la meta.
- Mejora visual del mapa del mundo.

## Beta 1.10.0 — 2026-12-15

- Optimización de la transición en la meta.
- Optimización del agua.
- Mejora visual del personaje según la distancia.
- Solución del error al salir y volver a entrar al juego.
- Revisión de los tiempos para conseguir la medalla de platino.
- Revisión de ciertas etapas: errores gráficos, posiciones y fallos.
- Revisión de la carga de las transiciones en general.
- Mejora visual del menú de minijuegos.
- Revisión de la posición de todas las metas.
- Limpieza y optimización de tests e imágenes.

## Beta 1.9.3 — 2026-12-11

- Versión del paquete actualizada y Beta visible en el menú.
- Recuperación automática del audio.
- Corrección de pruebas de carga.
- Ajustes de pruebas de fases.
- Estabilización de pruebas físicas.
- Validación de assets y transiciones.

## Beta 1.9.2 — 2026-12-11

- Foco bloqueado durante las etapas.
- Altura dinámica en móviles.
- Prevención de recortes en horizontal.
- Prueba de bloqueo y restauración.
- Versión del paquete actualizada.

## Beta 1.9.1 — 2026-12-11

- Corrección responsive en la intro.
- Mejora de la carga durante las transiciones, especialmente sin conexión.

## Beta 1.9.0 — 2026-12-11

- Revisión de los tiempos de bomba.
- Música de M5-M8 revisada.
- Correcciones varias en posiciones de plataformas y decoraciones.
- Correcciones de rendimiento en varias etapas.
- Creación del modo espectador.
- Revisión del modo admin.
- Mejora de las skins de las bolas.
- Revisión del README.

## Beta 1.8.0 — 2026-12-10

- Cambio de nombre en el paquete.
- Corrección de las imágenes de fondo de los personajes.
- Actualización de tests obsoletos.
- Optimización del indicador de FPS.
- Añadida la opción de movimiento reducido.
- Actualización de la versión del paquete.
- Algunos materiales agrupados en el mismo shader.
- Arranque más ligero.
- Limpieza de archivos sin uso.
- Añadida música de los niveles, pendiente de revisar M5-M8.
- Añadido cambio de efectos en E5.
- Gráficos refinados: iluminación, materiales y agrupación de piezas.
- README actualizado.
- Revisión de la carga y el rendimiento.

## Beta 1.7.0 — 2026-12-09

- Revisión de la música comprimida.
- Añadida música general.
- Añadidos créditos.
- Optimización del editor 3D.
- Mejora de rendimiento en M6-N1-E4 y M5-N2-E9.
- Mejora de efectos gráficos.
- Cambio del icono web y del texto de espera.
- Optimización de animaciones en botones y transiciones.
- Mejora de los modelos coleccionables.
- Mejora de la skin SSJ de Adri.
- Optimización y revisión de tiempos en el minijuego Sota.

## Beta 1.6.0 — 2026-12-07

- Niveles de todos los mundos revisados.
- M8-N2 revisado.
- M8-N3 revisado.
- M8-N4 revisado.
- Actualización de la importación de niveles.
- Optimización de las sombras en calidad media.
- Estela de velocidad añadida al personaje.
- Revisión del aviso de recompensas en minijuegos.
- Un único guardado por etapa.
- Mejora de varios modelos.
- Mejora de la neblina y los shaders.
- Limpieza de archivos.
- Añadidos efectos gráficos.

## Beta 1.5.3 — 2026-12-05

- Mejoras en el minijuego Sota.
- Optimización del mapa en móviles.
- Corrección de la música del minijuego 2.

## Beta 1.5.2 — 2026-12-04

- Optimización de la carga de imágenes y corrección de errores en móvil.
- Mejoras y optimizaciones de los minijuegos.
- Música de los minijuegos.

## Beta 1.5.1 — 2026-12-04

- Corrección, optimización y mejora visual y técnica de los minijuegos.
- Color mejorado de las skins de las bolas.

## Beta 1.5.0 — 2026-12-04

- Mejora de los colores del ambiente.
- Minijuegos creados: Sota, Bomba y Buscados.
- Añadido movimiento a las nubes en el mundo.
- Optimización de la recuperación de la resolución al bajar los FPS.
- Correcciones de errores en los tests.
- División de la carga por niveles.
- M7-N1 revisado.
- M7-N2 revisado.
- M7-N3 revisado.
- M7-N4 revisado.
- M8-N1 revisado.

## Beta 1.4.1 — 2026-12-02

- M6-N2 revisado.
- M6-N3 revisado.
- M6-N4 revisado.
- Optimización del cartel al superar un nivel.
- Animaciones de los iconos del HUD mientras se juega.
- Optimización de sombras.

## Beta 1.4.0 — 2026-12-01

- M5-N3 revisado.
- M5-N4 revisado.
- M6-N1 revisado.
- Inicio de la revisión de tiempos.
- Mejora del guardado.
- Mejoras visuales y ocultación de tests en menú, mundo y opciones.
- Corrección de los coleccionables con bomba.
- Optimización de la prueba de personaje 3D.
- Aligeramiento del mapa para calidad baja.

## Beta 1.3.0 — 2026-11-30

- Cuatro medallas por nivel.
- Tiempos objetivo configurables en JSON.
- Bolas desbloqueables: bronce, plata, oro y platino.
- Selector de cinco bolas.
- Medallas y skins en la victoria.
- Tarjetas de personajes responsive.
- Eliminado el texto de controles.
- Carga de etapas por nivel.
- Arranque más ligero.
- Menos comprobaciones por fotograma.
- Instancias para decoraciones repetidas.
- Límites de caché.
- Iluminación distinta por mundo.
- Fondos con más profundidad.
- Camino y decoración diferenciados.
- Efectos visuales reducibles.
- Recuperación del contexto WebGL.
- Carpetas reorganizadas y conectadas.
- Herramientas de comprobación añadidas.

## Beta 1.2.1 — 2026-11-28

- Correcciones gráficas en HUD y menús, especialmente responsive en móvil.
- Corrección de la limitación de FPS en móvil.

## Beta 1.2.0 — 2026-11-27

- Zoom y enfoque de nivel en el mapa revisados.
- M4-N3 revisado.
- M4-N4 revisado.
- M5-N1 revisado.
- M5-N2 revisado.
- Creación del personaje descansando.
- Mejoras de HUD y responsive.
- Creación del tiempo de bomba.

## Beta 1.1.7 — 2026-11-27

- M4-N1 revisado.
- M4-N2 revisado.
- Coleccionables de todos los niveles establecidos en 100.

## Beta 1.1.6 — 2026-11-26

- M3-N3 revisado.
- M3-N4 revisado.

## Beta 1.1.5 — 2026-11-26

- M2-N4 revisado.
- M3-N1 revisado.
- M3-N2 revisado.

## Beta 1.1.4 — 2026-11-25

- M2-N1-E9: corrección del impulso de la colchoneta.
- M2-N2-E3: revisión del tranvía y los raíles.
- Giro de cámara al inicio de la etapa más amplio.
- M2-N2-E9: revisión de los mercadillos.
- M2-N3-E9: revisión de los hippies.
- M2-N3-E6: revisión de la sombrilla.
- M2-N3-E8 y E10: revisión de las olas.
- Revisión del récord de objetos conseguidos.
- Ajuste del coleccionable de M2-N3-E2.

## Beta 1.1.3 — 2026-11-25

- La cámara se acerca al personaje al girar si hay un muro.
- Corrección del nombre de Polideportivo Villamanta.
- M1-N4-E1: corrección de un punto donde el personaje podía quedarse atascado.
- Mejora de la cámara al acercarse a un objeto.
- Mejora visual de los personajes.
- Simplificación y mejora de la sombra del personaje.
- Corrección del modelo del objeto de Adri.

## Beta 1.1.1 — 2026-11-24

- Solución de problemas con los mapas.
- Corrección de errores en la consola del navegador.

## Beta 1.1.0 — 2026-11-24

- Corrección del guardado de mapas.

## Beta 1.0.0 — 2026-11-22

- Todos los mundos creados; menús pendientes de pulir.
- Corrección de rutas que impedían iniciar el juego.
- Ajuste de rutas en la rama develop.
- Apariencia del mundo mejorada.
- Mejora de la música del menú.
- Mejora de la detección de la meta.
- Optimización de la puntuación de coleccionables.
- Mejora de la orientación de aparición del personaje.
- Mejora de la transición de las nubes y añadida en Opciones al jugar y seleccionar personaje.
- Revisión de la carga de niveles en la transición de carga.
- Revisión del funcionamiento del juego en el menú de Android e iOS.
- Mejoras en M1-N1-E1, M1-N4-E9 y M1-N4-E10.
- Icono para móvil.
- Mundo 1 revisado.
- Primera publicación en GitHub.

---

## Versiones históricas locales

Versiones iniciales desarrolladas antes de su publicación en GitHub.

## Beta 0.5.0 — 2026-11-21

- Creación de M8-N3 y M8-N4.
- Mejora de rendimiento.
- Mejora de los controles.
- Mejora de los gráficos del juego.
- Reducción del trabajo de arranque.
- Optimización de memoria.
- Identidad sonora para cada nivel.
- Progreso protegido.
- Ventana de final del juego.

## Beta 0.4.5 — 2026-11-20

- Creación de M8-N1 y M8-N2.
- Creación de transiciones con cargas.

## Beta 0.4.4 — 2026-11-19

- Creación de M7-N2, M7-N3 y M7-N4.
- Creación de una nueva cámara.

## Beta 0.4.3 — 2026-11-18

- Creación de M7-N1.
- Mejora y optimización del mapa del mundo.

## Beta 0.4.2 — 2026-11-17

-Corrección de etapas.

## Beta 0.4.1 — 2026-11-16

- Eliminación de warnings de emissive en Three.js.
- División de chunks por mundos y editor en Vite (code splitting).
- Liberación de memoria y texturas al cambiar de fase (dispose).
- Creación de M6-N4.
- Revisión de recuento de coleccionables.
- Mejora de los 4 coleccionables.
- Arreglos de errores y mejora de rendimiento.

## Beta 0.4.0 — 2026-11-15

- Revisión de diferencias de calidad gráfica.
- Mejoras gráficas generales.
- Creación de skins.
- Solución de errores de consola.
- Mejora visual del menú.

## Beta 0.3.5 — 2026-11-13

- Creación de M6-N2 y M6-N3.

## Beta 0.3.4 — 2026-11-12

- Creación de M5-N4 y M6-N1.

## Beta 0.3.3 — 2026-11-11

- Creación de M5-N3.

## Beta 0.3.2 — 2026-11-10

- Mejoras en M4-N4.
- Creación de M5-N1 y M5-N2.
- Añadidos parachoques cromados y colección ajustada en Rodilla.

## Beta 0.3.1 — 2026-11-06

- Ajustes de plataformas móviles y muros en M4-N4-E4 (Muro4).
- Revisión de paridad visual entre el juego y el Editor 3D.

## Beta 0.3.0 — 2026-11-05

- Nivel 4 de Carabanchel (Islazul: 10 etapas) completado.
- Réplica de escaleras republicanas en M4-N3-E8 (24 escalones).
- Movimiento circular en bloques de M4-N3-E10.

## Beta 0.2.2 — 2026-11-04

- Nivel 3 de Carabanchel (Parque de las Cruces) implementado.
- Mejoras en modelos y decoraciones urbanas de Madrid.

## Beta 0.2.1 — 2026-11-03

- Nivel 2 de Carabanchel (San Melitón) y decoraciones completados.
- Ajustes de colisiones y vista previa en el Editor 3D.

## Beta 0.2.0 — 2026-10-28

- Inicio del Mundo 4 (Carabanchel) y Nivel 1 (Piqueñas).
- Nuevas texturas y mobiliario urbano madrileño.

## Beta 0.1.3 — 2026-10-27

- Mundo 3 (Mesegal / Las Hurdes) completado.
- Mejoras en agua, miel viscosa y efectos ambientales.

## Beta 0.1.2 — 2026-10-26

- Niveles de Pinofranqueado y Chorrito de Ovejuela en Mundo 3.
- Ajustes de plataformas inclinadas y físicas en rampas.

## Beta 0.1.1 — 2026-10-23

- Inicio del Mundo 3 (Mesegal: La Casina y La Era).
- Mejoras en el sistema de iluminación y texturas.

## Beta 0.1.0 — 2026-10-22

- Mundo 2 (San Juan: Apartamento, Alicante, Playa, Fontana) completado.
- Mapa interactivo de mundos (OverworldMap) y progresión.

## Beta 0.0.8 — 2026-10-21

- Niveles de playa, yates y trampolines en Mundo 2.
- Mejoras en la cámara y controles táctiles.

## Beta 0.0.7 — 2026-10-20

- Inicio del Mundo 2 (San Juan) y nuevas mecánicas de agua.
- Sistema de medallas y desbloqueo de apariencias de bola.

## Beta 0.0.6 — 2026-10-19

- Mundo 1 (Villamanta) completado con sus 4 niveles.
- Sistema de skins de personajes y pantalla de selección.

## Beta 0.0.5 — 2026-10-16

- Editor de niveles 3D integrado con guardado local.
- Teleférico, puertas móviles y nuevas plataformas en Mundo 1.

## Beta 0.0.4 — 2026-10-15

- Nivel del autobús y polideportivo en Villamanta.
- Sistema de audio retro y música de fondo.

## Beta 0.0.3 — 2026-10-14

- Primeros niveles de Villamanta (Calle Río Tajo y Parroquia).
- Coleccionables, metas y pantalla de carga.

## Beta 0.0.2 — 2026-10-13

- Físicas de bola, colisiones y cámara implementadas con Rapier3D.
- Menú principal, HUD, temporizador y sistema de vidas.

## Beta 0.0.1 — 2026-10-08

- Creación del proyecto y su base.
