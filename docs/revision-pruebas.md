# Revisión de las 104 pruebas fallidas

Se han conservado los archivos de mundos y los JSON publicados desde el editor. No se han cambiado recorridos, coleccionables, dificultad ni físicas para satisfacer expectativas antiguas.

Resultado actualizado: **948 pruebas correctas, ninguna fallida**, con el detalle en `reports/qa/failures-after-review.json`. La revisión inicial terminó con 910 pruebas correctas y 12 fallidas; la revisión posterior conserva los mapas y adapta las comprobaciones restantes al diseño actual y a los requisitos confirmados por el usuario. También se ha añadido una regresión específica para el portal aéreo del Sella. Compilación y lint correctos; 31 casos de interfaz sin errores, recortes ni desbordamientos detectados.

## Qué se ha corregido

- Cantidades, medidas, posiciones y velocidades que seguían describiendo versiones antiguas de los mapas.
- Pruebas de migraciones que exigían reconstruir etapas guardadas por el usuario: ahora comprueban la conservación de sus objetos, posiciones y punto de aparición.
- Simulaciones incompletas del navegador y dobles de físicas usados para verificar geometrías. Estos dobles no se usan en las pruebas de simulación real de Rapier.
- Comprobaciones de una malla por pieza cuando el modelo actual agrupa varias piezas en una sola geometría, conservando colores y detalle.
- Auditoría histórica de coleccionables: revisa el soporte físico de las adiciones que siguen presentes y contabiliza por separado las eliminadas por el editor. No vuelve a introducir objetos borrados.
- Casos del London Eye y Covadonga que utilizaban la meta o la aparición antiguas.

Las expectativas retiradas se documentan abajo y se sustituyen por comprobaciones del comportamiento vigente. Los recuentos exactos y las trazas están en `reports/qa/tests-after-review.json`; la lista inicial está en `reports/qa/failures-before-review.json`.

## Segunda revisión: conservar el diseño actual

Se han ajustado las pruebas, sin cambiar los archivos de etapas ni los JSON del editor:

- Bici y Bici3: se comprueba durante 900 fotogramas que ruedas y pedales tengan colisión y que la posición y rotación nativas coincidan con las visibles. Esta comprobación sustituye al antiguo piloto que suponía otras alturas de transferencia; no certifica un recorrido completo sin intervención.
- Escaleras Republicanas: se comparan los contactos físicos y visuales de los 24 peldaños, conservando el descenso guardado. Se retira la expectativa de terminar automáticamente sin entrada, que ya no describe el mapa actual.
- Kioto: el punto de aparición debe estar apoyado en la geometría real. Aparecer en una pendiente no exige quedarse inmóvil diez segundos.
- Nara: el recorrido de prueba primero se alinea con la puerta en Z y después entra lateralmente.
- Tokio: el pinball publicado tiene una pendiente más suave que la función antigua usada por la prueba. Ahora se usa su geometría real y la entrada se calcula entre los dos tramos del muro, siguiendo el final de su pasarela. Se conserva la comprobación del avance de los cuatro personajes y del acceso con colisiones nativas.
- Sella: la simulación de prueba respeta también la inclinación X de la meta. Las aproximaciones contemplan varios carriles del objetivo móvil.

En el Sella sí se ha corregido lógica de juego, en `SellaLevel.checkFinish`: una meta de aterrizaje colocada antes de la cuenca ahora reconoce el cruce por su abertura durante el vuelo. Antes se esperaba a aterrizar en el agua, lo que podía rechazar el cruce de la meta visible. No se cambia ninguna posición, impulso, colisión ni trayectoria. Una regresión específica rechaza cruces por los lados o por encima y acepta el interior del portal inclinado.

El usuario ha confirmado que las tres BuzzBallz deben conservar su movimiento actual y no tienen que alcanzar ninguna plataforma. Por tanto, la antigua prueba de recorrido hasta una plataforma no describe un requisito del nivel y se ha sustituido por una comprobación de las tres esferas en seis instantes: conservan su posición orbital definida y su orientación, sin giro sobre sí mismas. Se mantienen las comprobaciones separadas de apoyo y sincronización de sus cuerpos nativos. No se ha modificado el mapa ni su física.

## Casos de la primera revisión (histórico)

