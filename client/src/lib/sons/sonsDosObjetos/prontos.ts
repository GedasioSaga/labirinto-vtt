import { COMPASSO_DEMO, type EventoDaFaixa, eventosDaDemo } from '../../../minigames/danca/som'
import type { SomPronto } from './listaDosProntos'
import { cachoeira, lava } from './quedasDeLiquido'

/**
 * OS SONS PRONTOS DOS OBJETOS (0.6.41): cada um é um laço feito por conta, sem arquivo. Puro e sempre igual (o sorteio
 * tem semente fixa), então o mestre e os jogadores ouvem o mesmo som e o teste mede a onda sem placa de som.
 *
 * O laço não estala na emenda: tom só com número inteiro de voltas na duração (`afinar`), e ruído filtrado em roda
 * (`filtrar` passa duas vezes e guarda a segunda, quando o filtro já esqueceu o começo).
 */

/** Pico e volume médio de todos: trocar um som pelo outro não muda a altura. */
export const PICO_MAXIMO = 0.82
export const VOLUME_MEDIO = 0.1

const VOLTA = 2 * Math.PI

type Sorteio = () => number

/** Mulberry32: o mesmo som a cada abertura. */
export function sorteioDe(semente: number): Sorteio {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export interface Oficina {
  taxa: number
  /** Quantas amostras tem o laço. */
  total: number
  segundos: number
  sorteio: Sorteio
}

/** A frequência mais perta que fecha a volta no fim do laço. */
export function afinar(hz: number, segundos: number): number {
  return Math.max(1, Math.round(hz * segundos)) / segundos
}

/** Soma em `destino` o que `fonte` devolve a cada instante (s). */
export function somar(destino: Float32Array, taxa: number, fonte: (t: number) => number): void {
  for (let i = 0; i < destino.length; i += 1) destino[i] = (destino[i] ?? 0) + fonte(i / taxa)
}

export function ruido({ total, sorteio }: Oficina): Float32Array {
  const onda = new Float32Array(total)
  for (let i = 0; i < total; i += 1) onda[i] = sorteio() * 2 - 1
  return onda
}

export type TipoDeFiltro = 'grave' | 'agudo' | 'faixa'

/** Biquad (as contas do RBJ) em roda: duas voltas, fica a segunda. */
export function filtrar(onda: Float32Array, taxa: number, tipo: TipoDeFiltro, hz: number, q = 0.707): Float32Array {
  const w = (VOLTA * Math.min(hz, taxa * 0.45)) / taxa
  const cos = Math.cos(w)
  const alfa = Math.sin(w) / (2 * q)
  const a0 = 1 + alfa
  const b = tipo === 'grave' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : tipo === 'agudo' ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2] : [alfa, 0, -alfa]
  const [b0, b1, b2] = [b[0] / a0, b[1] / a0, b[2] / a0]
  const a1 = (-2 * cos) / a0
  const a2 = (1 - alfa) / a0
  const saida = new Float32Array(onda.length)
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let volta = 0; volta < 2; volta += 1) {
    for (let i = 0; i < onda.length; i += 1) {
      const x = onda[i]
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      saida[i] = y
    }
  }
  return saida
}

/** Um som curto que começa em `quando` (s) e dá a volta no laço se passar do fim. */
export function pingar(destino: Float32Array, taxa: number, quando: number, duracao: number, fonte: (t: number) => number): void {
  const comeco = Math.round(quando * taxa)
  const amostras = Math.round(duracao * taxa)
  for (let i = 0; i < amostras; i += 1) {
    const onde = (comeco + i) % destino.length
    destino[onde] = (destino[onde] ?? 0) + fonte(i / taxa)
  }
}

/** Sobe em 2 ms e morre na constante dada: ataque sem estalo. */
function batida(t: number, morre: number): number {
  return Math.min(1, t / 0.002) * Math.exp(-t / morre)
}

