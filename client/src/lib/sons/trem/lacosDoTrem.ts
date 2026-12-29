/**
 * OS SONS DO TREM (28/12/2026), feitos por conta, sem arquivo e sempre iguais. A roda no trilho é a da viagem (`lacosDaViagem.ts`); o
 * apito, o freio e o engate são os do protótipo aprovado; o motor a diesel e o elétrico, do metrô, são novos, como as portas dele. Os
 * quatro laços fecham a volta sem estalo. Saem em camadas, uma por tarefa de quem toca.
 */
import { filtrar, ruido, sorteioDe, type Oficina } from '../sonsDosObjetos/prontos'
import { fazerLacoDaViagem, misturar, motor, nivelar, sopro, TAXA_DOS_LACOS } from '../viagem/lacosDaViagem'

export type SomDaMaquina = 'roda' | 'motor' | 'eletrico' | 'freio' | 'apito' | 'engate' | 'abrir' | 'fechar'
type EmCamadas = Generator<void, Float32Array>

const VOLTA = 2 * Math.PI
const SEGUNDOS: Readonly<Record<Exclude<SomDaMaquina, 'roda'>, number>> = { motor: 4, eletrico: 4, freio: 3, apito: 1.9, engate: 0.3, abrir: 1.1, fechar: 2.3 }
const SEMENTE: Readonly<Record<Exclude<SomDaMaquina, 'roda'>, number>> = { motor: 2901, freio: 2902, apito: 2903, engate: 2904, eletrico: 2905, abrir: 2906, fechar: 2907 }

/** O DIESEL: as explosões graves batendo doze vezes por segundo, o corpo do motor e um fio da turbina. */
function* diesel(oficina: Oficina): EmCamadas {
  const { total } = oficina
  const onda = motor(oficina, [[36, 1, 0], [48, 0.8, 0.9], [72, 0.75, 0.4], [96, 0.42, 1.7], [144, 0.3, 0.8], [216, 0.14, 2.1]], 340, 48, 0.16)
  yield
  const chapa = sopro(oficina, [['faixa', 430, 0.9], ['grave', 1500, 0.7]], 0.05)
  yield
  const turbina = sopro(oficina, [['faixa', 1250, 14]], 0.012)
  misturar(onda, chapa, (i) => 0.55 + 0.45 * Math.abs(Math.sin((VOLTA * 24 * i) / total)))
  misturar(onda, turbina, () => 1)
  return nivelar(onda, 0.1)
}

/** O ELÉTRICO: o zumbido do motor do metrô, que sobe de nota quando ele corre, com o ar dos aparelhos do teto. */
function* eletrico(oficina: Oficina): EmCamadas {
  const { total } = oficina
  const onda = motor(oficina, [[110, 0.7, 0], [220, 0.8, 0.6], [330, 0.34, 1.8], [440, 0.4, 0.3], [660, 0.2, 1.1], [880, 0.12, 2.4]], 300, 12, 0.13)
  yield
  // O apito fino do inversor, longe, balançando devagar.
  const fino = sopro(oficina, [['faixa', 1320, 24]], 0.02)
  yield
  misturar(onda, fino, (i) => 0.75 + 0.25 * Math.sin((VOLTA * 3 * i) / total))
  misturar(onda, sopro(oficina, [['faixa', 620, 0.6], ['grave', 2200, 0.7]], 0.045), () => 1)
  return nivelar(onda, 0.085)
}

/** O FREIO: aço raspando em aço. */
function* freio(oficina: Oficina): EmCamadas {
  const { total } = oficina
  const onda = sopro(oficina, [['faixa', 2350, 9]], 0.1)
  yield
  misturar(onda, sopro(oficina, [['faixa', 3480, 12]], 0.045), () => 1)
  misturar(onda, sopro(oficina, [['grave', 380, 0.8]], 0.09), () => 1)
  for (let i = 0; i < total; i += 1) onda[i] *= 0.86 + 0.14 * Math.sin((VOLTA * 33 * i) / total)
  return nivelar(onda, 0.09)
}

/** O APITO: três notas juntas com sopro, que sobem no começo e caem no fim. */
function* apito(oficina: Oficina): EmCamadas {
  const { total, taxa, segundos } = oficina
  const ar = filtrar(ruido(oficina), taxa, 'faixa', 1500, 0.7)
  yield
  const onda = new Float32Array(total)
  const notas = [{ hz: 392, forca: 0.3, fase: 0 }, { hz: 494, forca: 0.25, fase: 0 }, { hz: 587, forca: 0.21, fase: 0 }]
  for (let i = 0; i < total; i += 1) {
    const t = i / taxa
    const k = Math.min(1, t / 0.09) * Math.min(1, (segundos - t) / 0.42)
    const afina = 1 - 0.035 * Math.exp(-t / 0.07) - 0.05 * Math.max(0, (t - (segundos - 0.42)) / 0.42) + 0.0025 * Math.sin(VOLTA * 5.5 * t)
    let soma = 0
    for (const nota of notas) {
      nota.fase += (VOLTA * nota.hz * afina) / taxa
      soma += (Math.sin(nota.fase) + 0.28 * Math.sin(2 * nota.fase) + 0.1 * Math.sin(3 * nota.fase)) * nota.forca
    }
    onda[i] = (soma * 0.62 + ar[i] * 0.4) * k * k * (3 - 2 * k)
  }
  return onda
}

