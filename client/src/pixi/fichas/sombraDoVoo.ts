import { Sprite, Texture } from 'pixi.js'
import { versaoDoEstilo } from '../../lib/estiloDoMapa'
import type { Prop } from '../../types/map'
import { texturaDaTela } from '../sombra/sombraDoCarimbo'
import { assinarSilhuetas, carregarSilhuetas, contornosDoObjeto } from '../sombra/pecasDaSombra'

/**
 * A SOMBRA DE QUEM VOA (30/12/2026): uma mancha só, cheia e de borda macia, com o contorno do desenho da peça. É uma imagem pequena pintada uma
 * vez por desenho e esticada pela tela: crescer, clarear e girar não pintam nada de novo. Enquanto o desenho da peça não chega vale a caixa dela,
 * e a mancha se refaz quando ele chega. Quem a põe no lugar é `vooDoCorpo.ts`.
 */

/** O lado maior da imagem: a borda é macia, e mais que isto não se nota. */
const LADO_MAXIMO = 256
/** O borrão da borda, em casas, e quantas vezes ele cabe na folga em volta do contorno. */
const BORRAO = 0.24
const FOLGA_DO_BORRAO = 3
/** Quantos desenhos ficam guardados além dos que estão na tela. */
const GUARDADAS = 12

interface Mancha {
  readonly textura: Texture
  /** Quantos px da imagem valem um px do mapa. */
  readonly k: number
  usos: number
}

/** Da usada há mais tempo à de agora. */
const guardadas = new Map<string, Mancha>()

function chaveDaMancha(objeto: Prop, grid: number): string {
  const { id: _id, x: _x, y: _y, rotation: _giro, efeitos: _efeitos, canhao: _canhao, ...desenho } = objeto
  return JSON.stringify([desenho, grid, versaoDoEstilo()])
}

/** Pinta a mancha; `null` = não há tela 2D (os testes sem navegador). */
function pintar(objeto: Prop, grid: number): { mancha: Mancha; provisoria: boolean } | null {
  const tela = typeof document === 'undefined' ? null : document.createElement('canvas')
  const g = tela?.getContext('2d') ?? null
  if (tela === null || g === null) return null
  const { rotation: _giro, ...reto } = objeto
  const { contornos, provisoria } = contornosDoObjeto({ ...reto, x: 0, y: 0 })
  const pontos = contornos.flat()
  const folga = FOLGA_DO_BORRAO * BORRAO * grid
  const meiaLargura = Math.max(1, ...pontos.map((p) => Math.abs(p.x))) + folga
  const meiaAltura = Math.max(1, ...pontos.map((p) => Math.abs(p.y))) + folga
  const k = LADO_MAXIMO / (2 * Math.max(meiaLargura, meiaAltura))
  tela.width = Math.ceil(2 * meiaLargura * k)
  tela.height = Math.ceil(2 * meiaAltura * k)
  const [cx, cy] = [tela.width / 2, tela.height / 2]
  g.fillStyle = '#000'
  // Um contorno por vez: o vão de dentro (entre a gôndola e o balão) também faz sombra, e a mancha sai cheia.
  for (const anel of contornos) {
    g.beginPath()
    anel.forEach((p, i) => (i === 0 ? g.moveTo(cx + p.x * k, cy + p.y * k) : g.lineTo(cx + p.x * k, cy + p.y * k)))
    g.closePath()
    g.fill()
  }
  // A imagem por cima dela mesma, borrada. Sem `filter` (Safari antigo) a borda fica firme.
  g.globalCompositeOperation = 'copy'
  g.filter = `blur(${(BORRAO * grid * k).toFixed(2)}px)`
  g.drawImage(tela, 0, 0)
  return { mancha: { textura: texturaDaTela(tela), k, usos: 0 }, provisoria }
}

/** Larga as mais antigas que ninguém mostra. */
function arrumar(): void {
  for (const [chave, mancha] of guardadas) {
    if (guardadas.size <= GUARDADAS) return
    if (mancha.usos > 0) continue
    guardadas.delete(chave)
    mancha.textura.destroy(true)
  }
}

export interface SombraDoVoo {
  readonly no: Sprite
  /** A mancha deste objeto, como ele está agora. */
  por: (objeto: Prop, grid: number) => void
  posar: (cresce: number, escuro: number) => void
  /** O resto do giro em curso, em radianos, somado ao do objeto. */
  virar: (giro: number) => void
  destruir: () => void
}

export function criarSombraDoVoo(): SombraDoVoo {
  const no = new Sprite({ texture: Texture.EMPTY, anchor: 0.5, eventMode: 'none', label: 'mancha-do-voo' })
  let chave: string | null = null
  let mancha: Mancha | null = null
  /** A mancha pela caixa é só desta sombra: não fica guardada, e morre quando a do desenho chega. */
  let provisoria = false
  let pedido: { objeto: Prop; grid: number } | null = null
  let soltarAviso: (() => void) | null = null
  let morta = false
  let resto = 0

  const girar = (): void => {
    no.rotation = ((pedido?.objeto.rotation ?? 0) * Math.PI) / 180 + resto
  }

  function largar(): void {
    if (mancha === null) return
    mancha.usos -= 1
    if (provisoria) {
      no.texture = Texture.EMPTY
      mancha.textura.destroy(true)
    }
    mancha = null
    provisoria = false
  }

  function esperarODesenho(): void {
    soltarAviso ??= assinarSilhuetas(() => {
      if (!provisoria || pedido === null) return
      chave = null
      por(pedido.objeto, pedido.grid)
    })
    carregarSilhuetas()
  }

  function por(objeto: Prop, grid: number): void {
    if (morta) return
    pedido = { objeto, grid }
    girar()
    const nova = chaveDaMancha(objeto, grid)
    if (nova === chave) return
    chave = nova
    const pronta = guardadas.get(nova)
    const pintada = pronta === undefined ? pintar(objeto, grid) : { mancha: pronta, provisoria: false }
    largar()
    if (pintada === null) return
    mancha = pintada.mancha
    mancha.usos += 1
    provisoria = pintada.provisoria
    no.texture = mancha.textura
    if (provisoria) {
      esperarODesenho()
      return
    }
    guardadas.delete(nova)
    guardadas.set(nova, mancha)
    arrumar()
  }

  return {
    no,
    por,
    posar(cresce, escuro) {
      no.alpha = escuro
      no.scale.set(cresce / (mancha?.k ?? 1))
    },
    virar(giro) {
      resto = giro
      girar()
    },
    destruir() {
      if (morta) return
      morta = true
      soltarAviso?.()
      largar()
      if (!no.destroyed) no.destroy()
    },
  }
}
