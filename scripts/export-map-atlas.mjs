import {build} from 'esbuild'
import * as T from 'three'
import {buildWingSource} from './build-atlas-source.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
const result=await build({stdin:{contents:`export {maps,MAP_REVISION} from './src/world/mapPlan';export {buildMap} from './src/world/buildMap';export {compileMap} from './src/world/compileMap';`,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',packages:'external'})
await mkdir('art/map-atlas',{recursive:true})
await writeFile('art/map-atlas/authoring.mjs',result.outputFiles[0].text)
const {maps,buildMap,MAP_REVISION}=await import('../art/map-atlas/authoring.mjs?'+Date.now())
for(const id of ['roam','hall','arcade','shaft']){
 const plan=maps[id]
 const {source,triangles}=buildWingSource(plan,buildMap,MAP_REVISION,id)
 await mkdir('art/map-atlas/'+id,{recursive:true});await writeFile('art/map-atlas/'+id+'/source.json',JSON.stringify(source))
 console.log(JSON.stringify({id,rooms:plan.rooms.length,ports:plan.ports.length,pools:plan.pools.length,triangles,fingerprint:source.fingerprint}))
}
