import type { MapData, Token } from '../../types/map'
import type { Periodo } from '../../types/mapa/ambiente'
import type { FurtividadeDaCena } from '../../types/mapa/furtividade'
import { CASAS_NO_FIO_MAXIMAS, CASAS_POR_PASSO, type Furtividade, type FurtividadeNoFio, GRAU_MAXIMO_DO_MEDIDOR, JEITOS_NO_FIO, alcanceDoAnel, bordaAcesa, folegoVale, grauDoMedidor, perigoAteVendo } from '../../regras/vida/furtividade'
import { separadasPeloMorro } from '../../regras/ferrovia/quemVai'
import { suspeitaPeloBarulho } from '../../regras/vida/onda'
import { ANEL_DO_PASSO, PARADO_ATE_CASAS } from '../../regras/vida/passo'
import { segmentsIntersect } from '../collision'
import { fichaNaLuz } from '../luzNaFicha'
import { fichasNaCamadaDoJogador } from '../nevoa/escondidoDosJogadores'
import { pisoDe } from '../pisos'
import { tokenAsSeenByPlayer } from '../tokenPublicName'
import { segmentosDoPiso } from './cones'
import { type OuvidosDoGuarda, type QuemReagiu, barulhoNaCena } from './barulho'
import type { FichaComVida, FichasComVida } from './fichas'
import { ehGuarda, emVolta, type EventoDoGuarda } from './guarda'
import type { AndarDoJogador } from './olhosNaCena'
import { salaOnde } from './sala'
import { type SuspeitaDeUm, SUSPEITA_ZERO } from './suspeita'
import { type AvisosDaCena } from './tiro'
import type { Figurante, Ponto, Sorte } from './tipos'

/**
 * A FURTIVIDADE NO MESTRE (R5.1 da rotina de NPC): o que a sessão guarda de cada ficha de jogador numa cena com a
 * Furtividade ligada, e o tique dela. A regra que a tela do jogador também calcula é `regras/vida/furtividade.ts`.
 *
 * - O ESCURO (`escurosDaCena`): sem luz do mapa (`lib/luzNaFicha.ts`), sem lanterna acesa e sem guarda de lanterna
 *   perto (de noite), a suspeita leva o 0,3 do `DESENHO.md` §3. A luz do mapa vale sempre; a lanterna, só com a
 *   furtividade ligada.
 * - O PASSO (`passosQueSoam`): a cada 3 casas andadas, um barulho com o alcance do anel (quem chama solta a onda pelo
 *   `barulhoNaCena` do R3, só para os guardas).
 * - A BORDA e o "TE VIRAM" (`depoisDosGuardas`): a borda acende com o perseguidor na tela dela e some uns segundos
 *   depois; "Te viram" só quando o guarda que a flagrou está na tela dela. Dois flagras no mesmo segundo são um só.
 *
 * Puro: o estado entra e sai. Quem guarda é `stores/vidaStore.ts`; a prova é `travessia.test.ts`. Nunca vai ao
 * arquivo; ao jogador vai só o que a tela dele mostra (`lib/nevoa/furtividadeParaJogador.ts`).
 */

/** "Te viram" fica na tela dela tantos ms. */
export const TE_VIRAM_DURA_MS = 7000
/** Dois flagras dentro disto (ms) aparecem uma vez só. */
export const TE_VIRAM_JUNTOS_MS = 1000
/** As fases em que o guarda persegue a ficha (o `PERSEGUE` do protótipo): a borda acende com ele na tela dela. */
const PERSEGUE = new Set(['flagrou', 'corre'])

/** O jeito de andar de quem foi visto, para a frase longa ("correndo"). */
export type JeitoDeAndar = 'parado' | 'devagar' | 'andando' | 'correndo'

/** Como ela foi vista: só vai à tela dela com "Contar ao jogador como foi visto". */
export interface ComoFoiVista {
  casas: number
  noClaro: boolean
  andar: JeitoDeAndar
}