/** Onda cheia de harmônicos, mas sem o fio cortante do dente de serra puro. */
function buzina(fase: number, harmonicos: number): number {
  let soma = 0
  for (let h = 1; h <= harmonicos; h += 1) soma += Math.sin(VOLTA * fase * h) / h ** 1.35
  return soma
}

/** ALARME: um "uóp" a cada 2 s, que cresce e cai junto com a luz que pulsa na velocidade média. */
function alarme({ taxa, total, segundos }: Oficina): Float32Array {
  const onda = new Float32Array(total)
  let fase = 0
  for (let i = 0; i < total; i += 1) {
    const volta = i / total
    const cheio = 0.5 - 0.5 * Math.cos(VOLTA * volta)
    fase += (430 + 300 * cheio) / taxa
    onda[i] = buzina(fase, 7) * cheio ** 1.4 + 0.35 * buzina(fase * 1.5, 4) * cheio ** 2.2
  }
  return ecoar(onda, taxa, segundos, 0.21, 0.28)
}

/** Duas repetições mais fracas, em roda: dá tamanho de corredor sem precisar de reverberação. */
function ecoar(onda: Float32Array, taxa: number, segundos: number, atraso: number, forca: number): Float32Array {
  const saida = Float32Array.from(onda)
  const passo = Math.round(Math.min(atraso, segundos / 3) * taxa)
  for (let i = 0; i < onda.length; i += 1) {
    const um = onda[(i - passo + onda.length) % onda.length]
    const dois = onda[(i - 2 * passo + 2 * onda.length) % onda.length]
    saida[i] = onda[i] + forca * um + forca * forca * dois
  }
  return saida
}

/**
 * Quanto do tom agudo vale na volta da sirene, de 0 a 1: agudo na primeira metade, grave na segunda. Cada troca leva
 * 20 ms, centrada no começo e no meio da volta. A do começo passa pela emenda: o fim do laço já sobe para o agudo, e o
 * tom não pula de uma vez quando o laço recomeça (conselho de 14/12: a emenda estalava).
 */
function agudoDaSirene(volta: number): number {
  const ate = (perto: number) => Math.min(1, Math.max(0, perto / 0.02 + 0.5))
  return volta < 0.5 ? ate(Math.min(volta, 0.5 - volta)) : 1 - ate(Math.min(volta - 0.5, 1 - volta))
}

/** SIRENE: dois tons de meio segundo, o agudo com a luz acesa. */
function sirene({ taxa, total }: Oficina): Float32Array {
  const onda = new Float32Array(total)
  let fase = 0
  for (let i = 0; i < total; i += 1) {
    fase += (494 + 166 * agudoDaSirene(i / total)) / taxa
    onda[i] = buzina(fase, 5)
  }
  // A fase fecha em número inteiro de voltas: o resto é repartido pelo laço inteiro.
  const sobra = fase - Math.round(fase)
  fase = 0
  for (let i = 0; i < total; i += 1) {
    onda[i] = buzina(fase, 5)
    fase += (494 + 166 * agudoDaSirene(i / total)) / taxa - sobra / total
  }
  return onda
}

/** ZUMBIDO ELÉTRICO: a rede (120 Hz e os harmônicos dela) com um chiado que falha de leve. */
function zumbido(oficina: Oficina): Float32Array {
  const { taxa, segundos } = oficina
  const chiado = filtrar(ruido(oficina), taxa, 'faixa', 3200, 1.2)
  const onda = new Float32Array(oficina.total)
  for (const [hz, forca] of [[120, 1], [240, 0.55], [360, 0.4], [480, 0.16], [600, 0.2], [840, 0.09]] as const) {
    const certo = afinar(hz, segundos)
    somar(onda, taxa, (t) => forca * Math.sin(VOLTA * certo * t))
  }
  const lento = afinar(0.5, segundos)
  const rapido = afinar(7.3, segundos)
  for (let i = 0; i < onda.length; i += 1) {
    const t = i / taxa
    const tremor = 0.86 + 0.09 * Math.sin(VOLTA * lento * t) + 0.05 * Math.sin(VOLTA * rapido * t)
    onda[i] = onda[i] * tremor + 0.5 * chiado[i] * Math.max(0, Math.sin(VOLTA * 120 * t)) ** 2
  }
  return onda
}

