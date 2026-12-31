/** Cidades com mar erguidas sem a tela, para os testes: as escolhas de fábrica de cada tipo e o mapa a cada leva da obra. */
import { createEmptyMap } from '../../../lib/mapFactory'
import type { MapData } from '../../../types/map'
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { EscolhasDasIlhas } from '../../../types/mapa/cidadeDoMar'
import { chaoEmVolta } from '../emVolta/chaoEmVolta'
import { cenaDaObra } from '../pronta/caverna'
import { ESCOLHAS_DA_CIDADE } from '../pronta/escolhas'
import { lugarDaCidade, temMar, terrenoDaObra } from '../pronta/lugar'
import { comALeva, comecarAObra } from '../pronta/obra'
import { plantaDaCidade } from '../pronta/planta'
import { ESTILO_DE_FABRICA, MOINHOS_DE_FABRICA } from '../estilo'
import { COSTA_DE_FABRICA, ILHAS_DE_FABRICA, MAR_DE_FABRICA, enfeitesDoMar } from './escolhas'

export const GRADE = 64
export const COSTEIRA: EscolhasDaCidade = { ...ESCOLHAS_DA_CIDADE, tipo: 'costeira', costa: COSTA_DE_FABRICA, noMar: MAR_DE_FABRICA }
export const comIlhas = (muda: Partial<EscolhasDasIlhas>): EscolhasDaCidade => ({ ...ESCOLHAS_DA_CIDADE, tipo: 'arquipelago', ilhas: { ...ILHAS_DE_FABRICA, ...muda }, noMar: MAR_DE_FABRICA })
/** As mesmas escolhas com as casas brancas e estes moinhos. */
export const branca = (escolhas: EscolhasDaCidade, quantos: number, tamanho = 1): EscolhasDaCidade => ({ ...escolhas, estilo: ESTILO_DE_FABRICA, moinhos: { ...MOINHOS_DE_FABRICA, quantos, tamanho } })

/** O mapa a cada leva: o primeiro só tem a grama, o último, a cidade inteira. `map` = o que o mestre já tinha; ausente, um vazio. */
export function levasDaCidade(escolhas: EscolhasDaCidade, semente: number, map = createEmptyMap('mar', 'Mar', 60, 60, GRADE)): readonly MapData[] {
  const lugar = lugarDaCidade(map, escolhas.tamanhoDaPronta, escolhas, false, semente)
  if (lugar.tipo !== 'nasce') throw new Error(lugar.tipo)
  const levas = [terrenoDaObra(map, lugar, 'grama', chaoEmVolta(escolhas)).map]
  const planta = plantaDaCidade(lugar.casas, escolhas, semente, lugar.lados)
  // Como no programa: os enfeites da cidade com formato são os dela.
  const obra = comecarAObra(cenaDaObra(levas[0]), planta, lugar.origem, escolhas.formato === undefined ? undefined : enfeitesDoMar(escolhas), escolhas, semente)
  // Como no programa: a capital sem canal não traz água nenhuma, e o mar que já havia continua o mesmo.
  const mar = escolhas.formato === undefined && escolhas.tipo !== 'imperio' ? { agua: 'o-mar', navio: false, ...MAR_DE_FABRICA } : temMar(escolhas) ? { agua: 'o-mar', ...enfeitesDoMar(escolhas) } : undefined
  for (let anda = true; anda;) {
    anda = obra.passo()
    levas.push(comALeva(levas[levas.length - 1], structuredClone(obra.leva()), GRADE, mar))
  }
  return levas
}

export function cidadeErguida(escolhas: EscolhasDaCidade, semente: number, map?: MapData): MapData {
  const levas = levasDaCidade(escolhas, semente, map)
  return levas[levas.length - 1]
}
