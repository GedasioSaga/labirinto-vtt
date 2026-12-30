/**
 * A CAVERNA NA TELA DA JOGADORA: só as células que o recorte trouxe, sob a máscara do que ela conhece. O que ela não conhece é
 * pintado com o valor da célula vista mais perto (`celulasDoPedaco`): a pedra continua até sumir na névoa, sem dizer onde a parede
 * acaba nem o que há do outro lado.
 *
 * A névoa corta na linha da rocha, e a face da pedra fica do lado de lá: `faixasDaRocha` descobre um palmo dela em cada trecho de
 * beira que ela vê ou lembra.
 */
import { Container, Graphics } from 'pixi.js'
import { dentroDoAnel } from '../../lib/faixasDoPoligono'
import type { Caixa } from '../../lib/texturas'
import { criarCavernaNoPalco, type CavernaNoPalco } from '../../pixi/caverna/cavernaNoPalco'
import { criarMargemMolhada } from '../../pixi/caverna/margemMolhada'
import type { ParedeDaPenumbra } from '../../pixi/mapaDePenumbra'
import { CELULAS, DESCONHECIDA, medidaDaMalha } from '../../regras/caverna/malha'
import { rochasDoMapa, type RochaDePe } from '../../regras/caverna/paredes'
import { salasDaCaverna } from '../../regras/caverna/salas'
import { DEGRAU_DE_FABRICA } from '../../regras/relevo/comACaverna'
import type { CavernaParaPintar } from '../../texturas/caverna/cenaDaPintura'
import type { MapData, RegionPoint } from '../../types/map'
import { prefersReducedMotion } from './constantes'

/** Quanto da face da pedra aparece para dentro da beira, em quadrados. */
const FACE_A_VISTA = 1.4
/**
 * A que distância da beira, do lado aberto, se pergunta se ela está à vista, em quadrados: encostado nela, e uma célula para cá.
 * Só com o de perto, a pedra que se vê de raspão ficava com um pedaço escuro de corte reto.
 */
const DO_LADO_DE_CA = 0.06
const UMA_CELULA = 1 / CELULAS
/** Na quina a faixa estica para não abrir um vão, até isto. */
const ESTICA_ATE = 2.5

export interface CavernaNaCena {
  atualizar: (map: MapData) => void
  ajustarAVista: (vista: Caixa | null) => void
  /** As faixas da pedra que a última névoa descobriu. */
  naNevoa: readonly FaixaDaRocha[]
  /** As da caverna do piso de baixo, vistas de cima. */
  deBaixoNaNevoa?: readonly FaixaDaRocha[]
}

export interface FaixaDaRocha {
  /** Os pontos do lado aberto, no meio do trecho, em que se pergunta se ela está à vista. */
  readonly deCa: readonly RegionPoint[]
  readonly face: RegionPoint[]
}

export const SEM_FAIXAS: readonly FaixaDaRocha[] = []
const deCadaRocha = new WeakMap<RochaDePe, readonly FaixaDaRocha[]>()

const rochaDela = (map: MapData): RochaDePe | undefined => (map.cavernaVista === undefined ? undefined : rochasDoMapa(map)[0])

/** A face da pedra em cada trecho de beira que ela conhece. A mesma caverna devolve a MESMA lista. */
export function faixasDaRocha(map: MapData): readonly FaixaDaRocha[] {
  const rocha = rochaDela(map)
  if (rocha === undefined) return SEM_FAIXAS
  const prontas = deCadaRocha.get(rocha)
  if (prontas !== undefined) return prontas
  // A volta anda com a rocha à direita. Em cada ponta a faixa sai pela média dos dois trechos que se encontram nela.
  const chave = (x: number, y: number): string => `${Math.round(x * 8)},${Math.round(y * 8)}`
  const pontas = new Map<string, { x: number; y: number }>()
  const trechos = rocha.paredes.flatMap(({ x1, y1, x2, y2 }) => {
    const comprido = Math.hypot(x2 - x1, y2 - y1)
    if (comprido < 1e-6) return []
    const [nx, ny] = [-(y2 - y1) / comprido, (x2 - x1) / comprido]
    for (const k of [chave(x1, y1), chave(x2, y2)]) {
      const soma = pontas.get(k) ?? { x: 0, y: 0 }
      pontas.set(k, { x: soma.x + nx, y: soma.y + ny })
    }
    return [{ x1, y1, x2, y2, nx, ny }]
  })
  const fundo = FACE_A_VISTA * rocha.grade
  const paraDentro = (x: number, y: number, nx: number, ny: number): RegionPoint => {
    const soma = pontas.get(chave(x, y)) ?? { x: nx, y: ny }
    const tamanho = Math.hypot(soma.x, soma.y)
    const [ux, uy] = tamanho < 1e-6 ? [nx, ny] : [soma.x / tamanho, soma.y / tamanho]
    const quanto = Math.min(ESTICA_ATE, 1 / Math.max(1e-6, ux * nx + uy * ny)) * fundo
    return { x: x + ux * quanto, y: y + uy * quanto }
  }
  const lado = DO_LADO_DE_CA * rocha.grade
  const faixas = trechos.map(({ x1, y1, x2, y2, nx, ny }): FaixaDaRocha => ({
    deCa: [lado, UMA_CELULA * rocha.grade].map((d) => ({ x: (x1 + x2) / 2 - nx * d, y: (y1 + y2) / 2 - ny * d })),
    // Um fio para o lado aberto: sem ele sobra um risco escuro entre o anel da visão e a pedra.
    face: [{ x: x1 - nx * lado, y: y1 - ny * lado }, { x: x2 - nx * lado, y: y2 - ny * lado }, paraDentro(x2, y2, nx, ny), paraDentro(x1, y1, nx, ny)],
  }))
  deCadaRocha.set(rocha, faixas)
  return faixas
}

