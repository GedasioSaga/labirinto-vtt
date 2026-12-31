import type { Abismo, Agua, RegionPoint } from '../../types/map'
import { caixaDoAbismo, profundidadeDoAbismo } from '../abismo'
import { caixaDaAgua, pontoNaAgua } from './forma'
import { ehAguaDeEsgoto } from './corpos'
import { AJUSTE_PADRAO, ajustesDaAgua } from './dados'
import { pontoNoLeitoDoRecorte } from './regra'
import { forcasDaViva } from './viva'

/**
 * CACHOEIRA (pedido de 08/12/2026, protótipo aprovado `docs/design/agua-niveis/`,
 * PLANO seção 5): onde um rio, lago ou mar encosta na boca de um abismo, a água
 * cai sozinha pela beira. Lógica pura: acha ONDE; o desenho é
 * `pixi/cachoeiraDoMapa.ts`.
 *
 * Vista de 3/4 (como `pixi/drawAbismo.ts`): a parede à vista é a de CIMA da
 * boca, que desce reto na tela. A boca é percorrida em colunas de 0,25 casa: em
 * cada coluna, cada trecho dentro do abismo começa numa beira de cima e acaba
 * numa de baixo. Água logo acima da beira de cima = a cortina cai por ela; água
 * logo abaixo da beira de baixo = só a espuma (a parede de lá fica de costas).
 * Rio chegando de lado não faz cortina (a parede do lado não aparece).
 *
 * O mestre testa com a forma da água (`pontoNaAgua`); o jogador, com o recorte
 * dele (`pontoNoLeitoDoRecorte`): ele não vê cachoeira de água que não conhece. A lava
 * também cai, devagar (30/12/2026). Os dois contam o trecho seco pela comporta: a cortina do rio seco
 * continua achada e some no tempo da água (`secoNoRio`, em `pixi/cachoeiraDoMapa.ts`).
 * Com o `pontoNoRecorte` (que pula o seco), a da jogadora sumia quando o recorte
 * seco chegava, antes de a água passar (15/12/2026).
 */

/** Uma coluna da cortina (px de mundo): onde a beira está e quanto da queda a boca deixa ver. */
export interface ColunaDaQueda {
  x: number
  /** A beira de cima nesta coluna. */
  topo: number
  /** Quanto se vê da queda até a beira de baixo da boca (ou até o fim da névoa). */
  queda: number
  /** A água está logo acima desta beira (fora dela, só a pedra molhada e a névoa). */
  comAgua: boolean
}

export interface Cortina {
  tipo: 'cortina' | 'espuma'
  aguaId: string
  /** A cor base da água, 0 a 1. */
  cor: [number, number, number]
  esgoto: boolean
  /** A altura da parede do abismo (px de mundo): a cortina some no escuro entre 0,7 e 1,3 dela. */
  descida: number
  /** O meio e a meia largura do trecho com água (px de mundo). */
  centro: number
  meia: number
  colunas: ColunaDaQueda[]
  /**
   * Só a do relevo (`cachoeiraNoRelevo.ts`): para onde ela cai, com tamanho 1. O `x` das colunas passa a ser de través e o `topo`, no
   * rumo da queda. Ausente = a parede do abismo, que desce reto na tela.
   */
  rumo?: readonly [number, number]
  /** A do relevo e a de lava: a correnteza e a espuma da água dela, 1 = o padrão. */
  corrente?: readonly [correnteza: number, espuma: number]
  /** Ausente = água. */
  liquido?: 'lava'
  /** A ÁGUA VIVA, 0 a 1: quanto a quina, o pé e os lados se quebram, e a névoa (na lava, a brasa) que sobe do pé. Ausente = 0. */
  viva?: readonly [beira: number, nevoa: number]
}

/** A pressa e a espuma da água, com 1 = o padrão, e o líquido quando é lava: o que o desenho precisa saber dela. */
export function jeitoDaQueda(agua: Agua): Pick<Cortina, 'corrente' | 'liquido' | 'viva'> {
  const { velocidade, espuma } = ajustesDaAgua(agua)
  const { beiraQuebrada, nevoaDaQueda } = forcasDaViva(agua)
  return { corrente: [(velocidade * 100) / AJUSTE_PADRAO.velocidade, (espuma * 100) / AJUSTE_PADRAO.espuma], ...(agua.liquido === 'lava' ? { liquido: 'lava' } : {}), ...(beiraQuebrada + nevoaDaQueda > 0 ? { viva: [beiraQuebrada, nevoaDaQueda] } : {}) }
}

