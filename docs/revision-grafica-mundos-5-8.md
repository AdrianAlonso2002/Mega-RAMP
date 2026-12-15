# Asturias, Londres, Japón y Noruega

> Documento histórico: describe una revisión anterior. La captura `reports/qa/worlds-five-eight-tests.json` se retiró posteriormente como duplicado de una suite más reciente.

Se revisaron las láminas generales de los dieciséis niveles y se volvieron a generar sus 160 vistas de etapas tras los cambios. Las láminas actuales sustituyen a las anteriores en `reports/ui-review/`, conservando un total de 32 imágenes. La vista general puede dejar pasar defectos pequeños o durante animaciones.

El césped de Asturias conserva su verde y flores con una variación menos contrastada. La nieve de Londres recibe sombras más suaves y menos contraste entre baldosas. Los materiales agrupados de Covadonga distinguen agua, metal, madera y piedra. En Japón y Noruega el cambio principal es de memoria de geometría, con un resultado visual equivalente.

Se indexaron los modelos compartidos que repetían vértices idénticos. Se conservan las costuras de normales y colores. Las llamadas de dibujo sumadas en las capturas siguen siendo las mismas. Los arrays de geometría bajan aproximadamente un 37 % en Asturias, 49 % en Londres, 44 % en Japón y 22 % en Noruega. Son sumas de cuarenta escenas independientes por mundo y bytes de arrays en CPU, sin medir la memoria total de GPU ni garantizar un porcentaje concreto de FPS.

Los triángulos renderizados coinciden en Asturias, Londres y Noruega. En Japón se registran 1.458 triángulos adicionales sobre unos 1,9 millones sumados, alrededor del 0,08 %. La proyección de sombras de contacto puede incluir una superficie mayor al disminuir el número de vértices de sus receptores. No se han aumentado los presupuestos de luces, sombras, texturas ni resolución.

La paridad de modelos se comprobó en las 320 etapas y 5.981 objetos del contrato existente. TypeScript, la compilación de producción y las 1.421 pruebas pasaron. La suite se repitió sin Chrome concurrente después de dos agotamientos de tiempo en la primera ejecución. Los datos comparables están en `reports/qa/worlds-five-eight-comparison.json`; el resultado de pruebas queda en `reports/qa/worlds-five-eight-tests.json`.
