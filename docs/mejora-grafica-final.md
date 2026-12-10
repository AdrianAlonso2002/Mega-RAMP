# Revisión gráfica final

Se compararon ocho etapas, una por mundo, con la misma cámara y escena estática en escritorio y móvil horizontal. Las comparativas originales se retiraron durante la limpieza solicitada. En `reports/ui-review/` se conservan las 32 láminas actuales de niveles.

Se ajustaron las luces existentes y las respuestas de materiales. Las palmeras tienen hojas curvadas en una sola malla, los árboles una copa continua y las sombrillas una cubierta única a franjas. Las montañas conservan sus posiciones y vértices físicos y reciben variación de color por altura. La clasificación de materiales se aplica en la fábrica compartida del juego y del editor. Las sombras de contacto se agrupan por zonas y se calculan también en el editor.

En las ocho vistas de calidad alta, las llamadas de dibujo suman 708 antes y 666 después. San Juan pasa de 129 a 103 y Londres de 78 a 66. Los triángulos suman 324.434 y 324.506, un aumento del 0,022 %. Las texturas se mantienen y las geometrías bajan de 754 a 712. Los arrays de geometría suman 32.885.912 y 32.881.936 bytes. Estos totales reúnen escenas independientes.

Las mediciones usan Chrome con SwiftShader y lectura síncrona de píxeles, cuatro fotogramas de calentamiento y quince muestras. Sirven para comparar el coste bajo estas condiciones. El tiempo medido incluye renderizado por software y sincronización. Una pantalla móvil emulada tiene las dimensiones y perfil indicados, pero requiere validación posterior en un teléfono físico. Los bytes de arrays representan memoria de geometría en CPU. La memoria gráfica total requiere herramientas del dispositivo.

Se repitieron las dos vistas móviles con mayor variación alternando ambas versiones en el mismo navegador. Las medianas de Villamanta fueron 39,7 y 38,7 ms. Las de Japón fueron 148,55 y 123,10 ms. La primera comparación aislada había mostrado aumentos que no se reprodujeron en esa repetición. Los datos completos están en `reports/qa/graphics-comparison.json` y `graphics-mobile-repeat.json`.

La comprobación de paridad recorrió 320 etapas y 5.981 objetos sin diferencias en los modelos verificados. Incluye la animación del puente de M8-N3-E10. La revisión visual manual cubrió las dieciséis capturas representativas.

La compilación conserva el aviso conocido del tamaño del chunk de Rapier. Se añadieron variantes de shader para los colores por vértice de las nuevas copas y cubiertas, compensadas por menos geometrías y llamadas de dibujo. Se mantienen los presupuestos de luces, sombras y resolución de cada perfil.