export interface FurtividadeDaFicha {
  /** Casas andadas desde o último passo que soou. */
  somDesde: number
  /** Quando ela pode jogar a próxima pedra (ms). */
  pedraEm: number
  /** A lanterna dela está acesa. */
  lanterna: boolean
  /** A borda fica acesa até aqui (ms). */
  perigoAte: number
  /** O "Te viram" na tela dela: até quando, desde quando e, se o mestre deixou, como. */
  teViram: { ate: number; em: number; como: ComoFoiVista } | null
  /** De quem saiu cada "Te viram" ainda no ar. Só do mestre: o recorte dela mostra o do guarda que ela vê. */
  flagras?: readonly { guarda: string; em: number; como: ComoFoiVista }[] | undefined
  /** Quem acende a borda: até quando (ms) e se persegue agora. Só do mestre, como os `flagras`. */
  bordaDe?: Readonly<Record<string, { ate: number; perseguindo: boolean }>> | undefined
}

export const FURTIVIDADE_DA_FICHA_ZERO: FurtividadeDaFicha = { somDesde: 0, pedraEm: 0, lanterna: false, perigoAte: 0, teViram: null }

export type FurtividadeDasFichas = ReadonlyMap<string, FurtividadeDaFicha>

/** O jeito de andar pelas casas andadas nos últimos 3 s (os degraus do anel, `regras/vida/passo.ts`). */
export function jeitoDeAndar(casasEm3s: number): JeitoDeAndar {
  if (!(casasEm3s > PARADO_ATE_CASAS)) return 'parado'
  if (casasEm3s <= ANEL_DO_PASSO.devagar.ateCasas) return 'devagar'
  if (casasEm3s <= ANEL_DO_PASSO.andando.ateCasas) return 'andando'
  return 'correndo'
}

/**
 * O guarda está na tela dela? Mesmo piso, à mostra para os jogadores, fora de sala secreta que não é a dela e com a
 * linha livre (parede, porta fechada e o morro do túnel cortam). É o "Ela vê o guarda" de `olhosNaCena.ts`.
 */
export function guardaNaTelaDela(map: MapData, ela: Token, guarda: Token): boolean {
  const piso = pisoDe(guarda)
  if (pisoDe(ela) !== piso || guarda.hidden === true || separadasPeloMorro(map, ela, guarda)) return false
  if (fichasNaCamadaDoJogador(map, [guarda]).length === 0) return false
  const salaDoGuarda = salaOnde(map, guarda, piso)
  if (salaDoGuarda !== null && map.regions.some((r) => r.id === salaDoGuarda && r.secret === true) && salaOnde(map, ela, piso) !== salaDoGuarda) return false
  return !segmentosDoPiso(map, piso).some((s) => segmentsIntersect(ela, guarda, { x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }))
}

export interface EntradaDoEscuro {
  map: MapData
  f: Furtividade
  /** As fichas dos jogadores da cena. */
  jogadores: Iterable<string>
  estados: FurtividadeDasFichas
  periodo: Periodo
}

/** As fichas de jogador no escuro sem luz própria: a suspeita delas leva o 0,3. */
export function escurosDaCena(e: EntradaDoEscuro): Set<string> {
  const escuros = new Set<string>()
  const grid = e.map.grid
  const lanternaVale = e.f.ligada && e.f.lanterna.ligada
  // O guarda leva lanterna à noite (o `lanterna(m, a)` do protótipo).
  const lanternasDeGuarda = lanternaVale && e.periodo === 'noite' ? e.map.tokens.filter(ehGuarda) : []
  for (const id of e.jogadores) {
    if (fichaNaLuz(e.map, id, e.periodo) !== false) continue
    if (lanternaVale && e.estados.get(id)?.lanterna === true) continue
    const ela = e.map.tokens.find((t) => t.id === id)
    if (ela === undefined) continue
    if (lanternasDeGuarda.some((g) => pisoDe(g) === pisoDe(ela) && Math.hypot(g.x - ela.x, g.y - ela.y) <= e.f.lanterna.raio * grid)) continue
    escuros.add(id)
  }
  return escuros
}

