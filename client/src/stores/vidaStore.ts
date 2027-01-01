/// <reference types="vite/client" />
import { create } from 'zustand'
import { comPortasDoNpc } from '../lib/caminhamento/tiqueDosNpcs'
import { chaveDaVida, comFichasMovidas, type FichaComVida, type MovimentoDaVida, passoDasFichasComVida } from '../lib/vida/fichas'
import { chaveDaLinha, linhaDeAgora, lugarDaHora, lugarFixo, quantosMudamNaHora } from '../lib/vida/dia'
import { estaCongelada } from '../regras/congelado'
import { angulosDaCena, conesDasFichasComVida, conesDeQuemAindaOlha, type ConeDaFicha } from '../lib/vida/cones'
import { horaDaCena } from '../lib/periodo'
import { chaveDoFigurante, passoDaGente } from '../lib/vida/gente/passo'
import { areasEmEvento, mapaComAsZonas } from '../lib/vida/gente/area'
import { comOsEventosNasFichas } from '../lib/vida/eventosNasFichas'
import { zonasDaCampanha } from '../regras/populacao/efetivo'
import { eventoLigado, horaDoToque } from '../regras/populacao/eventos'
import { eventosDaCena } from '../regras/populacao/eventosNaCena'
import { comFichasSentadas } from '../lib/vida/gente/senta'
import { assentosDaCena } from '../lib/vida/assentosDaCena'
import { salaDaVida } from '../lib/vida/sala'
import { type OcupacaoDosAssentos, SEM_OCUPACAO } from '../regras/vida/assentos'
import { ALCANCE_DO_TIRO } from '../lib/vida/ouvir'
import { type AvisosDaCena, avisosQueValem, SEM_AVISOS, tiroNaCena } from '../lib/vida/tiro'
import { algumaCenaComVida, fichasComVidaDe, temGente } from '../lib/vida/naCena'
import { algumaCenaFurtivaComJogador, furtividadeLigada, semOsAneis, telasQueMudaram } from '../lib/vida/cenaFurtiva'
import { barulhoNaCena } from '../lib/vida/barulho'
import { vidaDaCenaCompleta } from '../types/mapa/vida'
import { olhosNaCena } from '../lib/vida/olhosNaCena'
import { andarDosJogadores, esquecerOCaminho, novoCaminhoDosJogadores } from '../lib/vida/caminhoDosJogadores'
import { juizesDepois, vistosDepois } from '../lib/vida/juizes'
import { gritosEToques } from '../lib/vida/gritosEToques'
import { comFalas, falasDosGuardas } from '../lib/vida/falaDoGuarda'
import { adiarAVida } from '../lib/vida/pausaDaVida'
import { comGiroDoOlhar, ehGuarda, type EventoDoGuarda, guardasNaCena, todosEsquecem } from '../lib/vida/guarda'
import { acalmar, ALARME, CENA_CALMA, cenaSemNada, comNivel, nivelDepois } from '../regras/vida/alarme'
import { comecarLuta, guardasEntram, guardasNaoEntram, paradosPelaLuta, terminarLuta } from '../lib/vida/luta'
import { pisoDe } from '../lib/pisos'
import { chamarACacada, toqueNaCena } from '../lib/vida/alarmeNaCena'
import type { JuizDaFicha } from '../regras/vida/juiz'
import type { SuspeitaDeUm } from '../lib/vida/suspeita'
import { furtividadeDe, pedraPode, proximaPedra, VOO_DA_PEDRA_MS } from '../regras/vida/furtividade'
import { depoisDosGuardas, escurosDaCena, FURTIVIDADE_DA_FICHA_ZERO, telasDaFurtividade, type FurtividadeDaFicha, passosNaCena, type TelaDaFicha } from '../lib/vida/furtividade'
import { type CenaDaVida, type Figurante, MAIOR_PASSO_DA_VIDA_MS, PASSO_DA_GENTE_MS, PASSO_DA_VIDA_MS } from '../lib/vida/tipos'
import { SONDA_LIGADA } from '../lib/sondaDeDesempenho'
import type { MapData, Periodo } from '../types/map'
import { semGenteNasCasas, separarMoradores } from '../lib/vida/moradores/naCena'
import { passoDosMoradores } from '../lib/vida/moradores/passo'
import { genteComAreaViva, genteNaRuaCerta, sustoDaArea } from '../lib/vida/gente/area'
import { vistaDosJogadores } from '../lib/vida/gente/aVista'
import { genteComOLugar } from '../lib/vida/gente/seguirLugar'
import { assustarGente } from '../lib/vida/gente/susto'
import type { HostScene, HostWorld } from '../net/hostSession'
import { periodoDaSessao, subscribeToOpenings, useAdventureStore } from './adventureStore'
import { comoPassoDeNpc } from './raizDoMapa'
import type { VidaState } from './vida/estado'
import { useMapStore } from './mapStore'
import { agoraDosNpcs, assinarPausa, usePausaDosNpcsStore } from './pausaDosNpcsStore'
import { usePatrulhaAndandoStore } from './patrulhaAndandoStore'
import { motorDosNpcs, regarAgenda, useRotinaAndandoStore } from './rotinaAndandoStore'
import { emFundo } from './mudancaDeFundo'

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

/** O id da "cena" do mapa solto: fora de aventura só existe o mapa aberto (`rastrosStore` usa a mesma chave). */
export const MAPA_SOLTO = ''

let relogio: ReturnType<typeof setTimeout> | null = null
/**
 * O TIRO ESPERA O TIQUE (escada do R0.3, degrau 1): com o relógio andando, o tiro conta quem ouviu na hora (a medida e
 * o retorno) mas só muda a vida no próximo tique. Mudada na hora, a vida saía fora do tique, colada no anterior. A vida
 * só muda nos tiques, então o tiro feito entre dois tiques parte do mesmo estado que o tique seguinte encontra.
 */