/** MÁQUINA: quatro golpes graves por laço, com o ferro respondendo, sobre um ronco. */
function maquina(oficina: Oficina): Float32Array {
  const { taxa, segundos, sorteio } = oficina
  const onda = filtrar(filtrar(ruido(oficina), taxa, 'grave', 170), taxa, 'grave', 240)
  for (let i = 0; i < onda.length; i += 1) onda[i] = onda[i] * 2.6
  const ferro = filtrar(ruido(oficina), taxa, 'faixa', 1150, 4)
  for (let golpe = 0; golpe < 4; golpe += 1) {
    const quando = (golpe * segundos) / 4
    const forte = golpe % 2 === 0 ? 1 : 0.72
    pingar(onda, taxa, quando, 0.42, (t) => 1.5 * forte * batida(t, 0.1) * Math.sin(VOLTA * (52 * t + 1.6 * (1 - Math.exp(-t / 0.03)))))
    const desvio = Math.floor(sorteio() * ferro.length)
    pingar(onda, taxa, quando + segundos / 8, 0.16, (t) => 1.7 * forte * batida(t, 0.035) * ferro[(desvio + Math.round(t * taxa)) % ferro.length])
  }
  return onda
}

/** FOGO: o sopro grave da chama e os estalos da lenha. */
function fogo(oficina: Oficina): Float32Array {
  const { taxa, segundos, sorteio } = oficina
  const sopro = filtrar(ruido(oficina), taxa, 'grave', 320)
  const ar = filtrar(ruido(oficina), taxa, 'faixa', 1400, 0.6)
  const a = afinar(0.6, segundos)
  const b = afinar(1.7, segundos)
  const onda = new Float32Array(oficina.total)
  for (let i = 0; i < onda.length; i += 1) {
    const t = i / taxa
    onda[i] = sopro[i] * (1.5 + 0.45 * Math.sin(VOLTA * a * t) + 0.25 * Math.sin(VOLTA * b * t + 1)) + ar[i] * 0.14
  }
  const estalos = Math.round(segundos * 9)
  for (let n = 0; n < estalos; n += 1) {
    const forca = 0.12 + 0.75 * sorteio() ** 3
    const hz = 900 + 2600 * sorteio()
    const morre = 0.0025 + 0.007 * sorteio()
    const semente = sorteio() * VOLTA
    pingar(onda, taxa, sorteio() * segundos, morre * 7, (t) => forca * batida(t, morre) * (Math.sin(VOLTA * hz * t + semente) - Math.sin(semente)))
  }
  return onda
}

/** ÁGUA CORRENTE: três faixas de ruído que sobem e descem, e as bolhas. */
function agua(oficina: Oficina): Float32Array {
  const { taxa, segundos, sorteio } = oficina
  const onda = new Float32Array(oficina.total)
  for (const [hz, q, forca, ritmo] of [[420, 0.8, 0.75, 0.5], [1100, 0.9, 0.5, 0.83], [2600, 0.8, 0.22, 1.33]] as const) {
    const faixa = filtrar(ruido(oficina), taxa, 'faixa', hz, q)
    const anda = afinar(ritmo, segundos)
    for (let i = 0; i < onda.length; i += 1) onda[i] = onda[i] + faixa[i] * forca * (1 + 0.3 * Math.sin((VOLTA * anda * i) / taxa + hz))
  }
  const bolhas = Math.round(segundos * 11)
  for (let n = 0; n < bolhas; n += 1) {
    const hz = 380 + 900 * sorteio()
    const forca = 0.05 + 0.13 * sorteio()
    const morre = 0.012 + 0.02 * sorteio()
    pingar(onda, taxa, sorteio() * segundos, morre * 6, (t) => forca * batida(t, morre) * Math.sin(VOLTA * (hz * t + 5 * hz * t * t)))
  }
  return onda
}