/** O ENGATE: a pancada de ferro quando o trem assenta. */
function* engate(oficina: Oficina): EmCamadas {
  const { total, taxa, segundos } = oficina
  const onda = filtrar(ruido(oficina), taxa, 'faixa', 900, 1.2)
  yield
  for (let i = 0; i < total; i += 1) {
    const t = i / taxa
    const curva = Math.min(1, t / 0.003) * Math.exp(-t / 0.07) * Math.min(1, (segundos - t) / 0.012)
    onda[i] = (onda[i] * 1.1 * Math.exp(-t / 0.02) + 0.5 * Math.sin(VOLTA * (110 - 120 * t) * t)) * curva
  }
  return onda
}

/** As folhas correndo de `de` a `ate` segundos: o ar que solta, a rodinha no trilho e a borracha que encosta no fim. */
function correrAFolha(onda: Float32Array, sibilo: Float32Array, roda: Float32Array, taxa: number, de: number, ate: number): void {
  for (let i = Math.floor(de * taxa); i < onda.length; i += 1) {
    const t = i / taxa - de
    const k = Math.min(1, t / (ate - de))
    const ar = Math.min(1, t / 0.012) * Math.exp(-t / 0.13)
    const correndo = k < 1 ? Math.sin(Math.PI * k) ** 0.8 : 0
    const bate = t - (ate - de)
    const fim = bate < 0 ? 0 : Math.min(1, bate / 0.004) * Math.exp(-bate / 0.045)
    onda[i] += sibilo[i] * ar * 0.5 + roda[i] * correndo * 0.42 + (Math.sin(VOLTA * 92 * bate) * 0.42 + roda[i] * 0.3) * fim
  }
}

/** AS PORTAS ABRINDO: as folhas correm 0,8 s, o tempo do desenho (`pixi/ferrovia/portasDoMetro.ts`). */
function* abrir(oficina: Oficina): EmCamadas {
  const { total, taxa, segundos } = oficina
  const sibilo = filtrar(ruido(oficina), taxa, 'faixa', 3100, 0.8)
  yield
  const roda = filtrar(ruido(oficina), taxa, 'faixa', 520, 0.9)
  yield
  const onda = new Float32Array(total)
  correrAFolha(onda, sibilo, roda, taxa, 0, 0.8)
  for (let i = 0; i < total; i += 1) onda[i] *= Math.min(1, (segundos - i / taxa) / 0.05)
  return onda
}

/** AS PORTAS FECHANDO: três toques de sino, um a cada piscada da luz, e as folhas. */
function* fechar(oficina: Oficina): EmCamadas {
  const { total, taxa, segundos } = oficina
  const sibilo = filtrar(ruido(oficina), taxa, 'faixa', 3100, 0.8)
  yield
  const roda = filtrar(ruido(oficina), taxa, 'faixa', 520, 0.9)
  yield
  const onda = new Float32Array(total)
  for (const [de, hz] of [[0, 740], [0.3, 740], [0.6, 587]] as const) {
    for (let i = Math.floor(de * taxa); i < total; i += 1) {
      const t = i / taxa - de
      const curva = Math.min(1, t / 0.006) * Math.exp(-t / 0.16)
      if (curva < 0.0004 && t > 0.1) break
      onda[i] += (Math.sin(VOLTA * hz * t) + 0.3 * Math.sin(VOLTA * hz * 2 * t) * Math.exp(-t / 0.05)) * curva * 0.24
    }
  }
  correrAFolha(onda, sibilo, roda, taxa, 0.9, 2)
  for (let i = 0; i < total; i += 1) onda[i] *= Math.min(1, (segundos - i / taxa) / 0.05)
  return onda
}

const FEITIO: Readonly<Record<Exclude<SomDaMaquina, 'roda'>, (oficina: Oficina) => EmCamadas>> = { motor: diesel, eletrico, freio, apito, engate, abrir, fechar }

/** Cada `next()` é uma camada, e o último devolve a onda pronta. */
export function* fazerSomDoTrem(som: SomDaMaquina): EmCamadas {
  if (som === 'roda') return yield* fazerLacoDaViagem('trilhos', TAXA_DOS_LACOS)
  const segundos = SEGUNDOS[som]
  return yield* FEITIO[som]({ taxa: TAXA_DOS_LACOS, segundos, total: Math.round(TAXA_DOS_LACOS * segundos), sorteio: sorteioDe(SEMENTE[som]) })
}