/** Passo das colunas, em casas (PLANO seção 5). */
export const PASSO_DA_CACHOEIRA = 0.25
/** Até onde a queda aparece, em alturas da parede: a névoa desce até ~1,4. */
export const QUEDA_VISIVEL = 1.45
/** Quanto acima da beira (casas) a água é procurada. */
const ACIMA_DA_BEIRA = 0.2

export function rgb01(hex: string): [number, number, number] {
  const v = Number.parseInt(hex.slice(1, 7), 16)
  return Number.isFinite(v) ? [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255] : [75 / 255, 135 / 255, 168 / 255]
}

/** Os trechos (y de entrada, y de saída) em que a vertical x passa dentro da boca (par ou ímpar, ilhas inclusive). */
function trechosNaColuna(aneis: readonly (readonly RegionPoint[])[], x: number): [number, number][] {
  const ys: number[] = []
  for (const anel of aneis) {
    const n = anel.length
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
      const a = anel[j]
      const b = anel[i]
      if (a.x <= x !== b.x <= x) ys.push(a.y + ((x - a.x) * (b.y - a.y)) / (b.x - a.x))
    }
  }
  ys.sort((p, q) => p - q)
  const saida: [number, number][] = []
  for (let k = 0; k + 1 < ys.length; k += 2) if (ys[k + 1] - ys[k] > 0.5) saida.push([ys[k], ys[k + 1]])
  return saida
}

export type AguaNoPonto = (x: number, y: number) => Agua | null

/** A água em que o ponto está, testada só nas que tocam a caixa; a do mestre ou a do recorte. */
export function aguaNoPontoDe(aguas: readonly Agua[], grid: number, jogador: boolean): (caixa: { minX: number; minY: number; maxX: number; maxY: number }) => AguaNoPonto {
  return (caixa) => {
    const perto = aguas.filter((a) => {
      if (jogador) return true
      const c = caixaDaAgua(a, grid)
      return c.x1 >= caixa.minX && c.x0 <= caixa.maxX && c.y1 >= caixa.minY && c.y0 <= caixa.maxY
    })
    return (x, y) => perto.find((a) => (jogador ? pontoNoLeitoDoRecorte(a, grid, x, y) : pontoNaAgua(a, grid, x, y))) ?? null
  }
}

/** Junta as colunas vizinhas da mesma água numa cortina e estende os lados (pedra molhada e névoa). */
function cortinasDasColunas(
  tipo: Cortina['tipo'],
  achadas: { x: number; topo: number; fim: number; agua: Agua }[],
  passo: number,
  descida: number,
  grid: number,
  beiraEm: (x: number, perto: number) => { topo: number; fim: number } | null,
): Cortina[] {
  const saida: Cortina[] = []
  let i = 0
  while (i < achadas.length) {
    let j = i
    while (j + 1 < achadas.length && achadas[j + 1].agua === achadas[i].agua && Math.abs(achadas[j + 1].x - achadas[j].x - passo) < passo * 0.01 && Math.abs(achadas[j + 1].topo - achadas[j].topo) < grid) j += 1
    const trecho = achadas.slice(i, j + 1)
    i = j + 1
    const x0 = trecho[0].x - passo / 2
    const x1 = trecho[trecho.length - 1].x + passo / 2
    const centro = (x0 + x1) / 2
    const meia = (x1 - x0) / 2
    // A cortina vai até a beira de baixo da boca (ou até o fim da névoa); a espuma é uma faixa curta na água.
    const alcance = (n: number): number => (tipo === 'cortina' ? Math.min(n, descida * QUEDA_VISIVEL) : Math.min(n, grid * 0.4))
    const colunas: ColunaDaQueda[] = trecho.map((c) => ({ x: c.x, topo: c.topo, queda: alcance(c.fim - c.topo), comAgua: true }))
    if (tipo === 'cortina') {
      // Os lados: a pedra molhada até meia largura além e a névoa (2,2 larguras), na mesma parede.
      const lado = Math.max(meia * 1.4, grid * 0.75)
      const antes: ColunaDaQueda[] = []
      for (let x = trecho[0].x - passo, perto = trecho[0].topo; x >= x0 - lado; x -= passo) {
        const b = beiraEm(x, perto)
        if (b === null) break
        antes.unshift({ x, topo: b.topo, queda: alcance(b.fim - b.topo), comAgua: false })
        perto = b.topo
      }
      const depois: ColunaDaQueda[] = []
      for (let x = trecho[trecho.length - 1].x + passo, perto = trecho[trecho.length - 1].topo; x <= x1 + lado; x += passo) {
        const b = beiraEm(x, perto)
        if (b === null) break
        depois.push({ x, topo: b.topo, queda: alcance(b.fim - b.topo), comAgua: false })
        perto = b.topo
      }
      colunas.unshift(...antes)
      colunas.push(...depois)
    }
    const agua = trecho[0].agua
    saida.push({ tipo, aguaId: agua.id, cor: rgb01(agua.cor), esgoto: ehAguaDeEsgoto(agua), descida, centro, meia, colunas, ...(agua.liquido === 'lava' ? jeitoDaQueda(agua) : {}) })
  }
  return saida
}

