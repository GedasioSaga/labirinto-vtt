import { Container, Graphics } from 'pixi.js'
import type { MapData, Prop } from '../types/map'
import { efeitosDaVersao } from '../lib/mobilia/efeitosDaPeca'
import { ehLuminoso } from '../lib/mobilia/luminosos'
import { naOrdemDeDesenho } from '../lib/mobilia/vistaTresQuartos'
import { cantosDoRetangulo } from '../regras/posicaoValida'
import { topoDoObjeto } from '../regras/topoDoObjeto'
import { sincronizarChamas, type ChamasDasFogueiras, type TelaDasChamas } from './chamasDasFogueiras'

/*
 * O QUE FICA POR CIMA DA LUZ (28/12/2026): na tela da jogadora todos os móveis saem num desenho só, e as luzes e as letras
 * das peças vão num nó por cima dele. O objeto posto na frente de uma placa tapava a placa e não o nome dela. Aqui os
 * móveis se dividem em andares: quem vem depois de uma peça que brilha e encosta nela sobe um andar, com o desenho próprio
 * dentro do nó das luzes, acima da luz que ele tapa. Sem ninguém na frente de luz nenhuma há um andar só, e a tela é a de
 * antes, sem nó a mais. No editor cada móvel já tem o desenho dele (`drawProps.ts`), e a luz fica logo acima.
 */

interface Caixa {
  readonly x1: number
  readonly x2: number
  readonly y1: number
  readonly y2: number
}

const encostam = (a: Caixa, b: Caixa): boolean => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

/** A caixa do objeto na tela, já com o que ele sobe na vista 3/4. */
function caixaNaTela(prop: Prop, props: readonly Prop[], vistaDosMoveis: MapData['vistaDosMoveis']): Caixa {
  const cantos = cantosDoRetangulo({ x: prop.x, y: prop.y, largura: prop.width, altura: prop.height, giro: prop.rotation ?? 0 })
  const xs = cantos.map(({ x }) => x)
  return { x1: Math.min(...xs), x2: Math.max(...xs), y1: topoDoObjeto(prop, { props, vistaDosMoveis }), y2: Math.max(...cantos.map(({ y }) => y)) }
}

/** A máquina também, na versão que mexe ou acende: a roda e o clarão são desenhados por cima da imagem dela. O cano reto, não: um esgoto inteiro é um desenho só. */
const saiPorCima = (prop: Prop): boolean => ehLuminoso(prop.mobilia) || efeitosDaVersao(prop.mobilia, prop.mobiliaVersao) !== null

/** Os móveis por andar, na ordem de desenho: o primeiro é o desenho de sempre; cada um dos outros vai por cima das luzes dos de baixo. */
export function andaresDaLuz(itens: readonly Prop[], vistaDosMoveis: MapData['vistaDosMoveis']): readonly (readonly Prop[])[] {
  if (!itens.some(saiPorCima)) return [itens]
  const naOrdem = naOrdemDeDesenho(itens, vistaDosMoveis)
  const andares: Prop[][] = [[]]
  /** Quem empurra para cima quem encosta nele depois: a peça que brilha, um andar; a que já subiu, para o andar dela. */
  const empurram: { readonly caixa: Caixa; readonly para: number }[] = []
  for (const prop of naOrdem) {
    const brilha = saiPorCima(prop)
    if (!brilha && empurram.length === 0) {
      andares[0].push(prop)
      continue
    }
    const caixa = caixaNaTela(prop, itens, vistaDosMoveis)
    const andar = empurram.reduce((maior, { caixa: outra, para }) => (para > maior && encostam(caixa, outra) ? para : maior), 0)
    if (andares[andar] === undefined) andares[andar] = []
    andares[andar].push(prop)
    if (brilha || andar > 0) empurram.push({ caixa, para: brilha ? andar + 1 : andar })
  }
  return andares
}

/** Os desenhos dos andares de cima de cada nó de luzes; o nó que sai da tela leva os dele. */
const DESENHOS = new WeakMap<Container, Graphics[]>()

export interface PinturaDosAndares {
  readonly tela: TelaDasChamas
  /** Pinta a lista no desenho e devolve quantos móveis saíram. */
  readonly pintar: (desenho: Graphics, lista: readonly Prop[]) => number
}

/** Põe no nó as luzes de todos os andares e, entre elas, os móveis dos andares de cima; devolve quantos móveis pintou aqui. */
export function sincronizarPorAndar(chamas: Pick<ChamasDasFogueiras, 'colocar' | 'podar'>, no: Container, andares: readonly (readonly Prop[])[], { tela, pintar }: PinturaDosAndares): number {
  const [doChao, ...deCima] = andares
  const desenhos = DESENHOS.get(no) ?? []
  for (const sobra of desenhos.splice(deCima.length)) sobra.destroy()
  sincronizarChamas(chamas, no, andares.length > 1 ? andares.flat() : doChao, tela)
  if (deCima.length === 0) return 0
  DESENHOS.set(no, desenhos)
  return deCima.reduce((pintados, lista, n) => {
    desenhos[n] ??= new Graphics({ label: 'moveisPorCimaDaLuz' })
    no.addChild(desenhos[n])
    const quantos = pintar(desenhos[n], lista)
    // As luzes de quem subiu vêm logo acima do desenho deles, e embaixo do andar seguinte.
    for (const prop of lista) {
      const luz = chamas.colocar(prop, tela)
      if (luz !== null) no.addChild(luz)
    }
    return pintados + quantos
  }, 0)
}
