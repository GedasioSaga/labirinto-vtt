/** QUE TAMANHO A CIDADE TEM (P66): o raio em que cabem as casas pedidas e quantas casas cabem num lugar. Guardado: o cartão pergunta a cada mudança. Puro. */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import { MAP_SIDE_MAX } from '../../../lib/mapFactory'
import { FABRICA_DO_IMPERIO, escolhasCompletas, type EscolhasCompletas } from '../imperio/estilos'
import { mistura, type Ponto } from '../contas'
import { CHAO_DO_MONUMENTO } from './capitalNoFormato'
import type { JeitoDoPlano } from './conversa'
import { casasDaProntaNoFormato } from './escolhas'
import { secoNoPlano, type PlanoDoFormato } from './plano'
import { ladosDoFormato, molduraJusta, planoDoFormato, raioQueCabe } from './planos'
import { ehCapital, formatoDe } from './qualFormato'
import { sorteioDe } from './sorteio'

/** Casas por quadrado de chão seco dentro da cidade, medido nas prontas. */
const CASAS_POR_CHAO = 0.0168
/** Na capital as casas são maiores. O raio dela tem um mínimo: abaixo dele o palácio não cabe no meio. */
const [CASAS_POR_CHAO_DA_CAPITAL, MENOR_CAPITAL] = [0.0135, 236]
/** Cidade grande tem mais rua para cada casa: quanto de chão a mais ela pede, por tamanho. Medido nas cheias. */
const FOLGA_DAS_CHEIAS: readonly (readonly [casas: number, folga: number])[] = [[1700, 0], [3000, 0.13], [10000, 0.22]]
const DA_CAPITAL_CHEIA = 0.3
/** Em quantas partes o lado do mapa é medido. */
const PARTES_DO_LADO = 64
const VOLTAS_DA_CONTA = 4
/** O número que o cartão mostra é redondo. */
const DE_CEM_EM_CEM = 100

/** O que o desenho lê das escolhas; `null` = esta cidade não tem formato. */
export function jeitoDoPlano(escolhas: EscolhasDaCidade): JeitoDoPlano | null {
  const formato = formatoDe(escolhas)
  return formato === undefined ? null : { ...formato, muralhas: escolhas.muralhas, ruasGrandes: escolhas.ruasGrandes, tracado: escolhas.tracado }
}
/** O que a capital quer; `null` = não é capital. */
export const imperioDoFormato = ({ tipo, imperio = FABRICA_DO_IMPERIO }: EscolhasDaCidade, casas: number, ehDaPronta: boolean): EscolhasCompletas | null => (ehCapital(tipo) ? escolhasCompletas(imperio, ehDaPronta ? null : casas) : null)

function folgaDaCheia(casas: number, capital: boolean): number {
  const k = FOLGA_DAS_CHEIAS.findIndex(([n]) => casas <= n)
  const ultima = FOLGA_DAS_CHEIAS[FOLGA_DAS_CHEIAS.length - 1]
  const [[a, de], [b, ate]] = k === 0 ? [FOLGA_DAS_CHEIAS[0], FOLGA_DAS_CHEIAS[0]] : k < 0 ? [ultima, ultima] : [FOLGA_DAS_CHEIAS[k - 1], FOLGA_DAS_CHEIAS[k]]
  return (b > a ? mistura(de, ate, (casas - a) / (b - a)) : ate) * (capital ? DA_CAPITAL_CHEIA : 1)
}

/** Quantas casas o chão seco deste plano comporta, antes da folga das cheias. */
function cabemNoChao(plano: PlanoDoFormato, monumentos: number | null): number {
  const passo = Math.max(5, plano.L / PARTES_DO_LADO)
  let n = 0
  for (let y = passo / 2; y < plano.A; y += passo) for (let x = passo / 2; x < plano.L; x += passo) if (plano.nucleos.some((v) => v.f(x, y) > 0) && secoNoPlano(plano, x, y) > 6) n += 1
  const livre = n * passo * passo - (plano.castelo + 3) ** 2 * Math.PI
  return monumentos === null ? livre * CASAS_POR_CHAO : (livre - monumentos * CHAO_DO_MONUMENTO) * CASAS_POR_CHAO_DA_CAPITAL
}

const guardados = new Map<string, number>()
const LEMBRA = 60
function lembrado(chave: string, conta: () => number): number {
  const pronto = guardados.get(chave)
  if (pronto !== undefined) return pronto
  const novo = conta()
  const [maisVelho] = guardados.keys()
  if (guardados.size >= LEMBRA) guardados.delete(maisVelho)
  guardados.set(chave, novo)
  return novo
}

/** O raio em que cabem as casas pedidas: a área cresce com o quadrado dele, e em poucas voltas a conta assenta. */
export function raioParaCasas(pedidas: number, escolhas: EscolhasDaCidade, jeito: JeitoDoPlano, semente: number): number {
  const E = imperioDoFormato(escolhas, pedidas, pedidas === casasDaProntaNoFormato(jeito, escolhas.tipo))
  return lembrado(JSON.stringify(['raio', pedidas, jeito, E, semente]), () => {
    const casas = pedidas * (1 + folgaDaCheia(pedidas, E !== null))
    const sorteios = sorteioDe(semente)
    let R = 11 * Math.sqrt(casas / 2)
    for (let k = 0; k < VOLTAS_DA_CONTA; k += 1) R *= Math.sqrt(casas / Math.max(20, cabemNoChao(planoDoFormato(R, sorteios, jeito, E !== null), E?.monumentos ?? null)))
    return E === null ? R : Math.max(R, MENOR_CAPITAL)
  })
}

/** Os lados do terreno desta cidade. A que não cabe com o campo do protótipo em volta fica com a moldura justa. */
export function terrenoDoFormato(casas: number, escolhas: EscolhasDaCidade, jeito: JeitoDoPlano, semente: number): Ponto {
  const R = raioParaCasas(casas, escolhas, jeito, semente)
  const [l, a] = ladosDoFormato(jeito.qual, R, jeito.folga)
  const [menorL, menorA] = molduraJusta(jeito.qual, R)
  return [Math.max(Math.min(l, MAP_SIDE_MAX), menorL), Math.max(Math.min(a, MAP_SIDE_MAX), menorA)]
}

/** Das casas pedidas, quantas cabem num lugar deste tamanho. */
export function casasNoLugar(pedidas: number, escolhas: EscolhasDaCidade, jeito: JeitoDoPlano, semente: number, lados: Ponto = [MAP_SIDE_MAX, MAP_SIDE_MAX]): number {
  const [l, a] = terrenoDoFormato(pedidas, escolhas, jeito, semente)
  if (l <= lados[0] && a <= lados[1]) return pedidas
  const E = imperioDoFormato(escolhas, pedidas, false)
  return lembrado(JSON.stringify(['cabem', jeito, E, semente, lados]), () => {
    const cabem = cabemNoChao(planoDoFormato(raioQueCabe(jeito.qual, lados), sorteioDe(semente), jeito, E !== null, [lados[0], lados[1]]), E?.monumentos ?? null)
    let casas = cabem
    for (let k = 0; k < VOLTAS_DA_CONTA * 2; k += 1) casas = cabem / (1 + folgaDaCheia(casas, E !== null))
    return Math.max(0, Math.floor(Math.min(casas, pedidas) / DE_CEM_EM_CEM) * DE_CEM_EM_CEM)
  })
}
