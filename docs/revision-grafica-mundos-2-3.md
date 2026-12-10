# San Juan y Mesegal

Se revisaron las 80 etapas mediante vistas generales antes y después, con cámara fija por etapa, calidad media y resolución 960 × 540. Las láminas actuales se conservan en `reports/ui-review/`, con nombres `M2-N1.png` a `M3-N4.png`. Las capturas individuales y las comparativas antiguas se retiraron durante la limpieza solicitada. Esta revisión visual general puede dejar pasar defectos pequeños de cerca o durante animaciones.

Se asignaron acabados por pieza a tumbonas, silla de socorrista, flotadores, conchas, bancos rurales, fuentes, farolas, muros, pinos, iglesia, carteles y pérgolas. La piedra, el agua, la madera, el metal y la vegetación reciben su familia de material correspondiente. La roca húmeda conserva su acabado específico.

La textura de pizarra de Mesegal tiene menos contraste, tonos más naturales y musgo menos saturado. Mantiene sus dimensiones y se genera durante la carga. Los modelos estáticos indicados agrupan piezas que comparten material y mantienen las superficies originales. Las colisiones primitivas y los mecanismos conservan su implementación.

Las llamadas de dibujo sumadas en las cuarenta vistas de San Juan pasan de 5.636 a 5.535, un 1,8 % menos. En Mesegal pasan de 4.358 a 3.859, un 11,5 % menos. Son sumas de escenas independientes, medidas con Chrome y SwiftShader. Estas cifras no equivalen a una mejora determinada de FPS en un teléfono físico.

La comprobación de paridad entre juego y editor pasó en 80 etapas y 806 objetos incluidos en su contrato. Pasaron 95 pruebas seleccionadas de niveles, colisiones y materiales, TypeScript y la compilación de producción. La compilación conserva el aviso conocido del tamaño del chunk de Rapier.

Los datos están en `reports/qa/world-2-summary.json`, `world-3-summary.json`, `world-two-three-tests.json` y `world-two-three-parity.json`.
