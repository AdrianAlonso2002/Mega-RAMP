"> Historial de revisiones. El estado actual y sus comprobaciones están en [ARCHITECTURE.md](../ARCHITECTURE.md) y [README.md](../README.md). Este documento es histórico.
>
> Las capturas y los logs citados en este historial se retiraron durante la limpieza autorizada del 9 de diciembre de 2026. Las herramientas de comprobación se conservan para regenerarlos; los resultados JSON y las entradas de pruebas permanecen disponibles.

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

## Cámaras interiores y muro del T-Rex · M6-N2

E1 sustituye el barrido exterior por una curva interior sobre el recorrido de Hollow Diamond, dentro de Reading Room. E10 recorre el pasillo en línea recta desde la zona de llegada hacia el personaje y termina en la pose real de la cámara de persecución. La toma larga dura nueve segundos y conserva la aceleración de la intro al pulsar movimiento; los demás recorridos mantienen su planificación habitual. La trayectoria de E10 conserva dirección de mirada y posición horizontal/altura constantes, y la prueba comprueba que al comenzar a jugar no hay salto de posición u orientación.

La pared de entrada de E10 se separa del resto de Hintze Hall. Se representa con una pared estática y una sola colisión reutilizable; al tocarla el volumen real de la cabeza del T-Rex, con su escala guardada, se abre sólo la zona del impacto y se desprenden algunos bloques vecinos para dejar bordes irregulares. El hueco cambia la geometría y la forma de esa misma colisión una sola vez. Los fragmentos son visuales, sin cuerpos físicos dinámicos, con un máximo de 48 instancias y desaparición en 1,8 segundos; con efectos reducidos, como máximo doce y 0,7 segundos. Al terminar el efecto su recuento de dibujo vuelve a cero. Un reintento restaura el muro sin añadir colisiones.

Validación: 29 pruebas de cámaras, carga y muro correctas; ocho comprobaciones seleccionadas del museo, incluida la persecución completa, también correctas; seis casos de navegador para E1, recorrido/final de E10 e impacto del T-Rex en escritorio y móvil. Lint y compilación correctos, con el aviso conocido de tamaño de Rapier. La revisión completa del museo detecta dos fallos de pruebas ajenas al cambio: salto automático de E2 y desfase de posición cinemática de los bloques de E3. Ambos se reproducen con los archivos anteriores de MuseumLevel y MuseumModels tomados de Git, sin sustituir archivos de trabajo. Evidencia: reports/qa/museum-baseline.json. No se modifican los diseños guardados ni esas etapas.

## Corrección de rendimiento · M6-N2-E10

La medición en la misma vista de inicio detectó un coste de cámara de 61,24 ms/fotograma, frente a 0,10 ms de física. La cámara hacía raycasts sobre toda la geometría del pasillo y, además, sobre las 160 instancias de la pared. Reducir las instancias por sí solo no eliminó el coste principal del edificio.

La cámara de persecución utiliza ahora un volumen interior precalculado y transformado con la sala para contenerse en sus paredes/techo, incluido el extremo de meta. Conserva los raycasts de los animales y omite la arquitectura completa. El ajuste inicial y los reintentos utilizan la misma lógica; los demás mapas conservan su sistema de obstrucción habitual. En la prueba comparable, el coste de cámara pasa a unos 0,04 ms/fotograma. Es una medición de ese componente en Chrome de pruebas, no una garantía de FPS globales en cualquier dispositivo. Informes: reports/qa/museum-performance-before.json y reports/qa/museum-performance-after.json.

La pared pasa de 160 colisiones a una sola, cuya forma se actualiza al abrir el hueco; el total de colisiones de la escena medida pasa de 184 a 25. Antes del impacto se dibuja una caja normal con límites ajustados. Los fragmentos viven en una malla aparte excluida de las comprobaciones de cámara, sin sombras dinámicas y con cero instancias visibles cuando acaba el efecto. Se conservan el hueco irregular, las colisiones del resto del muro y su restauración.

Validación final: 31 pruebas de cámaras, hueco/colisiones, recursos, carga e intros correctas, ocho casos seleccionados del museo —incluida la persecución completa— correctos, seis casos visuales de entrada/rotura y una medición de rendimiento. Compilación y lint correctos con el aviso conocido de tamaño de Rapier. E2/E3 no se modifican: sus dos fallos previos siguen documentados en el informe de comparación del código anterior.

## Bordes del arco romano · M6-N2-E6

El objeto compartido de los arcos de Ancient Roma es museum_roman_arch. La curva anterior usaba cajas rotadas, con solapes coplanares en el borde interior y huecos en el exterior. Se sustituye por catorce dovelas curvas cerradas, con juntas radiales compartidas, conservando el tamaño general, el paso libre y los colores. La geometría sigue agrupada en el mismo lote; no se añaden animaciones ni trabajo por fotograma. Se aplica a todas las apariciones del modelo sin editar las posiciones guardadas.

Validación: cuatro pruebas de geometría/modelos/escenas correctas, incluyendo rayos a ambos lados de las juntas y junto a los dos bordes para detectar frentes duplicados o huecos; revisión visual de E6 en navegador correcta, TypeScript y lint correctos. Captura: reports/ui-review/museum-roman-arch-1366.png.


## Alcance de las sombras por calidad

