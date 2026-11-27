/** Freshness guard for the plan-as-truth chain: rebuilds the wing sources from
 * the current mapPlan.ts/buildMap.ts and compares fingerprints against the
 * exported art/map-atlas/{id}/source.json (and the published manifests).
 * Catches "edited the plan but never re-ran export-map-atlas" — the case the
 * .blend fingerprint check cannot see. Wired into pack-map-atlas.mjs; also
 * runnable directly: `node scripts/check-plan-fresh.mjs`. */
import {build} from 'esbuild'
import {writeFile,unlink,readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {buildWingSource} from './build-atlas-source.mjs'

const WINGS=['roam','hall','arcade','shaft']

export async function checkPlanFresh(){
 const result=await build({stdin:{contents:`export {maps,MAP_REVISION} from './src/world/mapPlan';export {buildMap} from './src/world/buildMap';`,resolveDir:process.cwd(),loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',packages:'external'})
 await writeFile('art/map-atlas/authoring-fresh-check.mjs',result.outputFiles[0].text)
 try{
  // Relative specifier + cache-bust query, same import trick as export-map-atlas.mjs.
  const {maps,buildMap,MAP_REVISION}=await import('../art/map-atlas/authoring-fresh-check.mjs?'+Date.now())
  const problems=[]
  for(const id of WINGS){
   const {source}=buildWingSource(maps[id],buildMap,MAP_REVISION,id)
   let stored
   try{stored=JSON.parse(await readFile(new URL(`../art/map-atlas/${id}/source.json`,import.meta.url),'utf8'))}
   catch{problems.push(`${id}: art/map-atlas/${id}/source.json missing — run export-map-atlas.mjs`);continue}
   if(stored.revision!==source.revision)problems.push(`${id}: revision drifted — plan is ${source.revision}, source.json is ${stored.revision}`)
   if(stored.fingerprint!==source.fingerprint)problems.push(`${id}: geometry fingerprint drifted — run export-map-atlas.mjs, re-bake in Blender, then pack`)
   try{
    const manifest=JSON.parse(await readFile(new URL(`../public/assets/map-atlas/${id}/manifest.json`,import.meta.url),'utf8'))
    if(manifest.sourceFingerprint&&manifest.sourceFingerprint!==stored.fingerprint)problems.push(`${id}: published manifest lags source.json — re-bake + re-export the GLB before shipping`)
   }catch{}
  }
  if(problems.length){
   console.error('[plan-fresh] STALE — the exported atlas no longer matches mapPlan.ts:')
   for(const p of problems)console.error('  - '+p)
   return {ok:false,problems}
  }
  console.log('[plan-fresh] all four wings match mapPlan.ts ('+MAP_REVISION+')')
  return {ok:true,problems}
 }finally{
  await unlink('art/map-atlas/authoring-fresh-check.mjs').catch(()=>{})
 }
}

const invokedDirectly=process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href
if(invokedDirectly){
 checkPlanFresh().then(r=>process.exit(r.ok?0:1),e=>{console.error(e);process.exit(1)})
}
