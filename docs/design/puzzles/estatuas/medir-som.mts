// OS SONS DA GALERIA DAS ESTÁTUAS (29/11, 2ª leva): o arrasto da pedra, o assentar na marca, o
// emperrar e a porta, gravados offline com o renderizador da caixa de música e medidos com a régua
// da casa (scripts/som/medidas.cjs). Grava um .wav de 48 kHz para ouvir: medir não é ouvir.
//   node_modules/.bin/esbuild docs/design/puzzles/estatuas/medir-som.mts --bundle --platform=node --format=esm --outfile=tmp/medir-estatuas.mjs
//   node tmp/medir-estatuas.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RECEITAS_DAS_ESTATUAS } from '../../../../client/src/puzzles/estatuas/somDasEstatuas'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))

function momentaneoMax(total: Float32Array): number {
  const bloco = Math.round(0.4 * TAXA)
  let maximo = -Infinity
  for (let i = 0; i + bloco <= total.length; i += Math.round(0.1 * TAXA)) maximo = Math.max(maximo, medidas.lufsIntegrado([total.subarray(i, i + bloco)], TAXA))
  return Math.round(maximo * 100) / 100
}

const SONS = ['arrasta', 'marca', 'travou', 'abriu'] as const
const porSom = SONS.map((som) => {
  const vozes = RECEITAS_DAS_ESTATUAS[som]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const m = medidas.medirTudo([sozinho], TAXA)
  return { som, segundos: +duracaoDe(vozes).toFixed(3), momentaneoMax: momentaneoMax(sozinho), picoDbtp: m.picoVerdadeiroDbtp, cortes: m.cortes ?? m.cortesDigitais }
})

// A gravação, como numa partida: três empurrões (o terceiro assenta na marca), uma estátua que emperra, mais dois e a porta.
const roteiro: [typeof SONS[number], number][] = [['arrasta', 0.3], ['arrasta', 1.0], ['arrasta', 1.7], ['marca', 1.94], ['travou', 2.6], ['arrasta', 3.2], ['arrasta', 3.9], ['marca', 4.14], ['abriu', 4.5]]
const total = new Float32Array(Math.ceil(7.2 * TAXA))
for (const [som, em] of roteiro) somar(total, RECEITAS_DAS_ESTATUAS[som], em)
const arquivo = join(RAIZ, 'docs', 'design', 'puzzles', 'estatuas', 'som-da-galeria.wav')
writeFileSync(arquivo, wav(total))
const m = medidas.medirTudo([total], TAXA)
// Os cliques soltos (o estalo que não é ataque de som) vêm da régua: só a conta.
console.log(JSON.stringify({ arquivo, segundos: +(total.length / TAXA).toFixed(2), gravacao: { lufs: m.lufsIntegrado, momentaneoMax: momentaneoMax(total), picoDbtp: m.picoVerdadeiroDbtp, cortes: m.cortes, cliques: m.cliques.length }, porSom }))
console.log(envoltoria(total))
