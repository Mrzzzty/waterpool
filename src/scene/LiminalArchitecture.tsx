import {useMemo,useEffect} from 'react'
import {useFrame,useLoader,useThree} from '@react-three/fiber'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {roamPlan} from '../world/mapPlan'
import {buildMap,makeWellCaps,updateWellCaps} from '../world/buildMap'
import {prepareAtlas} from '../world/AtlasMaterial'
import {atlasURLs} from '../world/atlasAssets'
import {prepareSurfaceLibrary,libraryURLs,libraryHQURLs} from './surfaceLibrary'
import type {FixtureMaterials} from './fixtureMaterials'
import type {DayCycle} from './daylightCycle'
import type {Quality} from './PoolWater'
import {worldUniforms} from './materials'
import {levelOfZone,zoneOfBasin} from './waterState'
import {rippleUniforms} from './poolWaves'
import {opticsControls} from '../story/optics/ceramic'

export function buildArchitecture(tile:T.Material,_column:T.Material,_glass:T.Material,props:FixtureMaterials,_baked?:unknown){
 const built=buildMap(roamPlan,tile,props.steel)
 return {...built,detailMaterials:[...props.materials],detailTextures:[...props.textures]}
}
export default function LiminalArchitecture({cycle,quality}:{cycle:DayCycle;quality:Quality}){
 const source=useLoader(GLTFLoader,atlasURLs[0],l=>l.setMeshoptDecoder(MeshoptDecoder))
 const maps=useLoader(T.TextureLoader,quality==='high'?libraryHQURLs:libraryURLs)
 const {gl}=useThree()
 // Diagnostic switch: ?gi=off isolates direct lighting from the baked vertex GI.
 const giScale=location.search.includes('gi=off')?0:1
 // Baked GI weight. 0.10 was the moody historical value; the poolcore look
 // (Jared Pike references) reads high-key, so the bake now carries ~4x more
 // of the ambient. Override with ?giWeight= to rebalance without a rebuild.
 const giWeight=Number(new URLSearchParams(location.search).get('giWeight')||0.25)
 const data=useMemo(()=>{
  const library=prepareSurfaceLibrary(maps,gl.capabilities.getMaxAnisotropy(),quality==='high')
  const gain={value:giScale*Math.PI*giWeight*cycle.indirectScale},sun={value:new T.Vector3(-.55,.55,.63).normalize()}
  // The scene-wide ripple uniforms keep the analytic caustics coupled to the
  // same wake field that drives the water surface (WaterInteraction publishes them).
  const controls={...opticsControls(),...rippleUniforms}
  // Per-pool live levels so wet bands follow the real water surface (zone
  // merges + valve drains), not the authored constant baked into the plan.
  const poolLevels=roamPlan.pools.map(p=>({value:levelOfZone(zoneOfBasin(p.id))??p.level}))
  const root=prepareAtlas(source.scene,roamPlan,library,{time:worldUniforms.uTime,sun,gain,controls,poolLevels})
  root.add(makeWellCaps(roamPlan))
  return {root,library,gain,poolLevels}
 },[source,maps,gl,cycle,quality])
 useFrame(()=>{
   const g=giScale*Math.PI*giWeight*cycle.indirectScale;data.gain.value=g
   data.poolLevels.forEach((u,i)=>{u.value=levelOfZone(zoneOfBasin(roamPlan.pools[i].id))??roamPlan.pools[i].level})
   updateWellCaps(data.root,cycle.indirectTint,cycle.indirectScale)
 },-3.4)
 useEffect(()=>{for(const u of quality==='high'?libraryURLs:libraryHQURLs)useLoader.clear(T.TextureLoader,u)},[quality])
 useEffect(()=>{gl.shadowMap.needsUpdate=true;return()=>{
  const materials=new Set<T.Material>()
  data.root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m))}})
  materials.forEach(m=>m.dispose());data.library.dispose()
 }},[data,gl])
 return <primitive object={data.root} dispose={null}/>
}
