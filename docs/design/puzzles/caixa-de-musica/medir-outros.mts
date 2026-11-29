// A RÉGUA DOS OUTROS PUZZLES COM SOM (29/11): renderiza offline o som do fim (o acorde de quando o
// puzzle cede) e o gesto mais comum de cada mecânica, com as receitas da tela e o mesmo envelope do
// sintetizador, e mede cada um com a régua da casa (scripts/som/medidas.cjs). Serve para a caixa de
// música e o piano tocarem perto dos outros, e não abaixo deles.
//
// Os módulos de som importam a loja do som (zustand), então o Node não os lê sozinho: o esbuild junta.
// Uso (da raiz do repo):
//   node_modules/.bin/esbuild docs/design/puzzles/caixa-de-musica/medir-outros.mts --bundle --platform=node --format=esm --outfile=tmp/medir-outros.mjs
//   node tmp/medir-outros.mjs
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { Voz } from '../../../../client/src/lib/sons/receitas'
import { RECEITAS_DO_RELEVO } from '../../../../client/src/puzzles/relevo/somDoRelevo'
import { RECEITAS_DAS_GIRATORIAS } from '../../../../client/src/puzzles/giratorias/somDasGiratorias'
import { RECEITAS_DOS_INTERRUPTORES } from '../../../../client/src/puzzles/interruptores/somDosInterruptores'
import { RECEITAS_DA_MISTURA } from '../../../../client/src/puzzles/mistura/somDaMistura'
import { receitaDasCamadas } from '../../../../client/src/puzzles/camadas/somDasCamadas'
import { RECEITAS_DAS_DESLIZANTES } from '../../../../client/src/puzzles/deslizantes/somDasDeslizantes'
import { RECEITAS_DA_SOMBRA } from '../../../../client/src/puzzles/sombra/somDaSombra'
import { RECEITAS_DOS_ESPELHOS } from '../../../../client/src/puzzles/espelhos/somDosEspelhos'
import { RECEITAS_DOS_FIOS } from '../../../../client/src/puzzles/fios/somDosFios'
import { FABRICA_DA_CAIXA_DE_MUSICA, RECEITA_DO_TRINCO, SEGUNDOS_POR_PASSO, receitaDaVolta, receitaDoPino, vozesDaLamina } from '../../../../client/src/puzzles/caixaDeMusica/musica'
import { TAXA, duracaoDe, somar } from './renderizar.mts'

const medidas = createRequire(import.meta.url)(join(process.cwd(), 'scripts', 'som', 'medidas.cjs'))

/** Cada som com meio segundo de silêncio antes e depois (a régua precisa de blocos de 400 ms). */
function medir(vozes: readonly Voz[]): { lufs: number; momentaneo: number; pico: number; cortes: number } {
  const total = new Float32Array(Math.ceil((duracaoDe(vozes) + 1) * TAXA))
  somar(total, vozes, 0.5)
  const m = medidas.medirTudo([total], TAXA)
  // O volume momentâneo máximo (blocos de 400 ms, de 100 em 100 ms): a régua justa entre um acorde curto e uma melodia longa.
  const bloco = Math.round(0.4 * TAXA)
  let momentaneo = -Infinity
  for (let i = 0; i + bloco <= total.length; i += Math.round(0.1 * TAXA)) momentaneo = Math.max(momentaneo, medidas.lufsIntegrado([total.subarray(i, i + bloco)], TAXA))
  return { lufs: m.lufsIntegrado, momentaneo: Math.round(momentaneo * 100) / 100, pico: m.picoVerdadeiroDbtp, cortes: m.cortes }
}

const fins: [string, readonly Voz[]][] = [
  ['relevo: completo', RECEITAS_DO_RELEVO.completo],
  ['giratórias: alinhou', RECEITAS_DAS_GIRATORIAS.alinhou],
  ['interruptores: acerto', RECEITAS_DOS_INTERRUPTORES.acerto],
  ['mistura: acerto', RECEITAS_DA_MISTURA.acerto],
  ['camadas: acerto', receitaDasCamadas('acerto', 'vidro')],
  ['deslizantes: acerto', RECEITAS_DAS_DESLIZANTES.madeira.acerto],
  ['sombra: acerto', RECEITAS_DA_SOMBRA.madeira.acerto],
  ['espelhos: acerto', RECEITAS_DOS_ESPELHOS.bronze.acerto],
  ['fios: acerto', RECEITAS_DOS_FIOS.latao.acerto],
]
const ninar = FABRICA_DA_CAIXA_DE_MUSICA.ninar
const voltaDaNinar = [
  ...receitaDaVolta(ninar.melodia.map((nota) => (nota < 0 ? [] : [nota])), ninar.escala),
  ...RECEITA_DO_TRINCO.map((voz) => ({ ...voz, inicio: voz.inicio + ninar.passos * SEGUNDOS_POR_PASSO + 0.2 })),
]
const daCaixa: [string, readonly Voz[]][] = [
  ['caixa: volta + trinco', voltaDaNinar],
  ['caixa: uma lâmina (Lá)', vozesDaLamina(880, 0)],
  ['caixa: pino entra', receitaDoPino(true)],
]
const gestos: [string, readonly Voz[]][] = [
  ['relevo: encaixe', RECEITAS_DO_RELEVO.encaixe],
  ['giratórias: giro', RECEITAS_DAS_GIRATORIAS.giro],
  ['interruptores: alavanca', RECEITAS_DOS_INTERRUPTORES.alavanca],
  ['mistura: despejar', RECEITAS_DA_MISTURA.despejar],
  ['camadas: pousar', receitaDasCamadas('pousar', 'vidro')],
  ['espelhos: gira', RECEITAS_DOS_ESPELHOS.bronze.gira],
  ['espelhos: acende', RECEITAS_DOS_ESPELHOS.bronze.acende],
]

function tabela(titulo: string, linhas: [string, readonly Voz[]][]): number[] {
  console.log(`\n${titulo}`)
  const lufs: number[] = []
  for (const [nome, vozes] of linhas) {
    const m = medir(vozes)
    lufs.push(m.lufs)
    console.log(`  ${nome.padEnd(26)} ${String(m.lufs).padStart(7)} LUFS   momentâneo máx ${String(m.momentaneo).padStart(7)}   pico ${String(m.pico).padStart(7)} dBTP   cortes ${m.cortes}`)
  }
  const ordem = [...lufs].filter(Number.isFinite).sort((a, b) => a - b)
  const meio = ordem[Math.floor(ordem.length / 2)]
  console.log(`  mediana: ${meio} LUFS (de ${ordem[0]} a ${ordem[ordem.length - 1]})`)
  return lufs
}

tabela('O som do fim de cada puzzle (o acorde de quando cede)', fins)
tabela('O gesto mais comum', gestos)
tabela('A caixa de música', daCaixa)