En alta se sustituye el área fija de 72×72 metros por tres mapas de sombras en cascada que cubren hasta el plano lejano de la cámara. Las zonas cercanas conservan más detalle y las lejanas siguen recibiendo sombras, sin el corte de distancia anterior. Se conserva el color y la intensidad del sol de cada ambiente; no se suman tres soles a la iluminación. Los materiales con shaders propios mantienen sus funciones y uniformes.

Media y baja conservan sus perfiles actuales: sombras dinámicas del sol desactivadas y sombras de contacto con su presupuesto habitual. Las cascadas sólo existen en alta y se liberan al cambiar de calidad, cámara o escena y al perder el contexto WebGL. Los materiales se registran al añadir/cambiar objetos; no se recorren todos por fotograma. La proyección se recalcula únicamente al cambiar la cámara.

Validación: 15 pruebas de cobertura lejana, movimiento/proyección de cámara, conservación de shaders, liberación de materiales y perfiles de calidad correctas. Catorce comprobaciones en Chrome sobre escenarios de los mundos 1, 5 y 6 y cambios alta → media → baja → alta, sin errores de compilación de shaders. Captura: reports/ui-review/museum-shadows-1366.png. TypeScript, lint y compilación correctos; permanece el aviso conocido del tamaño de Rapier. El mayor alcance exige más trabajo gráfico en alta; no se ha medido su coste en dispositivos físicos móviles.


## Animaciones de iconos del HUD

El corazón crece al ganar vidas y se encoge al perderlas, volviendo suavemente al tamaño normal. Los coleccionables utilizan un único pulso limitado a 1,28 veces su tamaño: las recogidas seguidas reactivan esa misma envolvente desde su escala actual, sin sumar animaciones. La vuelta dura 650 ms. Los valores iniciales y los cambios de etapa no simulan recogidas.

La bomba pulsa cada diez segundos transcurridos; al quedar diez segundos o menos, ese efecto se sustituye por un latido de frecuencia creciente basado en el tiempo restante. No se superponen los dos ritmos. El latido queda congelado con la cuenta atrás y termina al llegar a cero o reiniciar el tiempo. Sólo cambia la escala del icono, sin mover cifras, borde ni distribución del HUD.

Se aprovecha la actualización del HUD existente, sin temporizadores ni bucles RAF adicionales; las escalas se limitan y no se escriben estilos cuando permanecen iguales. Ocultar/destruir el HUD limpia los pulsos. Los efectos reducidos y la preferencia del sistema de movimiento reducido desactivan estos efectos.

Validación: 23 pruebas correctas de pulsos, ráfagas de recogidas, urgencia/pausa, reinicios, borde y audio de la bomba. Chrome verifica once condiciones en cada una de tres resoluciones: 1366×726, 780×360 y 390×844, incluyendo tamaño del canvas, iconos dentro de pantalla y efectos reducidos. Compilación y lint correctos, con el aviso conocido del tamaño de Rapier. Capturas: reports/ui-review/hud-motion-1366.png, hud-motion-780.png y hud-motion-390.png.


## Cámara lateral · M6-N3-E6

Souvenir Shop utiliza una vista lateral desde +X (a la derecha del recorrido hacia -Z), centrada en la bola y ligeramente elevada para mostrar la superficie y los obstáculos. La cámara acompaña directamente el desplazamiento horizontal y filtra las pequeñas correcciones verticales de contacto. Su distancia aumenta en ventanas estrechas para conservar visible parte del recorrido. No cambia la física ni las decoraciones y no hace raycasts adicionales por fotograma.

La presentación inicial mantiene este encuadre, sin salto al comenzar a jugar. Los reintentos y las cargas del editor lo activan igualmente por el identificador de etapa; al salir se desactiva. La rotación manual y los modos generales de cámara no giran esta vista especial.

Validación: 33 pruebas de cámaras correctas, incluyendo seguimiento a 30/60/120 FPS, centrado, reinicios, encuadre estrecho y restauración del modo normal. Cuatro comprobaciones de Chrome revisan el inicio (1366×726, 780×360 y 390×844) y el tramo central (1366×726), la visibilidad de la bola, el enlace con la introducción y las cargas guardadas/editor. Capturas: reports/ui-review/souvenir-camera-1366.png y souvenir-camera-mid-1366.png. TypeScript y lint correctos.


## Gráficos de bigben_steam_train · M6-N4-E1

La base conserva su superficie transitable a 0,5 m, pero su cara inferior se separa 0,02 m del andén para evitar caras coplanares en el borde. Los montantes del vagón abierto alcanzan la cara inferior del techo, eliminando el hueco de 0,15 m. Sus ventanas se centran entre montantes y reciben marcos; en los vagones cerrados se elimina la separación entre cristales y carrocería. Ruedas y caldera utilizan 32 segmentos para suavizar la silueta. Se conserva el lote único de geometría, sin luces, animaciones ni trabajo adicional por fotograma. La fábrica compartida aplica el cambio en juego y editor, sin editar las posiciones guardadas.

Validación: cinco pruebas de geometría correctas para las cuatro combinaciones abierto/cerrado y clásico/moderno, altura de suelo, contacto con andén, montantes/techo, entrada libre, normales y agrupación. Tres comprobaciones seleccionadas existentes de Big Ben también correctas, incluyendo construcción/destrucción de sus diez escenas y modelos de editor. Revisión visual en Chrome del expreso abierto y tren moderno cerrado correcta. Compilación y lint correctos, con el aviso conocido del tamaño de Rapier. Capturas: reports/ui-review/bigben-train-open-1366.png y bigben-train-closed-1366.png.


