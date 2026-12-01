import { Container, Graphics, type Ticker } from 'pixi.js'
import type { Casa } from '../lib/batalha/area'
import type { ArmadilhaParaJogador, MuralhaDaZona, ZonaDaBatalha } from '../lib/batalha/combate'
import { pegadaDaFichaEm } from '../lib/batalha/movimentoEmBatalha'
import { casasDaZona, pegadaDaZona } from '../lib/batalha/zona'
import type { Token } from '../types/map'
import { CONTORNO_DO_CAMPO } from './drawMarcasDoCampo'

/**
 * Kit magnético (docs/design/kit-magnetico/PLANO.md E4): AS ZONAS NO CHÃO no mapa do mestre, no molde do raio das
 * auras (`drawAuras.ts`). Cada zona da batalha (`turnos.zonas`) pinta exatamente as casas que pegam (`casasDaZona`,
 * a mesma conta do host): um véu leve e a borda só por fora (casa vizinha fora da zona), por baixo das auras, dos
 * fios e das fichas. A zona que anda com quem usa segue a ficha dele.
 * L7 (MUR): a Muralha não é véu: é pedra quase cheia, em blocos (`pintarPedra`), a mesma no mestre, na Arena e no
 * jogador. A tela do jogador desenha só as Muralhas (`muralhasNoMapa`, as casas que o host manda), na mesma camada,
 * sob a névoa como as paredes do mapa (`PlayerView.tsx`, faixa `muralhasDaBatalha`).
 *
 * Movimento: a zona nova aparece em 200 ms (ease-out), sem pular; com `prefers-reduced-motion`, aparece pronta.
 * Nada pisca: a zona fica no chão as rodadas dela. Traço em px de TELA: o zoom refaz; sem mudança, nada é desenhado.
 */

/** O véu: um pouco mais forte que o da aura (a zona é chão que pega, não um alcance). */
const VEU_ALPHA = 0.12
const BORDA_PX = 1.5
const BORDA_ALPHA = 0.8
const CONTORNO_PX = 3.5
const CONTORNO_ALPHA = 0.35
const ENTRADA_MS = 200
/** O azul de aço do campo: a zona não tem uma cor de condição só (pode ter duas pegas). */
const COR_DA_ZONA = 0x7fb4e8
/** L7 (MUR): a Muralha que barra a passagem (pedra clara) e a que barra também a visão (pedra escura). */
const COR_DA_MURALHA = 0xb59a6d
const COR_DA_MURALHA_QUE_TAPA = 0x6e5a43
/**
 * L8 (ARM): a armadilha é véu de perigo (vermelho de brasa), não o azul do campo; a escondida, que só o mestre (e quem pôs)
 * vê, num roxo apagado, para o mestre saber que os outros não a veem.
 */
const COR_DA_ARMADILHA = 0xe0643c
const COR_DA_ARMADILHA_ESCONDIDA = 0x8a6fb0
/**
 * L7 (MUR): a Muralha é parede, não chão que pega: com o véu da zona (0,12) ela sumia no chão quente do mapa da aventura
 * (print da tela do jogador de 01/12/2026, só a borda fina, igual à grade). A pedra quase cheia (a que tapa a visão, mais
 * cheia ainda), cada casa um bloco com a luz em cima e à esquerda e a sombra embaixo e à direita, e o contorno escuro por fora.
 */
const PEDRA_ALPHA = 0.72
const PEDRA_QUE_TAPA_ALPHA = 0.9
const LUZ_DA_PEDRA = 0xffffff
const LUZ_DA_PEDRA_ALPHA = 0.32
const SOMBRA_DA_PEDRA_ALPHA = 0.45
const JUNTA_PX = 1.5
const CONTORNO_DA_MURALHA_ALPHA = 0.65

/** Uma zona pronta para desenhar: as casas dela na grade e o lado da casa, em px do mundo. `pedra`: é Muralha (L7, MUR). */
export interface ZonaNoMapa {
  chave: string
  casas: readonly Casa[]
  casa: number
  cor: number
  pedra?: boolean
}

