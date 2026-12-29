/**
 * OS PORTÕES DA MURALHA (P32), por cima da passarela: a porta de verdade está embaixo dela, onde ninguém a veria. O portão de
 * grade tem o desenho dele: aberto, só a fenda por onde a grade desce, que o pintor já fez; fechado, as barras; trancado, o
 * cadeado. A porta comum e a dupla são a folha de sempre (`drawDoors.ts`), no tamanho da passagem. Cor, animação, som, fechadura
 * e seta saem do mesmo lugar que os das outras portas. O mesmo desenho no editor, na tela da jogadora e na imagem.
 */
import { Graphics } from 'pixi.js'
import { corPropriaDaPorta } from '../../lib/corDaPorta'
import { misturarCor } from '../../portas/animacoesDePorta'
import type { PortaoDePe } from '../../regras/cidade/portoes'
import { FENDA_DA_GRADE } from '../../texturas/cidade/pintorDaMuralha'
import type { DoorState, Wall } from '../../types/map'
import { createAnimadorDePortas, type MovimentoDasPortas, type PodeSoar } from '../animadorDePortas'
import { SELECTION_COLOR } from '../constants'
import { DOOR_LOCKED_COLOR, DOOR_PADLOCK_FILL, fechaduraDoSelo, pintarPortas, type PortaAnimando } from '../drawDoors'

const FERRO = 0x3b3f46
const FERRO_CLARO = 0x8d949d
const FUNDO_DA_GRADE = 0x15171a
/** Medidas em casas da grade da cidade. */
const GROSSURA_DA_GRADE = 0.62
const ENTRE_BARRAS = 0.42
const BARRA = 0.13
const MOLDURA = 0.12
/** Quanto a grade fica para dentro do vão, de cada lado. */
const FOLGA_DO_BATENTE = 0.3
const CADEADO = 0.5
/** A porta comum mede em pixels de tela; aqui ela é do tamanho da muralha: tantos desses pixels em cada casa. */
const PX_POR_CASA = 10
/** O alinhamento ao pixel, que é da porta de tela, fica fino demais para se notar. */
const RESOLUCAO = 16

export interface CaraDosPortoes {
  /** O que está na mão do mestre. */
  readonly escolhido?: string | null
  readonly porAtravessar?: ReadonlySet<string>
  /** Os que estão no meio do abrir ou fechar (`animadorDePortas.ts`). */
  readonly animando?: ReadonlyMap<string, PortaAnimando>
}

interface Ponto {
  readonly x: number
  readonly y: number
}

/** `u` corre ao longo da passagem e `v` para dentro da muralha, a partir do meio do portão. */
const pontoDo = ({ x, y, giro }: PortaoDePe) => (u: number, v: number): Ponto => ({ x: x + u * Math.cos(giro) - v * Math.sin(giro), y: y + u * Math.sin(giro) + v * Math.cos(giro) })
const caixaDo = (portao: PortaoDePe) => {
  const ponto = pontoDo(portao)
  return (u0: number, v0: number, u1: number, v1: number): Ponto[] => [ponto(u0, v0), ponto(u1, v0), ponto(u1, v1), ponto(u0, v1)]
}
const meiaPassagem = ({ vao }: PortaoDePe): number => Math.max(0.4, vao / 2 - FOLGA_DO_BATENTE)

const ehGrade = ({ door }: Wall): boolean => door?.kind === 'gate' && door.secret !== true

/** A porta deste portão no lugar em que ela aparece: na fenda, de batente a batente. */
function naFenda(portao: PortaoDePe): Wall {
  const [ponto, meia] = [pontoDo(portao), meiaPassagem(portao)]
  const [a, b] = [ponto(-meia, FENDA_DA_GRADE), ponto(meia, FENDA_DA_GRADE)]
  return { ...portao.parede, x1: a.x, y1: a.y, x2: b.x, y2: b.y }
}

/** `desceu`: 1 = a grade inteira na passagem, 0 = guardada na fenda. */
function desenharGrade(g: Graphics, portao: PortaoDePe, door: DoorState, desceu: number): void {
  const [caixa, meia, cor] = [caixaDo(portao), meiaPassagem(portao), corPropriaDaPorta(door)]
  const [barra, moldura] = cor === null ? [FERRO_CLARO, FERRO] : [cor, misturarCor(cor, FUNDO_DA_GRADE, 0.55)]
  const metade = (GROSSURA_DA_GRADE / 2) * desceu
  const [v0, v1] = [FENDA_DA_GRADE - metade, FENDA_DA_GRADE + metade]
  g.poly(caixa(-meia, v0, meia, v1)).fill({ color: FUNDO_DA_GRADE, alpha: 0.78 })
  const quantas = Math.max(2, Math.round((meia * 2) / ENTRE_BARRAS))
  for (let k = 0; k <= quantas; k += 1) {
    const u = -meia + (k / quantas) * meia * 2
    g.poly(caixa(u - BARRA / 2, v0, u + BARRA / 2, v1)).fill({ color: barra })
  }
  const beira = Math.min(MOLDURA, metade)
  for (const v of [v0, v1 - beira]) g.poly(caixa(-meia, v, meia, v + beira)).fill({ color: moldura })
}

