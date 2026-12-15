/// <reference types="vite/client" />
import { create } from 'zustand'
import { comPortasDoNpc } from '../lib/caminhamento/tiqueDosNpcs'
import { chaveDaVida, comFichasMovidas, type FichaComVida, type MovimentoDaVida, passoDasFichasComVida } from '../lib/vida/fichas'
import { chaveDaLinha, linhaDeAgora, lugarDaHora, lugarFixo, quantosMudamNaHora } from '../lib/vida/dia'
import { estaCongelada } from '../regras/congelado'
import { conesDasFichasComVida, type ConeDaFicha } from '../lib/vida/cones'
import { chaveDoFigurante, passoDaGente } from '../lib/vida/gente/passo'
import { ALCANCE_DO_TIRO } from '../lib/vida/ouvir'
import { type AvisosDaCena, avisosQueValem, SEM_AVISOS, tiroNaCena } from '../lib/vida/tiro'
import { algumaCenaComVida, fichasComVidaDe, temGente } from '../lib/vida/naCena'
import { type BarulhoNaCena, barulhoNaCena, type OuvidosDoGuarda } from '../lib/vida/barulho'
import { vidaDaCenaCompleta } from '../types/mapa/vida'
import { type AndarDoJogador, olhosNaCena } from '../lib/vida/olhosNaCena'
import { ehGuarda, type EventoDoGuarda, GUARDA, guardasNaCena, vistaDoJuiz } from '../lib/vida/guarda'
import { type JuizDaFicha, juizDepois, novoJuiz } from '../regras/vida/juiz'
import type { SuspeitaDeUm } from '../lib/vida/suspeita'
import { JANELA_DO_PASSO_MS } from '../regras/vida/passo'
import { type CenaDaVida, type Figurante, MAIOR_PASSO_DA_VIDA_MS, PASSO_DA_GENTE_MS, PASSO_DA_VIDA_MS, type Ponto } from '../lib/vida/tipos'
import { SONDA_LIGADA } from '../lib/sondaDeDesempenho'
import type { MapData, Periodo } from '../types/map'
import { sustoDaArea } from '../lib/vida/gente/area'
import { vistaDosJogadores } from '../lib/vida/gente/aVista'
import { assustarGente } from '../lib/vida/gente/susto'
import type { HostScene, HostWorld } from '../net/hostSession'
import { periodoDaSessao, subscribeToOpenings, useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { agoraDosNpcs, assinarPausa, usePausaDosNpcsStore } from './pausaDosNpcsStore'
import { usePatrulhaAndandoStore } from './patrulhaAndandoStore'
import { motorDosNpcs, regarAgenda, useRotinaAndandoStore } from './rotinaAndandoStore'

/**
 * O RELÓGIO DA VIDA (R0.1 de `docs/planos/imersao/ROTINA-ARQUITETURA.md`): um tique a
 * cada `PASSO_DA_VIDA_MS`, só no mestre, só para o que tem vida — as fichas com
 * `vida` e os figurantes das áreas de gente. Num tique, cada cena muda o mapa UMA vez
 * (todas as fichas com vida e as portas que abriram), pelo mesmo caminho da rotina:
 * `applyPlayerChange` na cena aberta e `applyPlayerChangeToBackgroundScene` nas de
 * fundo, fora do Ctrl+Z. Os figurantes não são fichas: moram aqui, nunca no mapa, no
 * desfazer nem no arquivo.
 *
 * Um dono por ficha: a rotina e a patrulha antigas pulam a ficha com vida
 * (`paradasComAsFichasComVida`). Cena sem vida: o relógio nem liga, e o resto segue o
 * caminho de antes. O passo é de `lib/vida/` (puro); o motor de caminhos é o mesmo da
 * rotina e da patrulha (`motorDosNpcs`).
 *
 * Janela escondida: o navegador acorda o relógio menos vezes, e cada tique anda o
 * tempo que passou de verdade (até `MAIOR_PASSO_DA_VIDA_MS`), então a gente não fica
 * mais lenta. Se o relógio ficar de todo parado, é a pausa do R0.4.
 */
interface VidaState {
  /** Os figurantes de cada cena (id da cena; `''` no mapa solto). */
  gente: ReadonlyMap<string, readonly Figurante[]>
  /** O passeio de cada ficha com vida (a sala, o alvo, o trecho, a espera). */
  fichas: ReadonlyMap<string, FichaComVida>
  /** O cone de cada ficha com vida, por cena (R0.3), refeito a cada tique. */
  cones: ReadonlyMap<string, readonly ConeDaFicha[]>
  /** As marcas "?"/"!" e as ondas do barulho no ar, por cena (R0.3). */
  avisos: ReadonlyMap<string, AvisosDaCena>
  /** R3.2: a suspeita de cada guarda (id da ficha) sobre cada ficha de jogador. Da sessão: nunca vai ao jogador nem ao arquivo. */
  suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>>
  /** R3.1: o que cada guarda ouviu e até quando está arisco. Da sessão. */
  ouvidos: ReadonlyMap<string, OuvidosDoGuarda>
  /**
   * R4.2, O JUIZ DE CADA FICHA DE JOGADOR (`regras/vida/juiz.ts`, o mesmo da prova das 200 perseguições): o alcance que
   * espera o mestre e a "pega" (presa ou na luta). Da sessão. Só a "pega" chega à jogadora (a ficha presa fica
   * congelada), e só depois da decisão do mestre.
   */
  juizes: ReadonlyMap<string, JuizDaFicha>
  /** R4.1, "Só me avisa": quem viu quem, até quando a linha fica no cartão do mestre. */
  vistos: ReadonlyArray<{ readonly guarda: string; readonly ficha: string; readonly ate: number }>
  /**
   * R4.2, A MÃO DO MESTRE NOS GUARDAS: aplica uma ação pura de `lib/vida/guarda.ts` (prender, soltar, deixar passar,
   * parar...) no estado de agora; `folga` zera a suspeita de todos os guardas sobre essa ficha (solto por um, solto por
   * todos). O juiz e a ficha presa se acertam na hora.
   */
  mudarOsGuardas: (mudar: (fichas: ReadonlyMap<string, FichaComVida>, agora: number) => Map<string, FichaComVida>, folga?: readonly string[]) => void
  /** R3.2: as fichas dos jogadores da sala (quem a doApp diz que joga): só elas enchem a suspeita. */
  fichasDosJogadores: ReadonlySet<string>
  definirFichasDosJogadores: (ids: ReadonlySet<string>) => void
  /** Um tiro (o pico do R0.3) em `origem`, na cena `sceneId` (padrão: a aberta). Devolve quantos ouviram. */
  tiro: (origem: Ponto, opcoes?: { sceneId?: string; piso?: number; alcance?: number; sustoMs?: number }) => { gente: number; fichas: number }
  /**
   * R3.3, O RUÍDO DO MESTRE: o barulho numa cena com vida, com o mesmo alcance do som dos jogadores. A linha da Cena
   * (Não, Me avisa, Ouvem) diz se os NPCs reagem; `jogadoresQueOuviram` vira a causa das marcas. `null` = cena sem vida.
   */
  barulho: (origem: Ponto, opcoes: { alcance: number; jogadoresQueOuviram: readonly string[]; sceneId?: string; piso?: number; deixado?: boolean }) => BarulhoNaCena | null
  /** Um tique do relógio. */
  darPasso: () => void
  /** R2.3, "Já estar lá": cada ficha com dia aparece no lugar da hora da sessão de agora. Devolve quantas mudaram. */
  porNaHora: () => number
  /**
   * R1.2, O SUSTO DA ÁREA (o botão do painel da gente): a gente dela corre para longe do meio da sala e volta aos poucos,
   * todos até o fim da volta da área (`AreaDeGente.susto`, 60 s); enquanto isso, ninguém nasce nela. Devolve quantos correram.
   */
  assustarAArea: (areaId: string, sceneId?: string) => number
  /** R1.2, "Falo com aquele ali": o figurante sai da multidão (virou ficha no mapa). */
  tirarFigurante: (id: number, sceneId?: string) => void
  /** Tira os figurantes e esquece os passeios (o mapa fica como está). */
  reset: () => void
}

/** O id da "cena" do mapa solto: fora de aventura só existe o mapa aberto. */
const MAPA_SOLTO = ''

let relogio: ReturnType<typeof setTimeout> | null = null
/**
 * O TIRO ESPERA O TIQUE (escada do R0.3, degrau 1): com o relógio andando, o tiro conta quem ouviu na hora (a medida e
 * o retorno) mas só muda a vida no próximo tique. Mudada na hora, a vida saía fora do tique, colada no anterior. A vida
 * só muda nos tiques, então o tiro feito entre dois tiques parte do mesmo estado que o tique seguinte encontra.
 */
let tiroPendente: (Pick<VidaState, 'gente' | 'fichas' | 'avisos'> & Partial<Pick<VidaState, 'ouvidos'>>) | null = null
/** Quando foi o último tique, no relógio dos NPCs; `null` = o próximo anda um passo comum. */
let ultimoTique: number | null = null
let proximoFigurante = 1
/**
 * A GENTE A CADA 400 MS (escada do R0.3, degrau 3): quando a gente de cada cena andou pela última vez, no relógio dos
 * NPCs. Sem entrada, ela anda no próximo tique, o passo comum (relógio que liga, volta da pausa). Depois, a cena de
 * índice `i` anda nos tiques em que `(numeroDoTique + i)` é par: com 2 cenas, uma por tique. Atrasada além de
 * `ATRASO_DA_GENTE_MS` (janela escondida, tique lento), anda neste tique, o tempo que passou.
 */
const ultimoPassoDaGente = new Map<string, number>()
let numeroDoTique = 0
const ATRASO_DA_GENTE_MS = PASSO_DA_GENTE_MS + PASSO_DA_VIDA_MS / 2

/** A gente desta cena anda neste tique? E quanto (ms)? `null` = fica como está. */
function passoDaGenteNoTique(sceneId: string, indice: number, agora: number, dtDoTique: number): number | null {
  const ultimo = ultimoPassoDaGente.get(sceneId)
  if (ultimo === undefined) return dtDoTique
  const passou = Math.max(agora - ultimo, 0)
  if ((numeroDoTique + indice) % 2 !== 0 && passou < ATRASO_DA_GENTE_MS) return null
  return Math.min(passou, MAIOR_PASSO_DA_VIDA_MS)
}

/** Onde a vida anda agora: a cena aberta e as de fundo que abriram; no mapa solto, só ele. */
function cenasDaVida(): readonly CenaDaVida[] {
  const cenas = useAdventureStore.getState().cenasDaRotina()
  return cenas.length > 0 ? cenas : [{ sceneId: MAPA_SOLTO, map: useMapStore.getState().map }]
}

/** Uma mudança de mesa (fora do Ctrl+Z) na cena `sceneId`: a aberta pelo mapa vivo, a de fundo pela aventura. */
function mudarNaCena(sceneId: string, transform: (map: MapData) => MapData): void {
  const aventura = useAdventureStore.getState()
  if (aventura.adventure === null || sceneId === aventura.activeSceneId) useMapStore.getState().applyPlayerChange(transform)
  else aventura.applyPlayerChangeToBackgroundScene(sceneId, transform)
}

/** As fichas que não andam agora: as que um jogador segura e as que o mestre arrasta. */
function paradasDaVida(): ReadonlySet<string> {
  const rotina = useRotinaAndandoStore.getState()
  const patrulha = usePatrulhaAndandoStore.getState()
  return new Set([...rotina.fixas, ...patrulha.fixas, ...patrulha.arrastadas])
}

/** O relógio corre enquanto alguma cena carregada tiver vida e os NPCs não estiverem pausados, e só então. */
function acertarRelogio(): void {
  const correr = usePausaDosNpcsStore.getState().pausadaDesde === null && algumaCenaComVida(cenasDaVida())
  if (correr && relogio === null) {
    ultimoTique = null
    ultimoPassoDaGente.clear()
    armarOProximoTique()
  }
  if (!correr && relogio !== null) {
    clearTimeout(relogio)
    relogio = null
    // O tiro que esperava o tique não espera um relógio parado.
    if (tiroPendente !== null) {
      const pendente = tiroPendente
      tiroPendente = null
      useVidaStore.setState(pendente)
    }
  }
}

/**
 * O próximo tique conta da SAÍDA da vida deste, não do fim dele: entre duas saídas da vida para a mesma jogadora passam
 * sempre `PASSO_DA_VIDA_MS`, e nenhum segundo leva 6 (escada do R0.3, degrau 1; com o `setInterval`, o tique atrasado
 * por uma tarefa longa e o seguinte na hora caíam no mesmo segundo). O tique difunde numa tarefa logo depois dele
 * (`notifyVidaChanged` da ponte, um `setTimeout` 0 armado durante o `darPasso`); o relógio arma o próximo num
 * `setTimeout` 0 armado depois, que roda depois dessa difusão. R0.4 (15/12/2026): contado do fim do tique, a saída que
 * esperou 100 ms atrás de outras tarefas (o app tem o IPC do Tauri na frente) e a seguinte na hora ficavam a 110 ms uma
 * da outra, e um segundo levava 6 envios da vida.
 */
function armarOProximoTique(): void {
  const este = setTimeout(() => {
    useVidaStore.getState().darPasso()
    // O passo pode ter desligado o relógio (a vida sumiu da cena) ou outro já ter armado: então não arma de novo.
    if (relogio !== este) return
    const depoisDaDifusao = setTimeout(() => {
      if (relogio === depoisDaDifusao) armarOProximoTique()
    }, 0)
    relogio = depoisDaDifusao
  }, PASSO_DA_VIDA_MS)
  relogio = este
}


/** Os pedidos de caminho de quem tem vida saem da agenda (a abertura de outro mapa, o reset). */
function largarPedidos(gente: VidaState['gente'], fichas: VidaState['fichas']): void {
  for (const [sceneId, lista] of gente) for (const f of lista) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, f.id))
  for (const tokenId of fichas.keys()) motorDosNpcs.agenda.cancelar(chaveDaVida(tokenId))
  regarAgenda()
}