## Unión de base marrón y carrocería del tren cerrado

La captura posterior identifica un segundo solape distinto del contacto con el andén: la carrocería cerrada comenzaba a 0,45 m mientras la base llegaba a 0,5 m. Al compartir anchura y longitud, duplicaban las caras exteriores laterales y de los extremos en una franja de 5 cm. La carrocería comienza ahora a 0,5 m y conserva su altura superior original (4,95 m), sin cambiar la anchura, longitud, número de mallas ni materiales.

La nueva prueba detecta dos caras antes de corregirlo y una después. Comprueba ambos laterales y extremos, a varias alturas alrededor de la unión, para las variantes clásica y moderna cerradas. Las siete pruebas del tren pasan. Revisión visual en Chrome con calidad media y alta correcta, con captura centrada en el extremo y borde lateral. TypeScript y lint correctos. Captura: reports/ui-review/bigben-train-closed-high-1366.png.


## Uniones del puente y los marcos · M6-N4-E5/E10

El tablero y los pasamanos de bigben_bridge se limitan al hueco entre torres; se eliminan sus tramos internos y los postes ocultos. Ya no duplican las caras de los extremos de las torres. En la torre final, las jambas verticales terminan donde empiezan las traviesas horizontales, sin esquinas superpuestas. Los paneles de pared terminan al comenzar las columnas de esquina para no duplicar sus caras exteriores. Se conservan el paso del puente y los huecos de los mecanismos, con los mismos lotes de dibujo y menos geometría oculta.

Validación de geometría: once pruebas seleccionadas correctas de tren, puente, marcos, esquinas y modelos/escenas de Big Ben. Las nuevas comprobaciones recorren las cuatro esquinas de cada marco, los extremos del puente y las caras exteriores de las columnas. Revisión visual en las etapas guardadas E5 y E10 correcta. Capturas: reports/ui-review/bigben-bridge-1366.png y bigben-traps-1366.png.

## Pantalla de nivel completado con skins y medallas

Se centralizan sus reglas de distribución en rewards.css y se eliminan las combinaciones antiguas de cuadrículas y tamaños en mobile-ui.css. En escritorio, las recompensas disponen de una fila flexible completa y las tres estadísticas de otra fila, con tamaños mínimos de contenido. En móvil horizontal de poca altura, recompensas y estadísticas comparten dos columnas delimitadas; el retrato y los textos mantienen tamaños legibles. El botón permanece fuera de la zona flexible de recompensas. Sólo si hay muchas recompensas y falta altura se permite desplazamiento dentro de esa zona, conservando el acceso al botón. Una medalla y una skin caben completas sin desplazarse en las resoluciones revisadas. Se respetan las áreas seguras de la pantalla.

Validación de interfaz: once casos de nivel completado, incluidas las medidas 1438×729, 1366×602, 725×326, 900×414, 640×280, 780×360 y 390×844, para una medalla/skin y para el máximo real de cuatro medallas, cuatro bolas y una skin (véase la validación ampliada siguiente). Sin solapes entre recompensas y estadísticas, sin textos desbordados y con el botón dentro de pantalla. Se revisan también ocho casos de selección de personaje y tres del contador de medallas para conservar los estilos compartidos. TypeScript, lint y compilación correctos; permanece el aviso conocido del tamaño de Rapier.


## Máximo real de recompensas y matriz responsive

El escenario máximo de las pruebas utiliza cuatro medallas, cuatro acabados de bola y exactamente una skin. Se elimina el supuesto anterior de tres skins. Se prueban también la pantalla sin recompensas y una medalla con una skin. La comprobación exige que todas las recompensas quepan sin desplazamiento, que estadísticas y recompensas no se solapen y que el botón quede visible y pueda recibir clics.

La revisión detectó falta de altura en varios móviles. En pantallas horizontales de hasta 360 px de altura se comparte la primera fila entre felicitación y título; las estadísticas se distribuyen en tres filas con etiqueta y valor. Se evita que las cajas de medallas/bolas hereden una altura de línea demasiado grande. En móviles verticales de hasta 700 px de altura, las medallas y bolas utilizan dos columnas y la única skin ocupa una fila completa. No se escala toda la ventana ni se ocultan recompensas.

Resultado final: 57 combinaciones correctas, tres escenarios por 19 tamaños de ventana: 320×568, 360×640, 390×844, 430×932, 568×320, 640×280, 725×326, 780×360, 900×414, 768×1024, 1024×768, 1024×600, 1280×720, 1366×520, 1366×602, 1366×768, 1438×729, 1920×1080 y 2560×1440. Informe: reports/qa/reward-layout-results.json. Los casos corregidos se repiten con las reglas finales. TypeScript, lint y compilación correctos, con el aviso conocido del tamaño de Rapier. La revisión usa Chrome con tamaños emulados; no sustituye pruebas en dispositivos físicos.


## Entrada cinematográfica · M6-N4-E10

BigBenIntroPlan realiza una vuelta y cuarto por fuera de la torre, desde encima del tejado, y se aproxima al reloj frontal. Después cruza su esfera, desciende por el hueco central y enlaza con la posición y mirada reales de la cámara de juego junto al personaje. La secuencia dura 11,5 segundos y conserva la aceleración de introducción existente. Las curvas y los puntos de control se preparan una vez; el muestreo reutiliza vectores y no busca obstáculos en toda la torre cada fotograma.