/** Um passo que soou: a onda sai da ficha com o alcance do anel. */
export interface PassoQueSoou {
  tokenId: string
  origem: Ponto
  piso: number
  alcance: number
}

/** O andar deste tique soma no passo; a cada 3 casas, ele soa. Com a furtividade (ou o anel) desligada, nada soa. */
export function passosQueSoam(map: MapData, f: Furtividade, andar: ReadonlyMap<string, AndarDoJogador>, estados: FurtividadeDasFichas): { estados: Map<string, FurtividadeDaFicha>; passos: PassoQueSoou[] } {
  const novos = new Map(estados)
  const passos: PassoQueSoou[] = []
  if (!f.ligada || !f.anel.ligado) return { estados: novos, passos }
  for (const [id, a] of andar) {
    if (!(a.andouCasas > 0)) continue
    const antes = novos.get(id) ?? FURTIVIDADE_DA_FICHA_ZERO
    const somDesde = antes.somDesde + a.andouCasas
    const ficha = map.tokens.find((t) => t.id === id)
    if (somDesde >= CASAS_POR_PASSO && ficha !== undefined) {
      novos.set(id, { ...antes, somDesde: 0 })
      const alcance = alcanceDoAnel(f, a.casasEm3s)
      if (alcance > 0) passos.push({ tokenId: id, origem: { x: ficha.x, y: ficha.y }, piso: pisoDe(ficha), alcance })
    } else novos.set(id, { ...antes, somDesde })
  }
  return { estados: novos, passos }
}

export interface EntradaDepoisDosGuardas {
  map: MapData
  f: Furtividade
  fichas: FichasComVida
  eventos: readonly EventoDoGuarda[]
  andar: ReadonlyMap<string, AndarDoJogador>
  escuros: ReadonlySet<string>
  estados: FurtividadeDasFichas
  agora: number
}

/** A borda e o "Te viram" de cada ficha de jogador, depois da cabeça dos guardas. */
export function depoisDosGuardas(e: EntradaDepoisDosGuardas): Map<string, FurtividadeDaFicha> {
  const novos = new Map(e.estados)
  if (!e.f.ligada) return novos
  const porId = new Map(e.map.tokens.map((t): [string, Token] => [t.id, t]))
  for (const id of e.andar.keys()) {
    const ela = porId.get(id)
    if (ela === undefined) continue
    let estado = novos.get(id) ?? FURTIVIDADE_DA_FICHA_ZERO
    const bordaDe: Record<string, { ate: number; perseguindo: boolean }> = {}
    for (const [guardaId, b] of Object.entries(estado.bordaDe ?? {})) if (b.ate > e.agora) bordaDe[guardaId] = { ate: b.ate, perseguindo: false }
    const flagras = (estado.flagras ?? []).filter((x) => x.em + TE_VIRAM_DURA_MS > e.agora)
    for (const [guardaId, g] of e.fichas) {
      const guarda = porId.get(guardaId)
      if (guarda === undefined || g.guarda?.alvo !== id || !PERSEGUE.has(g.guarda.fase) || g.parado !== undefined) continue
      if (!guardaNaTelaDela(e.map, ela, guarda)) continue
      const ate = perigoAteVendo(e.f, e.agora)
      estado = { ...estado, perigoAte: ate }
      bordaDe[guardaId] = { ate, perseguindo: true }
    }
    for (const ev of e.eventos) {
      if (ev.tipo !== 'flagrou' || ev.ficha !== id) continue
      const guarda = porId.get(ev.guarda)
      if (guarda === undefined || !guardaNaTelaDela(e.map, ela, guarda)) continue
      const como: ComoFoiVista = { casas: Math.round(Math.hypot(guarda.x - ela.x, guarda.y - ela.y) / e.map.grid), noClaro: !e.escuros.has(id), andar: jeitoDeAndar(e.andar.get(id)?.casasEm3s ?? 0) }
      flagras.push({ guarda: ev.guarda, em: e.agora, como })
      // Dois flagras no mesmo segundo: uma vez só na tela.
      if (estado.teViram !== null && e.agora - estado.teViram.em < TE_VIRAM_JUNTOS_MS) continue
      estado = { ...estado, teViram: { ate: e.agora + TE_VIRAM_DURA_MS, em: e.agora, como } }
    }
    if (estado.teViram !== null && estado.teViram.ate <= e.agora) estado = { ...estado, teViram: null }
    estado = { ...estado, flagras: flagras.length > 0 ? flagras : undefined, bordaDe: Object.keys(bordaDe).length > 0 ? bordaDe : undefined }
    novos.set(id, estado)
  }
  return novos
}

