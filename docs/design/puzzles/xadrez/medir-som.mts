// OS SONS DA MESA DO ESTRATEGISTA (29/11, 4ª leva): o lance, a resposta das pretas, a captura, o
// xeque, a recusa e o mate, gravados offline com o renderizador da caixa de música e medidos com a
// régua da casa (scripts/som/medidas.cjs). Grava um .wav de 48 kHz para ouvir: medir não é ouvir.
//   node_modules/.bin/esbuild docs/design/puzzles/xadrez/medir-som.mts --bundle --platform=node --format=esm --outfile=tmp/medir-xadrez.mjs
//   node tmp/medir-xadrez.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RECEITAS_DO_XADREZ } from '../../../../client/src/puzzles/xadrez/somDoXadrez'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))

function momentaneoMax(total: Float32Array): number {
  const bloco = Math.round(0.4 * TAXA)
  let maximo = -Infinity
  for (let i = 0; i + bloco <= total.length; i += Math.round(0.1 * TAXA)) maximo = Math.max(maximo, medidas.lufsIntegrado([total.subarray(i, i + bloco)], TAXA))
  return Math.round(maximo * 100) / 100
}

const SONS = ['lance', 'resposta', 'captura', 'xeque', 'recusa', 'mate'] as const
const porSom = SONS.map((som) => {
  const vozes = RECEITAS_DO_XADREZ[som]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const m = medidas.medirTudo([sozinho], TAXA)
  return { som, segundos: +duracaoDe(vozes).toFixed(3), momentaneoMax: momentaneoMax(sozinho), picoDbtp: m.picoVerdadeiroDbtp, cortes: m.cortes ?? m.cortesDigitais }
})

// A gravação, como numa partida de mate em 2: um lance recusado, o lance-chave e a resposta (0,68 s depois:
// 260 ms de andar e 420 de pausa), o lance que captura com xeque e o mate.
const roteiro: [typeof SONS[number], number][] = [['recusa', 0.3], ['lance', 1.0], ['resposta', 1.68], ['captura', 2.6], ['xeque', 2.76], ['mate', 2.95]]
const total = new Float32Array(Math.ceil(5.2 * TAXA))
for (const [som, em] of roteiro) somar(total, RECEITAS_DO_XADREZ[som], em)
const arquivo = join(RAIZ, 'docs', 'design', 'puzzles', 'xadrez', 'som-da-mesa.wav')
writeFileSync(arquivo, wav(total))
const m = medidas.medirTudo([total], TAXA)
console.log(JSON.stringify({ arquivo, segundos: +(total.length / TAXA).toFixed(2), gravacao: { lufs: m.lufsIntegrado, momentaneoMax: momentaneoMax(total), picoDbtp: m.picoVerdadeiroDbtp, cortes: m.cortes ?? m.cortesDigitais, cliques: m.cliques }, porSom }))
console.log(envoltoria(total))