/** Ao retomar da pausa, as esperas andam junto com o tempo pausado (como as da rotina). */
function adiar(gente: VidaState['gente'], fichas: VidaState['fichas'], ms: number): Pick<VidaState, 'gente' | 'fichas'> {
  const genteDepois = new Map<string, readonly Figurante[]>()
  for (const [sceneId, lista] of gente) genteDepois.set(sceneId, lista.map((f) => ({ ...f, esperaAte: f.esperaAte + ms, desisteEm: f.desisteEm + ms })))
  const fichasDepois = new Map<string, FichaComVida>()
  for (const [tokenId, f] of fichas) fichasDepois.set(tokenId, { ...f, esperaAte: f.esperaAte + ms })
  return { gente: genteDepois, fichas: fichasDepois }
}

/**
 * A MEDIDA DO R0.3: quanto levou cada tique, a conta dos cones e a de quem ouviu (ms). Só guarda com a sonda ligada
 * (`scripts/medir-desempenho.cjs`); o spec lê por `window.__labSonda.medidasDaVida`.
 */
export const medidasDaVida: { tiqueMs: number[]; conesMs: number[]; ouvirMs: number[] } = { tiqueMs: [], conesMs: [], ouvirMs: [] }
function anotar(lista: number[], ms: number): void {
  if (SONDA_LIGADA) lista.push(ms)
}