export interface EntradaDosPassos {
  map: MapData
  f: Furtividade
  andar: ReadonlyMap<string, AndarDoJogador>
  estados: FurtividadeDasFichas
  fichas: FichasComVida
  ouvidos: ReadonlyMap<string, OuvidosDoGuarda>
  /** A suspeita de cada guarda sobre cada ficha de jogador, depois dos olhos deste tique. */
  suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>>
  figurantes: readonly Figurante[]
  paradas: ReadonlySet<string>
  agora: number
  sorte: Sorte
  /** O número da primeira onda; cada passo que soa gasta um. */
  ondaId: number
  avisos: AvisosDaCena
}

export interface PassosNaCena {
  estados: Map<string, FurtividadeDaFicha>
  fichas: Map<string, FichaComVida>
  avisos: AvisosDaCena
  ondas: number
  foramVer: string[]
  /** Os ouvidos depois dos passos: o passo fica na memória do guarda (o 2º de longe em 10 s conta como claro). */
  ouvidos: ReadonlyMap<string, OuvidosDoGuarda>
  /** A suspeita depois dos passos: o passo ouvido sobe a do guarda sobre quem andou até 40 (longe) ou 60 (claro). */
  suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>>
}

/** A suspeita de cada guarda que ouviu o passo sobe pelo `suspeitaPeloBarulho` (só chama: no máximo 99, nunca flagra). */
function suspeitasPeloPasso(suspeitas: Map<string, ReadonlyMap<string, SuspeitaDeUm>>, reagiram: readonly QuemReagiu[], fichas: FichasComVida, quemAndou: string, agora: number): void {
  for (const r of reagiram) {
    // O guarda arisco não sobe (o protótipo pula); o com folga para ela não liga para ela.
    if (!r.guarda || r.reacao === 'arisco' || (fichas.get(r.tokenId)?.ignora?.[quemAndou] ?? 0) > agora) continue
    const dele = new Map(suspeitas.get(r.tokenId) ?? [])
    const antes = dele.get(quemAndou) ?? SUSPEITA_ZERO
    const valor = suspeitaPeloBarulho(antes.valor, r.claro)
    if (valor === antes.valor) continue
    dele.set(quemAndou, { ...antes, valor })
    suspeitas.set(r.tokenId, dele)
  }
}

/**
 * Os passos que soaram neste tique viram barulho (`barulhoNaCena`, o mesmo do R3), só para os GUARDAS: quem não é
 * guarda não liga para passo (o protótipo). O passo fica nos ouvidos do guarda, mas não conta para o "terceiro
 * barulho no mesmo lugar" (`passo` do `reacaoAoBarulho`), sobe a suspeita de quem ouviu sobre quem andou e não vira
 * onda na tela de ninguém: a tela dela mostra o anel.
 */