La zona del reloj se abre mediante un recorte circular temporal en el shader del reloj frontal y de su pared. No se quitan geometrías ni colisiones ni se añaden mallas, luces, transparencias o temporizadores. Un uniforme compartido controla la apertura en todos los perfiles gráficos. Se cierra al descender y se restablece al terminar o descargar la etapa, conservando el reloj normal durante el juego. La trayectoria toma la posición, rotación y escala guardadas de la torre. Las demás etapas conservan sus planes de cámara.

Validación: quince pruebas correctas de recorrido exterior, paso por el reloj abierto, hueco central, continuidad de posición/mirada y rotación, transformaciones del editor, apertura exclusivamente visual, perfiles gráficos, geometría de Big Ben e intros del museo. Siete revisiones de Chrome verifican exterior, reloj en media/alta, descenso y final en escritorio, más exterior/final en móvil horizontal. Se comprueba que el brazo de colisión no colapse la secuencia y que el primer fotograma de juego no cambie bruscamente posición o rotación. TypeScript, lint y compilación correctos, con el aviso conocido del tamaño de Rapier. Capturas: reports/ui-review/bigben-intro-orbit-1366.png, bigben-intro-clock-high-1366.png, bigben-intro-shaft-1366.png y bigben-intro-end-1366.png.


## Primera curva de kyoto_path · M7-N1-E8

La entrada al anillo de Golden Pavilion tiene un giro cuyo radio interior es menor que media anchura del camino. Las secciones desplazadas generaban bucles y caras coplanares, haciendo que el borde rojo atravesase visualmente la plataforma en esa primera unión.

Para el camino plano de esta etapa se recortan los bucles de sus contornos desplazados y se triangulan por separado la superficie, los dos bordes y la base, con paredes laterales coherentes. Se conserva la línea central, las anchuras y la altura guardadas; no se modifica world-07.json ni el cálculo de las vías fluviales compartido con las canoas. El modelo de juego y editor utiliza una sola malla para gráficos y colisiones. El trabajo ocurre al construir el modelo, sin nuevas animaciones, luces, texturas ni cálculos por fotograma. Los caminos inclinados o con peralte mantienen su generación habitual.

Validación: dieciocho pruebas de Kioto correctas, incluyendo muestreo de caras duplicadas alrededor del giro, apoyo de toda la línea central, datos guardados sin modificaciones, modelos, carga y liberación de escenas. Comparación visual del antes/después en la etapa real y revisión adicional en alta correctas. TypeScript, lint y compilación correctos; permanecen los avisos conocidos de inicialización de Rapier en sus pruebas y del tamaño de su módulo compilado. Capturas: reports/ui-review/kyoto-join-before-1366.png, kyoto-join-1366.png y kyoto-join-high-1366.png.


### M7-N2-E9: tablas flotantes nara_seesaw

- Colisión sólida de una sola caja por tabla, ajustada a la escala real guardada en el editor. Se respeta hasCollision y se conservan posiciones, amplitud y recorrido.
- Gráficos y colisiones avanzan juntos antes de cada paso fijo de Rapier; reinicio y destrucción restablecen/liberan la suscripción.
- Regresión: aterrizaje en borde ampliado, seguimiento físico/visual y reinicio a 30/60/120 FPS. Las tres pasan. Suite Nara: 30 pasan, 2 fallan. Los dos fallos (recorrido automatizado E7 y migración de placeholder) se reproducen idénticos usando NaraLevel de HEAD; ajenos a este cambio.
- ESLint, TypeScript y compilación correctos. Permanecen el aviso de inicialización de Rapier en pruebas y el aviso de tamaño del chunk físico al compilar.


### nara_rotor: dimensiones y escala física del editor

- Brazo y extremos comparten las mismas medidas para gráficos y colisiones. Se admite width además de length y la escala XYZ guardada.
- Tres sólidos convexos pequeños mantienen el ajuste con escalas distintas en X/Z, que deforman el brazo durante el giro. Se reutilizan matrices y buffers; con escala horizontal uniforme las formas se construyen una sola vez. No se recrean cuerpos ni colliders al animar.
- Actualización física y visual antes de cada paso fijo, restauración al reiniciar y respeto de hasCollision. Se conservan posición, velocidad y patrón de giro.
- Nueve pruebas seleccionadas correctas: dimensiones de seis caras y contacto real con bola CCD a 30/60/120 FPS, colisión desactivada, rotores de etapas y regresión de tablas flotantes. ESLint correcto.


### M7-N3-E3: cámara inicial inversa

- Recorrido desde la meta hasta la aparición usando el trazado guardado, con altura de seguridad sobre los arcos. Curva y longitudes se preparan al entrar. La llegada interpola posición y orientación hasta la cámara real de juego, sin salto.
- Prueba de 1.441 muestras: posición finita, avance inverso y continuidad angular; pose final exacta. Navegador: inicio, mitad, final a 1366×726 y final a 780×360, sin errores ni salto al control.

### M7-N3-E4: uniones entre discos y puentes