/** Os ângulos das fichas com vida desta cena (a que ainda não andou olha para leste). */
function angulosDaCena(map: MapData, fichas: ReadonlyMap<string, FichaComVida>): Map<string, number> {
  const angulos = new Map<string, number>()
  for (const id of fichasComVidaDe(map)) angulos.set(id, fichas.get(id)?.ang ?? 0)
  return angulos
}

let proximaOnda = 1

/**
 * R3.2, O CAMINHO DE CADA JOGADOR: onde cada ficha de jogador estava no último tique (e em que cena) e quantas casas
 * andou em cada tique dos últimos 3 s. A suspeita conta o caminho, não só a chegada.
 */
const ultimaPosicao = new Map<string, { sceneId: string; x: number; y: number }>()
const andanca = new Map<string, Array<{ t: number; casas: number }>>()

/** O andar de cada ficha de jogador desta cena neste tique (e anota a posição para o próximo). */
function andarDosJogadores(sceneId: string, map: MapData, jogadores: ReadonlySet<string>, agora: number): Map<string, AndarDoJogador> {
  const andar = new Map<string, AndarDoJogador>()
  if (jogadores.size === 0 || map.grid <= 0) return andar
  for (const t of map.tokens) {
    if (!jogadores.has(t.id)) continue
    const antes = ultimaPosicao.get(t.id)
    const andouCasas = antes === undefined || antes.sceneId !== sceneId ? 0 : Math.hypot(t.x - antes.x, t.y - antes.y) / map.grid
    ultimaPosicao.set(t.id, { sceneId, x: t.x, y: t.y })
    const lista = (andanca.get(t.id) ?? []).filter((p) => agora - p.t < JANELA_DO_PASSO_MS)
    if (andouCasas > 0) lista.push({ t: agora, casas: andouCasas })
    if (lista.length > 0) andanca.set(t.id, lista)
    else andanca.delete(t.id)
    andar.set(t.id, { andouCasas, casasEm3s: lista.reduce((soma, p) => soma + p.casas, 0) })
  }
  return andar
}