Un fallo en un recorrido automatizado no demuestra por sí solo que el nivel sea imposible. Antes de cambiar el juego hay que reproducir el recorrido manualmente con la versión guardada actual y distinguir un controlador de prueba desfasado de una colisión o un mecanismo defectuoso.

| Etapa | Casos | Resultado observado | Cómo resolverlo sin alterar a ciegas el nivel |
|---|---:|---|---|
| M2-N2-E6 y M6-N3-E4, Bici/Bici3 | 2 | El controlador automático pierde el apoyo al transferirse a las ruedas móviles. | Grabar un recorrido actual. Si se puede pasar, adaptar la trayectoria y el momento de embarque de la prueba. Si también falla manualmente, revisar el transporte de contactos y el encuentro de superficies; eso requiere tocar las físicas. |
| M7-N1-E2, Kioto | 1 | La bola de prueba se desplaza unos 28,71 m estando sin entrada; la prueba exigía menos de 0,4 m. | Comprobar si la aparición actual está sobre una pendiente de descenso intencionado. En ese caso la prueba debe comprobar apoyo y trayectoria, no inmovilidad. Si se desliza incorrectamente, revisar inclinación, fricción y contacto. |
| M4-N3-E8, Escaleras Republicanas | 1 | El descenso automático desde reposo se detiene antes de completar la escalera. | Reproducir el punto donde se frena y comprobar si es un encuentro entre peldaños o una limitación del controlador. Corregir ángulos o contactos cambiaría el comportamiento del recorrido y queda pendiente. |
| M7-N2-E1, tren de Nara | 1 | La entrada lateral programada no consigue embarcar. | Recalcular la entrada a partir de la puerta y del punto de aparición actuales. Si se bloquea también jugando, revisar el hueco físico y el sensor de embarque. |
| M6-N3-E2, BuzzBallz de Oxford | 1 | Ninguna de las doce esperas que prueba el controlador alcanza la plataforma de llegada. | Reproducir el salto con la trayectoria actual, ajustar primero el controlador y sus destinos. Si no hay transferencia posible, revisar apoyos y sincronización de las esferas. |
| M5-N3-E7, SuperBajada del Sella | 1 | El descenso automático sobrepasa la meta móvil y termina cayendo. | Comprobar la llegada en distintas fases y la altura real del contacto. Ajustar la prueba si la trayectoria cambió; modificar impulso o movimiento de meta sólo tras confirmar un fallo jugando. |
| M7-N4-E3, pinball de Tokio | 5 | Cuatro casos avanzan más de lo que la antigua prueba permitía sin flipper; otro cae por debajo de su umbral de altura al entrar por el lateral. | Revisar si la pendiente actual permite ese avance y medir la altura de la entrada. Si es el diseño guardado, actualizar esas expectativas. Si se atraviesa o bloquea una superficie, revisar la colisión y la transferencia del flipper. |

La tabla anterior conserva los doce casos encontrados al terminar la primera revisión, en ocho etapas. Para su estado actual, véase la segunda revisión y el informe JSON; no implica que esas ocho etapas estén rotas.

## Interfaz y gráficos

La revisión visual automatizada cubre también inicio y menú a 1366×726 y 1920×1080. El usuario ha pedido una órbita claramente más ancha que alta: el trazado usa radios de 47 % horizontal y 36 % vertical sobre una referencia cuadrada, aproximadamente un 31 % más ancho que alto. Conserva el ancho anterior y acerca las bolas por arriba y por abajo al título y las bolas mantienen su fase al pasar al menú. El fondo usa un desenfoque base de 2 px, más suave que los 3,5 px originales, y conserva una bruma inferior progresiva. Se prepara al cargar la textura, sin filtros de desenfoque por fotograma.

La prueba de ejecución carga escenas de los ocho mundos, cambia de etapa y fuerza pérdida y recuperación de WebGL: doce comprobaciones correctas, sin errores ni avisos de navegador en esa ejecución.

La compilación conserva el aviso de tamaño del archivo diferido de Rapier compat. No es un error de ejecución; reducirlo exigiría cambiar su empaquetado de WebAssembly. No se oculta aumentando el límite del aviso.

La función de desafío de tiempo por etapa añade seis comprobaciones de configuración, límite estricto, reinicio por vida, sonido y animación a 30/60 FPS. El detalle de uso y los objetivos editables están en `reports/tiempos-bomba.md`.