export function passosNaCena(e: EntradaDosPassos): PassosNaCena {
  const { estados, passos } = passosQueSoam(e.map, e.f, e.andar, e.estados)
  let fichas = new Map(e.fichas)
  let avisos = e.avisos
  let ouvidos = e.ouvidos
  const suspeitas = new Map(e.suspeitas)
  const foramVer: string[] = []
  if (passos.length === 0) return { estados, fichas, avisos, ondas: 0, foramVer, ouvidos, suspeitas: e.suspeitas }
  const cena = e.map.vidaDaCena
  const naoGuardas = e.map.tokens.filter((t) => t.vida !== undefined && !ehGuarda(t)).map((t) => t.id)
  const paradas = new Set([...e.paradas, ...naoGuardas])
  const proibidas = new Set(cena?.proibidas ?? [])
  let ondas = 0
  for (const p of passos) {
    // "Só em área proibida": o passo de quem está fora dela não chama ninguém.
    if (cena?.estranha === 'proibida') {
      const sala = salaOnde(e.map, p.origem, p.piso)
      if (sala === null || !proibidas.has(sala)) continue
    }
    const feito = barulhoNaCena({ map: e.map, origem: p.origem, piso: p.piso, alcance: p.alcance, modo: 'ouvem', secretaSegura: cena?.secretaSegura ?? true, deixado: false, custos: cena?.som ?? { porta: 4, parede: 8 }, fichas, ouvidos, figurantes: e.figurantes, paradas: new Set([...paradas, p.tokenId]), pausado: false, jogadoresQueOuviram: [], sustoMs: 0, agora: e.agora, sorte: e.sorte, ondaId: e.ondaId + ondas, avisos, passo: true })
    ondas += 1
    fichas = feito.fichas
    ouvidos = feito.ouvidos
    suspeitasPeloPasso(suspeitas, feito.reagiram, fichas, p.tokenId, e.agora)
    foramVer.push(...feito.fichasQueForamVer)
    avisos = { marcas: feito.avisos.marcas, ondas: avisos.ondas }
  }
  return { estados, fichas, avisos, ondas, foramVer, ouvidos, suspeitas }
}

/** As fases que a Furtividade desligada encerra: o guarda volta ao posto (o `definirFurtividade` do protótipo). */
const CACADA = new Set(['vaiVer', 'flagrou', 'corre', 'procura', 'aoAlarme'])

/** Desligar a Furtividade no meio de uma caçada encerra a caçada: quem corria volta ao posto. */
export function encerrarCacadas(fichas: FichasComVida, agora: number): Map<string, FichaComVida> {
  const novas = new Map(fichas)
  for (const [id, f] of fichas) if (f.guarda !== undefined && CACADA.has(f.guarda.fase)) novas.set(id, emVolta(f, agora))
  return novas
}

/** A cena com a furtividade nova (Cena › Furtividade). O mesmo valor devolve o mesmo mapa: sem passo vazio no desfazer. */
export function comFurtividadeDaCena(map: MapData, f: FurtividadeDaCena): MapData {
  if (JSON.stringify(map.vidaDaCena?.furtividade ?? null) === JSON.stringify(f)) return map
  return { ...map, vidaDaCena: { ...(map.vidaDaCena ?? {}), furtividade: f } }
}

export interface EntradaDaTela {
  map: MapData
  f: Furtividade
  fichas: FichasComVida
  suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>>
  estados: FurtividadeDasFichas
  andar: ReadonlyMap<string, AndarDoJogador>
  agora: number
}

const PEGA: ReadonlySet<string> = new Set(['flagrou', 'corre'])

/**
 * De que guarda sai cada aviso da tela dela. SÓ DO MESTRE: a conta daqui não sabe da ficha secreta, da zona oculta nem do
 * raio dela, e o `lib/nevoa/furtividadeParaJogador.ts` corta por esta lista e a tira antes do fio.
 */
export interface GuardasDaTela {
  alcancou?: [guarda: string, nome: string][]
  teViram?: [guarda: string, em: number, frase: NonNullable<FurtividadeNoFio['v']>][]
  borda?: [guarda: string, perseguindo: 0 | 1][]
}

/** A tela de uma ficha no mestre: o que iria no fio se ela visse todos os guardas, e de quem é cada aviso. */
export interface TelaDaFicha extends FurtividadeNoFio {
  quem?: GuardasDaTela
}

/** "Te viram": a frase curta ou, com "Contar ao jogador como foi visto", as casas, a luz e o jeito de andar. */
function fraseDoTeViram(f: Furtividade, como: ComoFoiVista): NonNullable<FurtividadeNoFio['v']> {
  return f.contarComoFoiVisto ? [Math.min(CASAS_NO_FIO_MAXIMAS, Math.round(como.casas)), como.noClaro ? 1 : 0, JEITOS_NO_FIO.indexOf(como.andar)] : 1
}

