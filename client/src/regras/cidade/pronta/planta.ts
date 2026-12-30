/**
 * A PLANTA DA CIDADE PRONTA (P35): só a geometria, em casas, a partir do canto dela. A mesma semente dá a mesma planta. A grande e
 * redonda, que está aqui, é a do protótipo aprovado, com os mesmos números (`plano.ts`); a pequena está em `plantaPequena.ts`, e a
 * grande em grade ou torta, em `plantaEmLinhas.ts`. Quem ergue é `obra.ts`. Pura.
 */
import type { EscolhasDaCidade, TracadoDaCidade } from '../../../types/mapa/cidade'
import { dentroDoContorno, mistura, sorte, type Ponto } from '../contas'
import { CASAS_DA_GRANDE, MURO_DA_CIDADE_GRANDE, VOLTA, VOLTA_DA_MURALHA, ateABorda, beiraDaCidade, corDoBairro, escolhasDoBairro, lugaresDosLargos, noTerreno, planoDaCidade, terrenoDoPlano, type BairroDaPlanta, type PlantaDaCidade, type RuaDaPlanta, type Terreno } from './plano'
import { plantaEmLinhas } from './plantaEmLinhas'
import { plantaPequena, terrenoDaPequena } from './plantaPequena'

/** A cidade grande e redonda em volta de uma praça: avenidas, anéis, coroas de bairros e muralha. */
function plantaRedonda(casas: number, escolhas: EscolhasDaCidade, semente: number, terreno: Terreno): PlantaDaCidade {
  const plano = planoDaCidade(casas, escolhas)
  const { coroas, setores, avenidas, aneis } = plano
  const [largura, altura] = terreno
  const meio: Ponto = [largura / 2, altura / 2]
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
  const muros = [volta(VOLTA_DA_MURALHA, quantos(26)), volta((coroas[deDentro] + aneis[deDentro + 1]) / 2, quantos(18))].slice(0, escolhas.muralhas)
  return { largura, altura, ruasGrandes: avenidas, ruas, bairros, muralhas: muros.map((traco) => ({ traco, medidas: MURO_DA_CIDADE_GRANDE })) }
}

/** O traçado que a cidade vai ter: no automático a pequena sorteia um dos três, como no protótipo, e a grande nasce redonda. */
export function tracadoDaPlanta(casas: number, tracado: TracadoDaCidade, semente: number): 0 | 1 | 2 {
  if (tracado === 'redonda') return 0
  if (tracado === 'grade') return 1
  if (tracado === 'torta') return 2
  const sorteado = casas >= CASAS_DA_GRANDE ? 0 : Math.floor(sorte(semente, 1) * 3)
  return sorteado === 0 ? 0 : sorteado === 1 ? 1 : 2
}

/** Os lados do menor terreno em que a planta cabe, sem desenhá-la: é o que o cartão diz antes de encher. */
export const terrenoDaPlanta = (casas: number, escolhas: EscolhasDaCidade): Terreno => (casas < CASAS_DA_GRANDE ? terrenoDaPequena(casas, escolhas) : terrenoDoPlano(planoDaCidade(casas, escolhas)))

/** A planta de uma cidade de umas `casas` casas. No terreno maior que o dela a cidade não cresce: só as ruas que saem vão mais longe. */
export function plantaDaCidade(casas: number, escolhas: EscolhasDaCidade, semente: number, terreno: Terreno = terrenoDaPlanta(casas, escolhas)): PlantaDaCidade {
  const jeito = tracadoDaPlanta(casas, escolhas.tracado, semente)
  const planta = casas < CASAS_DA_GRANDE ? plantaPequena(casas, escolhas, semente, jeito, terreno)
    : jeito === 0 ? plantaRedonda(casas, escolhas, semente, terreno) : plantaEmLinhas(casas, escolhas, semente, jeito === 2, terreno)
  // A automática de casas juntas não leva teto: a semente que o mestre guardou dá a mesma cidade de sempre.
  return escolhas.tracado === 'sorteado' && escolhas.juntas === 1 ? planta : { ...planta, teto: casas }
}
