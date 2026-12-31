/**
 * A TROCA AOS POUCOS (31/12/2026): quem DESENHA anda do que estava mostrando até o alvo. A visão e o passo mudam na hora, no host; só a cara
 * e o som levam o tempo que o mestre escolheu. Quem abre a tela no meio parte do nada, na fração que já passou. Pura.
 */
import type { AtmosferaNaTela, NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { NADA } from './receitas'

/** Sem "aos poucos", a troca ainda leva isto: clima que pula parece defeito. */
const TROCA_BREVE_MS = 900

/** Cada cor anda no peso de quanto ela aparece: a névoa que chega já nasce da cor dela, sem passar pelo branco da que não havia. */
const COR_DE_CADA = { corDaLuz: 'luz', corDaNevoa: 'nevoa', corDaBrancura: 'brancura', corDaVinheta: 'vinheta' } as const
const CORES = ['corDaLuz', 'corDaNevoa', 'corDaBrancura', 'corDaVinheta'] as const
const SOMAM = [
  'forca', 'luz', 'nuvens', 'tamanhoDaNuvem', 'velocidadeDaNuvem', 'nevoa', 'densidadeDaNevoa', 'chuva', 'neve', 'cinzas', 'brasas', 'areia', 'fumacaAlta', 'brancura',
  'clarao', 'tremor', 'vinheta', 'geada', 'fachos', 'aurora', 'sol', 'eclipse', 'som', 'volume',
] as const satisfies readonly (keyof NumerosDaAtmosfera)[]

const canal = (cor: string, i: number): number => Number.parseInt(cor.slice(1 + i * 2, 3 + i * 2), 16)
const corNoMeio = (a: string, b: string, k: number): string =>
  `#${[0, 1, 2].map((i) => Math.round(canal(a, i) + (canal(b, i) - canal(a, i)) * k).toString(16).padStart(2, '0')).join('')}`

/** `k` de 0 (tudo de `de`) a 1 (tudo de `para`). */
export function misturar(de: NumerosDaAtmosfera, para: NumerosDaAtmosfera, k: number): NumerosDaAtmosfera {
  if (k <= 0) return de
  if (k >= 1) return para
  const nova: NumerosDaAtmosfera = { ...para, alturaDaNevoa: k < 0.5 && de.nevoa > 0 ? de.alturaDaNevoa : para.alturaDaNevoa, raiosPorMinuto: k < 0.35 ? de.raiosPorMinuto : para.raiosPorMinuto }
  for (const campo of SOMAM) nova[campo] = de[campo] + (para[campo] - de[campo]) * k
  for (const cor of CORES) {
    const [antes, depois] = [de[COR_DE_CADA[cor]] * (1 - k), para[COR_DE_CADA[cor]] * k]
    nova[cor] = corNoMeio(de[cor], para[cor], antes + depois === 0 ? k : depois / (antes + depois))
  }
  return nova
}

const suave = (k: number): number => k * k * (3 - 2 * k)

export interface AtmosferaNoTempo {
  /** O alvo novo; `null` = nenhuma atmosfera. O mesmo objeto não recomeça nada. */
  readonly definir: (alvo: AtmosferaNaTela | null, agora: number) => void
  /** O que mostrar neste instante. Parado, devolve sempre o MESMO objeto. */
  readonly agora: (agora: number) => NumerosDaAtmosfera
  readonly andando: (agora: number) => boolean
}

export function criarAtmosferaNoTempo(): AtmosferaNoTempo {
  let [de, para]: [NumerosDaAtmosfera, NumerosDaAtmosfera] = [NADA, NADA]
  let [comeco, dura] = [0, 0]
  let alvoDeAgora: AtmosferaNaTela | null | undefined
  let ultimoDesde: number | undefined
  const k = (t: number): number => (dura <= 0 ? 1 : Math.min(1, Math.max(0, (t - comeco) / dura)))
  const mostrar = (t: number): NumerosDaAtmosfera => misturar(de, para, suave(k(t)))
  return {
    definir(alvo, t) {
      if (alvo === alvoDeAgora) return
      const primeira = alvoDeAgora === undefined
      de = primeira ? NADA : mostrar(t)
      para = alvo?.n ?? NADA
      const aosPoucos = alvo?.desde !== undefined && alvo.duraS !== undefined && alvo.desde !== ultimoDesde ? { desde: alvo.desde, ms: alvo.duraS * 1000 } : null
      if (aosPoucos !== null) [comeco, dura] = [Math.min(t, aosPoucos.desde), aosPoucos.ms]
      else if (primeira) dura = 0
      // Um ajuste no meio de uma troca longa não a encurta: ela segue até a hora dela, agora para o alvo novo.
      else if (k(t) < 1 && comeco + dura - t > TROCA_BREVE_MS) [comeco, dura] = [t, comeco + dura - t]
      else [comeco, dura] = [t, TROCA_BREVE_MS]
      ultimoDesde = alvo?.desde
      alvoDeAgora = alvo
    },
    agora: mostrar,
    andando: (t) => k(t) < 1,
  }
}
