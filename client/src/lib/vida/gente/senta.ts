import { ehLugarDeMusico } from '../../../regras/populacao/enfeites/festaViva'
import type { AreaDeGente } from '../../../types/mapa/vida'
import { type Assento, escolherAssento, type OcupacaoDosAssentos, type QuemSenta } from '../../../regras/vida/assentos'
import type { AceitaPonto } from '../sala'
import type { AssentoDoFigurante, Figurante, Ponto, Sorte } from '../tipos'
import { sentaDaArea } from './area'

/**
 * O FIGURANTE SENTA (Cidade viva, parte 1, C3). O que o Senta da área (`AreaDeGente.senta`) faz com cada figurante, por
 * cima do que a área faz: escolhe um assento livre da sala (a regra `regras/vida/assentos.ts`, pelo cache
 * `lib/vida/assentosDaCena.ts`), anda até a CHEGADA (a cadeira pode barrar o passo), desliza `DESLIZE_DO_ASSENTO_MS`
 * até o lugar, fica sentado olhando para a mesa e levanta deslizando de volta à chegada. O susto levanta na hora
 * (`gente/susto.ts`).
 *
 * A OCUPAÇÃO é uma só para a cena: a das fichas com vida entra de fora (C5) e a dos figurantes sai deles mesmos
 * (`Figurante.sentadoEm`), refeita a cada passo. Então o figurante que levanta, foge, sai da área ou some libera o
 * lugar sem ninguém precisar lembrar. Puro: a sorte e o relógio entram por parâmetro.
 *
 * OS MÚSICOS DA FESTA (30/12/2026) usam o mesmo caminho: o lugar de cada um em cima do palco é um assento à parte (`musicos`), que vale mesmo com
 * o Senta da área desligado e não entra na cota dela.
 */

/** O deslize da chegada ao lugar (e de volta), em ms. */
export const DESLIZE_DO_ASSENTO_MS = 300
/** Depois de levantar, espera isto na chegada antes de escolher o que fazer. */
export const ESPERA_DEPOIS_DE_LEVANTAR_MS = 600
/** Desistiu do caminho a até isto (casas) da chegada: senta assim mesmo. */
export const PERTO_DA_CHEGADA_CASAS = 0.35

/** Os assentos que o passo enxerga: os da sala (o cache) e a ocupação que vem de fora (as fichas com vida). */
export interface AssentosDoPasso {
  readonly daSala: (salaId: string) => readonly Assento[]
  /** Os lugares no palco da festa deste lugar. Ausente = nenhum. */
  readonly musicos?: (salaId: string) => readonly Assento[]
  readonly ocupacao: OcupacaoDosAssentos
}

/** O estado dos assentos dentro de um passo: a ocupação viva e quantos de cada área têm assento. */
export interface AssentosNoPasso {
  readonly daSala: (salaId: string) => readonly Assento[]
  readonly musicos: (salaId: string) => readonly Assento[]
  readonly ocupacao: Map<string, QuemSenta>
  readonly porArea: Map<string, number>
}

const quem = (f: Figurante): QuemSenta => ({ tipo: 'figurante', id: f.id })

/** Está na cadeira ou deslizando dela (não anda, não é empurrado, a reta do tique não conta). */
export function noAssento(f: Figurante): boolean {
  const fase = f.sentadoEm?.fase
  return fase === 'senta' || fase === 'sentado' || fase === 'levanta'
}

/** Sentado de fato (o desenho sentado e o `vida.sentados` da jogadora). */
export function sentado(f: Figurante): boolean {
  return f.sentadoEm?.fase === 'sentado'
}

function largar(f: Figurante, a: AssentosNoPasso): void {
  const s = f.sentadoEm
  if (s === undefined) return
  if (a.ocupacao.get(s.chave)?.tipo === 'figurante') a.ocupacao.delete(s.chave)
  if (!ehLugarDeMusico(s.chave)) a.porArea.set(f.area, Math.max(0, (a.porArea.get(f.area) ?? 1) - 1))
  f.sentadoEm = undefined
}

