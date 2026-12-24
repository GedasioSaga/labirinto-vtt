import { expect, it, vi } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { Lado } from '../gradeDaSala'
import { candidatasDaCasa, escolherParaATela, type EntradaDaPlanta, type GradeDaPlanta } from './gerador'
import { opcoesDaPlanta } from './limitesDaPlanta'
import { programaDaCasa } from './programa'

/*
 * A HIERARQUIA DOS QUARTOS POR RIQUEZA (pendência (a) da volta 3 do conselho da folha do P5, 19/12/2026: na 31x15
 * medieval os quartos da pobre mediam 8x5 e 9x5 e os da rica 5x3 e 6x4, a hierarquia invertida). A régua vem do pacote de
 * referências (`docs/design/referencias-casas/cotejo-com-o-gerador.md` §1 e §2 (a); `como-se-divide-uma-casa.md`,
 * regra 4: "o quarto cresce com a riqueza, nunca ao contrário"). Só paredes (o gerador, sem mobiliar), na planta da tela
 * (`escolherParaATela`), 10 sementes por combinação. Metas:
 * - a 31x15 nas 6 combinações (3 riquezas x 2 épocas): o quarto da média é maior que o da pobre, o da rica nunca é menor
 *   que o da média, e a área média cresce nas duas passagens. A MEDIANA cai na faixa de cada uma: pobre 6 a 12, média 16
 *   a 22, rica 20 a 30 (régua do catálogo, cotejo §1: o quarto pobre de 1 catre 6, de 2 catres 9 a 12; o médio de casal
 *   16 a 20; o rico 20 a 30). Até 24/12/2026 a mediana tinha de crescer sempre; com a casa em casas inteiras, 4x5 é o
 *   quarto de casal da média e o menor quarto de casal da rica, e as duas medianas podem empatar em 20;
 * - nenhum quarto de pobre acima de 16 e nenhum de rica abaixo de 15;
 * - a 10x8 (24/12/2026): a rica pequena tem os cômodos do tamanho dos da média (`riquezaDoTamanho`; com os da rica, 57 de
 *   200 casas saíam sem planta), então as duas têm a mesma faixa, 12 a 22, e o quarto da pobre continua o menor;
 * - a SUÍTE (a câmara do nobre) tem faixa própria e fica fora da mediana da rica; aqui só se confere que ela é o maior
 *   quarto da rica (a mediana dela acima da dos outros).
 *
 * Esteve VERMELHO DE PROPÓSITO de 19 a 24/12/2026 e só rodava pedido: a casa que enche o lote precisava do quarto pobre de
 * 42 casas para fechar. Com a casa em faixas (`faixas.ts`) a sobra do lote é quintal, e a régua passou a caber.
 * Medido em 24/12/2026 (mediana, menor a maior): 31x15 medieval pobre 12 (12 a 15), média 20 (12 a 25), rica 24 (16 a
 * 42); moderno 12, 20 (12 a 25), 20 (20 a 36). 10x8 medieval 12, 15, 15; moderno 12, 18, 19.
 * `QUARTOS_RESUMO=<arquivo>` soma o resumo ao arquivo.
 */

const SEMENTES = 10
const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const MARGEM = 1
interface ReguaDosQuartos {
  /** A faixa da mediana do quarto por riqueza, em casas (cotejo §1; a média vai a 22 pela tarefa de 19/12). */
  readonly faixas: Readonly<Record<PadraoDaZona, readonly [number, number]>>
  readonly ricoDesde: number
  /** O quarto da rica é maior que o da média (no lote pequeno os dois têm o mesmo tamanho). */
  readonly ricoMaior: boolean
}
const NA_CASA_GRANDE: ReguaDosQuartos = { faixas: { pobre: [6, 12], medio: [16, 22], rico: [20, 30] }, ricoDesde: 15, ricoMaior: true }
const NO_LOTE_PEQUENO: ReguaDosQuartos = { faixas: { pobre: [6, 12], medio: [12, 22], rico: [12, 22] }, ricoDesde: 12, ricoMaior: false }
const QUARTO_POBRE_ATE = 16
/** A variante que é a suíte do rico (a câmara do nobre, que no medieval leva o banho de tina perto). */
const VARIANTE_DA_SUITE = 'camaraDoNobre'

interface Casa {
  readonly nome: string
  readonly grade: GradeDaPlanta
  readonly entrada: EntradaDaPlanta
  readonly W: number
  readonly H: number
}

function casa(nome: string, W: number, H: number, pos: number): Casa {
  const colunas = W + 2 * MARGEM
  const linhas = H + 2 * MARGEM
  const dentro = new Uint8Array(colunas * linhas)
  for (let l = 0; l < H; l += 1) for (let c = 0; c < W; c += 1) dentro[(l + MARGEM) * colunas + c + MARGEM] = 1
  const lado: Lado = 'sul'
  return { nome, grade: { colunas, linhas, dentro }, entrada: { casa: (H - 1 + MARGEM) * colunas + pos + MARGEM, lado }, W, H }
}

interface QuartosDaCombinacao {
  readonly quartos: number[]
  readonly suites: number[]
  semPlanta: number
}

const mediana = (xs: readonly number[]): number => {
  const o = [...xs].sort((a, b) => a - b)
  return o.length === 0 ? Number.NaN : o.length % 2 === 1 ? o[(o.length - 1) / 2] : (o[o.length / 2 - 1] + o[o.length / 2]) / 2
}

const media = (xs: readonly number[]): number => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)

