import type { MapData, Periodo, Token } from '../../types/map'
import type { LinhaDoDia } from '../../types/mapa/diaDaFicha'
import { JEITOS } from '../../regras/vida/jeitos'
import { type Andarilho, novoAndarilho, type TiqueDoAndarilho } from '../caminhamento/andarilho'
import { raioDaFicha } from '../caminhamento/daFicha'
import { folgaDaParede } from '../caminhamento/malha'
import { type MotorDosNpcs, type PortaDoNpc, TiqueDosNpcs } from '../caminhamento/tiqueDosNpcs'
import { comFichaNoPiso, pisoDe } from '../pisos'
import { levandoOQueEDelas } from '../veiculo/levarJunto'
import { passengerIdsOf } from '../vehicle'
import type { Assento } from '../../regras/vida/assentos'
import { estaCongelada } from '../../regras/congelado'
import { chaveDaLinha, ESPERA_NA_RONDA_MS, FORA_DO_LUGAR_CASAS, linhaDeAgora, lugarFixo, pontoDaRondaMaisPerto, pontoDoPasseio } from './dia'
import { escadaPara, pisoDaLinha } from './escadas'
import type { FalaDaFicha } from './falaDoGuarda'
import { type AjusteDoGuarda, GUARDA, type GuardaAtivo, guardaAndaSozinho, olharEmVolta, passoDoGuardaAtivo, semVolta } from './guarda'
import { longeDosMoveis } from '../../regras/populacao/rua/paredesDaRua'
import { salaDaVida, salaOnde, sortearPontoNaSala } from './sala'
import { ESPERA_NO_PONTO_MIN_MS, ESPERA_NO_PONTO_SORTEIO_MS, MAIOR_PASSO_DA_VIDA_MS, PASSO_DA_VIDA_MS, type Ponto, type Sorte, VELOCIDADE_DA_FICHA_COM_VIDA } from './tipos'

/**
 * A FICHA COM VIDA (R0.1): no motor mínimo ela passeia na sala dela como o figurante —
 * sorteia um ponto livre, anda até lá pelo motor dos NPCs (`TiqueDosNpcs`, o mesmo da
 * rotina e da patrulha: contorna fichas, abre a porta destrancada e a fecha atrás),
 * espera e sorteia outro. Os jeitos e o dia (R2) trocam o "para onde"; o andar fica.
 *
 * O estado de cada uma (a sala, o alvo, o trecho, a espera) é da sessão: mora no
 * `vidaStore`, nunca na ficha nem no arquivo. Puro: sai a lista de movimentos e de
 * portas para quem aplica (uma mudança do mapa por cena).
 */
export interface FichaComVida {
  /** A sala onde ela passeia, achada uma vez; `null` = fora de toda Sala (fica parada). */
  sala: string | null
  alvo: Ponto | null
  andarilho?: Andarilho
  esperaAte: number
  /** Para onde ela olha (radianos, 0 = leste), pelo último passo: o cone do R0.3 sai daqui. */
  ang?: number
  /** R2.3: a linha do dia que ela segue (`chaveDaLinha`); outra linha = largar o que fazia. */
  linha?: string
  /** R2.3: o ponto da ronda para onde ela vai. */
  iRonda?: number
  /** R2.3: já chegou ao lugar fixo (ponto, móvel) e fica lá. */
  noLugar?: boolean
  /**
   * R3.1: ouviu um barulho claro e vai ver (`lib/vida/barulho.ts`). Enquanto há ponto, ele manda mais que o dia: ela vai
   * até lá a 2,5 casas/s, olha em volta e volta ao que a hora pede.
   */
  vaiVer?: Ponto
  /** R4.1: o guarda fora da rotina (estranhou, vai ver, flagrou, corre, procura, alcançou, prendeu, volta). `guarda.ts`. */
  guarda?: GuardaAtivo
  /** R4.1: as fichas de jogador que ele não estranha até tal instante (ms): a folga de quem foi solto ou deixado passar. */
  ignora?: Readonly<Record<string, number>>
  /** R4.2, "Parar o Tomé": parado pelo mestre desde tal instante; segue de onde está com "Fazer o Tomé andar". */
  parado?: { readonly desde: number }
  /** O guarda que fala em balão: a hora em que ele está, até quando a frase fica e o que ele já disse. `falaDoGuarda.ts`. */
  fala?: FalaDaFicha
  /** R4.3: os alarmes que ele achou de corda cortada (ids de objeto): não corre mais a eles. Da sessão. */
  sabeCorda?: readonly string[]
  /**
   * R5: parado no ponto da ronda ou no lugar do "fica", o olhar balança em volta de `base` (`olharEmVolta` de
   * `guarda.ts`, o do protótipo). Vale só enquanto a espera é esta (`ate`): outra espera (estranhou, barulho) não balança.
   */
  olhaEmVolta?: { readonly ate: number; readonly base: number }
  /**
   * Cidade viva, C5: o assento da mesa do dia dela (`chave` de `regras/vida/assentos.ts`), escolhido ao sair para lá.
   * Ela anda até a `chegada`, senta no `ponto` olhando para `olha` e o segura enquanto a linha é a mesma. Da sessão.
   */
  assento?: AssentoDaFicha
  /** População: a escada por onde ela vai trocar de andar (`escadas.ts`). Da sessão. */
  escada?: string
  /** Desviando da mesa e do balcão não há como chegar a este alvo: neste trecho ela passa por cima deles. Da sessão. */
  porCima?: true
}

