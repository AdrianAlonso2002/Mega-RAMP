# Carabanchel

La revisión usa vistas generales de las cuarenta etapas, antes y después, con la misma cámara por etapa, calidad media y resolución 960 × 540. Las láminas actuales se conservan en `reports/ui-review/`, con nombres `M4-N1.png` a `M4-N4.png`. Las comparativas antiguas se retiraron durante la limpieza solicitada. Estas vistas permiten revisar el conjunto, aunque pueden dejar pasar detalles pequeños o defectos durante el movimiento.

Los acabados distinguen piedra, toldos de tela, carpintería, metal pintado, vidrio, neumáticos, velas y tapicería. La textura del granito mantiene su tamaño y reduce el contraste entre adoquines y las motas blancas y negras. Las piezas estáticas del mobiliario urbano y las fachadas se agrupan por material. Los mecanismos conservan su construcción.

Las vistas de Bus35 pasan de 851 a 267 llamadas de dibujo, Bus34 de 1.251 a 311 y Ninanos de 1.269 a 337. Estas mediciones usan Chrome con SwiftShader y corresponden a vistas concretas. La mejora de FPS depende del dispositivo, la cámara y el perfil seleccionado.

La comprobación de paridad entre juego y editor pasó en cuarenta etapas y 390 objetos incluidos en su contrato. Pasaron 96 pruebas seleccionadas de niveles, materiales y colisiones, TypeScript y la compilación. Se conserva el aviso conocido del tamaño del chunk de Rapier.

Los informes se encuentran en `reports/qa/world-4-before.json`, `world-4-after.json`, `world-four-tests.json` y `world-four-parity.json`.
