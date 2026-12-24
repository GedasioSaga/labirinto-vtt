import { createEmptyMap } from '../../lib/mapFactory'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { MapData, Prop, RegionPoint } from '../../types/map'
import type { Epoca } from '../../types/mapa/epoca'
import { portasDaSemente } from './aceiteNoMundo.testkit'
import { mobiliarSala } from './aplicar'
import type { OpcoesDoArranjo } from './arranjo'
import { conferirSala, type Falta } from './regua/faltas'
import type { ModeloDaRegua } from './regua/tabela'
import { formaDeL, GRADE_DE_PROVA as G, retangulo, salaDeProva, type PortaDeProva } from './salasDeProva.fixture'

/*
 * O ACEITE DO ESCRITÓRIO, DA DELEGACIA E DA CELA (22/12/2026, item 17): a sala mobiliada pelo caminho do app
 * (`mobiliarSala`) e julgada pela régua do Mobiliar (`regua/faltas.ts`), com as portas sorteadas dos outros aceites.
 */

const PADROES = ['pobre', 'medio', 'rico'] as const
const QUANTIDADES = ['pouca', undefined, 'cheia'] as const
export const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']

export interface SalaMobiliada {
  readonly mapa: MapData
  /** Os móveis de chão e de parede, sem o que fica em cima deles. */
  readonly moveis: readonly Prop[]
  readonly faltas: readonly Falta[]
}

interface Pedido {
  readonly modelo: ModeloDaRegua
  readonly semente: number
  readonly epoca: Epoca
  readonly largura: number
  readonly altura: number
  /** O L em vez do retângulo, com esta porta. */
  readonly emL?: PortaDeProva
  readonly opcoes?: Partial<OpcoesDoArranjo>
}

/** A sala vazia do pedido, com as paredes e as portas dela. */
function salaVazia(p: Pedido): MapData {
  const pontos: readonly RegionPoint[] = p.emL === undefined ? retangulo(p.largura, p.altura) : formaDeL(p.largura, p.altura)
  const portas = p.emL === undefined ? portasDaSemente(p.semente, p.largura, p.altura) : [p.emL]
  const { mapa } = salaDeProva({ nome: 'sala', pontos, portas }, { material: p.epoca === 'medieval' ? 'madeira' : 'tijolo', thickness: 'medium' })
  return { ...createEmptyMap('mapa', 'Prova', (p.largura + 7) * G, (p.altura + 5) * G, G), regions: mapa.regions, walls: mapa.walls }
}

/** A sala mobiliada; `opcoes` ausente = a riqueza e a quantidade giram com a semente. */
export function mobiliada(p: Pedido): SalaMobiliada {
  const opcoes = p.opcoes ?? { padrao: PADROES[Math.floor(p.semente / 4) % 3], quantidade: QUANTIDADES[p.semente % 3] }
  let n = 0
  const r = mobiliarSala(salaVazia(p), { salaId: 'sala', modeloId: p.modelo, modo: 'trocar', vez: p.semente, opcoes: { epoca: p.epoca, ...opcoes } }, () => `p${(n += 1)}`)
  const faltas = conferirSala({ mapa: r.map, salaId: 'sala', modelo: p.modelo, epoca: p.epoca }) ?? []
  return { mapa: r.map, moveis: r.map.props.filter((m) => m.emCima === undefined), faltas }
}

/** As salas do aceite: cada tamanho, com as sementes de 1 a `sementes`, nas duas épocas. */
export function salasDoAceite(modelo: ModeloDaRegua, tamanhos: readonly (readonly [number, number])[], sementes: number): SalaMobiliada[] {
  return tamanhos.flatMap(([largura, altura]) => Array.from({ length: sementes }, (_, k) => EPOCAS.map((epoca) => mobiliada({ modelo, semente: k + 1, epoca, largura, altura }))).flat())
}

/** De 0 a 1: a parte das salas em que `vale`. */
export const parte = (salas: readonly SalaMobiliada[], vale: (s: SalaMobiliada) => boolean): number => (salas.length === 0 ? 0 : salas.filter(vale).length / salas.length)

/** O maior número de salas com os móveis nos mesmos lugares (a variedade: 1 = nenhuma igual a outra). */
export function maisRepetida(salas: readonly SalaMobiliada[]): number {
  const vezes = new Map<string, number>()
  for (const s of salas) {
    const chave = s.moveis.map((m) => `${m.mobilia}@${Math.round(m.x / G)},${Math.round(m.y / G)}`).sort().join('|')
    vezes.set(chave, (vezes.get(chave) ?? 0) + 1)
  }
  return Math.max(0, ...vezes.values())
}

/** Da caixa da peça às 4 paredes da sala retangular, em casas, da mais perto à mais longe (até o eixo da parede). */
export function ateAsParedes(s: SalaMobiliada, p: Prop): number[] {
  const contorno = s.mapa.regions[0].points
  const giro = ((p.rotation ?? 0) * Math.PI) / 180
  const [c, n] = [Math.abs(Math.cos(giro)), Math.abs(Math.sin(giro))]
  const [mx, my] = [(c * p.width + n * p.height) / 2, (n * p.width + c * p.height) / 2]
  const [xs, ys] = [contorno.map((q) => q.x), contorno.map((q) => q.y)]
  return [p.x - mx - Math.min(...xs), Math.max(...xs) - p.x - mx, p.y - my - Math.min(...ys), Math.max(...ys) - p.y - my].map((d) => d / G).sort((a, b) => a - b)
}

export const ehMesa = (p: Prop): boolean => p.mobilia !== undefined && usoDoObjeto(p.mobilia)?.papel === 'mesa'
/** Onde o preso dorme: a cama, o catre, o beliche ou o banco de pedra. */
export const ehCama = (p: Prop): boolean => /cama|catre|beliche|bancoDePedra/i.test(p.mobilia ?? '')