/** Cidade viva, C5: o lugar da ficha com vida na mesa (o pedaço do `Assento` que ela usa). */
export interface AssentoDaFicha {
  readonly chave: string
  readonly ponto: Ponto
  readonly chegada: Ponto
  readonly olha: number
}

export type FichasComVida = ReadonlyMap<string, FichaComVida>

/** Uma ficha com vida no lugar novo. */
export interface MovimentoDaVida {
  tokenId: string
  x: number
  y: number
  /** O piso em que ela fica, quando subiu ou desceu uma escada. Ausente: o mesmo. */
  piso?: number
}

export interface EntradaDasFichas {
  sceneId: string
  map: MapData
  fichas: FichasComVida
  agora: number
  dtMs: number
  sorte: Sorte
  motor: MotorDosNpcs
  /** Fichas que não andam agora (um jogador segura, o mestre arrasta). */
  paradas: ReadonlySet<string>
  /** R2.3: a hora da sessão (`periodoDaSessao`). Ausente: o Dia. */
  periodo?: Periodo
  /** R4.3, A CAÇADA: quem tem jeito e não é guarda se recolhe (segue a linha da Noite). Ausente: ninguém se recolhe. */
  recolhe?: boolean
  /** R5: os números do olhar que balança (`GUARDA.olharEmVolta*`). Ausente: os de fábrica. */
  ajuste?: AjusteDoGuarda
  /**
   * Cidade viva, C5: os assentos de uma sala para um corpo (`assentosDaCena`). Presente, o dia que aponta para uma mesa
   * (ou um assento) leva ao assento livre dela; ausente, ela fica em pé ao lado, como antes.
   */
  assentos?: (salaId: string, corpoCasas: number) => readonly Assento[]
}

export interface TiqueDasFichas {
  movimentos: MovimentoDaVida[]
  portas: PortaDoNpc[]
  fichas: Map<string, FichaComVida>
}

const ESPERA_SEM_SALA_MS = 3000
const ESPERA_DEPOIS_DE_DESISTIR_MS = 2000

/** O nome do pedido de caminho da ficha com vida na agenda do motor (a rotina e a patrulha usam outros). */
export function chaveDaVida(tokenId: string): string {
  return `vida:${tokenId}`
}