export const useVidaStore = create<VidaState>()((set, get) => ({
  gente: new Map(),
  fichas: new Map(),
  cones: new Map(),
  avisos: new Map(),
  suspeitas: new Map(),
  ouvidos: new Map(),
  juizes: new Map(),
  vistos: [],
  fichasDosJogadores: new Set(),
  definirFichasDosJogadores: (ids) => {
    const antes = get().fichasDosJogadores
    if (antes.size === ids.size && [...ids].every((id) => antes.has(id))) return
    set({ fichasDosJogadores: new Set(ids) })
  },
  darPasso: () => {
    const comeco = performance.now()
    let conesMs = 0
    const agora = agoraDosNpcs()
    const dtMs = ultimoTique === null ? PASSO_DA_VIDA_MS : Math.min(Math.max(agora - ultimoTique, 0), MAIOR_PASSO_DA_VIDA_MS)
    ultimoTique = agora
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    tiroPendente = null
    const paradas = paradasDaVida()
    const periodo = periodoDaSessao(useAdventureStore.getState())
    const fichas = new Map<string, FichaComVida>()
    const gente = new Map<string, readonly Figurante[]>()
    const cones = new Map<string, readonly ConeDaFicha[]>()
    const avisos = new Map<string, AvisosDaCena>()
    const suspeitas = new Map<string, ReadonlyMap<string, SuspeitaDeUm>>()
    const eventos: EventoDoGuarda[] = []
    numeroDoTique += 1
    for (const [indice, cena] of cenasDaVida().entries()) {
      let aviso = avisosQueValem(antes.avisos.get(cena.sceneId) ?? SEM_AVISOS, agora)
      if (fichasComVidaDe(cena.map).size > 0) {
        const tique = passoDasFichasComVida({ sceneId: cena.sceneId, map: cena.map, fichas: antes.fichas, agora, dtMs, sorte: Math.random, motor: motorDosNpcs, paradas, periodo })
        // Escada do R0.3, degrau 2: a ficha com vida para em pixel inteiro; a posição viaja ao jogador a cada tique.
        const movimentos = tique.movimentos.map((m) => ({ ...m, x: Math.round(m.x), y: Math.round(m.y) }))
        const { portas } = tique
        const depois = movimentos.length > 0 || portas.length > 0 ? comPortasDoNpc(comFichasMovidas(cena.map, movimentos), portas) : cena.map
        if (depois !== cena.map) mudarNaCena(cena.sceneId, (map) => comPortasDoNpc(comFichasMovidas(map, movimentos), portas))
        for (const [tokenId, ficha] of tique.fichas) fichas.set(tokenId, ficha)
        const antesDosCones = performance.now()
        const daCena = conesDasFichasComVida(depois, angulosDaCena(depois, tique.fichas))
        conesMs += performance.now() - antesDosCones
        if (daCena.length > 0) cones.set(cena.sceneId, daCena)
        // R3.2: os olhos dos guardas sobre as fichas dos jogadores desta cena.
        const jogadores = andarDosJogadores(cena.sceneId, depois, antes.fichasDosJogadores, agora)
        const olhos = jogadores.size > 0 ? olhosNaCena({ map: depois, fichas, suspeitas: antes.suspeitas, ouvidos: antes.ouvidos, jogadores, figurantes: antes.gente.get(cena.sceneId) ?? [], agora, dtMs, avisos: aviso }) : null
        if (olhos !== null) {
          for (const [tokenId, ficha] of olhos.fichas) fichas.set(tokenId, ficha)
          for (const [guarda, dele] of olhos.suspeitas) suspeitas.set(guarda, dele)
          aviso = olhos.avisos
        }
        // R4.1: a cabeça dos guardas (estranhou, vai ver, flagrou, corre, procura, alcançou, volta), depois dos olhos.
        if (depois.tokens.some(ehGuarda)) {
          const cabeca = guardasNaCena({ map: depois, fichas, suspeitas: olhos?.suspeitas ?? new Map(), vendo: olhos?.vendo ?? new Map(), estranharam: olhos?.estranharam ?? [], agora, avisos: aviso, sorte: Math.random })
          for (const [tokenId, ficha] of cabeca.fichas) fichas.set(tokenId, ficha)
          aviso = cabeca.avisos
          eventos.push(...cabeca.eventos)
        }
      }
      if (aviso !== SEM_AVISOS && (aviso.marcas.length > 0 || aviso.ondas.length > 0)) avisos.set(cena.sceneId, aviso)
      const figurantes = antes.gente.get(cena.sceneId) ?? []
      if (figurantes.length === 0 && !temGente(cena.map)) continue
      const dtDaGente = passoDaGenteNoTique(cena.sceneId, indice, agora, dtMs)
      if (dtDaGente === null) {
        // Não é a vez dela: a mesma lista (o desenho e o recorte veem que nada andou).
        if (figurantes.length > 0) gente.set(cena.sceneId, figurantes)
        continue
      }
      ultimoPassoDaGente.set(cena.sceneId, agora)
      // R1.1: a hora da sessão escala a gente, e ninguém nasce à vista das fichas dos jogadores.
      const passo = passoDaGente({ sceneId: cena.sceneId, map: cena.map, figurantes, proximoId: proximoFigurante, agora, dtMs: dtDaGente, sorte: Math.random, motor: motorDosNpcs, periodo, aVista: vistaDosJogadores(cena.map, antes.fichasDosJogadores) })
      proximoFigurante = passo.proximoId
      if (passo.figurantes.length > 0) gente.set(cena.sceneId, passo.figurantes)
    }
    // A ficha que perdeu a vida, saiu do mapa ou da cena carregada larga o pedido de caminho.
    for (const tokenId of antes.fichas.keys()) if (!fichas.has(tokenId)) motorDosNpcs.agenda.cancelar(chaveDaVida(tokenId))
    // O que um guarda ouviu fica enquanto ele tem vida numa cena carregada.
    const ouvidos = new Map([...antes.ouvidos].filter(([tokenId]) => fichas.has(tokenId)))
    const juizes = juizesDepois(fichas, antes.juizes, agora)
    const vistos = vistosDepois(antes.vistos, eventos, agora)
    set({ gente, fichas, cones, avisos, suspeitas, ouvidos: ouvidos.size === antes.ouvidos.size ? antes.ouvidos : ouvidos, juizes, vistos })
    acertarAsPresas(juizes)
    regarAgenda()
    anotar(medidasDaVida.conesMs, conesMs)
    anotar(medidasDaVida.tiqueMs, performance.now() - comeco)
  },
  mudarOsGuardas: (mudar, folga = []) => {
    const agora = agoraDosNpcs()
    const estado = get()
    const fichas = mudar(tiroPendente?.fichas ?? estado.fichas, agora)
    if (tiroPendente !== null) tiroPendente = { ...tiroPendente, fichas }
    const semFolga = new Set(folga)
    const suspeitas = semFolga.size === 0 ? estado.suspeitas : new Map([...estado.suspeitas].map(([guarda, dele]): [string, ReadonlyMap<string, SuspeitaDeUm>] => [guarda, new Map([...dele].filter(([ficha]) => !semFolga.has(ficha)))]))
    const juizes = juizesDepois(fichas, estado.juizes, agora)
    set({ fichas, suspeitas, juizes })
    acertarAsPresas(juizes)
  },
  porNaHora: () => {
    const periodo = periodoDaSessao(useAdventureStore.getState())
    const paradas = paradasDaVida()
    const fichas = new Map(get().fichas)
    let mudaram = 0
    for (const cena of cenasDaVida()) {
      const movimentos: MovimentoDaVida[] = []
      for (const token of cena.map.tokens) {
        const linha = linhaDeAgora(token, periodo)
        if (linha === null || paradas.has(token.id) || estaCongelada(token)) continue
        const lugar = lugarDaHora(cena.map, token, linha, Math.random)
        if (lugar === null) continue
        motorDosNpcs.agenda.cancelar(chaveDaVida(token.id))
        movimentos.push({ tokenId: token.id, x: Math.round(lugar.ponto.x), y: Math.round(lugar.ponto.y) })
        const antes = fichas.get(token.id)
        fichas.set(token.id, { sala: antes?.sala ?? null, alvo: null, esperaAte: 0, ang: antes?.ang, linha: chaveDaLinha(linha), noLugar: lugarFixo(linha.onde) !== null, ...(lugar.iRonda === undefined ? {} : { iRonda: lugar.iRonda }) })
      }
      if (movimentos.length === 0) continue
      mudarNaCena(cena.sceneId, (map) => comFichasMovidas(map, movimentos))
      mudaram += movimentos.length
    }
    set({ fichas })
    regarAgenda()
    return mudaram
  },
  assustarAArea: (areaId, sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    const area = cena?.map.gente?.find((a) => a.id === areaId)
    const sala = area === undefined ? undefined : cena?.map.regions.find((r) => r.id === area.sala)
    if (cena === undefined || area === undefined || sala === undefined || sala.points.length === 0) return 0
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    const figurantes = antes.gente.get(sceneId) ?? []
    const ouviram = new Set(figurantes.filter((f) => f.area === areaId).map((f) => f.id))
    if (ouviram.size === 0) return 0
    const xs = sala.points.map((p) => p.x)
    const ys = sala.points.map((p) => p.y)
    const origem = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
    const depois = assustarGente({ map: cena.map, figurantes, origem, ouviram, agora: agoraDosNpcs(), duracaoMs: sustoDaArea(area).volta * 1000, sorte: Math.random, aosPoucos: true })
    let correram = 0
    depois.forEach((f, i) => {
      if (f === figurantes[i]) return
      correram += 1
      motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, f.id))
    })
    if (correram > 0) mudarAGente(sceneId, depois)
    return correram
  },
  tirarFigurante: (id, sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    const lista = antes.gente.get(sceneId) ?? []
    if (!lista.some((f) => f.id === id)) return
    motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, id))
    regarAgenda()
    mudarAGente(sceneId, lista.filter((f) => f.id !== id))
  },
  reset: () => {
    const { gente, fichas, cones, avisos, suspeitas, ouvidos, juizes, vistos } = get()
    largarPedidos(gente, fichas)
    congeladasPelaVida.clear()
    if (juizes.size > 0 || vistos.length > 0) set({ juizes: new Map(), vistos: [] })
    ultimoTique = null
    ultimoPassoDaGente.clear()
    ultimaPosicao.clear()
    andanca.clear()
    tiroPendente = null
    if (gente.size > 0 || fichas.size > 0 || cones.size > 0 || avisos.size > 0 || suspeitas.size > 0 || ouvidos.size > 0) set({ gente: new Map(), fichas: new Map(), cones: new Map(), avisos: new Map(), suspeitas: new Map(), ouvidos: new Map() })
    acertarRelogio()
  },
  tiro: (origem, opcoes = {}) => {
    const sceneId = opcoes.sceneId ?? cenaAbertaDaVida()
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    if (cena === undefined) return { gente: 0, fichas: 0 }
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    const agora = agoraDosNpcs()
    const tiro = tiroNaCena({
      map: cena.map,
      figurantes: antes.gente.get(sceneId) ?? [],
      fichas: antes.fichas,
      origem,
      piso: opcoes.piso ?? 0,
      alcance: opcoes.alcance ?? ALCANCE_DO_TIRO,
      sustoMs: opcoes.sustoMs ?? SUSTO_DO_TIRO_MS,
      agora,
      sorte: Math.random,
      ondaId: proximaOnda,
      avisos: antes.avisos.get(sceneId) ?? SEM_AVISOS,
    })
    proximaOnda += 1
    anotar(medidasDaVida.ouvirMs, tiro.ouvirMs)
    for (const id of tiro.figurantesQueFugiram) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, id))
    for (const id of tiro.fichasQueForamVer) motorDosNpcs.agenda.cancelar(chaveDaVida(id))
    const gente = new Map(antes.gente)
    if (tiro.figurantes.length > 0) gente.set(sceneId, tiro.figurantes)
    const avisos = new Map(antes.avisos)
    avisos.set(sceneId, tiro.avisos)
    if (relogio === null) set({ gente, fichas: tiro.fichas, avisos })
    else tiroPendente = { gente, fichas: tiro.fichas, avisos }
    return { gente: tiro.figurantesQueFugiram.length, fichas: tiro.avisos.marcas.length }
  },
  barulho: (origem, opcoes) => {
    const sceneId = opcoes.sceneId ?? cenaAbertaDaVida()
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    if (cena === undefined) return null
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    const daCena = vidaDaCenaCompleta(cena.map.vidaDaCena)
    const feito = barulhoNaCena({
      map: cena.map,
      origem,
      piso: opcoes.piso ?? 0,
      alcance: opcoes.alcance,
      modo: daCena.ruido,
      secretaSegura: daCena.secretaSegura,
      deixado: opcoes.deixado === true,
      custos: daCena.som,
      fichas: antes.fichas,
      ouvidos: antes.ouvidos,
      figurantes: antes.gente.get(sceneId) ?? [],
      paradas: paradasDaVida(),
      pausado: usePausaDosNpcsStore.getState().pausadaDesde !== null,
      jogadoresQueOuviram: opcoes.jogadoresQueOuviram,
      sustoMs: SUSTO_DO_TIRO_MS,
      agora: agoraDosNpcs(),
      sorte: Math.random,
      ondaId: proximaOnda,
      avisos: antes.avisos.get(sceneId) ?? SEM_AVISOS,
    })
    proximaOnda += 1
    for (const id of feito.figurantesQueFugiram) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, id))
    for (const id of feito.fichasQueForamVer) motorDosNpcs.agenda.cancelar(chaveDaVida(id))
    const gente = new Map(antes.gente)
    if (feito.figurantes.length > 0) gente.set(sceneId, feito.figurantes)
    const avisos = new Map(antes.avisos)
    avisos.set(sceneId, feito.avisos)
    const mudou = { gente, fichas: feito.fichas, avisos, ouvidos: feito.ouvidos }
    if (relogio === null) set(mudou)
    else tiroPendente = mudou
    return feito
  },
}))

