import {defineConfig,mergeConfig} from 'vite';
import base from '../../vite.config';
// QA never invalidates the user's running development server dependency cache.
export default mergeConfig(base,defineConfig({cacheDir:'node_modules/.vite-qa',server:{host:'127.0.0.1',port:5178,strictPort:true},optimizeDeps:{include:['three','@dimforge/rapier3d-compat','three/addons/geometries/DecalGeometry.js','three/addons/geometries/RoundedBoxGeometry.js','three/addons/utils/BufferGeometryUtils.js']}}));