export interface MovimentoDasZonas {
  ticker: Pick<Ticker, 'add' | 'remove'>
  reducedMotion: () => boolean
  /** Agora, em ms. Padrão `performance.now()`. */
  agora?: () => number
}

/**
 * As zonas da batalha em casas: a de chão pela origem gravada, a que anda pela ficha de quem usa agora
 * (`pegadaDaFichaEm`, a mesma conta do host). Quem usa fora do mapa, ou grade sem casa: sem desenho.
 */
export function zonasNoMapa(zonas: readonly ZonaDaBatalha[] | undefined, tokens: readonly Pick<Token, 'id' | 'x' | 'y' | 'size'>[], grid: number): ZonaNoMapa[] {
  if (!(grid > 0) || zonas === undefined || zonas.length === 0) return []
  const porId = new Map(tokens.map((token) => [token.id, token]))
  const pegadaDe = (tokenId: string) => {
    const token = porId.get(tokenId)
    return token === undefined ? null : pegadaDaFichaEm({ x: token.x, y: token.y }, token.size, grid)
  }
  return zonas.flatMap((zona): ZonaNoMapa[] => {
    const origem = pegadaDaZona(zona, pegadaDe)
    if (origem === null) return []
    // A zona no canto do mapa não pinta fora dele. L7 (MUR): a Muralha pinta só as casas que viraram parede, cor de pedra.
    const casas = (zona.muralha?.casas ?? casasDaZona(zona, origem)).filter(casaNoMapa)
    if (casas.length === 0) return []
    if (zona.muralha !== undefined) return [{ chave: zona.id, casas, casa: grid, cor: corDaMuralha(zona.muralha.visao), pedra: true }]
    return [{ chave: zona.id, casas, casa: grid, cor: zona.armadilha === undefined ? COR_DA_ZONA : zona.armadilha.escondida ? COR_DA_ARMADILHA_ESCONDIDA : COR_DA_ARMADILHA }]
  })
}

/**
 * L8 (ARM): as armadilhas da tela do jogador (`EstadoParaJogador.armadilhas`: só as casas das que ele pode ver), com o
 * véu de perigo do mestre. A chave sai das casas, como a da Muralha do jogador.
 */
export function armadilhasNoMapa(armadilhas: readonly ArmadilhaParaJogador[] | undefined, grid: number): ZonaNoMapa[] {
  if (!(grid > 0) || armadilhas === undefined || armadilhas.length === 0) return []
  const vistas = new Map<string, number>()
  return armadilhas.flatMap((armadilha): ZonaNoMapa[] => {
    const casas = armadilha.casas.filter(casaNoMapa)
    if (casas.length === 0) return []
    const base = `armadilha|${casas.map((casa) => `${casa.col},${casa.row}`).join(';')}`
    const vez = (vistas.get(base) ?? 0) + 1
    vistas.set(base, vez)
    return [{ chave: vez === 1 ? base : `${base}#${vez}`, casas, casa: grid, cor: COR_DA_ARMADILHA }]
  })
}

function casaNoMapa(casa: Casa): boolean {
  return casa.col >= 0 && casa.row >= 0
}

/** L7 (MUR): a pedra clara barra a passagem; a escura, a visão também. */
function corDaMuralha(visao: boolean): number {
  return visao ? COR_DA_MURALHA_QUE_TAPA : COR_DA_MURALHA
}

/**
 * L7 (MUR): as Muralhas da tela do jogador (`EstadoParaJogador.muralhas`, só as casas, sem a zona), com a mesma cara de
 * pedra da Muralha do mestre e da Arena (`zonasNoMapa`). A chave sai das casas: a Muralha que continua igual não entra
 * de novo, e a nova entra em 200 ms; duas iguais no mesmo chão ganham `#2`, como no mestre (cada zona o seu véu).
 */