/**
 * LEVANTA NA HORA: quem estava na cadeira vai à chegada (livre e alcançável) e o lugar fica livre; quem só ia até ela
 * segue para o mesmo ponto, já sem reserva. Serve ao susto, ao assento que sumiu e à ficha que tomou o lugar.
 */
export function levantarNaHora(f: Figurante): void {
  const s = f.sentadoEm
  if (s === undefined) return
  if (s.fase !== 'indo') {
    f.x = s.chegada.x
    f.y = s.chegada.y
    f.alvo = null
    f.caminho = null
    f.proximo = 0
  }
  f.sentadoEm = undefined
}

/** Quem só vai até o assento ainda alcança a chegada dele de onde está (sem saber, sim). Quem já está nele, sempre. */
function aindaAlcanca(f: Figurante, s: AssentoDoFigurante, trechoDe: (f: Figurante) => AceitaPonto | undefined): boolean {
  if (s.fase !== 'indo') return true
  const trecho = trechoDe(f)
  return trecho === undefined || trecho(s.chegada)
}

/**
 * No começo do passo: confere o assento de cada um (o Senta da área segue ligado, o assento ainda existe na sala dele,
 * não foi tomado por uma ficha, ninguém mais o tem, e quem só vai até ele ainda o alcança de onde está: a porta que fecha
 * no meio do caminho larga a reserva) e monta a ocupação. Quem perdeu o lugar levanta na hora; quem ia e não alcança
 * mais segue sem reserva e escolhe outro destino no trecho dele quando o caminho falhar. `trechoDe` diz o que o
 * figurante alcança de onde está (`undefined` = não se sabe: a reserva fica). Muda os figurantes (as cópias do passo).
 */
export function assentosNoComeco(figurantes: readonly Figurante[], salaQueSenta: (areaId: string, musico: boolean) => string | null, fora: AssentosDoPasso, trechoDe: (f: Figurante) => AceitaPonto | undefined): AssentosNoPasso {
  const musicos = fora.musicos ?? (() => [])
  const ocupacao = new Map<string, QuemSenta>([...fora.ocupacao].filter(([, q]) => q.tipo === 'ficha'))
  const porArea = new Map<string, number>()
  const existe = new Map<string, ReadonlySet<string>>()
  for (const f of figurantes) {
    const s = f.sentadoEm
    if (s === undefined) continue
    // A área sem o Senta (desligado agora, ou a área sumiu) levanta quem estava sentado.
    const musico = ehLugarDeMusico(s.chave)
    const sala = salaQueSenta(f.area, musico) ?? undefined
    const nome = `${musico ? 'palco' : 'sala'} ${sala ?? ''}`
    let chaves = sala === undefined ? undefined : existe.get(nome)
    if (sala !== undefined && chaves === undefined) {
      chaves = new Set((musico ? musicos(sala) : fora.daSala(sala)).map((x) => x.chave))
      existe.set(nome, chaves)
    }
    if (chaves === undefined || !chaves.has(s.chave) || ocupacao.has(s.chave) || !aindaAlcanca(f, s, trechoDe)) {
      levantarNaHora(f)
      continue
    }
    ocupacao.set(s.chave, quem(f))
    if (!musico) porArea.set(f.area, (porArea.get(f.area) ?? 0) + 1)
  }
  return { daSala: fora.daSala, musicos, ocupacao, porArea }
}

/**
 * C5: a ocupação que entra no passo da gente: a dos figurantes de antes mais as fichas com vida que seguram um assento
 * agora (`[chave, tokenId]`). A ficha tem a prioridade: o figurante sentado ali levanta em `assentosNoComeco`.
 */
export function comFichasSentadas(antes: OcupacaoDosAssentos, fichas: ReadonlyArray<readonly [string, string]>): OcupacaoDosAssentos {
  if (fichas.length === 0 && ![...antes.values()].some((q) => q.tipo === 'ficha')) return antes
  const ocupacao = new Map<string, QuemSenta>([...antes].filter(([, q]) => q.tipo === 'figurante'))
  for (const [chave, id] of fichas) ocupacao.set(chave, { tipo: 'ficha', id })
  return ocupacao
}

