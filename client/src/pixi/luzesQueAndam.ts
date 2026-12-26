import { Container, Sprite, Text, Texture } from 'pixi.js'
import type { Prop } from '../types/map'
import { rotationToRadians } from '../lib/itemTransform'
import { lampadasDoTipo, luminosoEmVigor, versaoAcesa, type LampadasDoObjeto } from '../lib/mobilia/luminosos'
import { FICHAS_DAS_PECAS_NOVAS } from '../lib/mobilia/pecasNovas'
import { ehMovelDasSalas } from '../lib/mobilia/doMovelDeImagem/todos'
import { normalizarVersaoDoMovel } from '../lib/mobilia/versoes'

/**
 * AS LUZES QUE ANDAM E O LETREIRO (26/12/2026, o Cassino; `lib/mobilia/luminosos.ts`). O móvel é a imagem parada de
 * sempre; aqui mora só o que acende por cima dela, um nó por objeto, no relógio e na camada das outras peças animadas
 * (`chamasDasFogueiras.ts` cuida do relógio, do "menos movimento", da névoa e da tela do jogador):
 *
 *   nó (posição = o meio do objeto, gira com ele)
 *     ├ luzes  (um sprite por lâmpada, todos da MESMA textura: saem num desenho só; alpha = a força do mestre)
 *     └ letra  (o texto do letreiro)
 *
 * SEM PISCAR: o claro passeia de lâmpada em lâmpada em onda, e cada uma sobe e desce devagar, uma vez a cada
 * `CICLO_MS`, bem abaixo de três vezes por segundo. Com "menos movimento" todas ficam acesas por igual, paradas, e a
 * bolinha da roleta fica onde começa.
 */

type PropLuminoso = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaVersao' | 'luminoso'>

/** De um claro ao outro na mesma lâmpada: 0,6 vez por segundo. */
export const CICLO_MS = 1600
/** Quantas lâmpadas entre um claro e o seguinte. */
const LAMPADAS_POR_ONDA = 7
/** A lâmpada nunca apaga de todo: a que apaga e acende lê como defeito. */
const ALFA_MINIMO = 0.18
const ALFA_PARADO = 0.7
/** Uma volta da bolinha na roleta. */
export const VOLTA_DA_BOLA_MS = 2600
/** O halo tem este tanto de raios da lâmpada. */
const HALO = 3.4
const HALO_DA_BOLA = 1.7
/** A luz muda devagar: vinte vezes por segundo bastam, e o quadro no meio não custa nada. */
const PASSO_DA_LUZ_MS = 50
const LADO_DA_TEXTURA = 32

/** A letra do letreiro: desenhada grande e reduzida, para ficar nítida de perto. As medidas são em casas, no tamanho de fábrica. */
const LETRA_PX = 72
const PLACA = { largura: 1.86, altura: 0.5 } as const
const FONTE_DO_LETREIRO = 'Bahnschrift, "Segoe UI", system-ui, sans-serif'
const LETRA_ACESA = { cor: '#fff1f6', tubo: '#ff4f93' } as const
const LETRA_APAGADA = { cor: '#4b4650', tubo: '#2c2930' } as const

interface LuzNoPalco {
  readonly no: Container
  readonly luzes: Container
  readonly sprites: Sprite[]
  letra: Text | null
  /** O que pede montar de novo: o tipo, a versão acesa e o texto. */
  chave: string
  lampadas: LampadasDoObjeto | null
  /** Px de mundo por casa de fábrica, nos dois eixos (o mestre pode ter esticado). */
  escalaX: number
  escalaY: number
  /** Cada objeto no seu atraso: dois lado a lado não andam juntos. */
  readonly fase: number
  desenhado: number
  /** A bolinha desligada fica parada na pista: sem ela, a roleta girando ficaria sem bolinha nenhuma. */
  presa: boolean
}

export interface LuzesQueAndam {
  /** `null` = o objeto não tem luz acesa nem letreiro (o nó que havia sai). */
  colocar: (prop: PropLuminoso, tempoMs: number, parada: boolean) => Container | null
  remover: (id: string) => void
  podar: (presentes: ReadonlySet<string>) => void
  /** Um quadro. `false` = nada aqui anda. */
  passo: (tempoMs: number) => boolean
  parar: () => void
  anda: () => boolean
  quantas: () => number
  destruir: () => void
}

