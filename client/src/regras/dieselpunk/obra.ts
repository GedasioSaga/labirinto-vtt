/**
 * A OBRA DE UM LUGAR DO DIESELPUNK: a dos lugares prontos com o que a indústria pede a mais, o cômodo que reserva as próprias paredes, a peça
 * encostada nelas, a solta no meio, a porta com o vão livre dos dois lados e o andar de cima ou de baixo. Pura.
 */
import type { TipoMobilia } from '../../types/map'
import type { EscolhasDoLugar, TipoDoDieselpunk } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { comecarObra, type AndarDaPlanta, type GenteDaPlanta, type JeitoDaPeca, type MuroDaPlanta, type PlantaDoLugar, type SalaDaPlanta } from '../lugares/planta'

export interface PedidoDaIndustria extends Pick<EscolhasDoLugar, 'tamanho' | 'semente' | 'chamines' | 'estado' | 'hora'> {
  readonly tipo: TipoDoDieselpunk
}

/** Um retângulo da planta, em casas. */
export interface Comodo {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}
export type LadoDoComodo = 'norte' | 'leste' | 'sul' | 'oeste'

/** O que a parede toma do chão, em casas, e o vão que a peça deixa dela. */
const GROSSURA = 0.36
const DA_PAREDE = 0.22
const GIRO_DO_LADO: Readonly<Record<LadoDoComodo, number>> = { norte: 0, leste: 90, sul: 180, oeste: 270 }

const ENTULHO: readonly TipoMobilia[] = ['escombrosDePedra', 'monteDeEntulho', 'vigaCaida', 'sucataChapas', 'caixaQuebrada', 'monteDeEntulho']
const MEDIDAS_DO_PASSO = 0.35

export const comodo = (x0: number, y0: number, x1: number, y1: number): Comodo => ({ x0, y0, x1, y1 })

