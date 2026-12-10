import {readdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {join,basename} from 'node:path';

const approved=JSON.parse(readFileSync('art/character-skins/current-art.json','utf8'));
const approvedSources=new Set(Object.values(approved).flatMap(set=>Object.values(set.frames).map(frame=>frame.source)));
const overrides=new Set(JSON.parse(readFileSync('art/character-skins/generation-v3.json','utf8')).assets.map(asset=>asset.key));
const groups={
  tests:{title:'Pruebas y recuperación',items:[]},
  tooling:{title:'Fuentes que leen herramientas explícitas',items:[]},
  archive:{title:'Referencias e imágenes históricas sin consumidor activo',items:[]},
};
const images=[];
function walk(folder){for(const entry of readdirSync(folder,{withFileTypes:true})){
  const file=join(folder,entry.name).replaceAll('\\','/');
  if(entry.isDirectory())walk(file);
  else if(/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file))images.push(file);
}}
walk('art');
for(const file of images.sort()){
  let group,usage,consumer;
  const key=basename(file,'.png');
  if(file.startsWith('art/character-outlines/originals/')){
    group='tests';usage='Personajes: menú, juego y minijuegos (respaldo, no carga directa)';consumer='tests/character-outline-assets.test.js; scripts/normalize-character-outlines.mjs';
  }else if(approvedSources.has(file)){
    group='tests';usage='Adri SSJ vigente: menú, juego y minijuegos (fuente verificada)';consumer='tests/character-skin-assets.test.js; art/character-skins/current-art.json';
  }else if(file==='art/source/media/assets/Gameicon.png'){
    group='tooling';usage='Iconos de pestaña e instalación';consumer='scripts/generate-app-icons.mjs';
  }else if(file.startsWith('art/source/media/assets/toys/')&&!file.includes('/references/')){
    group='tooling';usage='Juego/editor: cajas de figuras M4-N4-E3';consumer='scripts/prepare-funko-art.mjs';
  }else if(/art\/character-skins\/scary-(reference|step)-v4\.png$/.test(file)){
    group='tooling';usage='Estados scary de personajes: menú, juego y minijuegos';consumer='scripts/package-scary-skins.cjs (omite revisiones aprobadas)';
  }else if((file.includes('/sheets-v3/')&&overrides.has(key))||
    (file.includes('/sheets-v2/')&&!overrides.has(key)&&!approved[key])){
    group='tooling';usage='Personajes: menú, juego y minijuegos';consumer='scripts/package-character-skins.cjs';
  }else{
    group='archive';consumer='Ninguno en el flujo actual; conservar como referencia de autoría';
    if(file.includes('/maps/'))usage='Mapas/fondos antiguos: no se sincronizan con public';
    else if(file.includes('/toys/references/'))usage='Fotos de referencia para las cajas de figuras';
    else if(file.includes('/signs/'))usage='Referencia de autoría del cartel de Popeye';
    else if(file.includes('/sheets'))usage='Hoja de personajes sustituida por otra revisión';
    else usage='Fuente histórica de personajes; public contiene la versión publicada';
  }
  groups[group].items.push({file,bytes:statSync(file).size,usage,consumer});
}
const count=images.length;
const lines=[
  '# Inventario de imágenes de art',
  '',
  'Inventario completo reproducible con `node scripts/qa/audit-art.mjs`. Ninguna imagen de `art/` se descarga directamente en el menú, el juego o el Editor 3D. Las versiones publicadas están en `public/`; las fuentes no se restauran automáticamente al arrancar o compilar.',
  '',
  `Se han clasificado las **${count} imágenes** restantes. La separación siguiente es por uso; las rutas de fuentes y contratos se conservan para no romper herramientas ni pruebas.`,
  '',
  '| Uso directo durante la ejecución | Imágenes de art | Ubicación publicada |',
  '|---|---:|---|',
  '| Menús y selección de personajes | 0 | public/assets/characters, public/assets/maps, public/assets/minigames |',
  '| Juego, editor y minijuegos | 0 | public/assets/characters, public/assets/maps, public/assets/toys, public/assets/signs |',
  '| Iconos de la aplicación | 0 | public (iconos generados por generate-app-icons) |',
  '',
  'Las categorías de debajo indican qué herramientas/pruebas leen cada archivo, y para qué se creó. «Histórica» no implica que la imagen sustituya a la actual ni que se necesite para jugar.',
  '',
];
for(const {title,items} of Object.values(groups)){
  if(items.length===0)continue;
  lines.push(`## ${title} (${items.length})`,'','| Imagen | Finalidad | Consumidor |','|---|---|---|');
  for(const item of items)lines.push(`| [${item.file.slice(4)}](${item.file.slice(4)}) | ${item.usage} | ${item.consumer} |`);
  lines.push('');
}
lines.push('## Limpieza de archivos históricos','','Se han retirado los seis montajes de previsualización, las 135 imágenes históricas sin consumidor activo, el MP3 antiguo del menú y la referencia de texto del cartel de Popeye. Las imágenes y el audio publicados en `public/` se conservan. El detalle de esta limpieza está en `reports/qa/resource-cleanup.json`.','','Las futuras previsualizaciones de empaquetado se generan en `reports/ui-review/character-packaging/`, fuera de las fuentes, y están excluidas de Git.');
writeFileSync('art/USOS.md',lines.join('\n')+'\n');
console.log(JSON.stringify({images:count,groups:Object.fromEntries(Object.entries(groups).map(([key,{items}])=>[key,{count:items.length,bytes:items.reduce((sum,item)=>sum+item.bytes,0)}]))},null,2));
