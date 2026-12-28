import { letraDo, NUMEROS, type LETRAS } from '../../../regras/cassino/bingo/cartela'
import { criarGlobo as criarGloboDe, devolver, maisPertoDaBoca, RAIO, tirar, type Globo as GloboDeBolas } from '../globo/fisica'
import { CREME, type JeitoDaBola } from '../globo/folhaDeBolas'

/**
 * O CAMINHO DA BOLA DO BINGO, sem tela: ela sai pela boca do globo (`globo/fisica.ts`), desce o funil, rola a calha e sobe até
 * ficar grande, no tempo do voo (`vooMs`). As medidas são as do desenho da peça (760 x 720).
 */

export const GLOBO = { x: 224, y: 206, r: 142 } as const
export const BOLA_GRANDE = { x: 568, y: 190, r: 118 } as const
/** Quanto o globo gira, em radianos por segundo. */
export const RITMO = { parado: 0, esperando: 0.8, cantando: 2.1 } as const

const BOCA_Y = GLOBO.y + GLOBO.r - 6
export const CALHA = { y: 404, ate: 446, raio: 22 } as const

/** As cores das letras são as do painel de números do mapa. */
const COR: Readonly<Record<(typeof LETRAS)[number], JeitoDaBola>> = {
  B: { cor: { claro: '#7fb4ec', meio: '#2f74c0', beira: '#1b4678' }, anel: '#1f5490' },
  I: { cor: { claro: '#f08a80', meio: '#cf3a3a', beira: '#861d22' }, anel: '#9a242a' },
  N: { cor: CREME, anel: '#8a7f64' },
  G: { cor: { claro: '#7fd092', meio: '#2f9350', beira: '#195a30' }, anel: '#1f6b39' },
  O: { cor: { claro: '#ffdd8a', meio: '#eaa92a', beira: '#9c6610' }, anel: '#a86f12' },
}
export const jeitoDaBola = (numero: number): JeitoDaBola => COR[letraDo(Math.max(1, numero))]

export interface Globo extends GloboDeBolas {
  rodada: string | null
  /** As que já saíram, na ordem, com o lugar de onde saíram. */
  saidas: { bola: number; deX: number; deY: number }[]
}

export const criarGlobo = (semente: number): Globo => ({ ...criarGloboDe(semente, NUMEROS), rodada: null, saidas: [] })

/** Fora do globo ficam exatamente as que já foram cantadas. Rodada nova: todas voltam para dentro. */
export function acertarAsBolas(globo: Globo, rodada: string | null, sairam: readonly number[]): void {
  if (rodada !== globo.rodada) {
    devolver(globo, globo.saidas.map(({ bola }) => bola))
    Object.assign(globo, { rodada, saidas: [] })
  }
  for (const numero of sairam.slice(globo.saidas.length)) {
    const bola = maisPertoDaBoca(globo, numero)
    globo.saidas.push({ bola, deX: globo.x[bola], deY: globo.y[bola] })
    tirar(globo, bola)
  }
}

const mistura = (a: number, b: number, s: number): number => a + (b - a) * s
const freia = (s: number): number => 1 - Math.pow(1 - s, 3)
/** Onde o voo troca de trecho: até a boca, pelo funil, e pela calha; dali ela sobe crescendo. */
const [NA_BOCA, NO_FUNIL, NA_CALHA] = [0.12, 0.28, 0.6]
/** Quanto a bola do globo mede no desenho. */
const RAIO_NO_GLOBO = RAIO * GLOBO.r

/** A bola no caminho, com `s` de 0 (saiu do lugar) a 1 (grande, parada). `vira` = quanto o número está torto. */
export function lugarDoVoo({ deX, deY }: Pick<Globo['saidas'][number], 'deX' | 'deY'>, s: number): { x: number; y: number; raio: number; vira: number } {
  if (s < NA_BOCA) {
    const u = s / NA_BOCA
    return { x: mistura(GLOBO.x + deX * GLOBO.r, GLOBO.x, u), y: mistura(GLOBO.y + deY * GLOBO.r, BOCA_Y, u), raio: RAIO_NO_GLOBO, vira: 0 }
  }
  if (s < NO_FUNIL) {
    const u = (s - NA_BOCA) / (NO_FUNIL - NA_BOCA)
    return { x: GLOBO.x, y: mistura(BOCA_Y, CALHA.y, u * u), raio: mistura(RAIO_NO_GLOBO, CALHA.raio, u), vira: 0 }
  }
  if (s < NA_CALHA) {
    const u = (s - NO_FUNIL) / (NA_CALHA - NO_FUNIL)
    const x = mistura(GLOBO.x, CALHA.ate, u)
    return { x, y: CALHA.y, raio: CALHA.raio, vira: (x - GLOBO.x) / CALHA.raio }
  }
  const u = freia((s - NA_CALHA) / (1 - NA_CALHA))
  const torta = ((CALHA.ate - GLOBO.x) / CALHA.raio) % (2 * Math.PI)
  return { x: mistura(CALHA.ate, BOLA_GRANDE.x, u), y: mistura(CALHA.y, BOLA_GRANDE.y, u), raio: mistura(CALHA.raio, BOLA_GRANDE.r, u), vira: mistura(torta, 2 * Math.PI, u) }
}