- Recorte geométrico de las caras coplanares dentro del contorno real de 16 lados de los discos, interpolando colores y atributos. Se mantiene la geometría física original, posiciones y coleccionables. Una preparación al cargar, sin trabajo por fotograma ni nuevas llamadas de dibujo.
- Prueba de solapamiento antes/después: se elimina la doble superficie y se mantiene todo el eje del camino apoyado. Captura visual de las uniones correcta.
- 25 pruebas pasan en las suites de Osaka y cámaras. Una prueba antigua de recorrido automático falla en E4, sección 40; se reproduce con el recorte desactivado, ajena al arreglo gráfico. No se altera la jugabilidad para satisfacer ese recorrido.


### M7-N3-E7: cruces dentro de las pasarelas de neón

- El recorte de uniones ahora admite cruces entre caras de una misma pasarela, habilitado únicamente para las pasarelas de esta etapa. Prioriza el suelo sobre las franjas luminosas y elimina las caras coplanares duplicadas una vez cargadas las colisiones originales.
- No se cambian el trazado, anchura, objetos, coleccionables o colisiones guardadas. Se mantiene una malla por pasarela y el recorte no se repite por fotograma.
- Nueve pruebas correctas (E7, uniones de neón, curva de Kyoto y reparaciones Osaka): ausencia de solapamiento y eje del camino apoyado. Tres capturas revisadas sin errores: calidad media/alta a 1366×726 y móvil 780×360. ESLint correcto.


### Mapa: nubes ambientales bajo el filtro VHS

- Respiración CSS de 24 segundos, con desplazamiento de unos pocos píxeles y escala mínima sobre la textura existente. No se repinta el lienzo ni se añaden filtros animados o bucles JavaScript. La escala mantiene cubiertos los límites de la capa.
- CRT en capa 7: cubre fondo y nubes (6), conservando nítidos los marcadores y controles (8/10).
- Pausa al ocultar la pestaña; animación desactivada con mapa estático, calidad baja y efectos/movimiento reducidos. La capa vacía se oculta al completar todo.
- Cuatro comprobaciones de navegador correctas: escritorio 1366×726, móvil 780×360, calidad baja y efectos reducidos. Se verifica movimiento, ausencia de repintado en reposo y orden/punteros del filtro. Captura visual revisada. ESLint correcto.


### Ajuste solicitado: sin opción de efectos y nubes más visibles

- Eliminados el selector de efectos visuales, su preferencia persistente y su evento. Los valores antiguos guardados ya no restringen la animación del mapa ni los efectos del juego. Se mantiene la preferencia de accesibilidad del sistema para reducir movimiento.
- Nubes: ciclo de 10 segundos, mayor desplazamiento/respiración (escala horizontal 1,012–1,026 y traslación de −7 a +7 píxeles). Se mantiene la textura del lienzo y el filtro VHS sobre ella. Calidad baja estática; media y alta animadas.
- 26 pruebas de menú correctas. Cuatro comprobaciones de navegador correctas, incluyendo medio/alto con una antigua preferencia reduced guardada, calidad baja y eliminación del selector. Se comprueba avance real del reloj de animación y ausencia de repintado del lienzo. ESLint correcto.



### M7-N4-E3: pinball inclinado y gatillos

- Publicado el ajuste de pendiente de 0,2 a 1,15 (unos 49 grados) en la etapa guardada. Mesa, paredes, gatillos, rebotadores, meta y premios siguen la nueva pendiente; la entrada conserva su trazado X/Z y el arranque. Migración acotada e idempotente para copias antiguas del navegador, manteniendo objetos personalizados ajenos a la pista.
- Los controles frenan la bajada, pero no generan movimiento ascendente sobre la mesa. Se conserva la energía ascendente de un golpe real de gatillo. La fuerza crece hacia la punta; el extremo alcanza la zona de la meta con trayectoria balística.
- Verificación física de los cuatro personajes a 30/60/120 FPS, contacto y salto completo, golpe de punta con más del doble de velocidad que junto al eje.

### M7-N4-E6: pasarela de Tokio

- Activado el recorte de caras coplanares dentro de esta pasarela, después de preparar las colisiones originales. No se modifica la ruta guardada ni se añaden mallas o trabajo durante cada fotograma.
- Regresión en los giros y apoyo de todos los puntos interiores del camino. Sesenta pruebas correctas de Tokio, migración y superficies de neón. Tres capturas revisadas (pinball escritorio/móvil y pasarela). ESLint y compilación correctos.


### M7-N4-E3: bloqueo estricto de subida sin gatillo

- Corregida la condición anterior: un impulso negativo cualquiera se conservaba como si fuera de un gatillo y el control se omitía al alejarse de la superficie. Ahora solo un contacto de gatillo concede una ventana de lanzamiento de 2,6 segundos.
- El bloqueo se aplica al perímetro de la mesa antes/después de cada paso físico y tras los controles, incluyendo el giro acumulado que podría convertirse en subida. Fuera de la mesa, la entrada conserva los controles. Pausa, reinicio y destrucción restablecen/liberan las restricciones.
- 66 pruebas de Tokio correctas: pulsaciones de 12 segundos simulados con cuatro orientaciones a 30/60/120 FPS, saltos/giro sin autorización, y conservación del salto de gatillo hasta la meta.
- Navegador: juego completo con KeyW sostenida 12 segundos simulados, gatillos retirados únicamente de la escena de prueba; no hay avance hacia arriba en 1366×726 ni 780×360. ESLint correcto.


### M7-N4-E3: sustituido el bloqueo por gravedad real

