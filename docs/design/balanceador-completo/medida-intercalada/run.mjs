// A medida intercalada (ver build.mjs). Uso: node run.mjs <lutas> <mapa: 0 sem | 1 com | 2 os dois> <commit> [<commit>...]
// Luta a luta: a semente i em todos os motores, a ordem girando a cada semente (e invertida nas ímpares), depois de 3 lutas de
// aquecimento (o JIT). Imprime, por motor e mapa: segundos por 100 lutas, rodadas, ms por rodada e o hash das lutas (sha256 do
// resumo de cada uma; hash igual = as mesmas lutas). EXTRA=<arquivo.json> dá opções a mais por motor: { "<commit>": { ... } }.
// Prioridade alta e a CPU de fora: alta.ps1.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const SAIDA = process.env.MEDIDA_DIR ?? join(tmpdir(), 'medida-intercalada')
const [lutasTxt, mapaTxt, ...commits] = process.argv.slice(2)
const lutas = Number(lutasTxt)
const mapas = mapaTxt === '2' ? [false, true] : [mapaTxt === '1']
const extra = process.env.EXTRA ? JSON.parse(readFileSync(process.env.EXTRA, 'utf8')) : {}
const motores = []
for (const commit of commits) {
  const { luta } = await import(pathToFileURL(join(SAIDA, 'bundles', `${commit}.mjs`)).href)
  for (const mapa of mapas) motores.push({ commit, mapa, luta, opcoes: extra[commit] ?? {}, ms: 0, rodadas: 0, hash: createHash('sha256') })
}
for (let i = 0; i < 3; i += 1) for (const m of motores) m.luta(100 + i, m.mapa, m.opcoes)
for (let i = 0; i < lutas; i += 1) {
  const k = i % motores.length
  const ordem = [...motores.slice(k), ...motores.slice(0, k)]
  if (i % 2 === 1) ordem.reverse()
  for (const m of ordem) {
    const inicio = performance.now()
    const r = m.luta(1 + i, m.mapa, m.opcoes)
    m.ms += performance.now() - inicio
    m.rodadas += r.rodada
    m.hash.update(r.texto)
  }
}
for (const m of motores) {
  const s = (m.ms * 100 / lutas / 1000).toFixed(1)
  console.log(`${m.commit} ${m.mapa ? 'com' : 'sem'} o mapa: ${s} s por 100 lutas, ${m.rodadas} rodadas, ${(m.ms / m.rodadas).toFixed(1)} ms por rodada, hash ${m.hash.digest('hex').slice(0, 16)}`)
}