export function muralhasNoMapa(muralhas: readonly MuralhaDaZona[] | undefined, grid: number): ZonaNoMapa[] {
  if (!(grid > 0) || muralhas === undefined || muralhas.length === 0) return []
  const vistas = new Map<string, number>()
  return muralhas.flatMap((muralha): ZonaNoMapa[] => {
    const casas = muralha.casas.filter(casaNoMapa)
    if (casas.length === 0) return []
    const base = `muralha|${muralha.visao ? 'visao' : 'passagem'}|${casas.map((casa) => `${casa.col},${casa.row}`).join(';')}`
    const vez = (vistas.get(base) ?? 0) + 1
    vistas.set(base, vez)
    return [{ chave: vez === 1 ? base : `${base}#${vez}`, casas, casa: grid, cor: corDaMuralha(muralha.visao), pedra: true }]
  })
}

function geometria(zona: ZonaNoMapa, escala: number): string {
  return `${zona.casas.map((casa) => `${casa.col},${casa.row}`).join(';')}|${zona.casa}|${zona.cor}|${zona.pedra === true ? 'pedra' : 'veu'}|${escala}`
}

/** A borda por fora: o lado de cada casa cuja vizinha não é da zona. */
function tracarBorda(grafico: Graphics, zona: ZonaNoMapa, dentro: ReadonlySet<string>): void {
  const lado = zona.casa
  for (const { col, row } of zona.casas) {
    const x = col * lado
    const y = row * lado
    if (!dentro.has(`${col},${row - 1}`)) grafico.moveTo(x, y).lineTo(x + lado, y)
    if (!dentro.has(`${col + 1},${row}`)) grafico.moveTo(x + lado, y).lineTo(x + lado, y + lado)
    if (!dentro.has(`${col},${row + 1}`)) grafico.moveTo(x, y + lado).lineTo(x + lado, y + lado)
    if (!dentro.has(`${col - 1},${row}`)) grafico.moveTo(x, y).lineTo(x, y + lado)
  }
}

/** L7 (MUR): cada casa da Muralha um bloco de pedra: a junta clara em cima e à esquerda, a escura embaixo e à direita. */
function pintarPedra(grafico: Graphics, zona: ZonaNoMapa, px: number): void {
  const lado = zona.casa
  // A junta fica inteira dentro da casa (meio traço para dentro), sem invadir a vizinha.
  const j = (JUNTA_PX * px) / 2
  for (const { col, row } of zona.casas) grafico.rect(col * lado, row * lado, lado, lado)
  grafico.fill({ color: zona.cor, alpha: zona.cor === COR_DA_MURALHA_QUE_TAPA ? PEDRA_QUE_TAPA_ALPHA : PEDRA_ALPHA })
  for (const { col, row } of zona.casas) {
    const x = col * lado
    const y = row * lado
    grafico.moveTo(x + j, y + lado - j).lineTo(x + j, y + j).lineTo(x + lado - j, y + j)
  }
  grafico.stroke({ width: JUNTA_PX * px, color: LUZ_DA_PEDRA, alpha: LUZ_DA_PEDRA_ALPHA })
  for (const { col, row } of zona.casas) {
    const x = col * lado
    const y = row * lado
    grafico.moveTo(x + lado - j, y + j).lineTo(x + lado - j, y + lado - j).lineTo(x + j, y + lado - j)
  }
  grafico.stroke({ width: JUNTA_PX * px, color: CONTORNO_DO_CAMPO, alpha: SOMBRA_DA_PEDRA_ALPHA })
}

function pintar(grafico: Graphics, zona: ZonaNoMapa, escala: number): void {
  const px = 1 / (escala > 0 ? escala : 1)
  const dentro = new Set(zona.casas.map((casa) => `${casa.col},${casa.row}`))
  grafico.clear()
  if (zona.pedra === true) {
    pintarPedra(grafico, zona, px)
    tracarBorda(grafico, zona, dentro)
    grafico.stroke({ width: CONTORNO_PX * px, color: CONTORNO_DO_CAMPO, alpha: CONTORNO_DA_MURALHA_ALPHA })
    return
  }
  for (const { col, row } of zona.casas) grafico.rect(col * zona.casa, row * zona.casa, zona.casa, zona.casa)
  grafico.fill({ color: zona.cor, alpha: VEU_ALPHA })
  tracarBorda(grafico, zona, dentro)
  grafico.stroke({ width: CONTORNO_PX * px, color: CONTORNO_DO_CAMPO, alpha: CONTORNO_ALPHA })
  tracarBorda(grafico, zona, dentro)
  grafico.stroke({ width: BORDA_PX * px, color: zona.cor, alpha: BORDA_ALPHA })
}