/** As faixas que encostam no que ela vê agora. */
export function faixasAVista(faixas: readonly FaixaDaRocha[], aneis: readonly RegionPoint[][]): FaixaDaRocha[] {
  const caixas = aneis.map((anel) => {
    const [xs, ys] = [anel.map((p) => p.x), anel.map((p) => p.y)]
    const [menor, maior] = [(v: number[]): number => v.reduce((a, b) => Math.min(a, b), Infinity), (v: number[]): number => v.reduce((a, b) => Math.max(a, b), -Infinity)]
    return { anel, x0: menor(xs), y0: menor(ys), x1: maior(xs), y1: maior(ys) }
  })
  return faixas.filter(({ deCa }) => caixas.some((c) => deCa.some((p) => p.x >= c.x0 && p.x <= c.x1 && p.y >= c.y0 && p.y <= c.y1 && dentroDoAnel(p, c.anel))))
}

const paredesDe = new WeakMap<RochaDePe, readonly ParedeDaPenumbra[]>()
const SEM_PAREDES: readonly ParedeDaPenumbra[] = []

/** A face da pedra como parede grossa para a borda macia da penumbra: o eixo dela é o meio da faixa, e não a beira. */
export function rochaNaPenumbra(map: MapData): readonly ParedeDaPenumbra[] {
  const rocha = rochaDela(map)
  if (rocha === undefined) return SEM_PAREDES
  const prontas = paredesDe.get(rocha)
  if (prontas !== undefined) return prontas
  const espessura = FACE_A_VISTA * rocha.grade
  const paredes = rocha.paredes.flatMap(({ x1, y1, x2, y2 }): ParedeDaPenumbra[] => {
    const comprido = Math.hypot(x2 - x1, y2 - y1)
    if (comprido < 1e-6) return []
    const [dx, dy] = [(-(y2 - y1) / comprido) * (espessura / 2), ((x2 - x1) / comprido) * (espessura / 2)]
    return [{ x1: x1 + dx, y1: y1 + dy, x2: x2 + dx, y2: y2 + dy, espessura }]
  })
  paredesDe.set(rocha, paredes)
  return paredes
}

const SEM_PASSAGENS: CavernaParaPintar['passagens'] = []
/** A caverna do recorte, pronta para pintar; `null` = ela não conhece nenhuma. */
function cavernaDoRecorte(map: MapData): CavernaParaPintar | null {
  const { cavernaVista, caraDaCaverna } = map
  if (cavernaVista === undefined || cavernaVista.length === 0 || caraDaCaverna === undefined) return null
  const { grade, grao, aparencia, degrau = DEGRAU_DE_FABRICA, passagens = SEM_PASSAGENS } = caraDaCaverna
  return { ...medidaDaMalha(map, grade), grade, grao, aparencia, blocos: cavernaVista, falta: DESCONHECIDA, salas: salasDaCaverna(map.regions, null, grade), degrau, passagens }
}

/** Uma faixa da cena dela sob uma máscara. O relevo com altura (`alturasNaCena.ts`) usa a mesma. */
export function faixaDaCaverna(nome: string, conhecido: Graphics): { readonly mascara: Graphics; readonly no: Container } {
  const mascara = new Graphics(conhecido.context)
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.visible = false
  no.mask = mascara
  return { mascara, no }
}

/** O pintor só nasce na primeira célula: a cena sem caverna não paga. */
export function montarCavernaNaCena(
  el: HTMLElement,
  conhecido: Graphics,
  pedir: () => void,
): { readonly cavernaChaoMask: Graphics; readonly cavernaChao: Container; readonly cavernaRochaMask: Graphics; readonly cavernaRocha: Container; readonly caverna: CavernaNaCena } {
  const chao = faixaDaCaverna('cavernaChao', conhecido)
  const rocha = faixaDaCaverna('cavernaRocha', conhecido)
  const margem = criarMargemMolhada()
  chao.no.addChild(margem.no)
  let palco: CavernaNoPalco | null = null
  let vista: Caixa | null = null
  let temCaverna = false
  let desenhado: readonly unknown[] = []
  const contar = (): void => {
    const conta = palco?.conta()
    el.dataset.azulejosDaCaverna = String(conta?.naVista ?? 0)
    el.dataset.cavernaFaltam = String(conta?.faltam ?? 0)
  }
  rocha.no.on('destroyed', () => palco?.destruir())
  return {
    cavernaChaoMask: chao.mascara,
    cavernaChao: chao.no,
    cavernaRochaMask: rocha.mascara,
    cavernaRocha: rocha.no,
    caverna: {
      atualizar(map) {
        const temMargem = margem.atualizar(map.aguas ?? [], map.grid)
        chao.no.visible = temCaverna || temMargem
        const agora = [map.id, map.cavernaVista, map.caraDaCaverna, map.regions, map.width, map.height, map.grid]
        if (agora.every((v, i) => v === desenhado[i])) return
        desenhado = agora
        const caverna = cavernaDoRecorte(map)
        if (caverna !== null && palco === null) {
          palco = criarCavernaNoPalco({
            semMovimento: prefersReducedMotion,
            aoMudar: () => {
              contar()
              pedir()
            },
          })
          palco.ajustarAVista(vista)
          chao.no.addChildAt(palco.chao, 0)
          rocha.no.addChild(palco.rocha)
        }
        temCaverna = caverna !== null
        chao.no.visible = temCaverna || temMargem
        rocha.no.visible = temCaverna
        palco?.atualizar(caverna, map.id)
        contar()
      },
      ajustarAVista(nova) {
        vista = nova
        palco?.ajustarAVista(nova)
      },
      naNevoa: SEM_FAIXAS,
    },
  }
}
