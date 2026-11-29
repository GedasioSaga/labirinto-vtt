// OS SONS DOS CONTROLES NOVOS DO PAINEL (29/11): o botão de apertar e o disjuntor, ao lado da
// alavanca de antes, gravados offline com o renderizador da caixa de música e medidos com a régua da
// casa (scripts/som/medidas.cjs). Grava um .wav de 48 kHz para ouvir: medir não é ouvir.
//   node_modules/.bin/esbuild docs/design/puzzles/interruptores/medir-controles.mts --bundle --platform=node --format=esm --outfile=tmp/medir-controles.mjs
//   node tmp/medir-controles.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RECEITAS_DOS_INTERRUPTORES } from '../../../../client/src/puzzles/interruptores/somDosInterruptores'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))

function momentaneoMax(total: Float32Array): number {
  const bloco = Math.round(0.4 * TAXA)
  let maximo = -Infinity
  for (let i = 0; i + bloco <= total.length; i += Math.round(0.1 * TAXA)) maximo = Math.max(maximo, medidas.lufsIntegrado([total.subarray(i, i + bloco)], TAXA))
  return Math.round(maximo * 100) / 100
}

// Cada controle sozinho: o botão e o disjuntor não podem sair de perto da alavanca que já estava aprovada.
const CONTROLES = ['alavanca', 'botao', 'disjuntor'] as const
const porControle = CONTROLES.map((controle) => {
  const vozes = RECEITAS_DOS_INTERRUPTORES[controle]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const m = medidas.medirTudo([sozinho], TAXA)
  return { controle, segundos: +duracaoDe(vozes).toFixed(3), momentaneoMax: momentaneoMax(sozinho), picoDbtp: m.picoVerdadeiroDbtp, cortes: m.cortes ?? m.cortesDigitais }
})

// A gravação: cada controle três vezes, com o lampião acendendo depois, e um respiro entre eles.
const ESPACO = 0.55
const total = new Float32Array(Math.ceil((CONTROLES.length * 3 * ESPACO + 1.4) * TAXA))
CONTROLES.forEach((controle, c) => {
  for (let vez = 0; vez < 3; vez++) {
    const em = 0.3 + (c * 3 + vez) * ESPACO
    somar(total, RECEITAS_DOS_INTERRUPTORES[controle], em)
    somar(total, RECEITAS_DOS_INTERRUPTORES[vez % 2 === 0 ? 'acende' : 'apaga'], em + 0.09)
  }
})
const arquivo = join(RAIZ, 'docs', 'design', 'puzzles', 'interruptores', 'som-dos-controles.wav')
writeFileSync(arquivo, wav(total))
const m = medidas.medirTudo([total], TAXA)
console.log(JSON.stringify({ arquivo, segundos: +(total.length / TAXA).toFixed(2), gravacao: { lufs: m.lufsIntegrado, momentaneoMax: momentaneoMax(total), picoDbtp: m.picoVerdadeiroDbtp }, porControle }))
console.log(envoltoria(total))