export function obraDaIndustria(semente: number, largura: number, altura: number) {
  const o = comecarObra(semente, largura, altura)

  const reservarParede = ([ax, ay]: Ponto, [bx, by]: Ponto): void => o.reservarCaixa([(ax + bx) / 2, (ay + by) / 2], Math.hypot(bx - ax, by - ay) + GROSSURA, GROSSURA, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI)

  /** O cômodo de quatro cantos. As arestas de `semParede` (0 norte, 1 leste, 2 sul, 3 oeste) ficam por conta de um muro ou do vizinho. */
  const quarto = ({ x0, y0, x1, y1 }: Comodo, jeito: Omit<SalaDaPlanta, 'pontos' | 'redonda' | 'teto'>): number => {
    const pontos: readonly Ponto[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
    pontos.forEach((p, i) => {
      if (jeito.semParede?.includes(i) !== true) reservarParede(p, pontos[(i + 1) % 4])
    })
    return o.sala({ ...jeito, pontos, redonda: false, teto: 'telhas' })
  }
  const muro = (m: MuroDaPlanta): void => {
    o.muro(m)
    reservarParede(m.de, m.ate)
  }
  /** A porta numa parede deitada (norte ou sul) ou em pé, com o chão livre dos dois lados. */
  const porta = (em: Ponto, vao: number, tipo: 'normal' | 'double' | 'gate', parede: 'deitada' | 'emPe'): void => {
    o.porta({ em, vao, tipo })
    const [dx, dy] = parede === 'deitada' ? [0, 1.5] : [1.5, 0]
    o.passagem(Math.max(0.5, vao / 2 - 0.1), [[em[0] - dx, em[1] - dy], [em[0] + dx, em[1] + dy]])
  }

  const cabeNo = (c: Comodo, tipo: TipoMobilia, em: Ponto, jeito: JeitoDaPeca): boolean => {
    const [w, h] = o.medida(tipo, jeito)
    const a = ((jeito.giro ?? 0) * Math.PI) / 180
    const mx = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2
    const my = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2
    return em[0] - mx >= c.x0 && em[0] + mx <= c.x1 && em[1] - my >= c.y0 && em[1] + my <= c.y1 && o.cabe(tipo, em, jeito)
  }
  /** No meio do cômodo, no livre mais perto do ponto. `null` = não coube. */
  const solto = (c: Comodo, tipo: TipoMobilia, [x, y]: Ponto, jeito: JeitoDaPeca = {}, longe = 2.4): Ponto | null => {
    const comFolga: JeitoDaPeca = { folga: 0.2, ...jeito }
    for (let r = 0; r <= longe; r += MEDIDAS_DO_PASSO) {
      const volta = r === 0 ? 1 : Math.ceil((Math.PI * 2 * r) / 0.6)
      const comeco = o.sorte() * Math.PI * 2
      for (let i = 0; i < volta; i += 1) {
        const em: Ponto = [x + Math.cos(comeco + (i / volta) * Math.PI * 2) * r, y + Math.sin(comeco + (i / volta) * Math.PI * 2) * r]
        if (!cabeNo(c, tipo, em, comFolga)) continue
        o.peca(tipo, em, comFolga)
        return em
      }
    }
    return null
  }
  /** Encostada na parede de um lado, com a frente para dentro, no livre mais perto da fração `t` dela. */
  const naParede = (c: Comodo, lado: LadoDoComodo, tipo: TipoMobilia, t: number, jeito: JeitoDaPeca = {}): Ponto | null => {
    const deitada = lado === 'norte' || lado === 'sul'
    const [, h] = o.medida(tipo, jeito)
    const [de, ate] = deitada ? [c.x0, c.x1] : [c.y0, c.y1]
    const fundo = h / 2 + DA_PAREDE
    const deste = lado === 'norte' ? c.y0 + fundo : lado === 'sul' ? c.y1 - fundo : lado === 'oeste' ? c.x0 + fundo : c.x1 - fundo
    const comFolga: JeitoDaPeca = { folga: 0.03, ...jeito, giro: GIRO_DO_LADO[lado] }
    for (let k = 0; k <= (ate - de) / 0.3; k += 1) {
      const v = de + (ate - de) * t + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.3
      const em: Ponto = deitada ? [v, deste] : [deste, v]
      if (!cabeNo(c, tipo, em, comFolga)) continue
      o.peca(tipo, em, comFolga)
      return em
    }
    return null
  }
  /** Uma mesa e a cadeira de quem trabalha nela, no lado da frente ou no de trás. */
  const mesaComCadeira = (c: Comodo, tipo: TipoMobilia, em: Ponto, jeito: JeitoDaPeca, cadeira: TipoMobilia, versao?: string): void => {
    const la = solto(c, tipo, em, { folga: 0.75, ...jeito })
    if (la === null) return
    const a = (((jeito.giro ?? 0) + 90) * Math.PI) / 180
    const longe = o.medida(tipo, jeito)[1] / 2 + 0.42
    solto(c, cadeira, [la[0] + Math.cos(a) * longe, la[1] + Math.sin(a) * longe], { giro: (jeito.giro ?? 0) + 180 + o.entre(-14, 14), folga: 0.04, ...(versao === undefined ? {} : { versao }) }, 0.4)
  }
  const entulhar = (c: Comodo, quantos: number): void => {
    for (let i = 0; i < quantos; i += 1) solto(c, o.escolhe(ENTULHO), [o.entre(c.x0 + 1, c.x1 - 1), o.entre(c.y0 + 1, c.y1 - 1)], { giro: o.entre(0, 360), folga: 0.12 })
  }
  /** As chaminés, uma por lugar da lista, com alturas diferentes. */
  const chamines = (c: Comodo, quantas: number, onde: readonly Ponto[]): void => {
    for (let i = 0; i < quantas; i += 1) solto(c, 'chamineDeFabrica', onde[i % onde.length], { giro: o.entre(0, 360), versao: o.escolhe(['media', 'alta', 'baixa', 'media']), folga: 0.35 }, 7)
  }
  /** Um retângulo de chão; `dentro` = por cima do chão do cômodo. */
  const chao = (c: Comodo, material: string, borda = 0.35, dentro = false): void => o.canteiro([[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]], material, borda, dentro)

  const andar = (desnivel: number, gente: readonly GenteDaPlanta[], visitas: readonly Ponto[]): AndarDaPlanta => {
    const { chaos, salas, muros, portas, objetos } = o.pronta(gente, [0, 0], visitas)
    return { desnivel, chaos, salas, muros, portas, objetos, gente, visitas }
  }
  return { ...o, quarto, muro, porta, solto, naParede, mesaComCadeira, entulhar, chamines, chao, andar }
}

export type ObraDaIndustria = ReturnType<typeof obraDaIndustria>
export type Industria = (pedido: PedidoDaIndustria) => PlantaDoLugar