/** GOTEIRA: quatro pingos sem compasso, com o eco da sala. */
function goteira({ taxa, total, segundos, sorteio }: Oficina): Float32Array {
  const onda = new Float32Array(total)
  for (const quando of [0.35, 1.9, 2.75, 4.6]) {
    const hz = 760 + 320 * sorteio()
    const forca = 0.7 + 0.3 * sorteio()
    pingar(onda, taxa, (quando / 6) * segundos, 0.3, (t) => forca * batida(t, 0.034) * Math.sin(VOLTA * (hz * t + 2.6 * hz * t * t)))
  }
  return ecoar(ecoar(onda, taxa, segundos, 0.17, 0.3), taxa, segundos, 0.29, 0.22)
}

/** RELÓGIO: o tique e o taque, um por segundo, com a caixa de madeira. */
function relogio({ taxa, total, segundos, sorteio }: Oficina): Float32Array {
  const onda = new Float32Array(total)
  for (const [quando, hz, caixa] of [[0.1, 2500, 410], [1.1, 1950, 330]] as const) {
    const onde = (quando / 2) * segundos
    pingar(onda, taxa, onde, 0.03, (t) => 0.55 * batida(t, 0.0035) * (sorteio() * 2 - 1))
    pingar(onda, taxa, onde, 0.08, (t) => batida(t, 0.007) * Math.sin(VOLTA * hz * t))
    pingar(onda, taxa, onde, 0.14, (t) => 0.42 * batida(t, 0.024) * Math.sin(VOLTA * caixa * t))
  }
  return onda
}

/** CRISTAL MÁGICO: um acorde aberto que respira e sinos espalhados. */
function cristal({ taxa, total, segundos, sorteio }: Oficina): Float32Array {
  const onda = new Float32Array(total)
  for (const [hz, forca, respira] of [[220, 0.5, 1], [330, 0.42, 2], [440.6, 0.3, 3], [660, 0.2, 2], [880, 0.1, 5]] as const) {
    const certo = afinar(hz, segundos)
    const fase = sorteio() * VOLTA
    somar(onda, taxa, (t) => forca * (0.7 + 0.3 * Math.sin((VOLTA * respira * t) / segundos + fase)) * Math.sin(VOLTA * certo * t))
  }
  for (const [quando, hz] of [[0.6, 1760], [2.4, 1320], [3.5, 2217], [5.2, 1760], [6.7, 1480]] as const) {
    pingar(onda, taxa, (quando / 8) * segundos, 2.4, (t) => 0.2 * batida(t, 0.5) * (Math.sin(VOLTA * hz * t) + 0.3 * Math.sin(VOLTA * hz * 2.76 * t) * Math.exp(-t / 0.12)))
  }
  return onda
}

/** RÁDIO FORA DO AR: o chiado que some e volta, e o assobio da sintonia passando. */
function radio(oficina: Oficina): Float32Array {
  const { taxa, segundos, sorteio } = oficina
  const chiado = filtrar(filtrar(ruido(oficina), taxa, 'agudo', 420), taxa, 'grave', 2900)
  const a = afinar(0.5, segundos)
  const b = afinar(2.3, segundos)
  const onda = new Float32Array(oficina.total)
  for (let i = 0; i < onda.length; i += 1) {
    const t = i / taxa
    const sinal = 0.6 + 0.3 * Math.sin(VOLTA * a * t) + 0.16 * Math.sin(VOLTA * b * t + 2)
    onda[i] = chiado[i] * sinal
  }
  for (const quando of [0.8, 3.6]) {
    const sobe = 500 + 500 * sorteio()
    pingar(onda, taxa, (quando / 6) * segundos, 1.3, (t) => 0.12 * Math.sin((Math.PI * t) / 1.3) ** 2 * Math.sin(VOLTA * (sobe * t + 420 * t * t)))
  }
  for (let n = 0; n < Math.round(segundos * 5); n += 1) {
    const forca = 0.15 + 0.4 * sorteio() ** 2
    const sinal = sorteio() < 0.5 ? -1 : 1
    pingar(onda, taxa, sorteio() * segundos, 0.02, (t) => sinal * forca * batida(t, 0.0016))
  }
  return onda
}