/** R2.3: quantas fichas com dia mudam de lugar se a hora da sessão for para `para` (a pergunta "Ir andando / Já estar lá"). */
export function quantosMudamNaHoraDaSessao(para: Periodo): number {
  return quantosMudamNaHora(cenasDaVida(), periodoDaSessao(useAdventureStore.getState()), para)
}

/**
 * A GENTE DE UMA CENA MUDOU FORA DO TIQUE (R1.2: o susto do painel, o figurante que virou ficha): com o relógio
 * andando, a mudança espera o próximo tique, como o tiro (`tiroPendente`); parado, vale na hora.
 */
function mudarAGente(sceneId: string, lista: readonly Figurante[]): void {
  const estado = useVidaStore.getState()
  const base = tiroPendente ?? { gente: estado.gente, fichas: estado.fichas, avisos: estado.avisos }
  const gente = new Map(base.gente)
  if (lista.length > 0) gente.set(sceneId, lista)
  else gente.delete(sceneId)
  if (relogio === null) useVidaStore.setState({ gente })
  else tiroPendente = { ...base, gente }
}

/**
 * R4.2: o juiz de cada ficha que um guarda tem na mão, depois do tique ou do clique. A pega que o guarda largou (soltou,
 * esqueceu, a luta acabou) recomeça: a ficha pode ser pega de novo. Sem alcance nem pega, o juiz sai.
 */
