/**
 * O ESCURO DA CAVERNA NO MAPA DE LUZ (29/12/2026; a conta é `regras/caverna/escuro.ts`): uma textura de um pixel por célula, tingida da cor
 * do escuro, por cima da tinta e por baixo dos claros.
 *
 * De dia não há tinta: o mapa de luz liga com tinta branca, só com as luzes que nascem dentro da caverna, e os claros são apagados do lado
 * de fora. Branco no multiply não muda nada: fora da caverna a cena sai pixel a pixel a de antes.
 */
import { BufferImageSource, Sprite, Texture, type Container } from 'pixi.js'
import { noEscuroDaCaverna, type CelulasDoEscuro, type EscuroDaCaverna } from '../../regras/caverna/escuro'
import { CELULAS } from '../../regras/caverna/malha'
import type { Tinta } from './partePura'

/** A tinta de quando é dia lá fora: branca, com os claros na força da noite. */
export const TINTA_SO_DA_CAVERNA: Tinta = { periodo: 'dia', rgb: 0xffffff, alfa: 1, fatorDaLuz: 1 }

export interface EscuroNoQuadro extends EscuroDaCaverna {
  /** Não há tinta do período: só a caverna escurece, e só a luz que nasce nela aparece. */
  readonly soAqui: boolean
}

export interface CamadaDoEscuro {
  /** Entra por cima da tinta e por baixo dos claros. */
  readonly no: Sprite
  /** `aParte` = os claros vão numa folha só deles: é nela que o lado de fora se apaga. Devolve o que entra na chave do desenho. */
  readonly atualizar: (escuro: EscuroNoQuadro | null, aParte: boolean) => string
  /** De dia, a luz que nasce fora da caverna não aparece. */
  readonly aparece: (p: { readonly x: number; readonly y: number }) => boolean
  readonly destruir: () => void
}

function textura({ L, A }: CelulasDoEscuro, alfa: (q: number) => number): Texture {
  const pixels = new Uint8Array(L * A * 4)
  // Branco já multiplicado pela opacidade: a cor vem do `tint`.
  for (let q = 0; q < L * A; q += 1) pixels.fill(alfa(q), q * 4, q * 4 + 4)
  return new Texture({ source: new BufferImageSource({ resource: pixels, width: L, height: A, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
}

/** `claros` e `brilhos`: onde moram os claros das luzes e a névoa das chamas. */
export function criarEscuroDaCaverna(claros: Container, brilhos: Container): CamadaDoEscuro {
  const no = new Sprite(Texture.EMPTY)
  no.visible = false
  const apagadores = [claros, brilhos].map((onde) => {
    const apagador = new Sprite(Texture.EMPTY)
    apagador.blendMode = 'erase'
    apagador.visible = false
    return { onde, apagador }
  })
  let feitas: { readonly celulas: CelulasDoEscuro; readonly dentro: Texture; fora: Texture | null } | null = null
  let versao = 0
  let agora: EscuroNoQuadro | null = null

  function largar(): void {
    if (feitas === null) return
    no.texture = Texture.EMPTY
    for (const { apagador } of apagadores) apagador.texture = Texture.EMPTY
    feitas.dentro.destroy(true)
    feitas.fora?.destroy(true)
    feitas = null
  }

  return {
    no,
    atualizar(escuro, aParte) {
      agora = escuro
      no.visible = escuro !== null
      if (escuro === null) {
        for (const { apagador } of apagadores) apagador.removeFromParent()
        largar()
        return ''
      }
      const { celulas, forca, cor, soAqui } = escuro
      if (feitas === null || feitas.celulas !== celulas) {
        largar()
        feitas = { celulas, dentro: textura(celulas, (q) => celulas.valor[q]), fora: null }
        versao += 1
      }
      no.texture = feitas.dentro
      no.scale.set(celulas.grade / CELULAS)
      no.tint = cor
      no.alpha = forca
      apagadores.forEach(({ onde, apagador }, i) => {
        // O claro que vai direto ao palco soma no branco e não passa dele: ali não há o que apagar.
        apagador.visible = soAqui && (i === 1 || aParte)
        if (!apagador.visible || feitas === null) {
          apagador.removeFromParent()
          return
        }
        feitas.fora ??= textura(celulas, (q) => 255 - celulas.valor[q])
        apagador.texture = feitas.fora
        apagador.scale.set(celulas.grade / CELULAS)
        // Sempre por último: apaga o que veio antes dele.
        if (onde.children[onde.children.length - 1] !== apagador) onde.addChild(apagador)
      })
      return `${versao}|${forca}|${cor}|${soAqui}|${aParte}`
    },
    aparece: (p) => agora === null || !agora.soAqui || noEscuroDaCaverna(agora.celulas, p.x, p.y),
    destruir() {
      for (const { apagador } of apagadores) apagador.destroy()
      largar()
      no.destroy()
    },
  }
}