- Retirados todos los límites de velocidad/giro, la ventana de autorización de gatillo y los callbacks físicos específicos. Los controles y la gravedad del resto del juego no se modifican. Las pruebas y la página QA del bloqueo anterior se han retirado.
- Se parte del giro añadido por el usuario a la base: pendiente inicial total aproximada 34 grados. La mesa se gira hasta 70 grados como sólido completo, conservando longitud, ancho y apoyo inferior; paredes, gatillos, rebotadores, meta, premios y entrada se alinean con ella. Migración acotada para guardados previos.
- El gatillo apunta a la posición y orientación reales de la meta. Se libera la bola por la normal de la paleta, evitando un roce inicial que consumía energía del salto. Se conserva la progresión de fuerza hacia la punta.
- 61 pruebas correctas: la gravedad vence la entrada ascendente de los cuatro personajes a 30/60/120 FPS; se verifica explícitamente que una velocidad ascendente externa no se bloquea, y que el golpe de punta llega arriba.
- Navegador: W sostenida durante 12 segundos simulados, sin gatillos en la escena de prueba, sin superar la pendiente en escritorio y móvil. Cuatro capturas/comprobaciones correctas, geometría revisada. ESLint y compilación correctos. Esta revisión sustituye las restricciones documentadas anteriormente.


### M7-N4-E3: misma versión en editor, prueba y proyecto

- Causa de la discrepancia: applyRequestedStageUpdates retornaba antes de migrar las etapas customSaved/userSaved/editorPublished. Las pruebas publicadas sí recibían la migración durante el registro del mundo.
- La reparación del pinball se ejecuta antes de ese retorno. La prueba directa de un nivel personalizado también la aplica y la sincronización de desarrollo actualiza la copia local antes de incorporarla al proyecto. Sin borrado de guardados ni sustitución de otras etapas.
- 59 pruebas correctas (Tokio y reparación), con regresiones explícitas para los tres indicadores de guardado e idempotencia. Navegador: una copia antigua sembrada en StageStorage carga 70 grados y supera la comprobación de caída natural en 1366×726 y 780×360. ESLint y compilación correctos.

### M7-N4-E3: pasarela de acceso horizontal

- La pasarela inicial ahora es recta, sin pendiente ni peralte, y conserva el punto de unión con la abertura lateral de la mesa. El personaje aparece sobre ella a la nueva altura; no se modifica la mesa ni sus mecanismos.
- Migración independiente e idempotente para los guardados existentes, aplicada también al proyecto.
- 63 pruebas correctas: los cuatro personajes recorren la entrada con controles normales y alcanzan el interior del pinball. ESLint y compilación correctos. Navegador revisado en 1366×726 y 780×360 sin errores. Se mantienen los avisos previos de tamaño de paquetes y de inicialización de Rapier.

### M7-N4-E3: entrada con giro y golpe activo

- Sustituida la entrada diagonal por un tramo recto, una curva de 90 grados y otro tramo recto hacia la abertura lateral. Todo el recorrido queda horizontal, sin peralte; conserva el ancho y la unión con la mesa. Migración flat-turn-v2 para las copias guardadas.
- El impulso especial de los gatillos solo se aplica cuando aumenta su elevación durante la subida. En reposo, pausa superior y retorno mantienen su colisión física sin disparar el lanzamiento por contacto. Se conserva la fuerza progresiva hacia la punta y el enfriamiento que evita golpes duplicados.
- 65 pruebas correctas: recorrido con los cuatro personajes, contacto sin lanzamiento en reposo/retorno, diferencia punta/base y lanzamiento hasta la zona de meta. ESLint y compilación correctos; revisión de navegador en escritorio y móvil sin errores. Permanecen los avisos previos de Rapier y tamaño de paquetes.

### M7-N4-E3: golpe por velocidad del gatillo

- Retirados la recolocación de la bola y el cálculo balístico dirigido a la meta. El impulso se calcula a partir de la velocidad angular real del gatillo, la distancia al eje, su orientación y escala, y la velocidad previa de la bola. Conserva el movimiento lateral y no frena una bola que ya se aleja más rápido que el gatillo.
- Detección de proximidad en unidades del mundo para respetar los tamaños del editor. Se mantiene la colisión nativa y solo hay transferencia especial durante la subida, con enfriamiento contra golpes duplicados. Vectores reutilizados, sin crear geometría ni vectores nuevos en este cálculo por fotograma.
- No se ha modificado el JSON del usuario: se conservan la pasarela desplazada, los parachoques y los gatillos con escala Y=3.
- 75 pruebas correctas: los dos gatillos alcanzan la zona superior a 30/60/120 FPS, la punta golpea más que el eje, el reposo/retorno no dispara, el golpe no cambia la posición, la velocidad de giro y la escala afectan al resultado, y la bola más rápida no se retiene. La prueba de recorrido de la entrada ahora tiene en cuenta su transformación editada. ESLint y compilación correctos; permanecen los avisos previos de Rapier y tamaño de paquetes.

### M7-N4-E3: gatillos sólidos y sincronizados