function juizesDepois(fichas: ReadonlyMap<string, FichaComVida>, antes: ReadonlyMap<string, JuizDaFicha>, agora: number): Map<string, JuizDaFicha> {
  const quem = new Set(antes.keys())
  for (const f of fichas.values()) if (f.guarda?.alvo !== undefined) quem.add(f.guarda.alvo)
  const juizes = new Map<string, JuizDaFicha>()
  for (const ficha of quem) {
    const vista = vistaDoJuiz(fichas, ficha)
    let q = antes.get(ficha) ?? novoJuiz(ficha)
    if (q.fim === 'pega' && vista.presaPor === null && vista.emLutaCom === null) q = novoJuiz(ficha)
    q = juizDepois(q, vista, agora)
    if (q.fim !== null || q.alcance !== null) juizes.set(ficha, q)
  }
  return juizes
}

/** R4.1, "Só me avisa": a linha do cartão dura `GUARDA.avisoMs`. */
function vistosDepois(antes: VidaState['vistos'], eventos: readonly EventoDoGuarda[], agora: number): VidaState['vistos'] {
  const novos = eventos.flatMap((e) => (e.tipo === 'viu' && e.ficha !== undefined ? [{ guarda: e.guarda, ficha: e.ficha, ate: agora + GUARDA.avisoMs }] : []))
  const valem = antes.filter((v) => v.ate > agora)
  return novos.length === 0 && valem.length === antes.length ? antes : [...valem.filter((v) => !novos.some((n) => n.guarda === v.guarda)), ...novos]
}