/** Os oito compassos com o tema inteiro da faixa da Dança: o fim deles volta ao começo sem quebra. */
const COMPASSOS_DA_FESTA = { primeiro: 5, ultimo: 12 } as const
const SEGUNDOS_DA_FESTA = (COMPASSOS_DA_FESTA.ultimo - COMPASSOS_DA_FESTA.primeiro + 1) * COMPASSO_DEMO

/** Uma volta do timbre, com a força de cada harmônico, já somada: a nota lê daqui. São centenas de notas, e o seno de cada uma travaria a tela. */
const PONTOS_DO_TIMBRE = 2048
const timbre = (harmonicos: readonly number[]): Float32Array =>
  Float32Array.from({ length: PONTOS_DO_TIMBRE + 1 }, (_, i) => harmonicos.reduce((soma, forca, k) => soma + forca * Math.sin((VOLTA * (k + 1) * i) / PONTOS_DO_TIMBRE), 0))

/** A nota tocada no timbre: ataque em `ataque` s e queda no fim. */
function nota(midi: number, dura: number, ataque: number, volta: Float32Array): (t: number) => number {
  const pontosPorSegundo = 440 * 2 ** ((midi - 69) / 12) * PONTOS_DO_TIMBRE
  return (t) => {
    const onde = (t * pontosPorSegundo) % PONTOS_DO_TIMBRE
    const i = Math.floor(onde)
    return Math.min(1, t / ataque, (dura - t) / 0.03) * (volta[i] + (volta[i + 1] - volta[i]) * (onde - i))
  }
}

/** MÚSICA DE FESTA: bumbo, caixa, baixo, viola e flauta, com as notas da faixa da Dança (`minigames/danca/som.ts`) e timbres simples. */
function festa({ taxa, total, sorteio }: Oficina): Float32Array {
  const onda = new Float32Array(total)
  const chiado = (): number => sorteio() * 2 - 1
  const [doBaixo, daFlauta, daViola] = [timbre([1, 0.35, 0.12]), timbre([1, 0.22, 0.16, 0.05]), timbre([1, 0.5, 0.3, 0.15])]
  const tocadas = new Map<string, Float32Array>()
  const tocar = (ev: EventoDaFaixa): void => {
    const quando = ev.t - COMPASSOS_DA_FESTA.primeiro * COMPASSO_DEMO
    const por = (duracao: number, forca: number, fonte: (t: number) => number): void => pingar(onda, taxa, quando, duracao, (t) => forca * ev.v * fonte(t))
    // A mesma nota volta dezenas de vezes nos oito compassos: a conta dela é feita uma vez só.
    const deNovo = (qual: string, duracao: number, forca: number, fonte: () => (t: number) => number): void => {
      const chave = `${ev.inst} ${qual} ${duracao.toFixed(3)}`
      const feita = tocadas.get(chave) ?? new Float32Array(Math.ceil(duracao * taxa) + 1)
      if (!tocadas.has(chave)) {
        const som = fonte()
        for (let i = 0; i < feita.length; i += 1) feita[i] = som(i / taxa)
        tocadas.set(chave, feita)
      }
      por(duracao, forca, (t) => feita[Math.round(t * taxa)] ?? 0)
    }
    if (ev.inst === 'bumbo') deNovo('', 0.24, 0.5, () => (t) => batida(t, 0.075) * Math.sin(VOLTA * (52 * t + 3.4 * (1 - Math.exp(-t / 0.03)))))
    else if (ev.inst === 'caixa' || ev.inst === 'palma') por(0.12, 0.17, (t) => batida(t, 0.03) * (chiado() + 0.6 * Math.sin(VOLTA * 190 * t)))
    else if (ev.inst === 'chimbal') por(0.05, 0.07, (t) => batida(t, ev.aberto ? 0.02 : 0.009) * chiado())
    else if (ev.inst === 'baixo') deNovo(`${ev.midi}`, ev.dur, 0.34, () => nota(ev.midi, ev.dur, 0.008, doBaixo))
    else if (ev.inst === 'melodia') deNovo(`${ev.midi}`, ev.dur, 0.3, () => nota(ev.midi + 12, ev.dur, 0.025, daFlauta))
    else if (ev.inst === 'batida') {
      const cordas = ev.notas
      deNovo(cordas.join('-'), 0.3, 0.13, () => {
        const acorde = cordas.map((midi) => nota(midi + 12, 0.3, 0.004, daViola))
        return (t) => batida(t, 0.09) * acorde.reduce((soma, corda) => soma + corda(t), 0)
      })
    }
  }
  for (const ev of eventosDaDemo()) if (ev.c >= COMPASSOS_DA_FESTA.primeiro && ev.c <= COMPASSOS_DA_FESTA.ultimo) tocar(ev)
  return onda
}