- Sustituida la colisión triangular hueca del gatillo por un cuerpo compuesto cerrado: bloque central, extremo convexo y eje convexo. Las dimensiones incorporan la escala del editor, también el grosor aumentado por el usuario. CCD activado en el gatillo y ya existente en la bola.
- Giro, objetivo cinemático y golpe pasan al callback anterior a cada paso físico fijo; a 30 FPS ya no se concentra todo el giro del fotograma en un solo paso, ni se separan la forma visible y la colisión. Reinicio restablece el reloj y destrucción libera el callback. Sin reconstrucciones durante el juego ni cambios en los JSON de etapas.
- Se conserva el impulso por velocidad relativa, sin dirigirlo a la meta ni teletransportar al personaje.
- 87 pruebas correctas: cuerpo compuesto sin TriMesh, choque a velocidades 45 y 120 en ambos lados a 30/60/120 FPS sin dejar el centro de la esfera dentro de ninguna pieza, coincidencia de giro físico/visual, lanzamiento hasta arriba, reposo/retorno sin impulso especial y ausencia de teletransporte. ESLint y compilación correctos. Permanecen los avisos previos de Rapier y tamaño de paquetes.

### M7-N4-E7: uniones de la pasarela de Tokio

- Reproducido el defecto: 303 puntos de muestreo mostraban caras superiores coplanares solapadas en las curvas, en las tres calidades. Activada la limpieza de autouniones también para las pasarelas w7n4e7, con el mismo recorte geométrico aplicado después de crear las colisiones.
- No se cambia el trazado, anchura, mecanismos, coleccionables ni JSON del editor. Se mantiene una malla por pasarela y el recorte solo trabaja al construir la escena.
- 9 pruebas correctas (Tokio y neón), incluyendo baja/media/alta sin caras dobles, continuidad del centro del camino y datos intactos. ESLint y compilación correctos. Navegador revisado en 1366×726 y 780×360 sin errores. Se mantiene el aviso previo de tamaño de paquetes.

### Avisos de recompensas nuevas y desbloqueo inmediato de mundos

- Las partidas antiguas sin historial de avisos inicializan ese historial con las skins que ya tenían ganadas, también al importar. Los guardados actuales conservan los avisos pendientes de recompensas recién obtenidas; al mostrarlas se reconocen una sola vez. El botón administrativo de superar nivel no deja sus skins pendientes para anunciarlas como nuevas en otra partida del nivel.
- Medallas y bolas mantienen su comparación antes/después: pruebas adicionales verifican que repetir tras recargar no vuelve a concederlas y que solo se anuncia una medalla adicional realmente nueva.
- Causa del M8 oculto: la búsqueda de mundo recién desbloqueado exigía que su ID fuera el del mundo activo. Ahora también detecta los siguientes mundos mientras se permanece en el anterior. El hub se hace accesible por teclado al revelarlo y los callbacks diferidos no actúan sobre mapas destruidos.
- 62 pruebas correctas de avisos, skins, medallas, mapa, progresión, administración y guardados. Se verifica la transición M7→M8 tanto con finalización normal como administrativa sin reconstruir el mapa. ESLint y compilación correctos; permanece el aviso previo sobre tamaño de paquetes.

### Ambientes de los ocho mundos y sus 32 niveles

- Perfiles explícitos en ArtDirection.ts: una base por mundo y cuatro ajustes por nivel. Villamanta crema/dorado amable; San Juan sol mediterráneo y sombras turquesa; Mesegal tierra/oliva y luz rural; Carabanchel gris urbano con luz cálida; Asturias esmeralda húmedo con Covadonga realmente fría; Londres frío exterior/ámbar interior; Japón cerezos diurnos y neón nocturno; Noruega glaciar con Oslo suavemente dorado y auroras azul/verde.
- Conservadas las excepciones de atardecer, interiores, oscuridad, kitsune y fluidos. Los edificios laterales de Noruega siguen siendo decoraciones de recorridos exteriores. Se conserva la legibilidad del camino y los colores propios del personaje; el tinte suave se aplica solo al panorama.
- La niebla ahora toma la densidad de cada perfil; el fondo usa la misma paleta que la iluminación y mantiene los desenfoques de 2 px y 22 px hacia abajo. No se añaden luces, sombras, efectos de pantalla ni pases de renderizado. El panorama se procesa al cargar y conserva su caché limitada.
- 9 pruebas de presentación correctas: los 32 perfiles son distintos, finitos y contenidos, niebla húmeda frente a rural, Covadonga fría, excepciones nocturnas/interiores y presupuestos de partículas intactos. ESLint y compilación correctos. Revisadas ocho hojas con los cuatro niveles de cada mundo (1280×720) y Noruega también en 780×360, sin errores de ejecución. Permanece el aviso previo sobre tamaño de paquetes.

### Corrección de color compartida para integrar el escenario

- WorldColorGrade aplica un virado suave de sombras, tonos medios y luces derivado de la paleta activa. Se integra en los shaders existentes antes de convertir al espacio de pantalla; no crea render targets, luces ni pases de posprocesado.
- Intensidad de mezcla 0,1 con ganancias acotadas: como máximo ±4,5 % por canal, reducida al 20 % de esa intensidad en colores muy saturados para preservar neones y señales. Alpha no cambia. Sprites/personajes, cristal de la bola, materiales de coleccionables, partículas y líneas quedan protegidos. HUD y menús HTML/CSS están fuera del render 3D.
- Solo se instala en escenas con dirección artística; se desactiva en oscuridad especial y conserva los perfiles de interiores. Uniformes compartidos se actualizan cuando cambia la paleta sin recompilar por mundo; los materiales se registran al añadirse/cambiar, sin recorrerlos cada fotograma. La liberación restaura los hooks originales y convive con CSM, materiales personalizados y cambios de calidad.
- 31 pruebas correctas de gradación, presentación, trabajo de render, sombras, calidad y agua. ESLint y compilación correctos. Revisadas vistas de los 32 niveles, Noruega en móvil, Japón en alta y Noruega en baja, sin errores de ejecución y con escenas visibles. Permanece el aviso previo sobre tamaño de paquetes.