/** As fichas com vida desta cena andam um tique. Ficha sem vida não é olhada. */
export function passoDasFichasComVida(e: EntradaDasFichas): TiqueDasFichas {
  const movimentos: MovimentoDaVida[] = []
  const fichas = new Map<string, FichaComVida>()
  const mundo = new TiqueDosNpcs(e.motor, e.agora)
  const passo = (e.map.grid * VELOCIDADE_DA_FICHA_COM_VIDA * Math.min(Math.max(e.dtMs, PASSO_DA_VIDA_MS), MAIOR_PASSO_DA_VIDA_MS)) / 1000
  // C5: os assentos que outra ficha já segura (as de antes; quem escolhe neste tique entra ao escolher).
  const tomados = new Set<string>()
  for (const f of e.fichas.values()) if (f.assento !== undefined) tomados.add(f.assento.chave)
  // VEÍCULO: quem vai a bordo fica no lugar dele; andando por conta própria, desceria (o piloto NPC largaria o leme).
  const aBordo = new Set(e.map.tokens.flatMap((t) => (t.veiculo === undefined ? [] : passengerIdsOf(e.map, t.id))))
  for (const token of e.map.tokens) {
    if (token.vida === undefined) continue
    const antes = e.fichas.get(token.id)
    const linha = linhaDeAgora(token, e.recolhe === true && token.vida.jeito !== undefined && token.vida.jeito !== 'guarda' ? 'noite' : (e.periodo ?? PERIODO_DO_R0))
    const estado = levantaSeSaiu(comALinha(antes ?? { sala: token.vida.sala ?? salaOnde(e.map, token, pisoDe(token)), alvo: null, esperaAte: 0 }, token, linha))
    fichas.set(token.id, estado)
    if (e.paradas.has(token.id) || aBordo.has(token.id) || estaCongelada(token) || estado.parado !== undefined) continue
    if (e.agora < estado.esperaAte) {
      // R5: parado no ponto, ele olha em volta (o cone gira de um lado para o outro), como no protótipo.
      const olha = estado.olhaEmVolta
      if (olha !== undefined && olha.ate === estado.esperaAte) fichas.set(token.id, { ...estado, ang: olharEmVolta(olha.base, token.id, e.agora, e.ajuste ?? GUARDA) })
      continue
    }
    // R4.1: o guarda que corre, procura ou fica com a ficha anda pela cabeça dele (`guarda.ts`), com o mesmo motor.
    if (guardaAndaSozinho(estado)) {
      const guarda = passoDoGuardaAtivo({ map: e.map, sceneId: e.sceneId, agora: e.agora, dtMs: e.dtMs, chave: chaveDaVida(token.id) }, mundo, token, estado)
      fichas.set(token.id, guarda.estado)
      if (guarda.movimento !== null) movimentos.push(guarda.movimento)
      continue
    }
    // R3.1: o que ouviu manda mais que o dia dela.
    if (estado.vaiVer !== undefined) {
      const ver = passoDeIrVer(e, mundo, token, estado, estado.vaiVer)
      fichas.set(token.id, ver.estado)
      if (ver.movimento !== null) movimentos.push(ver.movimento)
      continue
    }
    // R2.3: a ficha com dia vai aonde a hora manda; a sem dia (R0) passeia na sala dela, como antes.
    if (linha !== null) {
      const dia = passoDoDia(e, mundo, token, linha, comAssento(e, token, linha, estado, tomados))
      fichas.set(token.id, dia.estado)
      if (dia.movimento !== null) movimentos.push(dia.movimento)
      continue
    }
    const sala = estado.sala === null ? null : salaDaVida(e.map, estado.sala)
    if (sala === null) {
      fichas.set(token.id, { ...estado, esperaAte: e.agora + ESPERA_SEM_SALA_MS })
      continue
    }
    const folga = folgaDaParede(raioDaFicha(token, e.map.grid), e.map.grid)
    const alvo = estado.alvo ?? sortearPontoNaSala(sala, folga, e.sorte, longeDosMoveis(e.map, sala.piso, folga)) ?? sortearPontoNaSala(sala, folga, e.sorte)
    if (alvo === null) {
      fichas.set(token.id, { ...estado, esperaAte: e.agora + ESPERA_SEM_SALA_MS })
      continue
    }
    const foi = andarDesviando(e, mundo, token, estado, alvo, passo)
    if (foi === null) continue
    const { tique } = foi
    const andou = tique.para.x !== token.x || tique.para.y !== token.y
    if (andou) movimentos.push({ tokenId: token.id, x: tique.para.x, y: tique.para.y })
    const ang = andou ? Math.atan2(tique.para.y - token.y, tique.para.x - token.x) : estado.ang
    if (tique.situacao === 'chegou' || tique.situacao === 'desistiu') {
      const espera = tique.situacao === 'chegou' ? (ESPERA_NO_PONTO_MIN_MS + e.sorte() * ESPERA_NO_PONTO_SORTEIO_MS) : ESPERA_DEPOIS_DE_DESISTIR_MS
      // O trecho acabado fica: o próximo herda dele as portas que ela deixou abertas atrás de si.
      fichas.set(token.id, semVolta({ ...doGuarda(estado), sala: estado.sala, alvo: null, andarilho: tique.andarilho, esperaAte: e.agora + espera, ang }))
      continue
    }
    fichas.set(token.id, { ...doGuarda(estado), sala: estado.sala, alvo, andarilho: tique.andarilho, esperaAte: estado.esperaAte, ang, ...foi.porCima })
  }
  return { movimentos, portas: mundo.portas, fichas }
}

