import type { Prop } from '../types/map'
import { culatraDoCanhao } from './bocaDoCanhao'
import { pisoDe } from '../lib/pisoDaEntidade'
import { canhaoLigado, type FichaNoChao, type Ponto } from './canhao'
import { maoAlcancaPeca, type MapaDaMao } from './maoNaPeca'
import { alturaDaFichaNoMapa, alturaNoPonto, type FichaNoRelevo } from './relevo/altura'

/**
 * DE ONDE SE PEGA O CANHÃO (25/12/2026): a mesma conta no pedido (o mestre) e no botão (a página). A distância vai da ficha
 * à BEIRA da peça, girada e no tamanho em que ela está no mapa: medida até o meio, a peça comprida não se pegava pela
 * culatra. E a mão não atravessa parede: o que barra o passo barra a pega, a janela e a grade também.
 *
 * NA MURALHA, só pega quem está do lado da CULATRA. A ficha tem de alcançar um ponto da beira da peça e, dali, por dentro
 * dela, chegar à culatra, sem parede em nenhum dos dois trechos. Vale qualquer ponto ao alcance, e não só o mais perto: no
 * canhão torto, o mais perto de quem está dentro, junto da parede, já pode estar do lado de fora. A conta da parede é a
 * de toda peça em que se põe a mão (`maoNaPeca.ts`).
 *
 * NO ALTO (31/12/2026): a face da muralha com andar e a beira da montanha não são parede. O canhão lá em cima só se pega de lá de cima.
 */

/** Da beira da ficha à beira da peça, em casas: o 1,7 do protótipo (`regras.js:122`) sai do meio de uma ficha de tamanho 1. */
const PEGA_DE_PERTO_CASAS = 1.2
/** A ficha menor que uma casa alcança como a de uma casa. */
const RAIO_MINIMO_CASAS = 0.5
/** Quem já está com o canhão na mão vai este tanto além da pega sem largar, em casas: na beirada ele não pisca. */
export const FOLGA_DE_QUEM_SEGURA_CASAS = 0.25
/** A culatra é olhada este tanto para dentro da peça, em casas: em cima da linha da parede, vale o lado do meio dela. */
const CULATRA_PARA_DENTRO_CASAS = 0.15
/** De quanto acima ou abaixo do chão do canhão a ficha ainda o alcança, em quadrados: um degrau. */
const UM_DEGRAU = 1

export type RecusaDoPegar = 'Desligado' | 'Só o mestre usa este' | 'Chegue mais perto'
type PecaNoChao = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'piso' | 'mobilia'>
type FichaAoLado = Ponto & Pick<FichaNoChao, 'size'> & Omit<FichaNoRelevo, 'x' | 'y'>

/** A ficha está encostada no canhão, do lado de quem o usa? O piso da ficha quem confere é quem chama. */
export function encostadaNoCanhao(peca: PecaNoChao, ficha: FichaAoLado, map: MapaDaMao, folgaCasas = 0): boolean {
  if (Math.abs(alturaDaFichaNoMapa(map, { ...ficha, piso: pisoDe(peca) }) - alturaNoPonto(map, peca, pisoDe(peca))) > UM_DEGRAU) return false
  const alcance = (Math.max(RAIO_MINIMO_CASAS, (ficha.size ?? 1) / 2) + PEGA_DE_PERTO_CASAS + folgaCasas) * map.grid
  return maoAlcancaPeca(peca, ficha, map, alcance, culatraDoCanhao(peca, CULATRA_PARA_DENTRO_CASAS * map.grid))
}

/** Quem pode pegar: o mestre sempre (ligado); a jogadora só no canhão do grupo, com "todos", e encostada. */
export function podePegar(peca: PecaNoChao & Pick<Prop, 'canhao'>, quem: 'mestre' | FichaAoLado, map: MapaDaMao): RecusaDoPegar | null {
  if (!canhaoLigado(peca)) return 'Desligado'
  if (quem === 'mestre') return null
  if (peca.canhao.quem !== 'todos' || peca.canhao.lado !== 'grupo') return 'Só o mestre usa este'
  return encostadaNoCanhao(peca, quem, map) ? null : 'Chegue mais perto'
}
