/**
 * O ESCURO DA CAVERNA NO MAPA DE LUZ (29/12/2026; a conta é `regras/caverna/escuro.ts`): uma textura de um pixel por célula, tingida da cor
 * do escuro, por cima da tinta e por baixo dos claros.
 *
 * A caverna é escura a qualquer hora, e a luz que nasce nela entra INTEIRA a qualquer hora: o que a tarde e o tema tiram das luzes
 * (`Tinta.fatorDaLuz`) vale só para as de fora. O que a luz de dentro derrama para fora volta a valer o que a hora manda: de dia, nada; à
 * tarde, um tanto; à noite, tudo.
 *
 * De dia não há tinta: o mapa de luz liga com tinta branca, só com as luzes de dentro, e o lado de fora volta ao branco. Branco no multiply
 * não muda nada: fora da caverna a cena sai pixel a pixel a de antes.
 */
import { BufferImageSource, Container, Sprite, Texture } from 'pixi.js'
import { noEscuroDaCaverna, type CelulasDoEscuro, type EscuroDaCaverna } from '../../regras/caverna/escuro'
import { CELULAS } from '../../regras/caverna/malha'
import type { RegionPoint } from '../../types/map'
import type { Tinta } from './partePura'

/** A tinta de quando é dia lá fora: branca, e nenhuma luz de fora aparece. */
export const TINTA_SO_DA_CAVERNA: Tinta = { periodo: 'dia', rgb: 0xffffff, alfa: 1, fatorDaLuz: 0 }

export interface CamadaDoEscuro {
  /** Entra por cima da tinta e por baixo dos claros: os filtros das luzes de dentro, o lado de fora de volta à tinta e o escuro. */
  readonly no: Container
  /** Onde entram os filtros da cor das luzes de dentro. */
  readonly filtros: Container
  /** Os claros das luzes de dentro e o que apaga o derrame deles. Vem antes dos outros claros: o apagador pega tudo o que já está na folha. */
  readonly folha: Container
  /** Onde entram os claros das luzes de dentro. */
  readonly claros: Container
  /** Devolve o que entra na chave do desenho. */
  readonly atualizar: (escuro: EscuroDaCaverna | null, tinta: Tinta) => string
  /** Há derrame a apagar: os claros precisam de uma folha só deles. */
  readonly apaga: () => boolean
  readonly nasceDentro: (p: RegionPoint) => boolean
  /** De dia, a luz que nasce fora da caverna não aparece. */
  readonly aparece: (p: RegionPoint) => boolean
  /** Quanto da força da luz que nasce aqui entra. */
  readonly fatorDaLuz: (p: RegionPoint) => number
  readonly destruir: () => void
}

/** A cor `cor` com `forca` por cima do branco. */
function comOBranco(cor: number, forca: number): number {
  const canal = (desce: number): number => Math.round(255 + (((cor >> desce) & 0xff) - 255) * forca) << desce
  return canal(16) | canal(8) | canal(0)
}

function textura({ L, A }: CelulasDoEscuro, alfa: (q: number) => number): Texture {
  const pixels = new Uint8Array(L * A * 4)
  // Branco já multiplicado pela opacidade: a cor vem do `tint`. Os quatro bytes de uma vez: no mapa de 1.000 casas de lado são 4 milhões de células.
  const porCelula = new Uint32Array(pixels.buffer)
  for (let q = 0; q < porCelula.length; q += 1) porCelula[q] = alfa(q) * 0x01010101
  return new Texture({ source: new BufferImageSource({ resource: pixels, width: L, height: A, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
}

/** `brilhos`: onde mora a névoa das chamas. */
export function criarEscuroDaCaverna(brilhos: Container): CamadaDoEscuro {
  const no = new Container()
  const filtros = new Container()
  const devolve = new Sprite(Texture.EMPTY)
  const escurece = new Sprite(Texture.EMPTY)
  no.visible = false
  no.addChild(filtros, devolve, escurece)
  const folha = new Container()
  const claros = new Container()
  const apagaOClaro = new Sprite(Texture.EMPTY)
  folha.addChild(claros, apagaOClaro)
  const apagaOBrilho = new Sprite(Texture.EMPTY)
  // Sempre o último desenho dali: a névoa que entra depois dele também se apaga lá fora.
  apagaOBrilho.zIndex = 1
  apagaOClaro.blendMode = 'erase'
  apagaOBrilho.blendMode = 'erase'
  const deFora: readonly Sprite[] = [devolve, apagaOClaro, apagaOBrilho]
  for (const sprite of deFora) sprite.visible = false
  let feitas: { readonly celulas: CelulasDoEscuro; readonly dentro: Texture; readonly fora: Texture } | null = null
  let versao = 0
  let fatorLaFora = 1

  function largar(): void {
    if (feitas === null) return
    for (const sprite of [escurece, ...deFora]) sprite.texture = Texture.EMPTY
    feitas.dentro.destroy(true)
    feitas.fora.destroy(true)
    feitas = null
  }

  const nasceDentro = (p: RegionPoint): boolean => feitas !== null && noEscuroDaCaverna(feitas.celulas, p.x, p.y)

  return {
    no,
    filtros,
    folha,
    claros,
    atualizar(escuro, { rgb, fatorDaLuz }) {
      no.visible = escuro !== null
      fatorLaFora = fatorDaLuz
      // Quanto tirar da luz de dentro, lá fora, para ela valer ali o que a hora manda.
      const tira = escuro === null ? 0 : 1 - fatorDaLuz
      devolve.visible = tira > 0
      apagaOClaro.visible = tira > 0
      // A névoa das chamas de fora mora junto com a das de dentro: só de dia, quando não há nenhuma de fora, dá para apagar o derrame.
      apagaOBrilho.visible = tira === 1
      if (!apagaOBrilho.visible) apagaOBrilho.removeFromParent()
      else if (apagaOBrilho.parent !== brilhos) brilhos.addChild(apagaOBrilho)
      if (escuro === null) {
        largar()
        return ''
      }
      const { celulas, forca, cor } = escuro
      if (feitas === null || feitas.celulas !== celulas) {
        largar()
        feitas = { celulas, dentro: textura(celulas, (q) => celulas.valor[q]), fora: textura(celulas, (q) => 255 - celulas.valor[q]) }
        escurece.texture = feitas.dentro
        for (const sprite of deFora) sprite.texture = feitas.fora
        for (const sprite of [escurece, ...deFora]) sprite.scale.set(celulas.grade / CELULAS)
        versao += 1
      }
      // O escuro já misturado com o branco do dia, e opaco: por cima da tinta da tarde ou da noite ele dá o mesmo que de dia. Transparente, a
      // hora escurecia de novo o que já era escuro, e a caverna do editor virava um breu à noite.
      escurece.tint = comOBranco(cor, forca)
      devolve.tint = rgb
      devolve.alpha = tira
      apagaOClaro.alpha = tira
      return `${versao}|${forca}|${cor}`
    },
    apaga: () => apagaOClaro.visible,
    nasceDentro,
    aparece: (p) => fatorLaFora > 0 || nasceDentro(p),
    fatorDaLuz: (p) => (nasceDentro(p) ? 1 : fatorLaFora),
    destruir() {
      largar()
      apagaOBrilho.destroy()
      no.destroy({ children: true })
      folha.destroy({ children: true })
    },
  }
}