/** O mapa com as fichas com vida nos lugares novos, cada uma com o que leva (`lib/veiculo/levarJunto.ts`); nada a mudar: o MESMO mapa (serve de `transform`). */
export function comFichasMovidas(map: MapData, movimentos: readonly MovimentoDaVida[]): MapData {
  if (movimentos.length === 0) return map
  const porFicha = new Map(movimentos.map((m): [string, MovimentoDaVida] => [m.tokenId, m]))
  let mudou = false
  const tokens = map.tokens.map((token) => {
    const m = porFicha.get(token.id)
    if (m === undefined || (token.x === m.x && token.y === m.y)) return token
    mudou = true
    return { ...token, x: m.x, y: m.y }
  })
  const andaram = mudou ? levandoOQueEDelas(map, { ...map, tokens }) : map
  return movimentos.reduce((m, { tokenId, piso }) => (piso === undefined ? m : comFichaNoPiso(m, tokenId, piso)), andaram)
}

/**
 * Um tique de quem anda no dia dela: desvia da mesa, do balcão e da banca, como a gente de fundo. Sem caminho com eles (o balcão de parede a
 * parede, a cama cercada), pede outro na hora e passa por cima até o fim deste trecho. `porCima` já vem pronto para o estado dela: some quando
 * o trecho acaba. A perseguição do guarda não passa por aqui: correndo, ele salta a mesa.
 */
function andarDesviando(e: EntradaDasFichas, mundo: TiqueDosNpcs, token: Token, estado: FichaComVida, alvo: Ponto, passo: number): { readonly tique: TiqueDoAndarilho; readonly porCima: Pick<FichaComVida, 'porCima'> } | null {
  const andar = (anterior: Andarilho | undefined, contorna: boolean): TiqueDoAndarilho | null => mundo.andar(chaveDaVida(token.id), e.sceneId, e.map, token.id, alvo, anterior, passo, contorna)
  const desviando = estado.porCima !== true
  const tique = andar(estado.andarilho, desviando)
  if (tique === null) return null
  const { andarilho } = tique
  if (!desviando || (tique.situacao !== 'desistiu' && andarilho.ultimaFalha?.motivo !== 'sem-caminho')) return { tique, porCima: desviando || acabou(tique) ? {} : { porCima: true } }
  // O trecho novo fecha as portas que o outro deixou abertas.
  const porCima = andar(novoAndarilho(alvo, tique.para, [...new Set([...andarilho.fechar, ...andarilho.abertas])]), false)
  return porCima === null ? null : { tique: porCima, porCima: acabou(porCima) ? {} : { porCima: true } }
}

const acabou = ({ situacao }: TiqueDoAndarilho): boolean => situacao === 'chegou' || situacao === 'desistiu'

/** O estado sem a licença de passar por cima dos móveis: quem chama põe a do trecho de agora. */
function semPorCima(estado: FichaComVida): FichaComVida {
  const { porCima: _doTrecho, ...resto } = estado
  return resto
}

/** R3.1: quem vai ver um barulho anda a isto, em casas por segundo (o `guarda.vaiver` do protótipo). */
export const VELOCIDADE_DE_IR_VER = 2.5
/** Chegou ao barulho: olha em volta isto (ms) antes de voltar ao dia. */
export const OLHANDO_EM_VOLTA_MS = 2500