/**
 * R5.2, A TELA DE CADA FICHA DE JOGADOR (`FurtividadeNoFio`), feita no mestre: o anel do passo, o medidor de quem ela
 * vê, o "Te viram", a borda, o alcance e a prisão. Só o que ela pode saber: o degrau sai da suspeita, nunca
 * o número; o guarda só entra se está na tela dela (`guardaNaTelaDela`), e o recorte dela ainda corta o que essa conta
 * não vê (`quem`, `lib/nevoa/furtividadeParaJogador.ts`). Desligada, nada.
 */
export function telasDaFurtividade(e: EntradaDaTela): Map<string, TelaDaFicha> {
  const telas = new Map<string, TelaDaFicha>()
  if (!e.f.ligada) return telas
  const porId = new Map(e.map.tokens.map((t): [string, Token] => [t.id, t]))
  for (const [id, andar] of e.andar) {
    const ela = porId.get(id)
    if (ela === undefined) continue
    const estado = e.estados.get(id) ?? FURTIVIDADE_DA_FICHA_ZERO
    const tela: TelaDaFicha = {}
    const quem: GuardasDaTela = {}
    if (e.f.anel.ligado) tela.a = alcanceDoAnel(e.f, andar.casasEm3s)
    if (e.f.pedra.ligada) tela.pd = [e.f.pedra.distancia, e.f.pedra.esperaS, e.f.pedra.alcance]
    if (folegoVale(e.f)) tela.fo = [e.f.folego.casas, e.f.folego.segundos]
    if (e.f.lanterna.ligada) tela.la = estado.lanterna ? 1 : 0
    // Os dois botões e o fôlego são da ficha desta tela, também para quem tem mais de uma.
    if (e.f.pedra.ligada || e.f.lanterna.ligada || folegoVale(e.f)) tela.t = id
    const medidor: [string, number][] = []
    for (const [gid, ficha] of e.fichas) {
      const guarda = porId.get(gid)
      if (guarda === undefined) continue
      const fase = ficha.guarda?.alvo === id ? ficha.guarda.fase : undefined
      // Presa ela sabe que está, também por quem não vê: vai sem nome nem lugar.
      if (fase === 'prendeu') tela.p = 1
      if (!guardaNaTelaDela(e.map, ela, guarda)) continue
      const grau = fase !== undefined && PEGA.has(fase) ? GRAU_MAXIMO_DO_MEDIDOR : grauDoMedidor(e.suspeitas.get(gid)?.get(id)?.valor ?? 0)
      if (grau > 0) medidor.push([gid, grau])
      // O nome que a mesa vê, nunca o de trabalho do mestre (`Token.publicName`).
      if (fase === 'alcancou') {
        tela.al = tokenAsSeenByPlayer(guarda, false).name || 'Um guarda'
        quem.alcancou = [...(quem.alcancou ?? []), [gid, tela.al]]
      }
    }
    if (medidor.length > 0) tela.m = medidor.sort((x, y) => (x[0] < y[0] ? -1 : 1))
    const visto = estado.teViram
    if (visto !== null && visto.ate > e.agora) tela.v = fraseDoTeViram(e.f, visto.como)
    const flagras = (estado.flagras ?? []).filter((x) => x.em + TE_VIRAM_DURA_MS > e.agora)
    if (flagras.length > 0) quem.teViram = flagras.map((x) => [x.guarda, x.em, fraseDoTeViram(e.f, x.como)])
    if (bordaAcesa(e.f, estado.perigoAte, e.agora)) tela.b = 1
    const borda = Object.entries(estado.bordaDe ?? {}).filter(([, b]) => bordaAcesa(e.f, b.ate, e.agora))
    if (borda.length > 0) quem.borda = borda.map(([guarda, b]) => [guarda, b.perseguindo ? 1 : 0])
    if (Object.keys(quem).length > 0) tela.quem = quem
    telas.set(id, tela)
  }
  return telas
}