/** A ocupação que sai do passo: a das fichas e a dos figurantes que ficaram. */
export function ocupacaoDoFim(a: AssentosNoPasso): OcupacaoDosAssentos {
  return new Map(a.ocupacao)
}

/** Cabe mais um sentado na área? `presentes` = quantos figurantes ela tem agora. */
function cabeMaisUm(area: AreaDeGente, presentes: number, a: AssentosNoPasso): boolean {
  const senta = sentaDaArea(area)
  return Math.floor((senta.quantos * presentes) / 100) > (a.porArea.get(area.id) ?? 0)
}

function tempoSentadoMs(area: AreaDeGente, sorte: Sorte): number {
  const { minS, maxS } = sentaDaArea(area)
  return (minS + sorte() * Math.max(0, maxS - minS)) * 1000
}

function assentoDe(assento: Assento, ficaMs: number, fase: AssentoDoFigurante['fase'], desde: number): AssentoDoFigurante {
  return { chave: assento.chave, ponto: assento.ponto, chegada: assento.chegada, olha: assento.olha, ficaMs, fase, desde }
}

/**
 * A ESCOLHA DE SENTAR, quando o figurante vai escolher o que fazer: com `chance`% e lugar na cota da área, reserva um
 * assento livre perto e vai à chegada. Só reserva o assento cuja chegada ele alcança de onde está (`trecho`; sem saber
 * o trecho, não reserva). A reserva que ele ainda tinha (o caminho até ela falhou) sai antes. "Perto" é A PÉ com `aPe`
 * (a distância de `f` pela busca da sala, `AlcanceDaSala.aPe`); sem ela, em linha reta. `true` = vai sentar (o `alvo` já
 * é a chegada).
 */
export function escolherSentar(f: Figurante, area: AreaDeGente, salaId: string, presentes: number, a: AssentosNoPasso, sorte: Sorte, agora: number, trecho: AceitaPonto | undefined, aPe?: (p: Ponto) => number): boolean {
  if (f.sentadoEm?.fase === 'indo') largar(f, a)
  const senta = sentaDaArea(area)
  if (trecho === undefined || !senta.ligado || !cabeMaisUm(area, presentes, a) || sorte() * 100 >= senta.chance) return false
  const daqui = a.daSala(salaId).filter((x) => trecho(x.chegada))
  const escolha = escolherAssento(daqui, a.ocupacao, quem(f), sorte, { perto: f, longe: aPe })
  if (escolha === null) return false
  a.ocupacao.set(escolha.assento.chave, quem(f))
  a.porArea.set(area.id, (a.porArea.get(area.id) ?? 0) + 1)
  f.sentadoEm = assentoDe(escolha.assento, tempoSentadoMs(area, sorte), 'indo', agora)
  f.alvo = { x: escolha.assento.chegada.x, y: escolha.assento.chegada.y }
  f.olhaNoAlvo = undefined
  f.esperaNoAlvoMs = undefined
  f.caminho = null
  return true
}

/** Quanto cada um toca antes de dar a vez a outro, em ms. */
const TOCA_MS = { minimo: 90_000, sorte: 90_000 } as const

/** Sobe ao palco quem vai escolher o que fazer e vê um lugar de músico livre: a festa nunca fica sem quem toque. `true` = vai (o `alvo` já é a frente do palco). */
export function subirAoPalco(f: Figurante, salaId: string, a: AssentosNoPasso, sorte: Sorte, agora: number, trecho: AceitaPonto | undefined): boolean {
  const lugares = a.musicos(salaId)
  if (trecho === undefined || lugares.length === 0) return false
  if (f.sentadoEm?.fase === 'indo') largar(f, a)
  const livre = lugares.find((x) => !a.ocupacao.has(x.chave) && trecho(x.chegada))
  if (livre === undefined) return false
  a.ocupacao.set(livre.chave, quem(f))
  f.sentadoEm = assentoDe(livre, TOCA_MS.minimo + sorte() * TOCA_MS.sorte, 'indo', agora)
  f.alvo = { x: livre.chegada.x, y: livre.chegada.y }
  f.olhaNoAlvo = undefined
  f.esperaNoAlvoMs = undefined
  f.caminho = null
  return true
}

