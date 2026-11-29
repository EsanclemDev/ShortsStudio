'use strict';
// Regression table built from real evaluator findings (texts as emitted by the visual reviewer in past productions).
const test=require('node:test'),assert=require('node:assert/strict');
const router=require('./visual-defect-router.cjs');
const table=[
 // camera: the subject is cropped by the frame
 ['camera','Corte anatómico inadecuado que secciona la parte superior de la cabeza del personaje de forma constante.'],
 ['camera','Corte superior severo que amputa la parte superior de la cabeza del personaje durante toda la secuencia.'],
 ['camera','Encuadre demasiado estático y repetitivo donde el personaje está recortado por la barbilla en la parte superior.'],
 ['camera','Plano demasiado cerrado que corta la parte superior de la cabeza del personaje en todos los fotogramas de la escena.'],
 // composition: dark/empty frames, occlusion, legibility — the word "encuadre" alone is not a camera problem
 ['composition','El primer fotograma de la escena está extremadamente oscuro, dificultando la visibilidad.'],
 ['composition','El primer fotograma de la escena (3.3s) está excesivamente oscuro, ocultando al personaje.'],
 ['composition','El último fotograma de la escena (14.13s) aparece completamente en negro o corrupto, rompiendo la continuidad visual.'],
 ['composition','El primer fotograma está vacío (blanco).'],
 ['composition','La transición de iluminación deja la primera toma de la escena muy oscura.'],
 ['composition','El encuadre muestra cuadros negros y elementos gráficos superpuestos de forma tosca que tapan la anatomía.'],
 ['composition','Modelo del cerebro sobredimensionado y ubicado de forma extraña sobre la cabeza del personaje.'],
 ['composition','Los elementos de cerebro superpuestos en la cara tapan los rasgos del personaje y resultan confusos visualmente.'],
 ['composition','El texto inferior está incompleto en los fotogramas iniciales.'],
 ['composition','El texto explicativo sigue fragmentándose palabra por palabra dificultando la lectura rápida.'],
 // motion: requested action/posture not performed or static actor
 ['motion','El personaje no está sentado ni cruza las piernas, y tampoco se toca el muslo con expresión de extrañeza como se solicita en el visualIntent.'],
 ['motion','El personaje aparece de pie con las piernas estiradas en lugar de estar sentado y cruzando las piernas como indica la intención visual.'],
 ['motion','Ausencia total de movimiento o cambio de postura en los fotogramas de la escena.'],
 ['motion','El personaje permanece casi estático durante toda la escena, con movimientos muy sutiles.'],
 ['motion','El personaje no muestra la acción de intentarse hacer cosquillas a sí mismo, solo está de pie con un brazo extendido.'],
 ['motion','Las piernas del personaje aparecen cubiertas por burbujas en lugar de mostrar claramente la extremidad estirándose relajada.'],
 ['motion','Encuadre excesivamente estático y repetitivo sin cambios significativos en la postura durante toda la escena.'],
 // anatomy: missing anatomical detail
 ['anatomy','No se muestra un primer plano del nervio rodeado por tejidos ni la transmisión de impulsos luminosos hacia el pie; aparecen barras abstractas con cuadros grises translúcidos.'],
 ['anatomy','El modelo anatómico muestra un brillo rojo genérico en los muslos pero falta claridad en la demostración anatómica de los cuádriceps.'],
 // scene: abstract staging without environment (static, but no actor), missing situations
 ['scene','Composición abstracta estática y recortes de elementos que no corresponden a un entorno 3D coherente.'],
 ['scene','No se muestra la segunda situación solicitada (otra persona haciendo cosquillas con reacción clara de risa).'],
 ['scene','Poca variación visual entre los fotogramas de la misma escena.'],
];
test('real evaluator findings are routed to the layer that can fix them',()=>{
 const wrong=table.filter(([kind,problem])=>router.classify({problem})!==kind).map(([kind,problem])=>`${kind} ← ${router.classify({problem})}: ${problem}`);
 assert.deepEqual(wrong,[]);
});
test('minor/major severities are not silently discarded by the router',()=>{
 const video={scenes:[{id:'s1',start:0,end:4,entities:[{id:'host',type:'character',props:{visualStyle:'cartoon3d'}}]}]};
 const review={scenes:[{id:'s1',score:70,issues:[{severity:'minor',problem:'El personaje permanece casi estático durante toda la escena.'}]}]};
 const route=router.select(video,review,[],[],[]);
 assert.ok(route);assert.equal(route.kind,'motion');assert.equal(route.target,'host');
 const major={scenes:[{id:'s1',score:70,issues:[{severity:'minor',problem:'Poca variación visual.'},{severity:'major',problem:'El primer fotograma está vacío (blanco).'}]}]};
 assert.equal(router.select(video,major,[],[],[]).kind,'composition');
});
