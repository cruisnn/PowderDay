// Lets Node resolve the same `three` the browser gets from the import map.
import { register } from 'node:module';
const vendor = new URL('../vendor/three.module.min.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (name, context, next) => name === 'three' ? { url: ${JSON.stringify(vendor)}, format: 'module', shortCircuit: true } : next(name, context);`));
