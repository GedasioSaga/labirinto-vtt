// O SOM DO PIANO, gravado offline e medido com a régua da casa (scripts/som/medidas.cjs), com o mesmo
// renderizador da caixa de música (../caixa-de-musica/renderizar.mts): as 13 teclas uma a uma, a
// Canção de ninar tocada nas teclas e o trinco do mecanismo. Grava um .wav de 48 kHz para ouvir:
// medir não é ouvir. O piano usa a voz da lâmina da caixa, então junta com o esbuild:
//   node_modules/.bin/esbuild docs/design/puzzles/piano/medir-som.mts --bundle --platform=node --format=esm --outfile=tmp/medir-piano.mjs
//   node tmp/medir-piano.mjs
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { RECEITA_DO_TRINCO } from '../../../../client/src/puzzles/caixaDeMusica/musica'
import { MELODIA_PADRAO_DO_PIANO, SEGUNDOS_POR_NOTA, TECLAS, receitaDaMelodiaDoPiano, vozesDaTecla } from '../../../../client/src/puzzles/piano/piano'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))

function momentaneoMax(total: Float32Array): number {
  const bloco = Math.round(0.4 * TAXA)
  let maximo = -Infinity
  for (let i = 0; i + bloco <= total.length; i += Math.round(0.1 * TAXA)) maximo = Math.max(maximo, medidas.lufsIntegrado([total.subarray(i, i + bloco)], TAXA))
  return Math.round(maximo * 100) / 100
}

// Cada tecla sozinha: a mais grave e a mais aguda não podem sair de perto das outras.
const porTecla = TECLAS.map((tecla) => {
  const vozes = vozesDaTecla(tecla.hz, 0.5)
  const sozinha = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.5) * TAXA))
  somar(sozinha, vozes, 0)
  return `${tecla.falado} ${momentaneoMax(sozinha)}`
})

// A gravação: a escala subindo, um respiro, a melodia e o trinco.
const ESCALA_EM = 0.3
const escala = TECLAS.flatMap((tecla, i) => vozesDaTecla(tecla.hz, ESCALA_EM + i * 0.22))
const MELODIA_EM = ESCALA_EM + TECLAS.length * 0.22 + 1.6
const melodia = receitaDaMelodiaDoPiano(MELODIA_PADRAO_DO_PIANO)
const TRINCO_EM = MELODIA_EM + MELODIA_PADRAO_DO_PIANO.length * SEGUNDOS_POR_NOTA + 0.4
const total = new Float32Array(Math.ceil((TRINCO_EM + 1.2) * TAXA))
somar(total, escala, 0)
somar(total, melodia, MELODIA_EM)
somar(total, RECEITA_DO_TRINCO, TRINCO_EM)
const arquivo = join(RAIZ, 'docs', 'design', 'puzzles', 'piano', 'som-do-piano.wav')
writeFileSync(arquivo, wav(total))

const soMelodia = new Float32Array(Math.ceil((duracaoDe(melodia) + 1) * TAXA))
somar(soMelodia, melodia, 0.5)
const m = medidas.medirTudo([total], TAXA)
const mm = medidas.medirTudo([soMelodia], TAXA)
console.log(JSON.stringify({ arquivo, segundos: +(total.length / TAXA).toFixed(2), gravacao: { lufs: m.lufsIntegrado, momentaneoMax: momentaneoMax(total), picoDbtp: m.picoVerdadeiroDbtp, cortes: m.cortes, cliques: m.cliques ?? m.saltos ?? null }, melodia: { lufs: mm.lufsIntegrado, momentaneoMax: momentaneoMax(soMelodia), picoDbtp: mm.picoVerdadeiroDbtp }, motivos: medidas.julgar(m, null) }, null, 1))
console.log(`momentâneo máx de cada tecla: ${porTecla.join(' | ')}`)
console.log(envoltoria(total))