/** Um tique de quem vai ver um barulho: anda até o ponto; chegou (ou desistiu), olha em volta e larga o ponto. */
function passoDeIrVer(e: EntradaDasFichas, mundo: TiqueDosNpcs, token: Token, estado: FichaComVida, ponto: Ponto): { estado: FichaComVida; movimento: MovimentoDaVida | null } {
  const passo = (e.map.grid * VELOCIDADE_DE_IR_VER * Math.min(Math.max(e.dtMs, PASSO_DA_VIDA_MS), MAIOR_PASSO_DA_VIDA_MS)) / 1000
  const foi = andarDesviando(e, mundo, token, estado, ponto, passo)
  if (foi === null) return { estado, movimento: null }
  const { tique } = foi
  const andou = tique.para.x !== token.x || tique.para.y !== token.y
  const movimento = andou ? { tokenId: token.id, x: tique.para.x, y: tique.para.y } : null
  const ang = andou ? Math.atan2(tique.para.y - token.y, tique.para.x - token.x) : estado.ang
  if (!acabou(tique)) return { estado: { ...semPorCima(estado), andarilho: tique.andarilho, ang, ...foi.porCima }, movimento }
  const { vaiVer: _visto, ...semPonto } = semPorCima(estado)
  return { estado: { ...semPonto, alvo: null, andarilho: tique.andarilho, ang, noLugar: false, esperaAte: e.agora + OLHANDO_EM_VOLTA_MS }, movimento }
}

/** A hora das fichas do R0 quando quem chama não diz (o teste do R0, o relógio sem aventura): o Dia. */
const PERIODO_DO_R0: Periodo = 'dia'
/** Quem já está no lugar fixo (ponto, móvel) confere de novo a cada isto se segue lá. */
const ESPERA_NO_LUGAR_MS = 2000

/** O que a ficha carrega de guarda (R4.1) e que a troca de linha ou de ponto não apaga. */
function doGuarda(estado: FichaComVida): Pick<FichaComVida, 'guarda' | 'ignora' | 'parado' | 'sabeCorda' | 'fala'> {
  return { ...(estado.guarda === undefined ? {} : { guarda: estado.guarda }), ...(estado.ignora === undefined ? {} : { ignora: estado.ignora }), ...(estado.parado === undefined ? {} : { parado: estado.parado }), ...(estado.sabeCorda === undefined ? {} : { sabeCorda: estado.sabeCorda }), ...(estado.fala === undefined ? {} : { fala: estado.fala }) }
}

/** O estado com a linha da hora: a linha mudou (a hora trocou, ou o mestre deu outro jeito), larga o que fazia. */
function comALinha(estado: FichaComVida, token: Token, linha: LinhaDoDia | null): FichaComVida {
  if (linha === null) return estado
  const chave = chaveDaLinha(linha)
  if (estado.linha === chave) return estado
  const { onde } = linha
  // Sem `ang` novo: ela segue olhando para onde olhava até o primeiro passo. Quem ia ver um barulho segue indo (R3.1).
  return { ...doGuarda(estado), sala: estado.sala, alvo: null, andarilho: estado.andarilho, esperaAte: 0, ang: estado.ang, linha: chave, ...(estado.vaiVer === undefined ? {} : { vaiVer: estado.vaiVer }), ...(onde.t === 'ronda' ? { iRonda: pontoDaRondaMaisPerto(onde.pontos, token) } : {}) }
}

/** C5: quem sai da linha do dia (o guarda que corre, quem vai ver um barulho) larga o assento. */
function levantaSeSaiu(estado: FichaComVida): FichaComVida {
  if (estado.assento === undefined || (!guardaAndaSozinho(estado) && estado.vaiVer === undefined)) return estado
  const { assento, ...emPe } = estado
  return { ...emPe, noLugar: false }
}

/**
 * C5: o dia que aponta para uma mesa (ou um assento) leva ao assento livre dela, o mais perto da ficha, para o corpo
 * dela (a folga do motor). A ficha tem a prioridade: o figurante sentado ali levanta no passo da gente. Sem lugar livre, fica em pé ao lado,
 * como antes, e tenta de novo a cada espera.
 */
function comAssento(e: EntradaDasFichas, token: Token, linha: LinhaDoDia, estado: FichaComVida, tomados: Set<string>): FichaComVida {
  const { onde } = linha
  if (e.assentos === undefined || onde.t !== 'movel' || estado.assento !== undefined || e.agora < estado.esperaAte) return estado
  const sala = salaOnde(e.map, { x: onde.x, y: onde.y }, pisoDe(token))
  if (sala === null) return estado
  let melhor: Assento | null = null
  let perto = Number.POSITIVE_INFINITY
  // O corpo dela é a folga que o motor guarda da parede (`folgaDaParede`): 0,4 casa na ficha de uma casa.
  for (const a of e.assentos(sala, folgaDaParede(raioDaFicha(token, e.map.grid), e.map.grid) / e.map.grid)) {
    if ((a.mesa !== onde.id && a.objeto !== onde.id) || tomados.has(a.chave)) continue
    const d = Math.hypot(a.chegada.x - token.x, a.chegada.y - token.y)
    if (d < perto) {
      melhor = a
      perto = d
    }
  }
  if (melhor === null) return estado
  tomados.add(melhor.chave)
  return { ...estado, alvo: null, noLugar: false, assento: { chave: melhor.chave, ponto: melhor.ponto, chegada: melhor.chegada, olha: melhor.olha } }
}