interface ZonaDesenhada {
  grafico: Graphics
  geometria: string
  /** Quando a entrada começou; `null` = já entrou. */
  desde: number | null
}

interface ZonasDaCamada {
  camada: Container
  desenhar(zonas: readonly ZonaNoMapa[], escala: number): void
}

function criarZonas(pai: Container, movimento: MovimentoDasZonas): ZonasDaCamada {
  const camada = new Container()
  camada.label = 'zonas-da-batalha'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  // Por baixo de tudo da camada que a recebe (as auras ficam por cima da zona).
  pai.addChildAt(camada, 0)
  const desenhadas = new Map<string, ZonaDesenhada>()
  const agora = movimento.agora ?? (() => performance.now())
  let andando = false

  const passo = (): void => {
    // A camada mãe (a das auras) some com a batalha: esta vai junto, e o relógio para aqui.
    if (camada.destroyed) {
      parar()
      return
    }
    const instante = agora()
    let falta = false
    for (const zona of desenhadas.values()) {
      if (zona.desde === null) continue
      const t = Math.min(1, (instante - zona.desde) / ENTRADA_MS)
      zona.grafico.alpha = 1 - (1 - t) ** 3
      if (t >= 1) zona.desde = null
      else falta = true
    }
    if (!falta) parar()
  }
  const parar = (): void => {
    if (!andando) return
    movimento.ticker.remove(passo)
    andando = false
  }
  const andar = (): void => {
    if (andando) return
    movimento.ticker.add(passo)
    andando = true
  }

  return {
    camada,
    desenhar(zonas, escala) {
      const ficam = new Set(zonas.map((zona) => zona.chave))
      for (const [chave, desenhada] of desenhadas) {
        if (ficam.has(chave)) continue
        desenhada.grafico.destroy()
        desenhadas.delete(chave)
      }
      let entrou = false
      for (const zona of zonas) {
        const nova = geometria(zona, escala)
        const antes = desenhadas.get(zona.chave)
        if (antes !== undefined) {
          if (antes.geometria === nova) continue
          pintar(antes.grafico, zona, escala)
          antes.geometria = nova
          continue
        }
        const grafico = new Graphics()
        pintar(grafico, zona, escala)
        const parado = movimento.reducedMotion()
        grafico.alpha = parado ? 1 : 0
        camada.addChild(grafico)
        desenhadas.set(zona.chave, { grafico, geometria: nova, desde: parado ? null : agora() })
        if (!parado) entrou = true
      }
      if (entrou) andar()
      if (desenhadas.size === 0) parar()
    },
  }
}

/** A camada de zonas de cada camada mãe: nasce no primeiro desenho e morre com a mãe (`destroy({ children: true })`). */
const zonasPorCamada = new WeakMap<Container, ZonasDaCamada>()

/**
 * Desenha as zonas (`zonasNoMapa`) numa camada própria, por baixo do que já está em `pai` (a camada das auras).
 * Uma chamada só no laço de desenho: a camada nasce no primeiro uso e some com a mãe.
 */
export function desenharZonasNaCamada(pai: Container, zonas: readonly ZonaNoMapa[], escala: number, movimento: MovimentoDasZonas): void {
  if (pai.destroyed) return
  let daCamada = zonasPorCamada.get(pai)
  if (daCamada === undefined || daCamada.camada.destroyed) {
    if (zonas.length === 0) return
    daCamada = criarZonas(pai, movimento)
    zonasPorCamada.set(pai, daCamada)
  }
  daCamada.desenhar(zonas, escala)
}