## Canoa y rocas de M5-N3

La canoa conserva la colisión física con las rocas, pero no se rompe si llega a 10 km/h o menos. Por encima de ese límite, el golpe sigue siendo destructivo. Se usa la velocidad lineal tridimensional previa al impacto, en las mismas unidades del velocímetro, y se comprueba cada subpaso físico para no perder golpes a 30 FPS ni considerar seguro un impacto que el solver ya ha frenado. El umbral editable es `CANOE_SAFE_ROCK_SPEED_KMH` en `src/levels/world-05/SellaCanoeTuning.ts`.

La tolerancia sólo corresponde a las rocas de M5-N3; no concede invulnerabilidad frente a orillas, árboles, caídas u otros peligros. El reinicio limpia los impactos pendientes y la descarga de la etapa elimina los observadores físicos. No se cambia la posición de ningún objeto ni los impulsos de la canoa.

En M5-N3-E10, la meta adapta automáticamente su abertura al ancho del río: actualmente 25 metros. El portal visible, los postes, el travesaño y la detección de cruce usan ese mismo ancho. Funciona también al cargar diseños ya guardados en el navegador, sin reemplazar el recorrido ni mover objetos. Las otras metas conservan sus dimensiones habituales.

## Partida y controles de administrador

La copia JSON exportada incluye `progress.admin`, por defecto `false`. Para mostrar «Desbloquear Todos los Niveles (Modo Test)» en Opciones, «Superar nivel (Test)» en el mapa y «Editor 3D» en el menú, cambiarlo a `true` e importar la copia. Las partidas antiguas sin el campo se consideran normales; sólo se aceptan booleanos, no cadenas como `"true"`. La importación actualiza inmediatamente los botones. La entrada al editor se comprueba también en Game, antes de cargar su módulo.

«Tu partida» contiene Exportar Partida, Importar Partida y Reiniciar Partida. El reinicio requiere confirmar en un diálogo con Sí/No; No y Esc cancelan. Sí guarda una partida nueva antes de sustituir la sesión y vuelve al menú con el progreso, medallas, skins, coleccionables y permiso admin reiniciados, conservando las preferencias del dispositivo. Si falla el almacenamiento, no sustituye la partida y muestra un error. Validación: 56 pruebas de progresión/guardado, lint y compilación correctos; nueve casos de navegador para opciones, mapa y diálogo a tamaños de escritorio, móvil vertical y horizontal, sin desbordamientos ni errores en esas comprobaciones. Se conserva el aviso conocido del tamaño de Rapier.

## Reinicio por tiempo agotado

Al agotarse el tiempo bomba se conserva el progreso de coleccionables del intento de nivel: el reinicio captura los identificadores recogidos, mantiene los contadores y los oculta tras reconstruir la etapa. No se vuelven a conceder puntos ni vidas por esos objetos. La selección se conserva sólo para ese reinicio; un intento nuevo vuelve a mostrar todos los objetos. Validación específica: 31 pruebas de temporizador, coleccionables, desafío y carga correctas.

## Controles de canoa y pausa

Las flechas usan exactamente las mismas reglas que WASD: ↑ equivale a W, ← a A, ↓ a S y → a D. Una flecha vertical sola no acciona ningún remo; necesita una lateral o ambas. Mayús no altera los remos. Las combinaciones triples conservan ambos remos independientemente del orden de pulsación. Se aceptan eventos con key sin code y se evita el desplazamiento del navegador durante la partida. El programa no puede recuperar pulsaciones que el teclado físico no envía.

Esc pausa durante la partida, limpia los controles y no reanuda por repetición de la tecla. No interfiere en los menús ni en el editor. Validación: 94 pruebas de teclado, pausa y canoa correctas; lint y compilación correctos, conservando el aviso de tamaño de Rapier documentado arriba.

La meta de M5-N3-E7 tiene una abertura un 20 % mayor (3,552 frente a 2,96), compartida por el editor, la geometría, los postes físicos y la detección de llegada. Las otras metas conservan su tamaño. Las pruebas de canoa incluyen ahora avance, frenada, animación de ambos remos y ausencia de giro con las tres flechas. Otra prueba compara las 16 combinaciones de flechas con sus equivalentes WASD, incluyendo Mayús y eventos sin code.

## Menú y archivos de partida en móvil