/**
 * R4.2, A FICHA PRESA NÃO ANDA: o juiz disse "pega" (presa), e só então, a ficha fica congelada (`Token.congelado`, a
 * mesma trava do "Congelar" do mestre: o passo dela é recusado e a jogadora vê o floco). Solta, volta a andar. A ficha
 * que já estava congelada antes fica como estava. Fora do Ctrl+Z, como o resto da vida.
 */
const congeladasPelaVida = new Set<string>()
function acertarAsPresas(juizes: ReadonlyMap<string, JuizDaFicha>): void {
  const presas = new Set([...juizes].filter(([, q]) => q.fim === 'pega' && q.como === 'presa').map(([ficha]) => ficha))
  if (presas.size === 0 && congeladasPelaVida.size === 0) return
  for (const cena of cenasDaVida()) {
    const prender = new Set(cena.map.tokens.filter((t) => presas.has(t.id) && !estaCongelada(t)).map((t) => t.id))
    const soltar = new Set(cena.map.tokens.filter((t) => congeladasPelaVida.has(t.id) && !presas.has(t.id)).map((t) => t.id))
    if (prender.size === 0 && soltar.size === 0) continue
    for (const id of prender) congeladasPelaVida.add(id)
    for (const id of soltar) congeladasPelaVida.delete(id)
    mudarNaCena(cena.sceneId, (map) => ({
      ...map,
      tokens: map.tokens.map((t) => {
        if (prender.has(t.id)) return { ...t, congelado: true }
        if (!soltar.has(t.id)) return t
        const { congelado: _presa, ...solta } = t
        return solta
      }),
    }))
  }
}