/** O claro de cada lâmpada no instante: uma onda suave que anda pela volta. */
export function claroDaLampada(indice: number, quantas: number, tempoMs: number): number {
  const ondas = Math.max(1, Math.round(quantas / LAMPADAS_POR_ONDA))
  const volta = (indice * ondas) / quantas - tempoMs / CICLO_MS
  const onda = 0.5 + 0.5 * Math.cos(2 * Math.PI * volta)
  return ALFA_MINIMO + (1 - ALFA_MINIMO) * onda * onda
}

/** Onde a bolinha está, em casas: anda por igual entre os pontos da pista. */
export function lugarDaBola(pontos: LampadasDoObjeto['pontos'], tempoMs: number): { x: number; y: number } {
  const andado = (((tempoMs / VOLTA_DA_BOLA_MS) % 1) + 1) % 1
  const onde = andado * pontos.length
  const i = Math.floor(onde) % pontos.length
  const [ax, ay] = pontos[i]
  const [bx, by] = pontos[(i + 1) % pontos.length]
  const t = onde - Math.floor(onde)
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t }
}

/** O halo da lâmpada: miolo cheio e borda que some, branco, tingido em cada sprite. */
function texturaDoHalo(): Texture {
  const tela = document.createElement('canvas')
  tela.width = LADO_DA_TEXTURA
  tela.height = LADO_DA_TEXTURA
  const c = tela.getContext('2d')
  // Sem canvas (o teste no Node) a lâmpada sai quadrada: só o lugar e o claro dela interessam ali.
  if (c === null) return Texture.WHITE
  const meio = LADO_DA_TEXTURA / 2
  const luz = c.createRadialGradient(meio, meio, 0, meio, meio, meio)
  luz.addColorStop(0, 'rgba(255,255,255,1)')
  luz.addColorStop(0.26, 'rgba(255,255,255,0.95)')
  luz.addColorStop(0.42, 'rgba(255,255,255,0.42)')
  luz.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = luz
  c.fillRect(0, 0, LADO_DA_TEXTURA, LADO_DA_TEXTURA)
  return Texture.from(tela, true)
}

function criarLetra(texto: string, acesa: boolean): Text {
  const tons = acesa ? LETRA_ACESA : LETRA_APAGADA
  const letra = new Text({
    text: texto,
    style: {
      fontFamily: FONTE_DO_LETREIRO,
      fontSize: LETRA_PX,
      fontWeight: '700',
      letterSpacing: 5,
      fill: tons.cor,
      stroke: { color: tons.tubo, width: 9, join: 'round' },
      padding: 26,
      ...(acesa ? { dropShadow: { color: tons.tubo, alpha: 0.95, blur: 20, distance: 0, angle: 0 } } : {}),
    },
  })
  letra.anchor.set(0.5)
  return letra
}

