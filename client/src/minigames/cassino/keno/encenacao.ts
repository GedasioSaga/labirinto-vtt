import { BOLAS, NUMEROS } from '../../../regras/cassino/keno/cartela'
import { bolasPousadas, QUEDAS_MS } from '../../../regras/cassino/keno/ritmo'
import { criarGlobo as criarGloboDe, devolver, maisPertoDaBoca, prender, RAIO, tirar, type Globo as GloboDeBolas } from '../globo/fisica'

/**
 * O SORTEIO DO KENO, sem tela: as 20 bolas que o mestre sorteou saindo pela boca do globo (`globo/fisica.ts`) na hora certa, até
 * a bandeja. `lugarNaPeca` leva do círculo do globo para as medidas do desenho (760 x 720).
 */
export { andar, assentar, noGlobo, RAIO, sossegou } from '../globo/fisica'

/** Onde o globo e a bandeja ficam no desenho da peça. */
export const GLOBO = { x: 380, y: 292, r: 205 } as const
export const RAIO_NA_BANDEJA = 27
const VAGAS_POR_FILEIRA = 10
const VAGA_W = 62
const FILEIRAS_Y = [582, 643] as const
/** Por onde a bola passa: a boca do globo e o fim do funil. */
const BOCA_Y = GLOBO.y + GLOBO.r - 6
const FUNIL_Y = 536

/** Quanto o globo gira, em radianos por segundo. */
export const RITMO = { parado: 0, esperando: 0.9, sorteando: 2.25, ultima: 0.3 } as const

/** Quanto a bola leva da boca até a vaga dela: ela pousa exatamente em `QUEDAS_MS`. */
export const SAIDA_MS = 450
/** Da 19ª bola até a última ficar presa na boca. */
export const PRENDE_MS = QUEDAS_MS[BOLAS - 2] + 350
export const SOLTA_MS = QUEDAS_MS[BOLAS - 1] - SAIDA_MS

export interface Globo extends GloboDeBolas {
  /** As que já saíram, na ordem, com o lugar de onde saíram. */
  saidas: { bola: number; deX: number; deY: number }[]
}

export const criarGlobo = (semente: number): Globo => ({ ...criarGloboDe(semente, NUMEROS), saidas: [] })

/** O sorteio neste instante: solta as que já têm de estar a caminho e prende a última. */
export function encenar(globo: Globo, ms: number, bolas: readonly number[]): void {
  const { saidas, x, y } = globo
  while (saidas.length < BOLAS && ms >= QUEDAS_MS[saidas.length] - SAIDA_MS) {
    const bola = globo.presa >= 0 ? globo.presa : maisPertoDaBoca(globo, bolas[saidas.length])
    tirar(globo, bola)
    saidas.push({ bola, deX: x[bola], deY: y[bola] })
  }
  if (saidas.length === BOLAS - 1 && ms >= PRENDE_MS && globo.presa < 0) prender(globo, maisPertoDaBoca(globo, bolas[BOLAS - 1]))
}

/** Outro sorteio: as bolas da bandeja voltam por cima. */
export function recolher(globo: Globo): void {
  devolver(globo, globo.saidas.map(({ bola }) => bola))
  globo.saidas = []
}

export const vagaDaBandeja = (i: number): { x: number; y: number } => ({ x: GLOBO.x + ((i % VAGAS_POR_FILEIRA) - (VAGAS_POR_FILEIRA - 1) / 2) * VAGA_W, y: FILEIRAS_Y[Math.floor(i / VAGAS_POR_FILEIRA)] })

/** Do círculo de raio 1 para o desenho da peça. */
export const lugarNaPeca = (x: number, y: number): { x: number; y: number } => ({ x: GLOBO.x + x * GLOBO.r, y: GLOBO.y + y * GLOBO.r })

const mistura = (a: number, b: number, s: number): number => a + (b - a) * s
/** Onde a queda troca de trecho: até a boca, pelo funil, e o salto até a vaga. */
const [NA_BOCA, NO_FUNIL] = [0.18, 0.4]
const PULO = 30
const ASSENTA_MS = 190

/** Quantas já pararam na vaga: a camada de baixo do desenho tem exatamente estas. */
export const assentadas = (ms: number): number => bolasPousadas(ms - ASSENTA_MS)

/** O mesmo sorteio sem a queda: cada bola fica no globo até a hora dela, e aparece na vaga já parada. */
export const semMovimento = (ms: number): number => (ms === Infinity ? ms : ([0, ...QUEDAS_MS][bolasPousadas(ms)] + ASSENTA_MS))

/** A última já espera na boca, sem escorregar até lá. */
export function prenderJa(globo: Globo): void {
  if (globo.presa < 0) return
  globo.x[globo.presa] = 0
  globo.y[globo.presa] = 1 - RAIO
}

/**
 * A bola `i` do sorteio a caminho da vaga dela, nas medidas do desenho. `s` = 1 quando ela pousa, em `QUEDAS_MS[i]`; depois
 * disso ela só quica um fio. `parada` = já pode ir para a camada que não se redesenha.
 */
export function lugarDaQueda({ deX, deY }: Globo['saidas'][number], i: number, ms: number): { x: number; y: number; raio: number; s: number; parada: boolean } {
  const vaga = vagaDaBandeja(i)
  const s = Math.min(1, Math.max(0, (ms - (QUEDAS_MS[i] - SAIDA_MS)) / SAIDA_MS))
  if (s >= 1) {
    const depois = (ms - QUEDAS_MS[i]) / ASSENTA_MS
    const quica = depois >= 1 ? 0 : 7 * Math.sin(Math.PI * depois) * (1 - depois)
    return { ...vaga, y: vaga.y - quica, raio: RAIO_NA_BANDEJA, s, parada: depois >= 1 }
  }
  const de = lugarNaPeca(deX, deY)
  const raio = mistura(RAIO * GLOBO.r, RAIO_NA_BANDEJA, Math.min(1, Math.max(0, (s - NA_BOCA) / (0.8 - NA_BOCA))))
  if (s < NA_BOCA) {
    const u = s / NA_BOCA
    return { x: mistura(de.x, GLOBO.x, u), y: mistura(de.y, BOCA_Y, u), raio, s, parada: false }
  }
  if (s < NO_FUNIL) {
    const u = (s - NA_BOCA) / (NO_FUNIL - NA_BOCA)
    return { x: GLOBO.x, y: mistura(BOCA_Y, FUNIL_Y, u * u), raio, s, parada: false }
  }
  const u = (s - NO_FUNIL) / (1 - NO_FUNIL)
  return { x: mistura(GLOBO.x, vaga.x, u), y: mistura(FUNIL_Y, vaga.y, u * u) - PULO * 4 * u * (1 - u) * (1 - u), raio, s, parada: false }
}