/** Duração do laço e quem o faz. O alarme e a sirene cabem certos na volta da luz de velocidade média. */
const RECEITAS: Record<SomPronto, { segundos: number; semente: number; fazer: (oficina: Oficina) => Float32Array }> = {
  alarme: { segundos: 2, semente: 11, fazer: alarme },
  sirene: { segundos: 1, semente: 12, fazer: sirene },
  zumbido: { segundos: 4, semente: 13, fazer: zumbido },
  maquina: { segundos: 2, semente: 14, fazer: maquina },
  fogo: { segundos: 7, semente: 15, fazer: fogo },
  agua: { segundos: 6, semente: 16, fazer: agua },
  goteira: { segundos: 6, semente: 17, fazer: goteira },
  relogio: { segundos: 2, semente: 18, fazer: relogio },
  cristal: { segundos: 8, semente: 19, fazer: cristal },
  radio: { segundos: 6, semente: 20, fazer: radio },
  danca: { segundos: SEGUNDOS_DA_FESTA, semente: 21, fazer: festa },
  cachoeira: { segundos: 8, semente: 22, fazer: cachoeira },
  lava: { segundos: 9, semente: 23, fazer: lava },
}

/** Tira o desvio do zero e acerta o volume médio, sem passar do pico. */
function acertarVolume(onda: Float32Array): Float32Array {
  let soma = 0
  for (const x of onda) soma += x
  const meio = soma / onda.length
  let pico = 0
  let energia = 0
  for (let i = 0; i < onda.length; i += 1) {
    const x = onda[i] - meio
    onda[i] = x
    pico = Math.max(pico, Math.abs(x))
    energia += x * x
  }
  const medio = Math.sqrt(energia / onda.length)
  if (pico === 0) return onda
  const ganho = Math.min(VOLUME_MEDIO / medio, PICO_MAXIMO / pico)
  for (let i = 0; i < onda.length; i += 1) onda[i] = onda[i] * ganho
  return onda
}

/** O laço de um som pronto, em mono, na taxa pedida. */
export function gerarSomPronto(som: SomPronto, taxa: number): Float32Array {
  const { segundos, semente, fazer } = RECEITAS[som]
  return acertarVolume(fazer({ taxa, total: Math.round(taxa * segundos), segundos, sorteio: sorteioDe(semente) }))
}