export function criarLuzesQueAndam(faseDe: (id: string) => number): LuzesQueAndam {
  const luzes = new Map<string, LuzNoPalco>()
  let halo: Texture | null = null

  function remover(id: string): void {
    const luz = luzes.get(id)
    if (luz === undefined) return
    luzes.delete(id)
    if (!luz.no.destroyed) luz.no.destroy({ children: true })
  }

  function acender(luz: LuzNoPalco, tempoMs: number, parada: boolean): void {
    const { lampadas, sprites } = luz
    if (lampadas === null || sprites.length === 0) return
    if (lampadas.corre === 'bola') {
      const { x, y } = lugarDaBola(lampadas.pontos, parada || luz.presa ? 0 : tempoMs + luz.fase * VOLTA_DA_BOLA_MS)
      sprites[0].position.set(x * luz.escalaX, y * luz.escalaY)
      return
    }
    const passo = Math.floor(tempoMs / PASSO_DA_LUZ_MS)
    if (!parada && passo === luz.desenhado) return
    luz.desenhado = parada ? -1 : passo
    const t = tempoMs + luz.fase * CICLO_MS
    sprites.forEach((sprite, i) => {
      sprite.alpha = parada ? ALFA_PARADO : claroDaLampada(i, sprites.length, t)
    })
  }

  /** Monta as lâmpadas e a letra deste estado do objeto. */
  function montar(luz: LuzNoPalco, lampadas: LampadasDoObjeto | null, texto: string, acesa: boolean): void {
    for (const sprite of luz.sprites) sprite.destroy()
    luz.sprites.length = 0
    luz.letra?.destroy()
    luz.letra = null
    luz.lampadas = lampadas
    luz.desenhado = -1
    if (lampadas !== null) {
      halo ??= texturaDoHalo()
      const pontos = lampadas.corre === 'bola' ? lampadas.pontos.slice(0, 1) : lampadas.pontos
      for (const _ponto of pontos) {
        const sprite = new Sprite({ texture: halo, anchor: 0.5, tint: lampadas.cor })
        luz.sprites.push(sprite)
        luz.luzes.addChild(sprite)
      }
    }
    if (texto === '') return
    luz.letra = criarLetra(texto, acesa)
    luz.no.addChild(luz.letra)
  }

  function posicionar(luz: LuzNoPalco): void {
    const { escalaX, escalaY, lampadas, letra } = luz
    const casa = Math.min(escalaX, escalaY)
    luz.sprites.forEach((sprite, i) => {
      if (lampadas === null) return
      const [x, y, raio] = lampadas.pontos[i]
      sprite.position.set(x * escalaX, y * escalaY)
      sprite.setSize(2 * raio * (lampadas.corre === 'bola' ? HALO_DA_BOLA : HALO) * casa)
    })
    if (letra === null) return
    letra.scale.set(1)
    // O texto comprido encolhe inteiro para caber na placa; o curto para na altura dela.
    letra.scale.set(Math.min((PLACA.largura * escalaX) / letra.width, (PLACA.altura * escalaY) / letra.height))
  }

  return {
    colocar(prop, tempoMs, parada) {
      const { mobilia: tipo } = prop
      const { texto, forca, ligado } = luminosoEmVigor(prop)
      const acesa = versaoAcesa(tipo, normalizarVersaoDoMovel(tipo, prop.mobiliaVersao))
      const doTipo = acesa ? lampadasDoTipo(tipo) : null
      const presa = !ligado && doTipo?.corre === 'bola'
      const lampadas = ligado || presa ? doTipo : null
      const temTamanho = prop.width > 0 && prop.height > 0 && Number.isFinite(prop.x) && Number.isFinite(prop.y)
      if (!ehMovelDasSalas(tipo) || !temTamanho || (lampadas === null && (texto ?? '') === '')) {
        remover(prop.id)
        return null
      }
      let luz = luzes.get(prop.id)
      if (luz !== undefined && luz.no.destroyed) {
        luzes.delete(prop.id)
        luz = undefined
      }
      if (luz === undefined) {
        const no = new Container({ label: 'luzesQueAndam' })
        const camada = new Container()
        no.addChild(camada)
        no.eventMode = 'none'
        luz = { no, luzes: camada, sprites: [], letra: null, chave: '', lampadas: null, escalaX: 1, escalaY: 1, fase: faseDe(prop.id), desenhado: -1, presa }
        luzes.set(prop.id, luz)
      }
      const chave = [tipo, acesa, lampadas === null, texto ?? ''].join('|')
      if (luz.chave !== chave) {
        montar(luz, lampadas, texto ?? '', acesa)
        luz.chave = chave
      }
      const { largura, altura } = FICHAS_DAS_PECAS_NOVAS[tipo].tamanho
      luz.escalaX = prop.width / largura
      luz.escalaY = prop.height / altura
      luz.no.position.set(prop.x, prop.y)
      luz.no.rotation = rotationToRadians(prop.rotation ?? 0)
      // A bolinha da roleta é uma coisa, não uma luz: a força é só das lâmpadas.
      luz.luzes.alpha = lampadas?.corre === 'bola' ? 1 : forca
      posicionar(luz)
      luz.desenhado = -1
      luz.presa = presa
      acender(luz, tempoMs, parada)
      return luz.no
    },
    remover,
    podar(presentes) {
      for (const id of [...luzes.keys()]) if (!presentes.has(id)) remover(id)
    },
    passo(tempoMs) {
      let anda = false
      for (const [id, luz] of luzes) {
        if (luz.no.destroyed) {
          luzes.delete(id)
          continue
        }
        if (luz.sprites.length === 0 || luz.presa) continue
        anda = true
        acender(luz, tempoMs, false)
      }
      return anda
    },
    parar() {
      for (const luz of luzes.values()) if (!luz.no.destroyed) acender(luz, 0, true)
    },
    anda() {
      for (const luz of luzes.values()) if (luz.sprites.length > 0 && !luz.presa) return true
      return false
    },
    quantas: () => luzes.size,
    destruir() {
      for (const id of [...luzes.keys()]) remover(id)
      if (halo !== null && halo !== Texture.WHITE) halo.destroy(true)
      halo = null
    },
  }
}