let tiroPendente: (Pick<VidaState, 'gente' | 'fichas' | 'avisos'> & Partial<Pick<VidaState, 'ouvidos' | 'alarmes'>>) | null = null
/** R4.3: a última ficha que um guarda flagrou em cada cena e onde (a Caçada vai lá). Da sessão. */
const ultimoVisto = new Map<string, { ficha: string; x: number; y: number }>()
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
/** As cenas em que a gente já deu um passo, ou que o mestre já viu sem gente: dali em diante ninguém nasce à vista. Da sessão. */
const cenasConhecidas = new Set<string>()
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
export function cenasDaVida(): readonly CenaDaVida[] {
  const cenas = useAdventureStore.getState().cenasDaRotina()
  return cenas.length > 0 ? cenas : [{ sceneId: MAPA_SOLTO, map: useMapStore.getState().map }]
}

/**
 * Uma mudança de mesa (fora do Ctrl+Z) na cena `sceneId`: a aberta pelo mapa vivo, a de fundo pela aventura. É de
 * fundo (`emFundo`): a tela do editor a recebe como transição do React, sem refazer tudo num bloco a cada tique.
 */
/**
 * O mapa que o SUSTO lê (Cidade viva, parte 6, fatia b): a área com zona leva o susto da zona (o liga e a volta), como
 * no passo da gente (`mapaComAsZonas`). Só leitura: o tiro, o barulho, o alarme e a luta devolvem figurantes e fichas,
 * nunca o mapa, então a cópia não volta ao arquivo.
 */
function mapaDaGente(map: MapData): MapData {
  const aventura = useAdventureStore.getState()
  return mapaComAsZonas(map, zonasDaCampanha(aventura.adventure?.populacao, horaDaCena(map, periodoDaSessao(aventura))))
}

export function mudarNaCena(sceneId: string, transform: (map: MapData) => MapData): void {
  const aventura = useAdventureStore.getState()
  emFundo(() => {
    if (aventura.adventure === null || sceneId === aventura.activeSceneId) useMapStore.getState().applyPlayerChange(transform)
    else aventura.applyPlayerChangeToBackgroundScene(sceneId, transform)
  })
}

/** As fichas que não andam agora: as que um jogador segura e as que o mestre arrasta. */
function paradasDaVida(): ReadonlySet<string> {
  const rotina = useRotinaAndandoStore.getState()
  const patrulha = usePatrulhaAndandoStore.getState()
  return new Set([...rotina.fixas, ...patrulha.fixas, ...patrulha.arrastadas])
}

/**
 * O relógio corre enquanto alguma cena carregada tiver vida, ou a Furtividade ligada com ficha de jogador (o anel dela
 * não depende de guarda), e os NPCs não estiverem pausados, e só então.
 */
function acertarRelogio(): void {
  const cenas = cenasDaVida()
  const temMotivo = algumaCenaComVida(cenas) || algumaCenaFurtivaComJogador(cenas, useVidaStore.getState().fichasDosJogadores)
  const correr = usePausaDosNpcsStore.getState().pausadaDesde === null && temMotivo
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

/** O que o mapa que mudou não tem mais sai na hora: a gente sem área e o cone sem ficha. */
function largarOQueSaiuDoMapa(): void {
  largarGenteSemArea()
  largarConesSemFicha()
}

/**
 * "TIRAR A GENTE" LEVA A GENTE NA HORA (bug de 16/12/2026): a área tirada ou desligada leva os figurantes dela já, sem
 * esperar tique. O tique faz o mesmo (`quemFica`), mas tirar a última área desliga o relógio, e os figurantes ficavam
 * parados no mapa do mestre e no recorte da jogadora. A cena que não está carregada fica para o tique ou o `reset`.
 */
function largarGenteSemArea(): void {
  const { gente } = useVidaStore.getState()
  if (gente.size === 0) return
  const mapas = new Map(cenasDaVida().map((c) => [c.sceneId, c.map]))
  let nova: Map<string, readonly Figurante[]> | null = null
  for (const [sceneId, lista] of gente) {
    const map = mapas.get(sceneId)
    if (map === undefined) continue
    const ficam = genteComAreaViva(map, lista)
    if (ficam === lista) continue
    for (const f of lista) if (!ficam.includes(f)) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, f.id))
    nova ??= new Map(gente)
    if (ficam.length > 0) nova.set(sceneId, ficam)
    else nova.delete(sceneId)
  }
  if (nova === null) return
  regarAgenda()
  useVidaStore.setState({ gente: nova })
}

/** O LUGAR ANDOU, E A GENTE DELE JUNTO (B101, `lib/vida/gente/seguirLugar.ts`): levado, girado, copiado, a sala arrastada à mão e o Ctrl+Z de cada um. */
function levarAGenteDoLugar(antes: MapData, map: MapData): void {
  if (antes.id !== map.id) return
  const sceneId = cenaAbertaDaVida()
  const levar = (gente: VidaState['gente']): VidaState['gente'] => {
    const lista = gente.get(sceneId) ?? []
    const feito = genteComOLugar(antes, map, lista, proximoFigurante)
    if (feito.figurantes === lista) return gente
    proximoFigurante = feito.proximoId
    for (const id of feito.levados) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, id))
    return new Map(gente).set(sceneId, feito.figurantes)
  }
  const { gente } = useVidaStore.getState()
  const nova = levar(gente)
  if (tiroPendente !== null) tiroPendente = { ...tiroPendente, gente: levar(tiroPendente.gente) }
  if (nova === gente) return
  regarAgenda()
  useVidaStore.setState({ gente: nova })
}

/** A rua se juntou a outra ou foi cortada (a pincelada, o Ctrl+Z): a gente que está nela passa à rua que tem aquela casa agora. */
function passarARuaCerta(antes: MapData, map: MapData): void {
  if (antes.id !== map.id) return
  const sceneId = cenaAbertaDaVida()
  const certa = (gente: VidaState['gente']): VidaState['gente'] => {
    const lista = gente.get(sceneId) ?? []
    const depois = genteNaRuaCerta(antes, map, lista)
    return depois === lista ? gente : new Map(gente).set(sceneId, depois)
  }
  useVidaStore.setState((s) => ({ gente: certa(s.gente) }))
  if (tiroPendente !== null) tiroPendente = { ...tiroPendente, gente: certa(tiroPendente.gente) }
}

