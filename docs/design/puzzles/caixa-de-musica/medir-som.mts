// O SOM DA CAIXA DE MÚSICA, gravado offline e medido com a régua da casa (scripts/som/medidas.cjs).
// Renderiza as mesmas receitas que a tela toca (client/src/puzzles/caixaDeMusica/musica.ts), com o
// mesmo envelope do sintetizador (./renderizar.mts), e grava um .wav de 48 kHz: o pino entrando, o pino
// saindo, a volta da melodia e o trinco da gaveta. Medir não é ouvir: o .wav vai junto para ouvir.
// A régua dos outros puzzles, para comparar: ./medir-outros.mts.
//
// Uso (da raiz do repo):
//   node --experimental-strip-types docs/design/puzzles/caixa-de-musica/medir-som.mts [melodia]
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FABRICA_DA_CAIXA_DE_MUSICA, RECEITA_DO_TRINCO, SEGUNDOS_POR_PASSO, receitaDaVolta, receitaDoPino, type MelodiaDeFabrica } from '../../../../client/src/puzzles/caixaDeMusica/musica.ts'
import { TAXA, envoltoria, somar, wav } from './renderizar.mts'

const AQUI = dirname(fileURLToPath(import.meta.url))
const RAIZ = join(AQUI, '..', '..', '..', '..')
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))

const qual = (process.argv[2] ?? 'farol') as MelodiaDeFabrica
const melodia = FABRICA_DA_CAIXA_DE_MUSICA[qual]
if (melodia === undefined) throw new Error(`melodia desconhecida: ${qual}`)
const porPasso = melodia.melodia.map((nota) => (nota < 0 ? [] : [nota]))
const VOLTA_EM = 1
const duracaoDaVolta = melodia.passos * SEGUNDOS_POR_PASSO + 1.4
const TRINCO_EM = VOLTA_EM + duracaoDaVolta + 0.2
const total = new Float32Array(Math.ceil((TRINCO_EM + 0.6) * TAXA))
somar(total, receitaDoPino(true), 0)
somar(total, receitaDoPino(false), 0.4)
somar(total, receitaDaVolta(porPasso, melodia.escala), VOLTA_EM)
somar(total, RECEITA_DO_TRINCO, TRINCO_EM)

const arquivo = join(AQUI, `som-da-caixa-${qual}.wav`)
writeFileSync(arquivo, wav(total))
const m = medidas.medirTudo([total], TAXA)
const motivos = medidas.julgar(m, null)
console.log(JSON.stringify({ arquivo, melodia: melodia.nome, segundos: +(total.length / TAXA).toFixed(2), medidas: m, motivos }, null, 1))
// A envoltória: o pico de cada 0,1 s, na linha do tempo do som (a mesma da volta: um passo = 0,3 s).
console.log(envoltoria(total))