/** Um passo do dia rumo a `alvo`, na velocidade do jeito dela; `null` = ela não está no mapa. */
function andarNoDia(e: EntradaDasFichas, mundo: TiqueDosNpcs, token: Token, estado: FichaComVida, alvo: Ponto) {
  const velocidade = token.vida?.jeito === undefined ? VELOCIDADE_DA_FICHA_COM_VIDA : JEITOS[token.vida.jeito].velocidade
  const passo = (e.map.grid * velocidade * Math.min(Math.max(e.dtMs, PASSO_DA_VIDA_MS), MAIOR_PASSO_DA_VIDA_MS)) / 1000
  const foi = andarDesviando(e, mundo, token, estado, alvo, passo)
  if (foi === null) return null
  const { situacao, andarilho, para } = foi.tique
  const andou = para.x !== token.x || para.y !== token.y
  const movimento: MovimentoDaVida | null = andou ? { tokenId: token.id, x: para.x, y: para.y } : null
  const ang = andou ? Math.atan2(para.y - token.y, para.x - token.x) : estado.ang
  const base: FichaComVida = { ...semPorCima(estado), alvo, andarilho, ang, noLugar: false, ...foi.porCima }
  return { situacao, movimento, base }
}

/**
 * O lugar da linha é em outro andar: ela vai até a escada e, nela, troca de piso no mesmo ponto, como o morador. `null` = está no andar dele.
 * Sem escada que leve lá ela fica onde está: o mesmo x e y do andar errado não é o lugar dela. Quem passeia vai em qualquer andar.
 */
function passoAteAEscada(e: EntradaDasFichas, mundo: TiqueDosNpcs, token: Token, linha: LinhaDoDia, estado: FichaComVida): { estado: FichaComVida; movimento: MovimentoDaVida | null } | null {
  const piso = pisoDe(token)
  const la = pisoDaLinha(e.map, linha.onde)
  if (la === null || la === piso) return null
  const escada = escadaPara(e.map, piso, la, token, estado.escada)
  if (escada === null) return linha.onde.t === 'sala' ? null : { estado: { ...estado, noLugar: false, esperaAte: e.agora + ESPERA_SEM_SALA_MS }, movimento: null }
  const andou = andarNoDia(e, mundo, token, estado, escada.ponto)
  if (andou === null) return { estado, movimento: null }
  const { situacao, movimento, base } = andou
  if (situacao !== 'chegou' && situacao !== 'desistiu') return { estado: { ...base, escada: escada.id }, movimento }
  const { escada: _usada, ...semEscada } = base
  if (situacao === 'desistiu') return { estado: { ...semEscada, alvo: null, esperaAte: e.agora + ESPERA_DEPOIS_DE_DESISTIR_MS }, movimento }
  // O caminho deste andar acaba aqui, com a porta que ela abriu fechada atrás dela: o do outro começa do zero.
  mundo.sair(chaveDaVida(token.id), e.sceneId, e.map, token.id, base.andarilho)
  return { estado: { ...semEscada, alvo: null, andarilho: undefined }, movimento: { ...(movimento ?? { tokenId: token.id, x: token.x, y: token.y }), piso: escada.piso } }
}