La entrada dice Jugar y conserva el desbloqueo del audio mediante gesto. El menú normal contiene Mundos, Personajes y Opciones; admin añade Editor 3D entre Personajes y Opciones. El foco al terminar la entrada pasa a Mundos. Título y palabras del subtítulo tienen transiciones de escala; las caras orbitales cambian a happy al pulsarlas y brincan mediante una animación de su esfera interior, manteniendo el elemento orbital y su fase. La esfera del personaje seleccionado cambia a happy al pasar el puntero o recibir foco. Se cancelan temporizadores, escuchas y animaciones al abandonar el menú y se respeta la reducción de movimiento/efectos.

Sin guardado se verifican Rony normal, bola transparente, cinco vidas, cero objetos y sólo M1-N1-E1 desbloqueada. Las pruebas comparan los 320 desbloqueos de etapa y las medallas de los 32 niveles. La importación utiliza el selector nativo de archivos con validación del JSON antes de sustituir la partida y permite volver a elegir el mismo fichero. La exportación prueba navigator.canShare con el archivo JSON y utiliza navigator.share cuando es posible; de lo contrario descarga con un enlace temporal montado en el documento. La URL del archivo se mantiene 60 segundos para permitir que Safari o una app instalada la consuman. Cancelar el panel de compartir no inicia una descarga adicional. Fuentes: [Web Share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), [selector de archivos](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file).

Validación: 40 pruebas unitarias/de integración de menú, guardado, comienzo de partida y personajes, además de comprobaciones de navegador con archivos File reales, importación válida/inválida, admin, caras felices, conservación de órbita, movimiento reducido y diálogo de borrado. Se prueban vistas de escritorio y móviles verticales/horizontales. Chrome con emulación de tamaño no sustituye una prueba del selector nativo y compartir en dispositivos Android/iOS físicos; esas interfaces del sistema quedan pendientes de comprobar allí.

## Totales de medallas en Mundos

El mapa muestra cuatro contadores globales, en orden bronce, plata, oro y platino, con el número seguido del icono. Comparten la fila de métricas con FPS: si el indicador se oculta, los contadores quedan al inicio sin huecos. Se calculan al construir el mapa y después de completar un nivel con el control admin; al salir se retira el elemento aunque esté alojado fuera del contenedor del mapa. No hay recuento por fotograma ni animaciones permanentes en esos iconos. Nombre y skin del personaje seleccionado tienen transiciones de escala independientes al pasar el puntero, respetando movimiento reducido.

Validación: 13 pruebas de medallas, navegación e inicio correctas y diez casos de navegador para menú y mapa, con FPS activados/desactivados, recuento nuevo cero, medallas repetidas sin duplicar, retirada del contador al salir y máximo de 32 medallas de cada tipo en pantalla de 320 px. TypeScript, lint y compilación correctos; permanece el aviso conocido de tamaño de Rapier.

## Rendimiento del selector y mapa estático

CharacterPreview recibe el límite de FPS guardado al abrirse y usa FramePacer, igual que el juego. Los fotogramas omitidos no ejecutan simulación, actualización de coleccionables/partículas ni renderizado; el tiempo transcurrido se acumula hasta el siguiente fotograma aceptado. No se consulta localStorage en cada callback. Se prueba el bucle real a 30/60 FPS en pantallas simuladas de 60, 75, 90, 120, 144, 165 y 240 Hz y se comprueba que deja de programar/renderizar tras destruirse.

Mundos utiliza imagen estática en calidad baja, con efectos reducidos o con preferencia del sistema de movimiento reducido. No se asigna la URL del MP4 hasta activar realmente el vídeo: en modo estático queda con preload none, pausado y sin solicitudes del archivo. En calidad media/alta con efectos normales conserva el vídeo; una pestaña oculta lo pausa y las respuestas tardías de reproducción no pueden reactivarlo mientras deba estar detenido. La descarga de la escena retira las fuentes del vídeo antes de liberar el recurso.

Validación: 59 pruebas correctas de pacing, selector, política de calidad, ciclo del vídeo, navegación e inicio; seis casos de Chrome comprueban el paso del ajuste de FPS al selector real y la ausencia de solicitudes del MP4 en los modos estáticos, incluidos tamaños móviles verticales y horizontales. Lint y compilación correctos, con el aviso conocido del tamaño de Rapier.