/** O susto do tiro dura isto (ms): a fuga e a volta cabem nos 10 s do pico da medida. */
const SUSTO_DO_TIRO_MS = 6000

/** A cena aberta como a vida a chama: o id dela na aventura, `''` no mapa solto. */
export function cenaAbertaDaVida(): string {
  const { adventure, activeSceneId } = useAdventureStore.getState()
  return adventure === null ? MAPA_SOLTO : (activeSceneId ?? MAPA_SOLTO)
}


/**
 * O MUNDO DA SALA COM A GENTE (R0.2a): cada cena servida leva os figurantes dela agora (`HostScene.gente`) e, desde
 * o R0.3, os cones das fichas com vida e os avisos no ar (`cones`, `avisos`). Quem recorta e sorteia o número de
 * cada um para cada jogadora é a sessão (`net/vidaNoHost.ts`). Sem nada disso, o mundo volta o mesmo objeto.
 */
export function mundoComAGenteDaVida(world: HostWorld): HostWorld {
  const { gente, cones, avisos } = useVidaStore.getState()
  if (gente.size === 0 && cones.size === 0 && avisos.size === 0) return world
  const comGente = (scene: HostScene): HostScene => {
    const chave = scene.sceneId ?? MAPA_SOLTO
    const lista = gente.get(chave)
    const daCena = cones.get(chave)
    const aviso = avisos.get(chave)
    if ((lista === undefined || lista.length === 0) && daCena === undefined && aviso === undefined) return scene
    const comVida: HostScene = { ...scene }
    if (lista !== undefined && lista.length > 0) comVida.gente = lista
    if (daCena !== undefined) comVida.cones = daCena
    if (aviso !== undefined) comVida.avisos = aviso
    return comVida
  }
  return { ...world, open: comGente(world.open), background: world.background.map(comGente) }
}

// Toda abertura (outro mapa, ou a mesma aventura de novo) começa sem figurantes nem
// passeios: são da sessão que saiu. A troca de cena não passa por aqui.
const pararAoAbrir = subscribeToOpenings(() => useVidaStore.getState().reset())

// Vida que aparece ou some (ficha, área de gente, cena que carrega): o relógio liga ou desliga.
const seguirOMapa = useMapStore.subscribe((estado, antes) => {
  if (estado.map.tokens !== antes.map.tokens || estado.map.gente !== antes.map.gente) acertarRelogio()
})
const seguirAsCenas = useAdventureStore.subscribe((estado, antes) => {
  if (estado.cache !== antes.cache || estado.activeSceneId !== antes.activeSceneId) acertarRelogio()
})

// PAUSA GERAL: o mesmo acordo da rotina e da patrulha.
const seguirAPausa = assinarPausa(
  () => acertarRelogio(),
  (pausadoMs) => {
    const { gente, fichas } = useVidaStore.getState()
    if (gente.size > 0 || fichas.size > 0) useVidaStore.setState(adiar(gente, fichas, pausadoMs))
    ultimoTique = null
    ultimoPassoDaGente.clear()
    acertarRelogio()
  },
)

// Em `npm run dev`, o mesmo cuidado de `rotinaAndandoStore`: o módulo trocado para o relógio velho.
import.meta.hot?.accept(() => import.meta.hot?.invalidate())
import.meta.hot?.dispose(() => {
  pararAoAbrir()
  seguirOMapa()
  seguirAsCenas()
  seguirAPausa()
  if (relogio !== null) clearTimeout(relogio)
  relogio = null
})
