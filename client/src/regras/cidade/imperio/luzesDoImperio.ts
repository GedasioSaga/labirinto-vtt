/**
 * AS LUZES DA CAPITAL (31/12/2026): a lanterna nas praças e nos pátios, o fogo na areia da arena e do circo, a cúpula que brilha e o clarão
 * na porta dos salões altos. Só na cidade com a cor da hora ligada: a que já estava no mapa segue com as luzes de sempre. Saem do que se
 * desenha, e a jogadora acende só o que conhece. Tudo em casas da grade da cidade. Pura.
 */
import type { BlocoDoQuintal, ObraDaCapital } from '../../../types/mapa/cidade'
import { lerBlocoDoQuintal } from '../blocoDoQuintal'
import { guardando, luz, type LuzDaCidade } from '../luzes'
import { doNumeros } from './corpos'

const [LANTERNA, CUPULA, PORTA] = [0xffb866, 0xffd696, 0xffc06c]
const PISOS_COM_LANTERNA: ReadonlySet<string> = new Set(['marmore', 'mosaico', 'lajota', 'areia'])
/** Em casas: o pátio menor que isto não tem lanterna no meio. São as 4 da pintura com folga: o monumento que gira encolhe um pouco para caber, e o jardim apagava. */
const MENOR_PATIO = 3.7
/** A que altura do comprimento da arena fica cada fogo. */
const NA_ARENA = [-0.3, 0, 0.3]
const MENOR_CUPULA = 6
/** O salão com clarão na porta: mais alto e mais largo que uma casa. */
const SALAO = { alto: 6, frente: 7, fundo: 4 }
const NA_FRENTE = 0.6

const dosPisos = guardando((bloco: BlocoDoQuintal) => lerBlocoDoQuintal(bloco).flatMap((p) => (p.tipo === 'piso' && PISOS_COM_LANTERNA.has(p.piso) && p.w > MENOR_PATIO && p.d > MENOR_PATIO ? [luz(p.x, p.y, 5.2, LANTERNA, 0.8)] : [])))

const daPilha = guardando((pilha: ObraDaCapital) => pilha.map(doNumeros).flatMap(({ x, y, giro, w, d, z1, topo }): LuzDaCidade[] => {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  if (topo === 'oval' || topo === 'pista') return NA_ARENA.map((t) => luz(x + co * w * t, y + si * w * t, 13, LANTERNA, 0.9))
  if (topo === 'cupula' && w > MENOR_CUPULA) return [luz(x, y, w * 0.9, CUPULA, 0.7)]
  const naPorta = d / 2 + NA_FRENTE
  return z1 > SALAO.alto && w > SALAO.frente && d > SALAO.fundo ? [luz(x - si * naPorta, y + co * naPorta, 4.6, PORTA, 0.85)] : []
}))

export const luzesDoImperio = (pilhas: readonly ObraDaCapital[], quintal: readonly BlocoDoQuintal[]): readonly LuzDaCidade[] => [...pilhas.flatMap(daPilha), ...quintal.flatMap(dosPisos)]
