/**
 * O DISCO DE BAIRROS (P35): a cidade grande e redonda em volta de uma praça, com avenidas, anéis, coroas de bairros e as voltas da
 * muralha. A murada é um disco só; na costeira o mar corta o disco, e no arquipélago há um em cada ilha grande (P46). Os números são
 * os do protótipo aprovado (`docs/design/cidades/fonte/cidadeGrande.js`). Pura.
 */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import { dentroDoContorno, mistura, sorte, type Ponto } from '../contas'
import { VOLTA, VOLTA_DA_MURALHA, ateABorda, beiraDaCidade, corDoBairro, escolhasDoBairro, lugaresDosLargos, noTerreno, type BairroDaPlanta, type PlanoDaCidade, type RuaDaPlanta, type Terreno } from './plano'
import { pedacosSecos, temChao, type Seco } from './terraSeca'

export interface DiscoDaCidade {
  readonly ruas: readonly RuaDaPlanta[]
  readonly bairros: readonly BairroDaPlanta[]
  /** A volta de fora e a de dentro, com a primeira quina repetida no fim. */
  readonly voltas: readonly (readonly Ponto[])[]
}

export interface PedidoDoDisco {
  readonly plano: PlanoDaCidade
  readonly meio: Ponto
  readonly terreno: Terreno
  readonly escolhas: EscolhasDaCidade
  readonly semente: number
  /** Onde há terra. Ausente = tudo. A rua se parte na margem, e o bairro que cairia quase todo na água não nasce. */
  readonly seco?: Seco
}

/** Chão que o bairro pede em volta de cada ponto dele, em casas. */
const FOLGA_DO_BAIRRO_NA_COSTA = 4

export function discoDaCidade({ plano, meio, terreno, escolhas, semente, seco }: PedidoDoDisco): DiscoDaCidade {
  const { coroas, setores, avenidas, aneis } = plano
  const q = (k: number): number => sorte(semente, 9, k) - 0.5
  const em = beiraDaCidade(semente, plano, meio)
  const volta = (f: number, n: number, treme = 0): Ponto[] => {
    const p = Array.from({ length: n }, (_, k) => em((k / n) * VOLTA, f + q(100 + k) * treme))
    return [...p, p[0]]
  }
  const quantos = (n: number): number => Math.round(n * plano.pontos)
  const giro = q(5) * 0.5

  const ruas: RuaDaPlanta[] = []
  for (let k = 0; k < avenidas; k += 1) {
    const a = giro + (k / avenidas) * VOLTA + q(60 + k) * 0.16
    const larga = k % 2 === 0
    // As largas saem do meio, por baixo da praça, e da cidade; as outras morrem na última coroa.
    const fim = larga ? [ateABorda(meio, [Math.cos(a), Math.sin(a)], terreno)] : []
    const comeco: Ponto = larga ? meio : em(a, coroas[0])
    const saida = [em(a, larga ? 1.06 : 0.95)].filter((p) => noTerreno(p, terreno))
    ruas.push({ traco: [comeco, em(a + q(70 + k) * 0.14, 0.5), ...saida, ...fim], largura: larga ? 4 : 3, chao: 'paralelepipedo' })
  }
  for (const f of coroas.slice(0, -1)) ruas.push({ traco: volta(f, quantos(18), 0.03), largura: 3.5, chao: 'paralelepipedo' })
  for (const f of aneis) ruas.push({ traco: volta(f, quantos(22), 0.05 / plano.pontos), largura: 2.5, chao: 'cascalho' })

  const contornos = [volta(coroas[0], 24).slice(0, -1)]
  for (let coroa = 1; coroa < coroas.length; coroa += 1) {
    // A coroa de um bairro só dá a volta inteira: com os 15 pontos de sempre ela sairia quadrada.
    const pontos = setores[coroa] < 3 ? 48 : 15
    const arco = (a0: number, a1: number, f: number): Ponto[] => Array.from({ length: pontos }, (_, k) => em(mistura(a0, a1, k / (pontos - 1)), f))
    for (let k = 0; k < setores[coroa]; k += 1) {
      const [a0, a1] = [giro + (k / setores[coroa]) * VOLTA, giro + ((k + 1) / setores[coroa]) * VOLTA]
      contornos.push([...arco(a0, a1, coroas[coroa]), ...arco(a1, a0, coroas[coroa - 1])])
    }
  }
  const largos = lugaresDosLargos(semente, plano, em)
  const bairros = contornos.map((contorno, k): BairroDaPlanta => ({
    contorno, semente: semente + k, paleta: corDoBairro(escolhas, k),
    escolhas: escolhasDoBairro(escolhas, { aperto: escolhas.juntas, tamanho: k > 0 ? 0.1 : 0.5, praca: escolhas.praca && (k === 0 || largos.some(([x, y]) => dentroDoContorno(contorno, x, y))) }),
  }))

  // A de dentro passa entre a rua de uma coroa e o anel seguinte, longe das duas.
  const deDentro = Math.floor((coroas.length - 1) / 2)
  const voltas = [volta(VOLTA_DA_MURALHA, quantos(26)), volta((coroas[deDentro] + aneis[deDentro + 1]) / 2, quantos(18))].slice(0, escolhas.muralhas)
  if (seco === undefined) return { ruas, bairros, voltas }
  return {
    ruas: ruas.flatMap((rua) => pedacosSecos(rua.traco, seco, 0).map((traco) => ({ ...rua, traco }))),
    bairros: bairros.filter((b) => temChao(b.contorno, seco, FOLGA_DO_BAIRRO_NA_COSTA)),
    voltas,
  }
}
