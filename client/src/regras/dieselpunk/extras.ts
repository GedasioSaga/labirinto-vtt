/** O QUE LIGA OS ANDARES E ANDA NOS TRILHOS de um lugar pronto: a escada, o elevador, a linha e o trem, prontos para o mapa. Puro. */
import { BITOLA_DE_FABRICA } from '../ferrovia/tabelas'
import { lugarParaOTrem } from '../ferrovia/porNaLinha'
import { VELOCIDADE } from '../ferrovia/trem'
import { SEGUNDOS_DA_PLATAFORMA } from '../plataforma'
import type { Ponto } from '../cidade/contas'
import type { PlantaDoLugar } from '../lugares/planta'
import type { MapData, Plataforma, Stair } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import type { Trem } from '../../types/mapa/trens'

/** O trem do pátio anda devagar e espera na ponta, como quem manobra. */
const MARCHA_DE_MANOBRA = Math.max(VELOCIDADE.minima, 2)
const ESPERA_DE_MANOBRA = 14

interface OndeCai {
  readonly piso: number
  /** Da casa da planta ao px do mapa, com a entrada já virada. */
  readonly no: (p: Ponto) => { readonly x: number; readonly y: number }
  readonly novoId: () => string
  /** Os ids das linhas de antes, na mesma ordem: refeita, a linha é a mesma, e o trem e a estação que o mestre pôs nela continuam ali. */
  readonly linhas?: readonly string[]
}

export interface LigacoesDoLugar {
  readonly stairs: readonly Stair[]
  readonly plataformas: readonly Plataforma[]
  readonly trilhos: readonly Trilho[]
  readonly trens: readonly Trem[]
}

const noPiso = (piso: number): { piso?: number } => (piso === 0 ? {} : { piso })

export function ligacoesDaPlanta(map: MapData, { escadas = [], elevadores = [], trilhos = [], trem }: Pick<PlantaDoLugar, 'escadas' | 'elevadores' | 'trilhos' | 'trem'>, { piso, no, novoId, linhas: deAntes = [] }: OndeCai): LigacoesDoLugar {
  const { grid } = map
  const stairs = escadas.map(({ de, ate, largura, noAndar, leva }): Stair => {
    const [a, b] = [no(de), no(ate)]
    return { id: novoId(), shape: 'straight', direction: leva > noAndar ? 'up' : 'down', segments: [{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }], stepWidth: largura * grid, levaAoPiso: piso + leva, ...noPiso(piso + noAndar) }
  })
  const plataformas = elevadores.map(({ em: [x, y], largura, altura, paradas }): Plataforma => {
    const [a, b] = [no([x - largura / 2, y - altura / 2]), no([x + largura / 2, y + altura / 2])]
    const pisos = paradas.map((p) => piso + p)
    return {
      id: novoId(), x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), largura: Math.abs(b.x - a.x), altura: Math.abs(b.y - a.y),
      paradas: pisos, atual: piso, segundos: SEGUNDOS_DA_PLATAFORMA.padrao, aparencia: 'gaiola', jogadorChama: true,
    }
  })
  const linhas = trilhos.map(({ pontos, tipo }, i): Trilho => ({ id: deAntes[i] ?? novoId(), pontos: pontos.map(no), tipo, bitola: BITOLA_DE_FABRICA[tipo], ...noPiso(piso) }))
  const linha = trem === undefined ? undefined : linhas[trem.trilho]
  if (trem === undefined || linha === undefined) return { stairs, plataformas, trilhos: linhas, trens: [] }
  const vagoes = trem.vagoes.map((v) => ({ ...v, id: novoId() }))
  const lugar = lugarParaOTrem({ ...map, trilhos: [...(map.trilhos ?? []), ...linhas] }, linha.id, no(trem.em), vagoes)
  if (lugar.tipo !== 'cabe') return { stairs, plataformas, trilhos: linhas, trens: [] }
  return { stairs, plataformas, trilhos: linhas, trens: [{ id: novoId(), ...lugar.onde, vagoes, velocidade: MARCHA_DE_MANOBRA, ...(trem.sozinho === true ? { sozinho: { esperaS: ESPERA_DE_MANOBRA } } : {}) }] }
}
