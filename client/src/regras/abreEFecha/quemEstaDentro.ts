/**
 * QUEM ESTÁ PRESO (ideia 8, 27/12/2026): as peças de uma casa, com barras em cima, que têm uma ficha dentro, e o tubo com uma ficha embaixo. É delas que as barras se
 * desenham por cima da ficha (`pixi/passagens/barrasPorCima.ts`). Cada tela passa os objetos e as fichas que ELA tem: a da jogadora,
 * só o recorte dela, e por isso a barra por cima nunca conta que há alguém onde ela não vê.
 */
import type { Prop, Token } from '../../types/map'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { temCorpo } from '../veiculo/corpo'
import { abreEFechaLigado, naPlantaDaPeca } from './estado'
import { pecaQueAbre } from './tabela'

const NENHUMA: readonly Prop[] = []

/** O tubo gigante passa por cima da ficha, no tamanho que o mestre deu a ele: a régua dele é a pegada inteira. */
export const cobreQuemPassa = (prop: Pick<Prop, 'mobilia'>): boolean => prop.mobilia === 'tuboGigante'
const DO_TUBO = { largura: 2, altura: 2 }

/** As peças com o meio de uma ficha na pegada delas, no mesmo piso. O veículo com corpo é maior que a jaula: não entra. */
export function pecasComFichaDentro(props: readonly Prop[], fichas: readonly Token[]): readonly Prop[] {
  const comBarras = props.filter((prop) => cobreQuemPassa(prop) || (pecaQueAbre(prop.mobilia)?.barrasPorCima === true && abreEFechaLigado(prop)))
  if (comBarras.length === 0) return NENHUMA
  return comBarras.filter((prop) => {
    const peca = pecaQueAbre(prop.mobilia) ?? DO_TUBO
    return fichas.some((ficha) => {
      if (pisoDe(ficha) !== pisoDe(prop) || temCorpo(ficha)) return false
      const { x, y } = naPlantaDaPeca(prop, peca.largura, peca.altura, ficha)
      return Math.abs(x) < peca.largura / 2 && Math.abs(y) < peca.altura / 2
    })
  })
}
