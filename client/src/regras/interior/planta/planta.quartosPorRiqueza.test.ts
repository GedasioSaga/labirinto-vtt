import { expect, it, vi } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { Lado } from '../gradeDaSala'
import { candidatasDaCasa, escolherDiferentes, type EntradaDaPlanta, type GradeDaPlanta } from './gerador'
import { opcoesDaPlanta } from './limitesDaPlanta'
import { programaDaCasa } from './programa'

/*
 * A HIERARQUIA DOS QUARTOS POR RIQUEZA (pendência (a) da volta 3 do conselho da folha do P5, 19/12/2026: na 31x15
 * medieval os quartos da pobre mediam 8x5 e 9x5 e os da rica 5x3 e 6x4, a hierarquia invertida). A régua vem do pacote de
 * referências (`docs/design/referencias-casas/cotejo-com-o-gerador.md` §1 e §2 (a); `como-se-divide-uma-casa.md`,
 * regra 4: "o quarto cresce com a riqueza, nunca ao contrário"). Só paredes (o gerador, sem mobiliar), na planta da tela
 * (`escolherDiferentes`), 10 sementes por combinação. Metas (escritas antes de codar):
 * - a 31x15 nas 6 combinações (3 riquezas x 2 épocas) e a 10x8 nas mesmas 6: a MEDIANA da área dos quartos cresce com a
 *   riqueza (pobre < média < rica) e cai na faixa dela: pobre 6 a 12, média 16 a 22, rica 20 a 30 (régua do catálogo,
 *   cotejo §1: o quarto pobre de 1 catre 6, de 2 catres 9 a 12; o médio de casal 16 a 20; o rico 20 a 30);
 * - nenhum quarto de pobre acima de 16 e nenhum de rica abaixo de 15;
 * - a SUÍTE (a câmara do nobre) tem faixa própria e fica fora da mediana da rica; aqui só se confere que ela é o maior
 *   quarto da rica (a mediana dela acima da dos outros).
 *
 * VERMELHO DE PROPÓSITO, À ESPERA DO DONO (19/12/2026): o aceite bate em duas regras que a tarefa não deixava mudar.
 * Medido (mediana da área dos quartos, de - a = menor e maior, 10 sementes):
 * - HOJE: 31x15 medieval pobre 42,5 (12 a 45), média 30, rica 24 (12 a 42); moderno 25, 25, 28. 10x8 medieval 12, 12,
 *   12; moderno 12, 24, 20.
 * - Com a régua do pacote no quarto da pobre (até 12; e até 16), a 31x15 pobre fica SEM PLANTA em 10 de 10, nas 2
 *   épocas: a casa com o quintal do fundo tem pelo menos 8 fileiras de fundo (`FUNDURA_MINIMA_DA_CASA`, 8 x 31 = 248
 *   casas), a sobra para em 4 quartos e 2 despensas e a sala não passa de 2 vezes o maior quarto (`salaAteOQuarto`):
 *   com o quarto pobre pequeno não há cômodo que encha a casa. Com o quarto pobre até 24, a planta volta (0 sem planta),
 *   mas a mediana dele é 18 (medieval) e 24 (moderno), igual ou acima da média (18 e 20).
 * - Com o piso do quarto da média em 4x4 e o da rica em 4x5, a 10x8 medieval da média e da rica sai SEM QUARTO NENHUM (o
 *   gerador encolhe até tirar todos); com o piso de sempre na média e 3x5 na rica, os quartos da 10x8 medieval ficam
 *   no mínimo (12, 12, 15). A 10x8 moderna fecha (12, 18, 24); a hierarquia da 10x8 inteira é o esqueleto por riqueza
 *   (cotejo §4, item 4), fora desta tarefa.
 * Roda só pedido: de `client/`, `QUARTOS_POR_RIQUEZA=1 npx vitest run src/regras/interior/planta/planta.quartosPorRiqueza.test.ts`
 * (`QUARTOS_RESUMO=<arquivo>` soma o resumo ao arquivo).
 */

const PEDIDO: unknown = import.meta.env.QUARTOS_POR_RIQUEZA

const SEMENTES = 10
const RIQUEZAS: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const MARGEM = 1
/** A faixa da mediana do quarto por riqueza, em casas (cotejo §1; a média vai a 22 pela tarefa de 19/12). */
const FAIXA_DA_MEDIANA: Readonly<Record<PadraoDaZona, readonly [number, number]>> = { pobre: [6, 12], medio: [16, 22], rico: [20, 30] }
const QUARTO_POBRE_ATE = 16
const QUARTO_RICO_DESDE = 15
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
        const naTela = escolherDiferentes(candidatas, opcoes, c.grade)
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

function conferir(nome: string, m: Map<string, QuartosDaCombinacao>, texto: string): void {
  for (const epoca of EPOCAS) {
    const pobre = m.get(`pobre ${epoca}`)
    const medio = m.get(`medio ${epoca}`)
    const rico = m.get(`rico ${epoca}`)
    if (pobre === undefined || medio === undefined || rico === undefined) throw new Error(`combinação faltando em ${nome} ${epoca}`)
    const [mp, mm, mr] = [mediana(pobre.quartos), mediana(medio.quartos), mediana(rico.quartos)]
    expect(mp < mm && mm < mr, `${nome} ${epoca}: a mediana cresce com a riqueza (${mp} < ${mm} < ${mr})\n${texto}`).toBe(true)
    for (const [padrao, r] of [['pobre', pobre], ['medio', medio], ['rico', rico]] as const) {
      const [de, ate] = FAIXA_DA_MEDIANA[padrao]
      const med = mediana(r.quartos)
      expect(med >= de && med <= ate, `${nome} ${padrao} ${epoca}: mediana ${med} fora de ${de} a ${ate}\n${texto}`).toBe(true)
      const sm = mediana(r.suites)
      if (r.suites.length > 0) expect(sm, `${nome} ${padrao} ${epoca}: a suíte (mediana ${sm}) não é o maior quarto\n${texto}`).toBeGreaterThan(med)
    }
    expect(Math.max(...pobre.quartos), `${nome} pobre ${epoca}: quarto de pobre acima de ${QUARTO_POBRE_ATE}\n${texto}`).toBeLessThanOrEqual(QUARTO_POBRE_ATE)
    expect(Math.min(...rico.quartos), `${nome} rico ${epoca}: quarto de rica abaixo de ${QUARTO_RICO_DESDE}\n${texto}`).toBeGreaterThanOrEqual(QUARTO_RICO_DESDE)
  }
}

it.skipIf(PEDIDO === undefined)('a 31x15 da Vila: os quartos crescem com a riqueza, nas 3 riquezas e 2 épocas', async () => {
  const m = medir(casa('31x15', 31, 15, 15))
  const texto = resumo('31x15', m)
  await gravarResumo(texto)
  conferir('31x15', m, texto)
}, 120_000)

it.skipIf(PEDIDO === undefined)('o lote 10x8: os quartos crescem com a riqueza, nas 3 riquezas e 2 épocas', async () => {
  const m = medir(casa('10x8', 10, 8, 4))
  const texto = resumo('10x8', m)
  await gravarResumo(texto)
  conferir('10x8', m, texto)
}, 120_000)
