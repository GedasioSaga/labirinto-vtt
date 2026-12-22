/**
 * O DESENHO DA FORMA DA LUZ (22/12/2026, item 11): a queda do raio claro e a beira macia do cone, numa textura por forma.
 * O recorte (a parede e o cone) é o polígono de `regras/luz/formaDaLuz.ts`; aqui o claro SOME antes de chegar nele, para
 * o cone não ter borda de papel cortado. A textura aponta para o leste, e o giro entra na matriz: girar não pinta outra.
 */
import type { Matrix, Texture } from 'pixi.js'
import type { FormaDaLuz } from '../../types/mapa/luzViva'
import { grampear01, quedaDaLuz } from './partePura'
import { matrizRedonda, texturaPintada } from './quedas'
import { comRealce, tomaODaTinta } from './realce'

/** Do meio do raio claro até a beira dele o claro já cai um pouco: chapado, parecia um disco colado no chão. */
const CAI_NO_CLARO = 0.24
/** A passagem da parte clara para a fraca, em frações do raio claro: larga, em volta dele, para não desenhar um anel. */
const COMECO_DA_PASSAGEM = 0.55
const FIM_DA_PASSAGEM = 1.45
/** A luz fraca no centro, e a curva com que ela some: devagar no meio e inteira na borda. */
const FRACA = 0.46
const CURVA_DA_FRACA = 2.6
/** Daqui (do raio) até a borda a luz some. Quanto maior o raio claro, mais cedo: claro até o fim, virava um disco colado. */
const COMECO_DO_FIM = 0.8
const FIM_MAIS_CEDO = 0.38

/** A beira macia do cone: esta parte da meia abertura, e nunca mais larga que o teto em graus. */
const PARTE_MACIA_DO_CONE = 0.62
const TETO_DA_BEIRA_EM_GRAUS = 26

/** Texturas guardadas sem uso: as mais velhas saem (o deslizante passa por dezenas de formas). */
const GUARDADAS = 20
/** Lado da textura: o cone fechado precisa de mais ponto por grau que a luz redonda (128). */
const LADO_DA_FORMA = 256
const EM_GRAUS = 180 / Math.PI

function suave(de: number, ate: number, valor: number): number {
  const t = grampear01((valor - de) / (ate - de))
  return t * t * (3 - 2 * t)
}

/** A queda com raio claro, em `t` (0 = centro, 1 = alcance): clara até `claro` (%), fraca daí em diante, zero na borda. */
export function quedaComClaro(t: number, claro: number): number {
  const c = claro / 100
  const clara = 1 - CAI_NO_CLARO * grampear01(t / c) ** 2
  const fraca = FRACA * (1 - grampear01(t) ** CURVA_DA_FRACA)
  return (clara + (fraca - clara) * suave(COMECO_DA_PASSAGEM * c, FIM_DA_PASSAGEM * c, t)) * (1 - suave(COMECO_DO_FIM - FIM_MAIS_CEDO * c * c, 1, t))
}

/** Quanto do claro sobra a `graus` do meio do cone: inteiro no meio, zero na beira. */
export function beiraDoCone(graus: number, cone: number): number {
  const meia = cone / 2
  return suave(0, Math.min(meia * PARTE_MACIA_DO_CONE, TETO_DA_BEIRA_EM_GRAUS), meia - graus)
}

/** A queda da forma no ponto `t`, a (`dx`, `dy`) do centro. `redonda` = a queda de quem não tem raio claro. */
function quedaDaForma(forma: FormaDaLuz, redonda: (t: number) => number, t: number, dx: number, dy: number): number {
  if (t >= 1) return 0
  const queda = forma.claro === undefined ? redonda(t) : quedaComClaro(t, forma.claro)
  return forma.cone === undefined ? queda : queda * beiraDoCone(Math.abs(Math.atan2(dy, dx)) * EM_GRAUS, forma.cone)
}

export interface QuedasDaForma {
  /** A textura desta forma com este realce (0 a 1) e a matriz que a deita no mapa, girada. */
  deitar(luz: { x: number; y: number; forma: FormaDaLuz }, raio: number, realce: number): { texture: Texture; matrix: Matrix }
  /** Antes e depois de refazer os desenhos: entre os dois, o que `deitar` devolve fica; o que ninguém usa mais sai. */
  comecar(): void
  varrer(): void
  destruir(): void
}

/** `redonda`: a queda da luz sem raio claro (a do mapa de luz, ou a do halo do dia). */
export function criarQuedasDaForma(redonda: (t: number) => number = quedaDaLuz): QuedasDaForma {
  const texturas = new Map<string, Texture>()
  let emUso = new Set<string>()
  return {
    deitar({ x, y, forma }, raio, realce) {
      const chave = `${forma.claro ?? ''}|${forma.cone ?? ''}|${realce}`
      emUso.add(chave)
      let texture = texturas.get(chave)
      if (texture === undefined) {
        texture = texturaPintada((t, dx, dy) => {
          const queda = comRealce(quedaDaForma(forma, redonda, t, dx, dy), realce)
          return [queda, realce > 0 ? tomaODaTinta(queda, realce) : queda]
        }, LADO_DA_FORMA)
      } else texturas.delete(chave)
      // De volta ao fim da fila: quem sai é a usada há mais tempo.
      texturas.set(chave, texture)
      return { texture, matrix: matrizRedonda(x, y, raio, forma.cone === undefined ? 0 : forma.giro, LADO_DA_FORMA) }
    },
    comecar() {
      emUso = new Set()
    },
    varrer() {
      for (const [chave, textura] of texturas) {
        if (texturas.size <= GUARDADAS) return
        if (emUso.has(chave)) continue
        texturas.delete(chave)
        textura.destroy(true)
      }
    },
    destruir() {
      for (const textura of texturas.values()) textura.destroy(true)
      texturas.clear()
    },
  }
}