### M8-N1-E9: torre espiral, estrechamiento y entrada superior

- Camino de la torre con anchura progresiva de 2,4 a 1,2 (o la mitad de la anchura configurada en el editor). Las vallas rojas terminan a mitad de la subida; el resto queda abierto. El arco oscilante reutilizado conserva su comportamiento anterior.
- Añadido un tramo de espiral que asciende 0,65 por encima de la tapa y una entrada curva hacia dentro que desciende suavemente hasta 0,035 sobre la plataforma, con solape físico de apoyo. Una misma geometría sirve para imagen y colisión; las monedas y la meta conservan sus posiciones.
- Eliminadas las caras superiores coincidentes del cuerpo azul y la tapa nevada. Cuerpo lateral sin tapa duplicada y plataforma de 64 segmentos; el recorrido evita el remuestreo redundante anterior. Sin trabajo geométrico adicional por fotograma ni cambios en los JSON del editor.
- 7 comprobaciones específicas correctas: ancho/altura/entrada, ausencia de vallas superiores y cara doble en las tres calidades, recorrido completo giratorio hasta el centro de la meta a 30/60/120 FPS. Cuatro comprobaciones de navegador correctas, escritorio/móvil y cima en alta; ESLint correcto.
- La revisión amplia obtuvo 23 pruebas correctas y 4 fallos ajenos: migración de borrador antiguo y apoyo de elementos en E2/E3/E8. Se reprodujeron los mismos cuatro errores usando la versión anterior del modelo mediante configuración QA temporal, sin sustituir el código activo ni los guardados. Los archivos temporales se retiraron.

### Guardados del editor por nivel y precisión acotada

- Migrados los ocho JSON monolíticos a 32 archivos src/levels/editor-saved/world-WW-NN.json. Cada módulo level-NN-stages importa exclusivamente su nivel; los archivos vacíos mantienen las etapas generadas existentes. Conservadas las 278 etapas guardadas, sus claves, objetos, propiedades y marcas de publicación.
- Serializador común para sincronización, migración y publicación del reparto de coleccionables: cuatro decimales en números fraccionarios, enteros/timestamps/IDs/textos intactos. Comparación recursiva contra copia comprimida previa: 57.260 números redondeados, error máximo 0,00005; ninguna modificación estructural. Total JSON 3.313.100 → 2.690.588 bytes (18,8 % menos). La copia anterior se conservaba en reports/editor-saved-before-level-split.json.gz (snapshot histórico retirado en una limpieza posterior); métricas en reports/editor-saved-level-split.json.
- EditorStageSync agrupa por mundo y nivel, conserva las demás etapas del mismo archivo, escribe mediante tmp/rename y bloquea HMR para los nuevos nombres. Guardar de nuevo los mismos datos no reescribe ni devuelve decimales largos. Compatibilidad de lectura con JSON antiguo durante la migración, sin escribir nunca al formato antiguo. scripts/split-editor-saved.mjs es repetible/idempotente.
- Encontradas dependencias adicionales entre niveles: Covadonga reutilizaba etapas de Islazul/Cangas; Oxford, Las Cruces; Big Ben, Covadonga. Se sustituyen las importaciones de niveles completos por fragmentos ?stage=w_l_e leídos del JSON publicado por el plugin editor-stage-fragments. No se crean copias de plantillas que puedan desactualizarse. Los editores y las etapas publicadas mantienen sus datos.
- Vite agrupa cada JSON con su módulo de nivel. scripts/check-level-bundles.mjs comprueba las dependencias estáticas de los 32 bloques: ninguno importa otro bloque completo de nivel. Japón compilado: Kioto 263.315, Nara 176.768, Osaka 261.536, Tokio 218.201 bytes; el módulo compartido de modelos queda en unos 90 kB. Ya no hay un bloque de datos japonés de 1,23 MB. El aviso de tamaño que permanece corresponde al motor físico (~2,15 MB).
- 113 pruebas correctas de serialización, fragmentos, sincronización, ausencia de recarga, diseños publicados, carga diferida, reparto de 3.200 coleccionables y regresiones físicas/gráficas de Tokio, Kioto, neón, torre y final costero. Carga de los 32 bloques de producción comprobada en navegador sin descargas anticipadas de otros niveles ni errores. ESLint y compilación correctos.

### M8-N1-E7: uniones de pasarela y retirada de avisos

- Reproducidos 99 puntos con caras superiores coplanares solapadas en las curvas de las pasarelas de E7. Activada la limpieza de autouniones solo para w8n1e7, después de crear las colisiones. Mantiene el trazado, anchura, objetos y una malla por pasarela; trabajo de construcción, sin recortes por fotograma.
- Retirados los mensajes inferiores «Aprovecha…» de E7, «La torre…» de E9 y «Espera…» de E10. Se mantienen los mensajes de los demás niveles de Noruega.
- 18 pruebas correctas (pasarela/avisos, torre y reparaciones previas de Tokio). Tres comprobaciones de navegador correctas en escritorio/móvil y calidad alta, geometría inspeccionada. ESLint y compilación correctos; permanece el aviso de tamaño del motor físico.
