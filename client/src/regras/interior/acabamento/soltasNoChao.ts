import { ehMovelDoChao } from '../../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { TipoMobilia } from '../../../types/map'
import { noLugarValido } from '../../posicaoValida'
import { contextoDaGrade, type PecaPosta } from '../colocacao'
import type { GradeDaSala } from '../gradeDaSala'
import { pende, pousaNoTampo } from './penduradas'
import { ehMovelDeApoio, naPegada, tampoDe } from './superficies'

/*
 * COISA DE MESA NO CHÃO (22/12/2026, item 15): algumas arrumações põem a máquina de escrever ou a vela AO LADO da mesa, e
 * a peça "de cima" não confere com as outras: ela sai no chão, às vezes meio dentro da cama. No chão só fica a vela, e
 * inteira fora dos móveis (a do catre do pobre, as do templo); a que está encostada na mesa era para estar nela.
 */

const VELA: TipoMobilia = 'velaNoPires'
/** Até onde, da beira do móvel de apoio, a vela no chão é a dele, em casas. */
const AO_LADO_CASAS = 0.6

const seguraCoisas = (m: PecaPosta): boolean => ehMovelDeApoio(m.tipo) || tampoDe(m) !== undefined || ['mesa', 'balcao'].includes(usoDoObjeto(m.tipo)?.papel ?? '')

/** As peças sem o que é de mesa e caiu no chão. */
export function semCoisaDeMesaNoChao(g: GradeDaSala, pecas: readonly PecaPosta[]): PecaPosta[] {
  if (!pecas.some(pousaNoTampo)) return [...pecas]
  const moveis = pecas.filter((m) => !pousaNoTampo(m) && !pende(m) && !ehMovelDoChao(m.tipo))
  const apoios = moveis.filter(seguraCoisas)
  const cx = contextoDaGrade(g) ?? { paredes: [], portas: [], lado: g.lado }
  const folga = 2 * AO_LADO_CASAS * g.lado
  return pecas.flatMap((q) => {
    if (!pousaNoTampo(q) || apoios.some((m) => naPegada(m, q))) return [q]
    if (q.tipo !== VELA || apoios.some((m) => naPegada({ ...m, largura: m.largura + folga, altura: m.altura + folga }, q))) return []
    const lugar = noLugarValido(q, { ...cx, outras: moveis })
    return lugar === null ? [] : [{ ...q, x: lugar.x, y: lugar.y }]
  })
}