function desenharCadeado(g: Graphics, portao: PortaoDePe): void {
  const c = CADEADO
  const alca = pontoDo(portao)(0, FENDA_DA_GRADE - c * 0.42)
  g.circle(alca.x, alca.y, c * 0.42).stroke({ width: 0.13, color: DOOR_LOCKED_COLOR })
  g.poly(caixaDo(portao)(-c * 0.62, FENDA_DA_GRADE - c * 0.4, c * 0.62, FENDA_DA_GRADE + c * 0.62)).fill({ color: DOOR_PADLOCK_FILL }).stroke({ width: 0.13, color: DOOR_LOCKED_COLOR })
}

/** Desenha os portões em `g`, em casas da grade da cidade. */
export function desenharPortoes(g: Graphics, portoes: readonly PortaoDePe[], { escolhido = null, porAtravessar, animando }: CaraDosPortoes = {}): void {
  g.clear()
  const grades = new Set<string>()
  for (const portao of portoes) {
    const { id, door } = portao.parede
    if (door === null || !ehGrade(portao.parede)) continue
    grades.add(id)
    // A grade só sobe e desce: da animação escolhida ela leva o tempo e o som.
    const andando = animando?.get(id)
    const desceu = andando === undefined ? Number(door.locked || !door.open) : 1 - andando.progresso
    if (desceu > 0) desenharGrade(g, portao, door, desceu)
    // Com cor própria ou fechadura, quem diz que está trancada é o mesmo sinal das outras portas.
    if (door.locked && corPropriaDaPorta(door) === null && fechaduraDoSelo(door) === undefined) desenharCadeado(g, portao)
  }
  const folhas = new Map([...(animando ?? [])].filter(([id]) => !grades.has(id)))
  pintarPortas(g, portoes.map(naFenda), null, PX_POR_CASA, RESOLUCAO, porAtravessar, folhas, (id) => (grades.has(id) ? GROSSURA_DA_GRADE / 2 : null))
  for (const portao of portoes) {
    if (portao.parede.id !== escolhido) continue
    const [u, v] = [portao.vao / 2, portao.largura / 2 + 0.4]
    g.poly(caixaDo(portao)(-u, -v, u, v)).stroke({ width: 0.2, color: SELECTION_COLOR })
  }
}

export interface PortoesNoPalco {
  readonly no: Graphics
  /** `cena`: o id do portão sai do lugar dele, e outra cena pode ter um igual. Trocou, nada anima. */
  atualizar: (cena: string, portoes: ReadonlyMap<string, PortaoDePe>, grade: number, cara?: Pick<CaraDosPortoes, 'escolhido' | 'porAtravessar'> & { readonly podeSoar?: PodeSoar }) => void
  destruir: () => void
}

/** Os portões na tela, com o abrir e o fechar das outras portas. Sem `movimento`, trocam de estado na hora. */
export function criarPortoesNoPalco(movimento?: MovimentoDasPortas): PortoesNoPalco {
  const no = new Graphics()
  no.label = 'portoesDaMuralha'
  let dePe: ReadonlyMap<string, PortaoDePe> = new Map()
  let cenaDeAntes = ''
  const animador = createAnimadorDePortas(movimento, {
    desenhar: (g, walls, escolhido, _escala, _resolucao, porAtravessar, animando) => desenharPortoes(g, walls.flatMap((w) => dePe.get(w.id) ?? []), { escolhido, porAtravessar, animando }),
  })
  return {
    no,
    atualizar(cena, portoes, grade, { escolhido = null, porAtravessar, podeSoar } = {}) {
      if (cena !== cenaDeAntes) animador.cancelar()
      cenaDeAntes = cena
      dePe = portoes
      no.scale.set(grade)
      animador.desenhar(no, [...portoes.values()].map((p) => p.parede), escolhido, 1, 1, porAtravessar, podeSoar)
    },
    destruir: animador.cancelar,
  }
}