/**
 * QUEM NASCE JÁ SENTADO: com `chance`% e cota, um assento livre fora da vista dos jogadores. Sai o assento (o figurante
 * nasce nele, no meio do tempo sentado) ou `null`.
 */
export function assentoAoNascer(area: AreaDeGente, salaId: string, presentes: number, a: AssentosNoPasso, sorte: Sorte, aVista: (p: Ponto) => boolean): Assento | null {
  const senta = sentaDaArea(area)
  if (!senta.ligado || !cabeMaisUm(area, presentes, a) || sorte() * 100 >= senta.chance) return null
  const livres = a.daSala(salaId).filter((x) => !a.ocupacao.has(x.chave) && !aVista(x.ponto))
  if (livres.length === 0) return null
  return livres[Math.min(livres.length - 1, Math.floor(sorte() * livres.length))] ?? null
}

/** O figurante novo já sentado: ocupa o lugar e levanta num instante sorteado do tempo dele. */
export function nascidoSentado(f: Figurante, assento: Assento, area: AreaDeGente, a: AssentosNoPasso, sorte: Sorte, agora: number): void {
  const fica = tempoSentadoMs(area, sorte)
  a.ocupacao.set(assento.chave, quem(f))
  a.porArea.set(area.id, (a.porArea.get(area.id) ?? 0) + 1)
  f.sentadoEm = assentoDe(assento, fica, 'sentado', agora)
  f.x = assento.ponto.x
  f.y = assento.ponto.y
  f.ang = assento.olha
  f.angAlvo = assento.olha
  f.esperaAte = agora + sorte() * fica
}

/**
 * Chegou ao fim do caminho com o assento reservado: perto da chegada, começa a sentar; longe (desistiu do caminho),
 * larga a reserva. `false` = não tinha assento a caminho (o passo segue como sempre).
 */
export function chegouAoAssento(f: Figurante, a: AssentosNoPasso, quando: number, grid: number): boolean {
  const s = f.sentadoEm
  if (s === undefined || s.fase !== 'indo') return false
  if (Math.hypot(f.x - s.chegada.x, f.y - s.chegada.y) > PERTO_DA_CHEGADA_CASAS * grid) {
    largar(f, a)
    return false
  }
  f.x = s.chegada.x
  f.y = s.chegada.y
  f.alvo = null
  f.caminho = null
  f.proximo = 0
  f.sentadoEm = { ...s, fase: 'senta', desde: quando }
  f.angAlvo = s.olha
  return true
}

/**
 * Um pedaço do passo de quem está na cadeira (`noAssento`): desliza ao lugar, fica até a hora e desliza de volta; na
 * chegada, o lugar fica livre e ele espera um pouco antes de escolher o que fazer.
 */
export function passoNoAssento(f: Figurante, a: AssentosNoPasso, quando: number): void {
  const s = f.sentadoEm
  if (s === undefined) return
  const k = Math.min(1, Math.max(0, (quando - s.desde) / DESLIZE_DO_ASSENTO_MS))
  if (s.fase === 'senta') {
    f.x = s.chegada.x + (s.ponto.x - s.chegada.x) * k
    f.y = s.chegada.y + (s.ponto.y - s.chegada.y) * k
    f.angAlvo = s.olha
    if (k < 1) return
    f.ang = s.olha
    f.sentadoEm = { ...s, fase: 'sentado', desde: quando }
    f.esperaAte = quando + s.ficaMs
    return
  }
  if (s.fase === 'sentado') {
    f.x = s.ponto.x
    f.y = s.ponto.y
    f.angAlvo = s.olha
    if (quando >= f.esperaAte) f.sentadoEm = { ...s, fase: 'levanta', desde: quando }
    return
  }
  if (s.fase !== 'levanta') return
  f.x = s.ponto.x + (s.chegada.x - s.ponto.x) * k
  f.y = s.ponto.y + (s.chegada.y - s.ponto.y) * k
  if (k < 1) return
  largar(f, a)
  f.alvo = null
  f.caminho = null
  f.proximo = 0
  f.esperaAte = quando + ESPERA_DEPOIS_DE_LEVANTAR_MS
}
