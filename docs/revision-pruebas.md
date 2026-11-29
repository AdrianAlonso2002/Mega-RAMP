# Revisión de las 104 pruebas fallidas

Se han conservado los archivos de mundos y los JSON publicados desde el editor. No se han cambiado recorridos, coleccionables, dificultad ni físicas para satisfacer expectativas antiguas.

Resultado actualizado: **923 pruebas correctas, ninguna fallida**, con el detalle en `reports/qa/failures-after-review.json`. La revisión inicial terminó con 910 pruebas correctas y 12 fallidas; la revisión posterior conserva los mapas y adapta las comprobaciones restantes al diseño actual y a los requisitos confirmados por el usuario. También se ha añadido una regresión específica para el portal aéreo del Sella. Compilación y lint correctos; 31 casos de interfaz sin errores, recortes ni desbordamientos detectados.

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
