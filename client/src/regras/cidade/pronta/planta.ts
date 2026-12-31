/**
 * A PLANTA DA CIDADE PRONTA (P35): só a geometria, em casas, a partir do canto dela. A mesma semente dá a mesma planta. A grande e
 * redonda, que está aqui, é a do protótipo aprovado, com os mesmos números (`plano.ts`); a pequena está em `plantaPequena.ts`, e a
 * grande em grade ou torta, em `plantaEmLinhas.ts`. Quem ergue é `obra.ts`. Pura.
 */
import type { EscolhasDaCidade, TracadoDaCidade } from '../../../types/mapa/cidade'
import { casasDaCapitalComum } from '../imperio/escolhas'
import { FABRICA_DO_IMPERIO } from '../imperio/estilos'
import { MAP_SIDE_MAX } from '../../../lib/mapFactory'
import { entre, sorte, type Ponto } from '../contas'
import { ILHAS_DE_FABRICA, quantasIlhas } from '../mar/escolhas'
import { discoDaCidade } from './disco'
import { casasDaProntaNoFormato } from '../formatos/escolhas'
import { casasNoLugar, jeitoDoPlano, terrenoDoFormato } from '../formatos/raio'
import { CASAS_DA_GRANDE, MURO_DA_CIDADE_GRANDE, casasQueCabem, planoDaCidade, terrenoDoPlano, type PlantaDaCidade, type Terreno } from './plano'
import { plantaArquipelago, sobraNoMaiorMapa, terrenoDoArquipelago } from './plantaArquipelago'
import { plantaCosteira, terrenoDaCosteira } from './plantaCosteira'
import { plantaDoFormato } from './plantaDoFormato'
import { plantaDaCapital, terrenoDaCapital } from './plantaDoImperio'
import { plantaEmLinhas } from './plantaEmLinhas'
import { plantaPequena, terrenoDaPequena } from './plantaPequena'

/** A cidade grande e redonda em volta de uma praça, no meio do terreno. */
function plantaRedonda(casas: number, escolhas: EscolhasDaCidade, semente: number, terreno: Terreno): PlantaDaCidade {
  const plano = planoDaCidade(casas, escolhas)
  const [largura, altura] = terreno
  const { ruas, bairros, voltas } = discoDaCidade({ plano, meio: [largura / 2, altura / 2], terreno, escolhas, semente })
  return { largura, altura, ruasGrandes: plano.avenidas, ruas, bairros, muralhas: voltas.map((traco) => ({ traco, medidas: MURO_DA_CIDADE_GRANDE })) }
}

/** O traçado que a cidade vai ter: no automático a pequena sorteia um dos três, como no protótipo, e a grande nasce redonda. */
export function tracadoDaPlanta(casas: number, tracado: TracadoDaCidade, semente: number): 0 | 1 | 2 {
  if (tracado === 'redonda') return 0
  if (tracado === 'grade') return 1
  if (tracado === 'torta') return 2
  const sorteado = casas >= CASAS_DA_GRANDE ? 0 : Math.floor(sorte(semente, 1) * 3)
  return sorteado === 0 ? 0 : sorteado === 1 ? 1 : 2
}

/** Os lados do menor terreno em que a planta cabe, sem desenhá-la: é o que o cartão diz antes de encher. Só a cidade com mar pergunta pela semente. */
export function terrenoDaPlanta(casas: number, escolhas: EscolhasDaCidade, semente: number): Terreno {
  const jeito = jeitoDoPlano(escolhas)
  if (jeito !== null) return terrenoDoFormato(casas, escolhas, jeito, semente)
  if (escolhas.tipo === 'costeira') return terrenoDaCosteira(casas, escolhas, semente)
  if (escolhas.tipo === 'arquipelago') return terrenoDoArquipelago(casas, escolhas, semente)
  if (escolhas.tipo === 'imperio') return terrenoDaCapital(casas, escolhas, semente)
  return casas < CASAS_DA_GRANDE ? terrenoDaPequena(casas, escolhas) : terrenoDoPlano(planoDaCidade(casas, escolhas))
}