/** O CONE SAI COM A FICHA (bug de 22/12/2026), pelo mesmo motivo: sem ficha com vida, ou com os NPCs pausados, não vem tique. */
function largarConesSemFicha(): void {
  const { cones } = useVidaStore.getState()
  if (cones.size === 0) return
  let novos: Map<string, readonly ConeDaFicha[]> | null = null
  for (const { sceneId, map } of cenasDaVida()) {
    const lista = cones.get(sceneId)
    if (lista === undefined) continue
    const ficam = conesDeQuemAindaOlha(map, lista)
    if (ficam === lista) continue
    novos ??= new Map(cones)
    if (ficam.length > 0) novos.set(sceneId, ficam)
    else novos.delete(sceneId)
  }
  if (novos !== null) useVidaStore.setState({ cones: novos })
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

/**
 * A MEDIDA DO R0.3: quanto levou cada tique, a conta dos cones e a de quem ouviu (ms). Só guarda com a sonda ligada
 * (`scripts/medir-desempenho.cjs`); o spec lê por `window.__labSonda.medidasDaVida`.
 */
export const medidasDaVida: { tiqueMs: number[]; conesMs: number[]; ouvirMs: number[] } = { tiqueMs: [], conesMs: [], ouvirMs: [] }
function anotar(lista: number[], ms: number): void {
  if (SONDA_LIGADA) lista.push(ms)
}

let proximaOnda = 1

/** R3.2: onde cada ficha de jogador estava e quanto andou nos últimos 3 s (`lib/vida/caminhoDosJogadores.ts`). */
const caminhoDosJogadores = novoCaminhoDosJogadores()

export const useVidaStore = create<VidaState>()((set, get) => ({
  gente: new Map(),
  assentos: new Map(),
  fichas: new Map(),
  cones: new Map(),
  avisos: new Map(),
  suspeitas: new Map(),
  ouvidos: new Map(),
  juizes: new Map(),
  vistos: [],
  alarmes: new Map(),
  lutas: new Map(),
  furtividade: new Map(),
  telasDaFurtividade: new Map(),
  // Se ela vê o ponto e se nada barra a linha, quem diz é a SESSÃO, pela tela dela (`net/sessao/furtividadeNaSessao.ts`):
  // conferir aqui, no mapa do mestre, contaria a parede secreta.
  jogarPedra: (tokenId, alvo, opcoes = {}) => {
    const sceneId = opcoes.sceneId ?? cenaAbertaDaVida()
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    const ficha = cena?.map.tokens.find((t) => t.id === tokenId)
    if (cena === undefined || ficha === undefined || cena.map.grid <= 0) return { ok: false, porque: 'semCena' }
    const f = furtividadeDe(cena.map.vidaDaCena?.furtividade)
    const agora = agoraDosNpcs()
    const antes = get().furtividade.get(tokenId) ?? FURTIVIDADE_DA_FICHA_ZERO
    const pode = pedraPode(f, { distanciaCasas: Math.hypot(alvo.x - ficha.x, alvo.y - ficha.y) / cena.map.grid, linhaLivre: true, agora, pedraEm: antes.pedraEm })
    if (!pode.ok) return { ...pode, faltaMs: pode.porque === 'espera' ? antes.pedraEm - agora : 0 }
    set({ furtividade: new Map(get().furtividade).set(tokenId, { ...antes, pedraEm: proximaPedra(f, agora) }) })
    // O barulho sai quando a pedra cai, não quando sai da mão; a pedra é dela: os NPCs ouvem, seja qual for o Ruído do mestre.
    setTimeout(() => get().barulho(alvo, { alcance: f.pedra.alcance, jogadoresQueOuviram: opcoes.jogadoresQueOuviram ?? [], sceneId, piso: pisoDe(ficha), modo: 'ouvem' }), VOO_DA_PEDRA_MS)
    return { ok: true, esperaS: f.pedra.esperaS }
  },
  acenderLanterna: (tokenId, acesa) => {
    const antes = get().furtividade.get(tokenId) ?? FURTIVIDADE_DA_FICHA_ZERO
    if (antes.lanterna === acesa) return
    set({ furtividade: new Map(get().furtividade).set(tokenId, { ...antes, lanterna: acesa }), telasDaFurtividade: comALanterna(get().telasDaFurtividade, tokenId, acesa) })
  },
  fichasDosJogadores: new Set(),
  definirFichasDosJogadores: (ids) => {
    const antes = get().fichasDosJogadores
    if (antes.size === ids.size && [...ids].every((id) => antes.has(id))) return
    set({ fichasDosJogadores: new Set(ids) })
    // Quem entrou (ou saiu) numa cena com a Furtividade ligada liga (ou desliga) o relógio.
    acertarRelogio()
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
    const doGrupo = periodoDaSessao(useAdventureStore.getState())
    const populacao = useAdventureStore.getState().adventure?.populacao
    const fichas = new Map<string, FichaComVida>()
    const gente = new Map<string, readonly Figurante[]>()
    // Cidade viva, C3: a ocupação dos assentos de cada cena, de um passo da gente ao outro.
    const assentos = new Map<string, OcupacaoDosAssentos>()
    // C5: os assentos que as fichas com vida seguram neste tique, por cena (`[chave, tokenId]`).
    const fichasSentadas = new Map<string, Array<readonly [string, string]>>()
    const cones = new Map<string, readonly ConeDaFicha[]>()
    const avisos = new Map<string, AvisosDaCena>()
    const suspeitas = new Map<string, ReadonlyMap<string, SuspeitaDeUm>>()
    const eventos: EventoDoGuarda[] = []
    const alarmes = new Map(antes.alarmes)
    let furtividade: ReadonlyMap<string, FurtividadeDaFicha> = antes.furtividade
    const telas = new Map<string, ReadonlyMap<string, TelaDaFicha>>()
    let ouvidosVivos = antes.ouvidos
    numeroDoTique += 1
    for (const [indice, cena] of cenasDaVida().entries()) {
      const periodo = horaDaCena(cena.map, doGrupo)
      // Cidade viva, B4: a área com zona anda pelo que a zona dá (o mapa do passo é uma cópia, nunca gravada).
      const zonas = zonasDaCampanha(populacao, periodo)
      let aviso = avisosQueValem(antes.avisos.get(cena.sceneId) ?? SEM_AVISOS, agora)
      let alarme = antes.alarmes.get(cena.sceneId) ?? CENA_CALMA
      let genteDoToque: readonly Figurante[] | null = null
      // R4.4: com luta na cena, os NPCs com vida param (menos os guardas que entraram nela).
      const luta = antes.lutas.get(cena.sceneId)
      // B8: a feira, a festa e o toque de recolher da cidade desta cena, por cima da rotina de cada um.
      const daCidade = eventosDaCena(populacao, cena.sceneId, cena.map, periodo)
      const paradasDaCena = luta === undefined ? paradas : new Set([...paradas, ...paradosPelaLuta(cena.map, antes.fichas, luta)])
      if (fichasComVidaDe(cena.map).size > 0) {
        const tique = passoDasFichasComVida({ sceneId: cena.sceneId, map: comOsEventosNasFichas(cena.map, daCidade, periodo), fichas: antes.fichas, agora, dtMs, sorte: Math.random, motor: motorDosNpcs, paradas: paradasDaCena, periodo, recolhe: alarme.nivel === 'cacada', assentos: (salaId, corpo) => assentosDaCena(cena.map, salaId, corpo) })
        // Escada do R0.3, degrau 2: a ficha com vida para em pixel inteiro; a posição viaja ao jogador a cada tique.
        const movimentos = tique.movimentos.map((m) => ({ ...m, x: Math.round(m.x), y: Math.round(m.y) }))
        const { portas } = tique
        const depois = movimentos.length > 0 || portas.length > 0 ? comPortasDoNpc(comFichasMovidas(cena.map, movimentos), portas) : cena.map
        if (depois !== cena.map) mudarNaCena(cena.sceneId, comoPassoDeNpc((map) => comPortasDoNpc(comFichasMovidas(map, movimentos), portas)))
        for (const [tokenId, ficha] of tique.fichas) fichas.set(tokenId, ficha)
        const sentadas: Array<readonly [string, string]> = []
        for (const [tokenId, ficha] of tique.fichas) if (ficha.assento !== undefined) sentadas.push([ficha.assento.chave, tokenId])
        if (sentadas.length > 0) fichasSentadas.set(cena.sceneId, sentadas)
        const antesDosCones = performance.now()
        const daCena = conesDasFichasComVida(depois, angulosDaCena(depois, tique.fichas))
        conesMs += performance.now() - antesDosCones
        if (daCena.length > 0) cones.set(cena.sceneId, daCena)
        // R3.2: os olhos dos guardas sobre as fichas dos jogadores desta cena.
        const jogadores = andarDosJogadores(caminhoDosJogadores, cena.sceneId, depois, antes.fichasDosJogadores, agora)
        // R5.1: o escuro sem luz própria entra na suspeita; com a Furtividade ligada, o passo soa para os guardas.
        const furtiva = furtividadeDe(depois.vidaDaCena?.furtividade)
        const escuros = jogadores.size > 0 ? escurosDaCena({ map: depois, f: furtiva, jogadores: jogadores.keys(), estados: furtividade, periodo }) : undefined
        const olhos = jogadores.size > 0 ? olhosNaCena({ map: depois, fichas, suspeitas: antes.suspeitas, ouvidos: ouvidosVivos, jogadores, figurantes: antes.gente.get(cena.sceneId) ?? [], agora, dtMs, avisos: aviso, nivel: alarme.nivel, escuros }) : null
        if (olhos !== null) {
          for (const [tokenId, ficha] of olhos.fichas) fichas.set(tokenId, ficha)
          for (const [guarda, dele] of olhos.suspeitas) suspeitas.set(guarda, dele)
          aviso = olhos.avisos
        }
        // A suspeita que a cabeça dos guardas e a tela leem: a dos olhos e, com a Furtividade, a do passo ouvido.
        let suspeitasDaCena: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>> = olhos?.suspeitas ?? new Map()
        if (furtiva.ligada && jogadores.size > 0) {
          const passos = passosNaCena({ map: depois, f: furtiva, andar: jogadores, estados: furtividade, fichas, ouvidos: ouvidosVivos, suspeitas: suspeitasDaCena, figurantes: antes.gente.get(cena.sceneId) ?? [], paradas: paradasDaCena, agora, sorte: Math.random, ondaId: proximaOnda, avisos: aviso })
          proximaOnda += passos.ondas
          furtividade = passos.estados
          ouvidosVivos = passos.ouvidos
          suspeitasDaCena = passos.suspeitas
          for (const [guarda, dele] of passos.suspeitas) suspeitas.set(guarda, dele)
          for (const [tokenId, ficha] of passos.fichas) fichas.set(tokenId, ficha)
          for (const id of passos.foramVer) motorDosNpcs.agenda.cancelar(chaveDaVida(id))
          aviso = passos.avisos
        }
        // R4.1: a cabeça dos guardas (estranhou, vai ver, flagrou, corre, procura, alcançou, volta), depois dos olhos.
        if (depois.tokens.some(ehGuarda)) {
          const cabeca = guardasNaCena({ map: depois, fichas, suspeitas: suspeitasDaCena, vendo: olhos?.vendo ?? new Map(), estranharam: olhos?.estranharam ?? [], agora, avisos: aviso, sorte: Math.random, alarmes: { cortadas: new Set(alarme.cortadas), tocando: alarme.tocando !== null } })
          for (const [tokenId, ficha] of cabeca.fichas) fichas.set(tokenId, ficha)
          aviso = cabeca.avisos
          eventos.push(...cabeca.eventos)
          // R5.1: a borda e o "Te viram" de quem tem o guarda na tela.
          if (furtiva.ligada && jogadores.size > 0) furtividade = depoisDosGuardas({ map: depois, f: furtiva, fichas, eventos: cabeca.eventos, andar: jogadores, escuros: escuros ?? new Set(), estados: furtividade, agora })
          // R5.2: o que a tela de cada uma mostra (o anel, o medidor, "Te viram", a borda, o alcance, a prisão).
          if (furtiva.ligada && jogadores.size > 0) telas.set(cena.sceneId, telasDaFurtividade({ map: depois, f: furtiva, fichas, suspeitas: suspeitasDaCena, estados: furtividade, andar: jogadores, agora }))
          // R4.3: o grito do flagra chama os vizinhos; o alarme tocado põe a Caçada.
          const depoisDoAlarme = gritosEToques({ sceneId: cena.sceneId, map: depois, fichas, eventos: cabeca.eventos, alarme, avisos: aviso, figurantes: antes.gente.get(cena.sceneId) ?? [], agora, paradas: paradasDaCena, ultimoVisto, ondaId: proximaOnda, motor: motorDosNpcs, sorte: Math.random })
          proximaOnda += depoisDoAlarme.ondas
          for (const [tokenId, ficha] of depoisDoAlarme.fichas) fichas.set(tokenId, ficha)
          aviso = depoisDoAlarme.avisos
          alarme = depoisDoAlarme.alarme
          genteDoToque = depoisDoAlarme.figurantes
        }
        // O balão do guarda (28/12/2026), fora do Ctrl+Z. Roda sem guarda também: cala o balão que ficou numa ficha.
        const falas = falasDosGuardas({ map: depois, fichas, marcas: aviso.marcas, agora })
        for (const [tokenId, ficha] of falas.fichas) fichas.set(tokenId, ficha)
        if (falas.mudancas.length > 0) mudarNaCena(cena.sceneId, comoPassoDeNpc((map) => comFalas(map, falas.mudancas)))
        const correndo = depois.tokens.some((t) => { const fase = fichas.get(t.id)?.guarda?.fase; return fase === 'corre' || fase === 'alcancou' || fase === 'aoAlarme' || fase === 'tocando' })
        alarme = nivelDepois(alarme, agora, correndo)
        // Só gente comum na cena, sem guarda: o anel, a pedra e a lanterna aparecem do mesmo jeito.
        if (furtiva.ligada && jogadores.size > 0 && !telas.has(cena.sceneId)) telas.set(cena.sceneId, telasDaFurtividade({ map: depois, f: furtiva, fichas, suspeitas: suspeitasDaCena, estados: furtividade, andar: jogadores, agora }))
      } else if (furtividadeLigada(cena.map)) {
        // Cena sem NPC com vida: não há quem ouça nem quem veja, mas o que é DELA continua na tela.
        const jogadores = andarDosJogadores(caminhoDosJogadores, cena.sceneId, cena.map, antes.fichasDosJogadores, agora)
        if (jogadores.size > 0) telas.set(cena.sceneId, telasDaFurtividade({ map: cena.map, f: furtividadeDe(cena.map.vidaDaCena?.furtividade), fichas, suspeitas, estados: furtividade, andar: jogadores, agora }))
      }
      if (cenaSemNada(alarme)) alarmes.delete(cena.sceneId)
      else alarmes.set(cena.sceneId, alarme)
      if (aviso !== SEM_AVISOS && (aviso.marcas.length > 0 || aviso.ondas.length > 0)) avisos.set(cena.sceneId, aviso)
      const figurantes = genteDoToque ?? antes.gente.get(cena.sceneId) ?? []
      if (figurantes.length === 0 && !temGente(cena.map)) continue
      const dtDaGente = passoDaGenteNoTique(cena.sceneId, indice, agora, dtMs)
      if (dtDaGente === null) {
        // Não é a vez dela: a mesma lista (o desenho e o recorte veem que nada andou).
        if (figurantes.length > 0) gente.set(cena.sceneId, figurantes)
        const ocupacaoDeAntes = antes.assentos.get(cena.sceneId)
        if (ocupacaoDeAntes !== undefined) assentos.set(cena.sceneId, ocupacaoDeAntes)
        continue
      }
      ultimoPassoDaGente.set(cena.sceneId, agora)
      // A CENA QUE ACABA DE ABRIR JÁ TEM GENTE (29/12/2026): no primeiro passo dela não há quem ter visto a praça vazia, e a gente
      // nasce no lugar mesmo com alguém olhando. Antes, reabrir a mesa com a jogadora na praça deixava a praça sem ninguém.
      const primeiraVez = !cenasConhecidas.has(cena.sceneId)
      cenasConhecidas.add(cena.sceneId)
      // R1.1: a hora da cena escala a gente, e ninguém nasce à vista das fichas dos jogadores.
      const { deFundo, moradores } = separarMoradores(figurantes)
      const semCasas = semGenteNasCasas(cena.map)
      const passo = passoDaGente({ sceneId: cena.sceneId, map: mapaComAsZonas(semCasas, zonas), emEvento: areasEmEvento(semCasas, zonas), figurantes: deFundo, proximoId: proximoFigurante, agora, dtMs: dtDaGente, sorte: Math.random, motor: motorDosNpcs, periodo, aVista: primeiraVez ? undefined : vistaDosJogadores(cena.map, antes.fichasDosJogadores), assentos: { daSala: (salaId) => assentosDaCena(cena.map, salaId), ocupacao: comFichasSentadas(antes.assentos.get(cena.sceneId) ?? SEM_OCUPACAO, fichasSentadas.get(cena.sceneId) ?? []) } })
      proximoFigurante = passo.proximoId
      // QUEM MORA ONDE (26/12/2026): os moradores das casas andam no mesmo compasso, com a hora da cena, e mexem nas portas.
      const casas = passoDosMoradores({ sceneId: cena.sceneId, map: cena.map, moradores, proximoId: proximoFigurante, agora, dtMs: dtDaGente, periodo, sorte: Math.random, motor: motorDosNpcs, eventos: daCidade })
      proximoFigurante = casas.proximoId
      if (casas.portas.length > 0) mudarNaCena(cena.sceneId, comoPassoDeNpc((map) => comPortasDoNpc(map, casas.portas)))
      const todos = casas.moradores.length === 0 ? passo.figurantes : [...passo.figurantes, ...casas.moradores]
      if (todos.length > 0) gente.set(cena.sceneId, todos)
      if (passo.ocupacao.size > 0) assentos.set(cena.sceneId, passo.ocupacao)
    }
    // A ficha que perdeu a vida, saiu do mapa ou da cena carregada larga o pedido de caminho.
    for (const tokenId of antes.fichas.keys()) if (!fichas.has(tokenId)) motorDosNpcs.agenda.cancelar(chaveDaVida(tokenId))
    // O que um guarda ouviu fica enquanto ele tem vida numa cena carregada.
    // O passo ouvido também fica (`passosNaCena`): o 2º de longe em 10 s conta como claro.
    const ouvidos = new Map([...ouvidosVivos].filter(([tokenId]) => fichas.has(tokenId)))
    // O giro do olhar (`GUARDA.giroRadPorS`, o `girar` do protótipo): o cone vira aos poucos desde o tique anterior.
    for (const [tokenId, ficha] of comGiroDoOlhar(antes.fichas, fichas, dtMs)) fichas.set(tokenId, ficha)
    const juizes = juizesDepois(fichas, antes.juizes, agora)
    const vistos = vistosDepois(antes.vistos, eventos, agora)
    set({ gente, assentos: assentos.size === 0 && antes.assentos.size === 0 ? antes.assentos : assentos, fichas, cones, avisos, suspeitas, ouvidos: ouvidosVivos === antes.ouvidos && ouvidos.size === antes.ouvidos.size ? antes.ouvidos : ouvidos, juizes, vistos, alarmes: mesmoMapa(alarmes, antes.alarmes) ? antes.alarmes : alarmes, furtividade, telasDaFurtividade: telasQueMudaram(antes.telasDaFurtividade, telas) })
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
  mudarOAlarme: (mudar, sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    const base = tiroPendente?.alarmes ?? get().alarmes
    const antes = base.get(sceneId) ?? CENA_CALMA
    const depois = mudar(antes, agoraDosNpcs())
    if (depois === antes) return
    const alarmes = new Map(base)
    if (cenaSemNada(depois)) alarmes.delete(sceneId)
    else alarmes.set(sceneId, depois)
    if (tiroPendente !== null) tiroPendente = { ...tiroPendente, alarmes }
    set({ alarmes })
  },
  mudarNivel: (nivel, sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    get().mudarOAlarme((a, agora) => (nivel === 'calmo' ? acalmar(a) : comNivel(a, nivel, agora)), sceneId)
    const visto = ultimoVisto.get(sceneId)
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    if (nivel !== 'cacada' || visto === undefined || cena === undefined) return
    get().mudarOsGuardas((fichas, agora) => chamarACacada(cena.map, fichas, visto, agora, { tipo: 'ficha', tokenId: visto.ficha }, null).fichas)
  },
  tocarAlarme: (objeto, sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    if (cena === undefined) return false
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    const daCena = vidaDaCenaCompleta(cena.map.vidaDaCena)
    const visto = ultimoVisto.get(sceneId)
    const toque = toqueNaCena({ map: mapaDaGente(cena.map), fichas: antes.fichas, figurantes: antes.gente.get(sceneId) ?? [], alarme: (antes.alarmes ?? get().alarmes).get(sceneId) ?? CENA_CALMA, objeto, por: null, ...(visto === undefined ? {} : { ultimoVisto: visto }), agora: agoraDosNpcs(), ondaId: proximaOnda, avisos: antes.avisos.get(sceneId) ?? SEM_AVISOS, custos: daCena.som, secretaSegura: daCena.secretaSegura, sustoMs: ALARME.sustoDoAlarmeMs, sorte: Math.random })
    if (!toque.tocou) return false
    proximaOnda += 1
    for (const id of toque.figurantesQueFugiram) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, id))
    for (const id of toque.chamados) motorDosNpcs.agenda.cancelar(chaveDaVida(id))
    const gente = new Map(antes.gente)
    if (toque.figurantes.length > 0) gente.set(sceneId, toque.figurantes)
    const avisos = new Map(antes.avisos)
    avisos.set(sceneId, toque.avisos)
    const alarmes = new Map(antes.alarmes ?? get().alarmes)
    alarmes.set(sceneId, toque.alarme)
    const mudou = { gente, fichas: toque.fichas, avisos, alarmes }
    if (relogio === null) set(mudou)
    else tiroPendente = { ...mudou, ...(antes.ouvidos === undefined ? {} : { ouvidos: antes.ouvidos }) }
    return true
  },
  acalmarACena: (sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    const naCena = new Set(cena?.map.tokens.map((t) => t.id) ?? [])
    const alvos = [...get().fichas.values()].flatMap((f) => (f.guarda?.alvo !== undefined && naCena.has(f.guarda.alvo) ? [f.guarda.alvo] : []))
    get().mudarOsGuardas((fichas, agora) => todosEsquecem(fichas, agora, naCena), alvos)
    get().mudarOAlarme((a) => acalmar(a), sceneId)
  },
  comecarALuta: (ficha, dentro, sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    const cena = cenasDaVida().find((c) => c.sceneId === sceneId)
    const ela = cena?.map.tokens.find((t) => t.id === ficha)
    if (cena === undefined || ela === undefined || get().lutas.has(sceneId)) return
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    const daCena = vidaDaCenaCompleta(cena.map.vidaDaCena)
    const r = comecarLuta({ map: mapaDaGente(cena.map), figurantes: antes.gente.get(sceneId) ?? [], ponto: { x: ela.x, y: ela.y }, piso: pisoDe(ela), agora: agoraDosNpcs(), dentro, custos: daCena.som, secretaSegura: daCena.secretaSegura, sustoMs: ALARME.sustoDoAlarmeMs, sorte: Math.random })
    for (const id of r.figurantesQueFugiram) motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, id))
    const lutas = new Map(get().lutas)
    lutas.set(sceneId, r.luta)
    set({ lutas })
    if (r.figurantesQueFugiram.length === 0) return
    const gente = new Map(antes.gente)
    gente.set(sceneId, r.figurantes)
    if (relogio === null) set({ gente })
    else tiroPendente = { gente, fichas: antes.fichas, avisos: antes.avisos, ...(antes.ouvidos === undefined ? {} : { ouvidos: antes.ouvidos }) }
  },
  guardasDaLuta: (entram, sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    const luta = get().lutas.get(sceneId)
    if (luta === undefined) return
    const lutas = new Map(get().lutas)
    if (!entram) {
      lutas.set(sceneId, guardasNaoEntram(luta))
      set({ lutas })
      return
    }
    let depois = luta
    get().mudarOsGuardas((fichas, agora) => {
      const r = guardasEntram(fichas, luta, agora)
      depois = r.luta
      return r.fichas
    })
    lutas.set(sceneId, depois)
    set({ lutas })
  },
  terminarALuta: (sceneIdPedido) => {
    const sceneId = sceneIdPedido ?? cenaAbertaDaVida()
    if (!get().lutas.has(sceneId)) return
    get().mudarOsGuardas((fichas, agora) => terminarLuta(fichas, agora))
    const lutas = new Map(get().lutas)
    lutas.delete(sceneId)
    set({ lutas })
  },
  porNaHora: () => {
    const paradas = paradasDaVida()
    const fichas = new Map(get().fichas)
    let mudaram = 0
    for (const cena of cenasDaVida()) {
      const periodo = horaDaCena(cena.map, periodoDaSessao(useAdventureStore.getState()))
      const movimentos: MovimentoDaVida[] = []
      const comEventos = comOsEventosNasFichas(cena.map, eventosDaCena(useAdventureStore.getState().adventure?.populacao, cena.sceneId, cena.map, periodo), periodo)
      for (const token of comEventos.tokens) {
        const linha = linhaDeAgora(token, periodo)
        if (linha === null || paradas.has(token.id) || estaCongelada(token)) continue
        const lugar = lugarDaHora(cena.map, token, linha, Math.random)
        if (lugar === null) continue
        motorDosNpcs.agenda.cancelar(chaveDaVida(token.id))
        movimentos.push({ tokenId: token.id, x: Math.round(lugar.ponto.x), y: Math.round(lugar.ponto.y), ...(lugar.piso === undefined ? {} : { piso: lugar.piso }) })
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
    const viva = cena === undefined || area === undefined ? null : salaDaVida(cena.map, area.sala)
    if (cena === undefined || area === undefined || viva === null) return 0
    const antes = tiroPendente === null ? get() : { ...get(), ...tiroPendente }
    const figurantes = antes.gente.get(sceneId) ?? []
    const ouviram = new Set(figurantes.filter((f) => f.area === areaId).map((f) => f.id))
    if (ouviram.size === 0) return 0
    const xs = viva.sala.points.map((p) => p.x)
    const ys = viva.sala.points.map((p) => p.y)
    const origem = viva.rua?.meio ?? { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
    // Parte 6, fatia b: com zona, o liga e a volta do susto são os da zona.
    const mapa = mapaDaGente(cena.map)
    const volta = sustoDaArea(mapa.gente?.find((a) => a.id === areaId) ?? area).volta
    const depois = assustarGente({ map: mapa, figurantes, origem, ouviram, agora: agoraDosNpcs(), duracaoMs: volta * 1000, sorte: Math.random, aosPoucos: true })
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
    const saiu = lista.find((f) => f.id === id)
    if (saiu === undefined) return
    motorDosNpcs.agenda.cancelar(chaveDoFigurante(sceneId, id))
    regarAgenda()
    mudarAGente(sceneId, semEste(lista, saiu))
  },
  reset: () => {
    const { gente, fichas, cones, avisos, suspeitas, ouvidos, juizes, vistos, alarmes } = get()
    largarPedidos(gente, fichas)
    congeladasPelaVida.clear()
    ultimoVisto.clear()
    if (juizes.size > 0 || vistos.length > 0 || alarmes.size > 0 || get().lutas.size > 0) set({ juizes: new Map(), vistos: [], alarmes: new Map(), lutas: new Map() })
    if (get().furtividade.size > 0 || get().telasDaFurtividade.size > 0) set({ furtividade: new Map(), telasDaFurtividade: new Map() })
    ultimoTique = null
    ultimoPassoDaGente.clear()
    cenasConhecidas.clear()
    esquecerOCaminho(caminhoDosJogadores)
    tiroPendente = null
    if (get().assentos.size > 0) set({ assentos: new Map() })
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
      map: mapaDaGente(cena.map),
      figurantes: antes.gente.get(sceneId) ?? [],
      fichas: antes.fichas,
      origem,
      piso: opcoes.piso ?? 0,
      alcance: opcoes.alcance ?? ALCANCE_DO_TIRO,
      sustoMs: opcoes.sustoMs ?? ALARME.sustoDoTiroMs,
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
      map: mapaDaGente(cena.map),
      origem,
      piso: opcoes.piso ?? 0,
      alcance: opcoes.alcance,
      modo: opcoes.modo ?? daCena.ruido,
      secretaSegura: daCena.secretaSegura,
      deixado: opcoes.deixado === true,
      custos: daCena.som,
      fichas: antes.fichas,
      ouvidos: antes.ouvidos,
      figurantes: antes.gente.get(sceneId) ?? [],
      paradas: paradasDaVida(),
      pausado: usePausaDosNpcsStore.getState().pausadaDesde !== null,
      jogadoresQueOuviram: opcoes.jogadoresQueOuviram,
      sustoMs: ALARME.sustoDoTiroMs,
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

/** A gente sem quem virou ficha. Se morava numa casa, os que vinham depois dele descem um número, como no mapa (`semOMorador`). */
function semEste(lista: readonly Figurante[], saiu: Figurante): Figurante[] {
  const casa = saiu.morador
  return lista.flatMap((f) => {
    if (f.id === saiu.id) return []
    const { morador } = f
    return casa === undefined || morador === undefined || morador.casa !== casa.casa || morador.n < casa.n ? [f] : [{ ...f, morador: { ...morador, n: morador.n - 1 } }]
  })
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

/**
 * A Furtividade foi desligada nesta cena: a lanterna acesa, a pedra e os avisos das fichas dela acabam junto. Sem isto,
 * religar devolvia a lanterna acesa que ela não acendeu. Só a opção "Lanterna" desligada apaga as lanternas.
 */
function esquecerAFurtividade(map: MapData): void {
  const { furtividade, telasDaFurtividade, acenderLanterna } = useVidaStore.getState()
  const daqui = new Set(map.tokens.map((t) => t.id))
  if (furtividadeLigada(map)) {
    if (furtividadeDe(map.vidaDaCena?.furtividade).lanterna.ligada) return
    for (const [id, dela] of furtividade) if (dela.lanterna && daqui.has(id)) acenderLanterna(id, false)
    return
  }
  if (!telasDaFurtividade.has(cenaAbertaDaVida()) && ![...furtividade.keys()].some((id) => daqui.has(id))) return
  const telas = new Map(telasDaFurtividade)
  telas.delete(cenaAbertaDaVida())
  useVidaStore.setState({ furtividade: new Map([...furtividade].filter(([id]) => !daqui.has(id))), telasDaFurtividade: telas })
}

/** A tela da dona com a lanterna no estado novo, já: o botão dela responde no próximo envio, sem esperar o tique. */
function comALanterna(telas: VidaState['telasDaFurtividade'], tokenId: string, acesa: boolean): VidaState['telasDaFurtividade'] {
  const novas = new Map(telas)
  for (const [sceneId, daCena] of telas) {
    const tela = daCena.get(tokenId)
    if (tela?.la !== undefined) novas.set(sceneId, new Map(daCena).set(tokenId, { ...tela, la: acesa ? 1 : 0 }))
  }
  return novas
}

/** Dois mapas com as mesmas entradas, pela referência de cada valor. */
function mesmoMapa<V>(a: ReadonlyMap<string, V>, b: ReadonlyMap<string, V>): boolean {
  if (a.size !== b.size) return false
  for (const [k, v] of a) if (b.get(k) !== v) return false
  return true
}

/** A cena aberta como a vida a chama: o id dela na aventura, `''` no mapa solto. */
export function cenaAbertaDaVida(): string {
  const { adventure, activeSceneId } = useAdventureStore.getState()
  return adventure === null ? MAPA_SOLTO : (activeSceneId ?? MAPA_SOLTO)
}


/**
 * O MUNDO DA SALA COM A GENTE (R0.2a): cada cena servida leva os figurantes dela agora (`HostScene.gente`) e, desde
 * o R0.3, os cones das fichas com vida e os avisos no ar (`cones`, `avisos`); com o toque de recolher, que as lojas dela
 * estão fechadas (`lojasFechadas`). Quem recorta e sorteia o número de
 * cada um para cada jogadora é a sessão (`net/vidaNoHost.ts`). Sem nada disso, o mundo volta o mesmo objeto.
 */
export function mundoComAGenteDaVida(world: HostWorld): HostWorld {
  const { gente, cones, avisos, telasDaFurtividade } = useVidaStore.getState()
  const aventura = useAdventureStore.getState()
  const populacao = aventura.adventure?.populacao
  const horaDe = ({ map }: HostScene): Periodo => horaDaCena(map, periodoDaSessao(aventura))
  // B8: o toque de recolher fecha as lojas também na cena sem ninguém à vista.
  const haToque = [world.open, ...world.background].some((scene) => horaDoToque(horaDe(scene))) && populacao?.cidades.some((c) => eventoLigado(c, 'recolher') !== null) === true
  if (gente.size === 0 && cones.size === 0 && avisos.size === 0 && telasDaFurtividade.size === 0 && !haToque) return world
  const comGente = (scene: HostScene): HostScene => {
    const periodo = horaDe(scene)
    const zonas = zonasDaCampanha(populacao, periodo)
    const chave = scene.sceneId ?? MAPA_SOLTO
    const lista = gente.get(chave)
    const daCena = cones.get(chave)
    const aviso = avisos.get(chave)
    // Desligada com o relógio parado (pausa, cena sem NPC), a tela de antes não segue: quem manda é o mapa de agora.
    const furtiva = furtividadeLigada(scene.map) ? telasDaFurtividade.get(chave) : undefined
    const fechadas = haToque && (scene.map.moradia?.lojas ?? []).length > 0 && eventosDaCena(populacao, chave, scene.map, periodo)?.todosEmCasa === true
    if ((lista === undefined || lista.length === 0) && daCena === undefined && aviso === undefined && furtiva === undefined && !fechadas) return scene
    const comVida: HostScene = { ...scene }
    if (lista !== undefined && lista.length > 0) {
      comVida.gente = lista
      // Cidade viva, B4: as zonas só servem à conta da roupa no recorte (`net/vidaNoHost.ts`); nunca vão como estão.
      if (zonas.size > 0) comVida.zonasDaGente = zonas
    }
    if (daCena !== undefined) comVida.cones = daCena
    if (aviso !== undefined) comVida.avisos = aviso
    if (furtiva !== undefined) comVida.furtiva = furtiva
    if (fechadas) comVida.lojasFechadas = true
    return comVida
  }
  return { ...world, open: comGente(world.open), background: world.background.map(comGente) }
}

// Toda abertura (outro mapa, ou a mesma aventura de novo) começa sem figurantes nem
// passeios: são da sessão que saiu. A troca de cena não passa por aqui.
const pararAoAbrir = subscribeToOpenings(() => useVidaStore.getState().reset())

// Vida que aparece ou some (ficha, área de gente, casa com moradores, a Furtividade da cena, cena que carrega): o relógio liga ou desliga.
const seguirOMapa = useMapStore.subscribe((estado, antes) => {
  if (estado.map.vidaDaCena !== antes.map.vidaDaCena) esquecerAFurtividade(estado.map)
  levarAGenteDoLugar(antes.map, estado.map)
  if (estado.map.gente !== antes.map.gente) {
    passarARuaCerta(antes.map, estado.map)
    // A gente que o mestre pinta com a cena já aberta não brota na frente de quem olha. A cena que entra no editor chega sem passo nenhum
    // no Ctrl+Z: é assim que abrir de novo o mesmo mapa não conta como pintar.
    if (estado.map.id === antes.map.id && estado.past.length > 0) cenasConhecidas.add(cenaAbertaDaVida())
  }
  if (estado.map.tokens !== antes.map.tokens || estado.map.gente !== antes.map.gente || estado.map.moradia !== antes.map.moradia || estado.map.vidaDaCena !== antes.map.vidaDaCena) {
    acertarRelogio()
    largarOQueSaiuDoMapa()
  }
})
const seguirAsCenas = useAdventureStore.subscribe((estado, antes) => {
  if (estado.cache === antes.cache && estado.activeSceneId === antes.activeSceneId) return
  acertarRelogio()
  // No meio da troca de cena o mapa na mesa ainda é o da outra: largar aqui levaria a gente e os cones da cena que abre.
  // O mapa dela entra logo depois, e o `seguirOMapa` acima confere com o mapa certo.
  if (estado.activeSceneId === antes.activeSceneId) largarOQueSaiuDoMapa()
})

// PAUSA GERAL: o mesmo acordo da rotina e da patrulha.
const seguirAPausa = assinarPausa(
  () => {
    acertarRelogio()
    useVidaStore.setState((s) => ({ telasDaFurtividade: semOsAneis(s.telasDaFurtividade) }))
  },
  (pausadoMs) => {
    const s = useVidaStore.getState()
    if (s.gente.size > 0 || s.fichas.size > 0 || s.alarmes.size > 0 || s.lutas.size > 0) useVidaStore.setState(adiarAVida(s, pausadoMs))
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