/** Um tique da ficha com dia: o alvo da linha, o passo pelo motor dos NPCs e o que fazer ao chegar. */
function passoDoDia(e: EntradaDasFichas, mundo: TiqueDosNpcs, token: Token, linha: LinhaDoDia, estado: FichaComVida): { estado: FichaComVida; movimento: MovimentoDaVida | null } {
  const daEscada = passoAteAEscada(e, mundo, token, linha, estado)
  if (daEscada !== null) return daEscada
  const { onde } = linha
  // C5: sentada, o lugar fixo é o assento; a caminho, o alvo é a chegada dele.
  const fixo = estado.assento?.ponto ?? lugarFixo(onde)
  if (fixo !== null && estado.noLugar === true && Math.hypot(token.x - fixo.x, token.y - fixo.y) <= FORA_DO_LUGAR_CASAS * e.map.grid) {
    const esperaAte = e.agora + ESPERA_NO_LUGAR_MS
    return { estado: { ...estado, esperaAte, ...olhandoEmVolta(linha.faz, esperaAte, estado.olhaEmVolta?.base ?? estado.ang) }, movimento: null }
  }
  const iRonda = estado.iRonda ?? 0
  const alvo = estado.assento?.chegada ?? fixo ?? (onde.t === 'ronda' ? (onde.pontos[iRonda % onde.pontos.length] ?? null) : (estado.alvo ?? (onde.t === 'sala' || onde.t === 'perto' ? pontoDoPasseio(e.map, token, onde, e.sorte) : null)))
  if (alvo === null) return { estado: { ...estado, esperaAte: e.agora + ESPERA_SEM_SALA_MS }, movimento: null }
  const passo = andarNoDia(e, mundo, token, estado, alvo)
  if (passo === null) return { estado, movimento: null }
  const { situacao, movimento, base } = passo
  if (situacao !== 'chegou' && situacao !== 'desistiu') return { estado: base, movimento }
  const chegou = situacao === 'chegou'
  if (chegou && estado.assento !== undefined) {
    // C5: da chegada ela passa ao lugar (o figurante desliza 0,3 s; a ficha cai inteira, como em todo passo) e olha a mesa.
    const { ponto, olha } = estado.assento
    return { estado: { ...semVolta(base), alvo: null, noLugar: true, ang: olha, esperaAte: e.agora + ESPERA_NO_LUGAR_MS }, movimento: { tokenId: token.id, x: ponto.x, y: ponto.y } }
  }
  // R4.1: quem voltava de uma perseguição chegou à rotina.
  if (chegou) return passoDoDiaAcabado(e, semVolta(base), fixo, linha, iRonda, chegou, movimento)
  return passoDoDiaAcabado(e, base, fixo, linha, iRonda, chegou, movimento)
}

/** R5: chegou ao ponto da ronda ou ao lugar do "fica": nesta espera o olhar balança em volta de onde ele olha (o protótipo). */
function olhandoEmVolta(faz: LinhaDoDia['faz'], ate: number, base: number | undefined): Pick<FichaComVida, 'olhaEmVolta'> {
  return (faz === 'ronda' || faz === 'fica') && base !== undefined ? { olhaEmVolta: { ate, base } } : {}
}

/** O trecho do dia acabou (chegou ou desistiu): o que fazer agora. */
function passoDoDiaAcabado(e: EntradaDasFichas, base: FichaComVida, fixo: Ponto | null, linha: LinhaDoDia, iRonda: number, chegou: boolean, movimento: MovimentoDaVida | null): { estado: FichaComVida; movimento: MovimentoDaVida | null } {
  const { onde } = linha
  if (fixo !== null) {
    const esperaAte = e.agora + (chegou ? ESPERA_NO_LUGAR_MS : ESPERA_DEPOIS_DE_DESISTIR_MS)
    return { estado: { ...base, alvo: null, noLugar: chegou, esperaAte, ...(chegou ? olhandoEmVolta(linha.faz, esperaAte, base.ang) : {}) }, movimento }
  }
  if (onde.t === 'ronda') {
    // O ponto pode ter a espera e o olhar dele (o `esp` e o `olha` do protótipo); sem eles, o de sempre.
    const ponto = onde.pontos[iRonda % onde.pontos.length]
    const espera = ponto?.espera === undefined ? ESPERA_NA_RONDA_MS : ponto.espera * 1000
    const esperaAte = e.agora + (chegou ? espera : ESPERA_DEPOIS_DE_DESISTIR_MS)
    const olha = ponto?.olha ?? base.ang
    return { estado: { ...base, alvo: null, iRonda: (iRonda + 1) % onde.pontos.length, esperaAte, ...(chegou ? { ang: olha, ...olhandoEmVolta(linha.faz, esperaAte, olha) } : {}) }, movimento }
  }
  const espera = chegou ? ESPERA_NO_PONTO_MIN_MS + e.sorte() * ESPERA_NO_PONTO_SORTEIO_MS : ESPERA_DEPOIS_DE_DESISTIR_MS
  return { estado: { ...base, alvo: null, esperaAte: e.agora + espera }, movimento }
}