/** De quantas em quantas casas o tamanho que cabe é procurado, e com quanta sobra ele já serve. */
const PASSO_DO_QUE_CABE = 100
const SOBRA_QUE_SERVE = 1.04
/** Quantas casas a cidade comum com mar costuma ter: a da costa; a da ilha principal, e a de cada ilha a mais. */
const CASAS_DA_COSTA = 140
const CASAS_DA_PRINCIPAL = 85
const CASAS_POR_ILHA = 7

/** Mais ou menos quantas casas o botão "Outra cidade pronta" põe na cidade com mar e na capital: o tamanho dela é o da costa, o das ilhas ou o do império, e não um número pedido. */
export const casasDaComum = ({ tipo, ilhas, imperio, formato }: Pick<EscolhasDaCidade, 'tipo' | 'ilhas' | 'imperio' | 'formato'>): number =>
  formato !== undefined ? casasDaProntaNoFormato(formato, tipo) : tipo === 'imperio' ? casasDaCapitalComum(imperio ?? FABRICA_DO_IMPERIO) : tipo === 'costeira' ? CASAS_DA_COSTA : CASAS_DA_PRINCIPAL + CASAS_POR_ILHA * (quantasIlhas(ilhas ?? ILHAS_DE_FABRICA, false) - 1)

/** O tamanho é o da cidade comum deste tipo? A capital comum passa das mil casas, e por isso se conhece pelo número exato dela. */
export const ehDaComum = (casas: number, escolhas: EscolhasDaCidade): boolean => (escolhas.tipo === 'imperio' || escolhas.formato !== undefined ? casas === casasDaComum(escolhas) : casas < CASAS_DA_GRANDE)

/**
 * A maior cidade grande com mar que cabe, da menor grande até a pedida, ou `null` se nem a menor. `sobra` = quantas vezes o terreno de
 * tantas casas cabe no lugar. O mar em volta não cresce com as casas, e por isso a regra de três só dá o palpite: cada um é conferido.
 * O terreno da capital cresce em saltos, de quadra em quadra, e uma cidade maior pode ocupar menos: ali se olha uma por uma, de cima para baixo.
 */
export function maiorQueCabe({ tipo }: Pick<EscolhasDaCidade, 'tipo'>, pedidas: number, sobra: (casas: number) => number): number | null {
  if (sobra(pedidas) >= 1) return pedidas
  if (tipo === 'imperio') {
    for (let casas = Math.ceil(pedidas / PASSO_DO_QUE_CABE - 1) * PASSO_DO_QUE_CABE; casas >= CASAS_DA_GRANDE; casas -= PASSO_DO_QUE_CABE) if (sobra(casas) >= 1) return casas
    return null
  }
  let [sim, nao] = [CASAS_DA_GRANDE, pedidas]
  let folga = pedidas > sim ? sobra(sim) : 0
  if (folga < 1) return null
  for (let errou = false; nao - sim > PASSO_DO_QUE_CABE && folga > SOBRA_QUE_SERVE;) {
    // O palpite que passou não ensina nada: a volta seguinte vai ao meio.
    const palpite = errou ? (sim + nao) / 2 : sim * folga * folga
    const casas = Math.floor(entre(palpite, sim + PASSO_DO_QUE_CABE, nao - 1) / PASSO_DO_QUE_CABE) * PASSO_DO_QUE_CABE
    const dela = sobra(casas)
    errou = dela < 1
    if (errou) nao = casas
    else [sim, folga] = [casas, dela]
  }
  return sim
}

/** Das casas pedidas, quantas cabem no maior mapa. A comum com mar tem um tamanho só, e cabe sempre. */
export function casasNaCidade(escolhas: EscolhasDaCidade, pedidas: number, semente: number): number {
  const jeito = jeitoDoPlano(escolhas)
  if (jeito !== null) return casasNoLugar(pedidas, escolhas, jeito, semente)
  if (escolhas.tipo === undefined || (escolhas.tipo !== 'imperio' && pedidas < CASAS_DA_GRANDE)) return casasQueCabem(escolhas, pedidas)
  if (ehDaComum(pedidas, escolhas)) return pedidas
  const sobra = (casas: number): number => (escolhas.tipo === 'arquipelago' ? sobraNoMaiorMapa(casas, escolhas, semente) : MAP_SIDE_MAX / Math.max(...terrenoDaPlanta(casas, escolhas, semente)))
  return maiorQueCabe(escolhas, pedidas, sobra) ?? CASAS_DA_GRANDE
}