/** As cortinas (e a espuma da beira de baixo) de UM abismo. */
export function cachoeirasDoAbismo(abismo: Abismo, grid: number, aguaPara: (caixa: { minX: number; minY: number; maxX: number; maxY: number }) => AguaNoPonto): Cortina[] {
  const caixa = caixaDoAbismo(abismo)
  if (caixa === null || abismo.pontos.length < 3 || !(grid > 0)) return []
  const folga = grid * ACIMA_DA_BEIRA * 2
  const naAgua = aguaPara({ minX: caixa.minX - folga, minY: caixa.minY - folga, maxX: caixa.maxX + folga, maxY: caixa.maxY + folga })
  const aneis = [abismo.pontos, ...(abismo.ilhas ?? []).filter((ilha) => ilha.length >= 3)]
  const descida = profundidadeDoAbismo(abismo, grid)
  const passo = grid * PASSO_DA_CACHOEIRA
  const acima = grid * ACIMA_DA_BEIRA
  const quedas: { x: number; topo: number; fim: number; agua: Agua }[] = []
  const espumas: { x: number; topo: number; fim: number; agua: Agua }[] = []
  for (let x = caixa.minX + passo / 2; x < caixa.maxX; x += passo) {
    for (const [topo, fim] of trechosNaColuna(aneis, x)) {
      const deCima = naAgua(x, topo - acima)
      if (deCima !== null) quedas.push({ x, topo, fim, agua: deCima })
      const deBaixo = naAgua(x, fim + acima)
      // A espuma fica na beira de baixo, do lado da água: "topo" é a própria beira, e a faixa desce na água.
      if (deBaixo !== null) espumas.push({ x, topo: fim, fim: fim + grid, agua: deBaixo })
    }
  }
  if (quedas.length === 0 && espumas.length === 0) return []
  // A beira de cima mais perto de 'perto' na vertical x (para estender a cortina na mesma parede).
  const beiraEm = (x: number, perto: number): { topo: number; fim: number } | null => {
    let melhor: { topo: number; fim: number } | null = null
    for (const [topo, fim] of trechosNaColuna(aneis, x)) if (Math.abs(topo - perto) < grid && (melhor === null || Math.abs(topo - perto) < Math.abs(melhor.topo - perto))) melhor = { topo, fim }
    return melhor
  }
  return [...cortinasDasColunas('cortina', quedas, passo, descida, grid, beiraEm), ...cortinasDasColunas('espuma', espumas, passo, descida, grid, beiraEm)]
}

/** Todas as cachoeiras: as águas do piso nos abismos do piso. */
export function cachoeirasDoMapa(abismos: readonly Abismo[], aguas: readonly Agua[], grid: number, jogador: boolean): Cortina[] {
  if (abismos.length === 0 || aguas.length === 0) return []
  const aguaPara = aguaNoPontoDe(aguas, grid, jogador)
  return abismos.flatMap((abismo) => cachoeirasDoAbismo(abismo, grid, aguaPara))
}
