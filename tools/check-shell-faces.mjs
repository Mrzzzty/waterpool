// Diagnostic: rebuild the roam shell and verify the pool wall/floor faces
// still exist after the coping/dwarf-wall solids were added to plan.solids.
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
const bundle = await build({
  stdin: {contents: `export {maps,buildMap} from './src/world/mapPlan';export {compileMap} from './src/world/compileMap';export {buildSolidSurface} from '../waterpool-src-solidSurface';`, resolveDir: process.cwd(), loader: 'ts'},
  bundle: true, write: false, platform: 'node', format: 'esm', packages: 'external',
})
writeFileSync('art/shell-check-bundle.mjs', bundle.outputFiles[0].text.replace("'../waterpool-src-solidSurface'", "'./src-solidSurface-reexport'"))
console.log('bundled')
process.exit(0)
