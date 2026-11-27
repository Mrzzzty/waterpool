import {roamPlan} from '../src/world/mapPlan'
import {compileMap} from '../src/world/compileMap'
import {buildSolidSurface} from '../src/scene/solidSurface'

const compiled = compileMap(roamPlan)
// The eight decorative solids added this round (coping ring + dwarf walls).
const isDeco = (v: {bottom: number; top: number}) => v.bottom === 0.19 || v.top === 0.44
const withDeco = compiled.volumes
const withoutDeco = compiled.volumes.filter(v => !isDeco(v))
console.log('volumes:', withDeco.length, 'deco:', withDeco.length - withoutDeco.length)

// Main-hall wall planes (hall interior x -20..20, z -14..14, y -4.3..18.24)
const planes = [
  {name: 'west wall x=-20 (normal +x)', axis: 0, pos: -20.0, sign: 1},
  {name: 'east wall x=20 (normal -x)', axis: 0, pos: 20.0, sign: -1},
  {name: 'north wall z=-14 (normal +z)', axis: 2, pos: -14.0, sign: 1},
  {name: 'south wall z=14 (normal -z)', axis: 2, pos: 14.0, sign: -1},
  {name: 'east pool wall x=16 (normal -x)', axis: 0, pos: 16.0, sign: -1},
  {name: 'pool floor y=-2.2 (normal +y)', axis: 1, pos: -2.2, sign: 1},
  {name: 'main ceiling y=18 (normal -y)', axis: 1, pos: 18.0, sign: -1},
]

function scan(volumes: typeof compiled.volumes, label: string) {
  console.log('---', label, '---')
  const surface = buildSolidSurface(volumes, [], () => 0)
  const found = new Map<string, {n: number; u: number[]; v: number[]}>()
  for (const [, batch] of surface.batches) {
    const pos = batch.positions, nor = batch.normals
    for (let i = 0; i < pos.length; i += 3) {
      for (const p of planes) {
        if (Math.abs(pos[i + p.axis] - p.pos) < 0.002 && Math.abs(nor[i + p.axis] - p.sign) < 0.5) {
          const u = (p.axis + 1) % 3, v = (p.axis + 2) % 3
          const e = found.get(p.name) ?? {n: 0, u: [9e9, -9e9], v: [9e9, -9e9]}
          e.n += 6
          e.u[0] = Math.min(e.u[0], pos[i + u]); e.u[1] = Math.max(e.u[1], pos[i + u])
          e.v[0] = Math.min(e.v[0], pos[i + v]); e.v[1] = Math.max(e.v[1], pos[i + v])
          found.set(p.name, e)
        }
      }
    }
  }
  for (const p of planes) {
    const e = found.get(p.name)
    if (e) console.log(`  EXISTS ${p.name}: quads=${e.n / 6}, u ${e.u[0].toFixed(2)}..${e.u[1].toFixed(2)}, v ${e.v[0].toFixed(2)}..${e.v[1].toFixed(2)}`)
    else console.log(`  MISSING ${p.name}`)
  }
}

scan(withDeco, 'WITH deco (current)')
scan(withoutDeco, 'WITHOUT deco (before refactor)')
process.exit(0)