/** A ponta da rua a menos que isto da borda do desenho sai da cidade, em casas. */
const NA_BORDA = 0.5

/** A cidade com mar no terreno que sobrou: ela fica no meio, em casas inteiras, e o mar e o campo vão até a borda. */
function noMeioDoTerreno(planta: PlantaDaCidade, [largura, altura]: Terreno): PlantaDaCidade {
  const [ox, oy] = [Math.max(0, Math.floor((largura - planta.largura) / 2)), Math.max(0, Math.floor((altura - planta.altura) / 2))]
  if (planta.mar === undefined || (largura === planta.largura && altura === planta.altura)) return planta
  const levar = ([x, y]: Ponto): Ponto => [x + ox, y + oy]
  const levarLugar = <T extends { readonly x: number; readonly y: number }>(p: T): T => ({ ...p, x: p.x + ox, y: p.y + oy })
  // A rua que saía da cidade pela borda do desenho segue até a do mapa.
  const naBorda = (v: number, lado: number, novo: number, o: number): number => (v <= NA_BORDA ? 0 : v >= lado - NA_BORDA ? novo : v + o)
  const levarRua = ([x, y]: Ponto): Ponto => [naBorda(x, planta.largura, largura, ox), naBorda(y, planta.altura, altura, oy)]
  // O que passava da moldura do desenho passa agora da do terreno.
  const esticar = ([x, y]: Ponto): Ponto => [x < 0 ? x - ox : x > planta.largura ? x + largura - planta.largura + ox : x + ox, y < 0 ? y - oy : y > planta.altura ? y + altura - planta.altura + oy : y + oy]
  const { mar } = planta
  return {
    ...planta, largura, altura,
    ruas: planta.ruas.map((r) => ({ ...r, traco: r.traco.map(levarRua) })),
    bairros: planta.bairros.map((b) => ({ ...b, contorno: b.contorno.map(levar) })),
    muralhas: planta.muralhas.map((m) => ({ ...m, traco: m.traco.map(levar) })),
    mar: { ...mar, formas: mar.formas.map((f) => ({ ...f, p: f.p.map(esticar) })), marcos: mar.marcos.map(levarLugar), ...(mar.terras === undefined ? {} : { terras: mar.terras.map(levarLugar) }) },
  }
}

/** A planta de uma cidade de umas `casas` casas. No terreno maior que o dela a cidade não cresce: só as ruas que saem vão mais longe. */
export function plantaDaCidade(casas: number, escolhas: EscolhasDaCidade, semente: number, terreno: Terreno = terrenoDaPlanta(casas, escolhas, semente)): PlantaDaCidade {
  const noFormato = jeitoDoPlano(escolhas)
  if (noFormato !== null) return plantaDoFormato(casas, escolhas, noFormato, semente, terreno)
  if (escolhas.tipo === 'costeira') return noMeioDoTerreno(plantaCosteira(casas, escolhas, semente), terreno)
  if (escolhas.tipo === 'arquipelago') return noMeioDoTerreno(plantaArquipelago(casas, escolhas, semente), terreno)
  if (escolhas.tipo === 'imperio') return plantaDaCapital(casas, escolhas, semente, terreno)
  const jeito = tracadoDaPlanta(casas, escolhas.tracado, semente)
  const planta = casas < CASAS_DA_GRANDE ? plantaPequena(casas, escolhas, semente, jeito, terreno)
    : jeito === 0 ? plantaRedonda(casas, escolhas, semente, terreno) : plantaEmLinhas(casas, escolhas, semente, jeito === 2, terreno)
  // A automática de casas juntas não leva teto: a semente que o mestre guardou dá a mesma cidade de sempre.
  return escolhas.tracado === 'sorteado' && escolhas.juntas === 1 ? planta : { ...planta, teto: casas }
}