/** Os quartos das plantas da tela da casa, nas 6 combinações e 10 sementes. */
function medir(c: Casa): Map<string, QuartosDaCombinacao> {
  const opcoes = opcoesDaPlanta()
  const saida = new Map<string, QuartosDaCombinacao>()
  for (const epoca of EPOCAS) {
    for (const padrao of RIQUEZAS) {
      const r: QuartosDaCombinacao = { quartos: [], suites: [], semPlanta: 0 }
      saida.set(`${padrao} ${epoca}`, r)
      for (let s = 1; s <= SEMENTES; s += 1) {
        const programa = programaDaCasa('familia', epoca, padrao, c.W * c.H)
        if (programa === null) throw new Error(`sem programa: ${c.nome} ${padrao} ${epoca}`)
        const { candidatas } = candidatasDaCasa(c.grade, { entrada: c.entrada, programa, vez: s })
        const naTela = escolherParaATela(candidatas, opcoes, c.grade, programa)
        if (naTela.length === 0) r.semPlanta += 1
        for (const p of naTela) {
          for (const cm of p.comodos) {
            if (cm.comodo.uso !== 'quarto') continue
            if (cm.comodo.variante === VARIANTE_DA_SUITE) r.suites.push(cm.casas.length)
            else r.quartos.push(cm.casas.length)
          }
        }
      }
    }
  }
  return saida
}

function resumo(nome: string, m: Map<string, QuartosDaCombinacao>): string {
  const linhas = [...m].map(([chave, r]) => {
    const suite = r.suites.length === 0 ? '' : `, suíte mediana ${mediana(r.suites)} (${Math.min(...r.suites)} a ${Math.max(...r.suites)})`
    return `${nome} ${chave}: ${r.quartos.length} quartos, mediana ${mediana(r.quartos)} (${Math.min(...r.quartos)} a ${Math.max(...r.quartos)})${suite}, ${r.semPlanta} sem planta`
  })
  return linhas.join('\n')
}

async function gravarResumo(texto: string): Promise<void> {
  // O vitest cala o console do teste que passa: `QUARTOS_RESUMO=<arquivo>` soma o resumo ao arquivo para a prova.
  const arquivo: unknown = import.meta.env.QUARTOS_RESUMO
  if (typeof arquivo !== 'string' || arquivo === '') return
  const nodeFs = await vi.importActual<{ appendFileSync(caminho: string, dados: string): void }>('node:fs')
  nodeFs.appendFileSync(arquivo, `${texto}\n`)
}

function conferir(nome: string, m: Map<string, QuartosDaCombinacao>, { faixas, ricoDesde, ricoMaior }: ReguaDosQuartos, texto: string): void {
  for (const epoca of EPOCAS) {
    const pobre = m.get(`pobre ${epoca}`)
    const medio = m.get(`medio ${epoca}`)
    const rico = m.get(`rico ${epoca}`)
    if (pobre === undefined || medio === undefined || rico === undefined) throw new Error(`combinação faltando em ${nome} ${epoca}`)
    const [mp, mm, mr] = [mediana(pobre.quartos), mediana(medio.quartos), mediana(rico.quartos)]
    // No lote pequeno a rica usa a MESMA tabela de tamanhos da média (`CASA_RICA_A_PARTIR_DE`, 24/12/2026): entre as duas a mediana só
    // diz quais plantas foram à tela (18 e 16,5 na 10x8 moderna). As duas seguem maiores que a pobre e dentro da mesma faixa.
    expect(mp < mm && (ricoMaior ? mm <= mr : mp < mr), `${nome} ${epoca}: o quarto cresce com a riqueza, nunca ao contrário (${mp} < ${mm} <= ${mr})\n${texto}`).toBe(true)
    const [ap, am, ar] = [media(pobre.quartos), media(medio.quartos), media(rico.quartos)]
    expect(ap < am && (am < ar || !ricoMaior), `${nome} ${epoca}: a área média cresce com a riqueza (${ap.toFixed(1)} < ${am.toFixed(1)} < ${ar.toFixed(1)})\n${texto}`).toBe(true)
    for (const [padrao, r] of [['pobre', pobre], ['medio', medio], ['rico', rico]] as const) {
      const [de, ate] = faixas[padrao]
      const med = mediana(r.quartos)
      expect(med >= de && med <= ate, `${nome} ${padrao} ${epoca}: mediana ${med} fora de ${de} a ${ate}\n${texto}`).toBe(true)
      const sm = mediana(r.suites)
      if (r.suites.length > 0) expect(sm, `${nome} ${padrao} ${epoca}: a suíte (mediana ${sm}) não é o maior quarto\n${texto}`).toBeGreaterThan(med)
    }
    expect(Math.max(...pobre.quartos), `${nome} pobre ${epoca}: quarto de pobre acima de ${QUARTO_POBRE_ATE}\n${texto}`).toBeLessThanOrEqual(QUARTO_POBRE_ATE)
    expect(Math.min(...rico.quartos), `${nome} rico ${epoca}: quarto de rica abaixo de ${ricoDesde}\n${texto}`).toBeGreaterThanOrEqual(ricoDesde)
  }
}

it('a 31x15 da Vila: os quartos crescem com a riqueza, nas 3 riquezas e 2 épocas', async () => {
  const m = medir(casa('31x15', 31, 15, 15))
  const texto = resumo('31x15', m)
  await gravarResumo(texto)
  conferir('31x15', m, NA_CASA_GRANDE, texto)
}, 120_000)

it('o lote 10x8: os quartos crescem com a riqueza, nas 3 riquezas e 2 épocas', async () => {
  const m = medir(casa('10x8', 10, 8, 4))
  const texto = resumo('10x8', m)
  await gravarResumo(texto)
  conferir('10x8', m, NO_LOTE_PEQUENO, texto)
}, 120_000)
