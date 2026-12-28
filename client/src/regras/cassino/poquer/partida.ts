/**
 * Pôquer Texas Hold'em em torneio, de 2 a 9 lugares: todos começam com a mesma pilha, as cegas sobem e quem fica com
 * todas as fichas vence. Aposta sem limite, tudo ou nada com potes laterais, e valem só pontos da mesa.
 *
 * Segredo é a mão de cada um, o monte e as cartas queimadas: nada disso sai daqui a não ser por `visaoDoLugar`
 * (`visao.ts`), nem como quantidade. No tudo ou nada a carta seguinte só entra na mesa na hora de virar, pelo relógio.
 *
 * Todo lance leva `jogada`, o número da decisão: o clique que se atrasou não vale para a decisão seguinte.
 */

import { embaralharCartas, sortearLugar, sorteioDaSemente, type Carta } from '../../../lib/jogosDeMesa/cartas.ts'
import { conferirLugares, lerOpcoes, lugarValido, type JogoDeMesa, type OpcoesDaPartida, type RespostaDoLance } from '../../../lib/jogosDeMesa/contrato.ts'
import { baralhoFrances } from '../../../lib/jogosDeMesa/frances.ts'
import { cegasDaMao, OPCOES_DO_POQUER, pilhaInicial, tempoDePensar } from './cegas.ts'
import {
  atalhosDoAumento,
  CARTAS_NA_MESA,
  lugaresOnde,
  LUGARES_DO_POQUER,
  naPartida,
  poteDaMao,
  segue,
  seguemNaMao,
  type EstadoPoquer,
  type EventoPoquer,
  type JogadorPoquer,
  type LancePoquer,
  type PotePago,
} from './estado.ts'
import { forcaDaMao } from './maos.ts'
import { dividirOPote, potesDe } from './potes.ts'
import { roboDoPoquer } from './robo.ts'
import { visaoDoLugar, type VisaoPoquer } from './visao.ts'

const CARTAS_NA_MAO = 2
/** Uma cega por degrau até aqui; depois o passo cresce, e a pilha inteira cabe em 60 lances (o teto do fio é 512). */
const DEGRAUS_DE_UMA_CEGA = 20
const DEGRAUS_LARGOS = 34
const EVENTOS_MAX = 30
/** O tempo de ler cada rua no tudo ou nada; a última carta demora mais. */
const ANTES_DE_VIRAR_MS = 1400
const ANTES_DO_RIVER_MS = 2600
const DEPOIS_DO_RIVER_MS = 1300
/** O fim da mão: com cartas abertas há mais o que ler. */
const FIM_COM_CARTAS_MS = 6000
const FIM_SEM_DISPUTA_MS = 4000

const copia = (e: EstadoPoquer): EstadoPoquer => ({
  ...e,
  jogadores: e.jogadores.map((j) => ({ ...j, historico: { ...j.historico }, nestaMao: { ...j.nestaMao } })),
  monte: [...e.monte],
  queimadas: [...e.queimadas],
  mesa: [...e.mesa],
})

function anotar(e: EstadoPoquer, evento: Omit<EventoPoquer, 'n'>): void {
  e.contagem += 1
  e.eventos = [...e.eventos, { n: e.contagem, ...evento }].slice(-EVENTOS_MAX)
}

/** O primeiro depois de `de`, no sentido da mesa, que serve; dá a volta inteira e pode ser ele mesmo. */
function proximoOnde(e: EstadoPoquer, de: number, serve: (lugar: number) => boolean): number | null {
  for (let i = 1; i <= e.lugares; i += 1) {
    const lugar = (de + i) % e.lugares
    if (serve(lugar)) return lugar
  }
  return null
}

const outroPodeApostar = (e: EstadoPoquer, lugar: number): boolean => e.jogadores.some((j, l) => l !== lugar && j.situacao === 'joga')

/** Quanto ele precisa ter posto nesta rua. Contra quem já apostou tudo, só o que esses puseram de verdade. */
function alvoDe(e: EstadoPoquer, lugar: number): number {
  if (outroPodeApostar(e, lugar)) return e.aposta
  return Math.max(0, ...e.jogadores.map((j, l) => (l !== lugar && segue(j) ? j.naRua : 0)))
}

const faltaPagar = (e: EstadoPoquer, lugar: number): number => Math.max(0, alvoDe(e, lugar) - e.jogadores[lugar].naRua)

function precisaAgir(e: EstadoPoquer, lugar: number): boolean {
  const j = e.jogadores[lugar]
  if (j.situacao !== 'joga') return false
  return faltaPagar(e, lugar) > 0 || (j.agiuCom === null && outroPodeApostar(e, lugar))
}

/**
 * Até quanto ele pode aumentar, do menor ao maior. O tudo que não chega ao aumento mínimo não reabre a aposta para quem
 * já agiu; vários deles que somam um aumento cheio reabrem.
 */
function valoresDoAumento(e: EstadoPoquer, lugar: number): number[] {
  const j = e.jogadores[lugar]
  const reabriu = j.agiuCom === null || e.aposta - j.agiuCom >= e.minimo
  const atalhos = atalhosDoAumento({ aposta: e.aposta, minimo: e.minimo, pote: poteDaMao(e), naRua: j.naRua, fichas: j.fichas })
  if (!reabriu || !outroPodeApostar(e, lugar) || atalhos.tudo <= e.aposta) return []
  const valores = new Set([atalhos.minimo, atalhos.meioPote, atalhos.pote, atalhos.tudo])
  const cega = e.cegas.maior
  for (let i = 0; i < DEGRAUS_DE_UMA_CEGA; i += 1) if (atalhos.minimo + i * cega < atalhos.tudo) valores.add(atalhos.minimo + i * cega)
  const daqui = atalhos.minimo + DEGRAUS_DE_UMA_CEGA * cega
  const passo = Math.max(5, Math.ceil((atalhos.tudo - daqui) / cega / DEGRAUS_LARGOS)) * cega
  for (let valor = daqui; valor < atalhos.tudo; valor += passo) valores.add(valor)
  return [...valores].sort((a, b) => a - b)
}

/** Põe fichas da pilha na mesa. Devolve quanto pôs. */
function por(e: EstadoPoquer, lugar: number, quanto: number): number {
  const j = e.jogadores[lugar]
  const pos = Math.min(quanto, j.fichas)
  j.fichas -= pos
  j.naRua += pos
  j.naMao += pos
  if (j.fichas === 0) j.situacao = 'tudo'
  return pos
}

const comTudo = (j: JogadorPoquer): { tudo?: true } => (j.situacao === 'tudo' ? { tudo: true } : {})

/** O que ninguém pagou volta para quem pôs. */
function devolverASobra(e: EstadoPoquer): { lugar: number; valor: number } | null {
  const { sobra } = potesDe(e.jogadores.map((j) => j.naMao), e.jogadores.map(segue))
  if (sobra === null) return null
  const j = e.jogadores[sobra.lugar]
  j.fichas += sobra.valor
  j.naMao -= sobra.valor
  j.naRua = Math.max(0, j.naRua - sobra.valor)
  j.situacao = 'joga'
  return sobra
}

function virarRua(e: EstadoPoquer): void {
  const queimada = e.monte.pop()
  if (queimada !== undefined) e.queimadas.push(queimada)
  const novas: Carta[] = []
  for (let i = e.mesa.length === 0 ? 3 : 1; i > 0; i -= 1) {
    const carta = e.monte.pop()
    if (carta !== undefined) novas.push(carta)
  }
  e.mesa.push(...novas)
  anotar(e, { tipo: 'virou', lugar: e.botao, cartas: novas })
}

/** Depois de cada ação: a vez anda, a rua fecha ou a mão acaba. */
function seguir(e: EstadoPoquer, desde: number): void {
  if (seguemNaMao(e).length <= 1) {
    ganharSemDisputa(e)
    return
  }
  const proximo = proximoOnde(e, desde, (l) => precisaAgir(e, l))
  if (proximo === null) {
    fecharRua(e)
    return
  }
  e.vezDe = proximo
  e.jogada += 1
}

function fecharRua(e: EstadoPoquer): void {
  const sobra = devolverASobra(e)
  if (sobra !== null) anotar(e, { tipo: 'devolveu', ...sobra })
  for (const j of e.jogadores) j.naRua = 0
  e.aposta = 0
  if (e.mesa.length === CARTAS_NA_MESA) {
    abrirAsMaos(e)
    return
  }
  e.jogada += 1
  if (lugaresOnde(e, (j) => j.situacao === 'joga').length <= 1) {
    // Ninguém mais pode apostar: as mãos abrem, e a mesa vira uma rua por vez, pelo relógio.
    e.fase = 'virando'
    e.vezDe = seguemNaMao(e)[0]
    for (const lugar of seguemNaMao(e)) abrir(e, lugar)
    return
  }
  virarRua(e)
  e.minimo = e.cegas.maior
  e.quemApostou = null
  for (const j of e.jogadores) j.agiuCom = null
  e.vezDe = proximoOnde(e, e.botao, (l) => precisaAgir(e, l)) ?? e.vezDe
}

function abrir(e: EstadoPoquer, lugar: number): void {
  if (e.jogadores[lugar].aberta) return
  e.jogadores[lugar].aberta = true
  anotar(e, { tipo: 'abriu', lugar })
}

/** Quem apostou por último abre primeiro; os outros só abrem se ganham ou empatam algum pote. */
function abrirAsMaos(e: EstadoPoquer): void {
  const seguem = seguemNaMao(e)
  const { potes } = potesDe(e.jogadores.map((j) => j.naMao), e.jogadores.map(segue))
  const forcas = new Map(seguem.map((l) => [l, forcaDaMao([...e.jogadores[l].cartas, ...e.mesa])]))
  const valorDe = (l: number): number => forcas.get(l)?.valor ?? -1
  e.pagos = potes.map((pote): PotePago => {
    const melhor = Math.max(...pote.lugares.map(valorDe))
    const vencedores = pote.lugares.filter((l) => valorDe(l) === melhor)
    const forca = forcas.get(vencedores[0])
    return { valor: pote.valor, lugares: pote.lugares, vencedores, nome: forca?.nome ?? null, cartas: forca?.cartas ?? null }
  })
  const primeiro = e.quemApostou !== null && segue(e.jogadores[e.quemApostou]) ? e.quemApostou : proximoOnde(e, e.botao, (l) => seguem.includes(l))
  const ganharam = new Set(e.pagos.flatMap((p) => p.vencedores))
  if (primeiro !== null) {
    abrir(e, primeiro)
    for (let i = 1; i < e.lugares; i += 1) {
      const lugar = (primeiro + i) % e.lugares
      if (ganharam.has(lugar)) abrir(e, lugar)
    }
  }
  const recebeu = new Map<number, number>()
  for (const pote of e.pagos) for (const [lugar, valor] of dividirOPote(pote.valor, pote.vencedores, e.botao, e.lugares)) recebeu.set(lugar, (recebeu.get(lugar) ?? 0) + valor)
  for (const [lugar, valor] of recebeu) {
    e.jogadores[lugar].fichas += valor
    const nome = forcas.get(lugar)?.nome
    anotar(e, { tipo: 'ganhou', lugar, valor, ...(nome === undefined ? {} : { nome }) })
  }
  acabarAMao(e)
}

/** Todos largaram: ele leva sem mostrar. */
function ganharSemDisputa(e: EstadoPoquer): void {
  devolverASobra(e)
  const lugar = seguemNaMao(e)[0]
  const valor = poteDaMao(e)
  e.pagos = [{ valor, lugares: [lugar], vencedores: [lugar], nome: null, cartas: null }]
  e.jogadores[lugar].fichas += valor
  anotar(e, { tipo: 'ganhou', lugar, valor })
  acabarAMao(e)
}

function acabarAMao(e: EstadoPoquer): void {
  e.fase = 'fimDaMao'
  e.jogada += 1
  e.aposta = 0
  for (const j of e.jogadores) {
    j.naRua = 0
    j.pronto = false
  }
  e.vezDe = naPartida(e)[0]
}

/** Quem zerou sai do torneio. Na mesma mão, quem tinha mais fichas fica à frente. */
function eliminarQuemZerou(e: EstadoPoquer): void {
  const zerados = naPartida(e)
    .filter((l) => e.jogadores[l].fichas === 0)
    .sort((a, b) => e.jogadores[a].naMao - e.jogadores[b].naMao)
  for (const lugar of zerados) {
    const j = e.jogadores[lugar]
    j.colocacao = naPartida(e).length
    j.situacao = 'fora'
    anotar(e, { tipo: 'eliminado', lugar, valor: j.colocacao })
  }
}

function acabarAPartida(e: EstadoPoquer, vencedor: number, motivo: string): void {
  e.jogadores[vencedor].colocacao = 1
  e.fim = { vencedores: [vencedor], empate: false, motivo, pontos: e.jogadores.map((j) => j.colocacao ?? e.lugares) }
}

function proximaMao(e: EstadoPoquer): void {
  eliminarQuemZerou(e)
  const ficaram = naPartida(e)
  if (ficaram.length === 1) acabarAPartida(e, ficaram[0], 'ficou com todas as fichas')
  else darAMao(e)
}

function darAMao(e: EstadoPoquer): void {
  const dentro = (l: number): boolean => e.jogadores[l].colocacao === null
  e.mao += 1
  const cegas = cegasDaMao(e.mao, e.opcoes)
  // As cartas da mão passada saem do relato: uma delas pode estar agora na mão de alguém.
  e.eventos = e.eventos.filter((ev) => ev.cartas === undefined)
  if (e.mao > 1) {
    e.botao = proximoOnde(e, e.botao, dentro) ?? e.botao
    if (cegas.maior !== e.cegas.maior) anotar(e, { tipo: 'cegas', lugar: e.botao, valor: cegas.maior })
  }
  e.cegas = cegas
  const embaralhado = embaralharCartas(baralhoFrances(), e.sorteio)
  e.monte = embaralhado.cartas
  e.sorteio = embaralhado.sorteio
  e.queimadas = []
  e.mesa = []
  e.pagos = []
  e.fase = 'apostando'
  e.quemApostou = null
  for (const j of e.jogadores) {
    const joga = j.colocacao === null
    Object.assign(j, { naRua: 0, naMao: 0, cartas: [], situacao: joga ? 'joga' : 'fora', aberta: false, agiuCom: null, pronto: false, nestaMao: { entrou: false, aumentos: 0, apostas: 0, pagou: 0 } } satisfies Partial<JogadorPoquer>)
    if (joga) j.historico.maos += 1
  }
  anotar(e, { tipo: 'mao', lugar: e.botao, valor: e.mao })
  // A dois, o botão paga a cega menor e fala primeiro.
  const deCegaMenor = naPartida(e).length === 2 ? e.botao : (proximoOnde(e, e.botao, dentro) ?? e.botao)
  const deCegaMaior = proximoOnde(e, deCegaMenor, dentro) ?? e.botao
  for (let volta = 0; volta < CARTAS_NA_MAO; volta += 1) {
    for (let i = 1; i <= e.lugares; i += 1) {
      const j = e.jogadores[(e.botao + i) % e.lugares]
      const carta = j.colocacao === null ? e.monte.pop() : undefined
      if (carta !== undefined) j.cartas = [...j.cartas, carta]
    }
  }
  for (const [lugar, valor] of [[deCegaMenor, cegas.menor], [deCegaMaior, cegas.maior]] as const) anotar(e, { tipo: 'cega', lugar, valor: por(e, lugar, valor), ...comTudo(e.jogadores[lugar]) })
  e.aposta = cegas.maior
  e.minimo = cegas.maior
  seguir(e, deCegaMaior)
}

function comecar(lugares: number, semente: number, pedido?: OpcoesDaPartida): EstadoPoquer {
  conferirLugares('Pôquer', lugares, LUGARES_DO_POQUER.min, LUGARES_DO_POQUER.max)
  const opcoes = lerOpcoes(OPCOES_DO_POQUER, pedido)
  const primeiroBotao = sortearLugar(lugares, sorteioDaSemente(semente))
  const e: EstadoPoquer = {
    lugares,
    opcoes,
    jogadores: Array.from({ length: lugares }, () => ({
      fichas: pilhaInicial(opcoes),
      naRua: 0,
      naMao: 0,
      cartas: [],
      situacao: 'joga' as const,
      aberta: false,
      agiuCom: null,
      pronto: false,
      colocacao: null,
      saiu: false,
      historico: { maos: 0, entrou: 0, aumentou: 0, largou: 0 },
      nestaMao: { entrou: false, aumentos: 0, apostas: 0, pagou: 0 },
    })),
    monte: [],
    queimadas: [],
    sorteio: primeiroBotao.sorteio,
    mesa: [],
    fase: 'apostando',
    vezDe: 0,
    jogada: 0,
    botao: primeiroBotao.lugar,
    mao: 0,
    cegas: cegasDaMao(1, opcoes),
    aposta: 0,
    minimo: 0,
    quemApostou: null,
    pagos: [],
    eventos: [],
    contagem: 0,
    retiradas: 0,
    fim: null,
  }
  darAMao(e)
  return e
}

function lancesValidos(e: EstadoPoquer, lugar: number): LancePoquer[] {
  if (e.fim !== null || e.fase === 'virando' || !lugarValido(lugar, e.lugares)) return []
  const { jogada } = e
  const j = e.jogadores[lugar]
  if (e.fase === 'fimDaMao') {
    // Quem já tocou em Próxima terminou de ver a mão.
    if (j.pronto || j.colocacao !== null) return []
    const proxima: LancePoquer = { tipo: 'proxima', jogada }
    return j.cartas.length > 0 && !j.aberta ? [proxima, { tipo: 'mostrar', jogada }] : [proxima]
  }
  if (lugar !== e.vezDe) return []
  const falta = faltaPagar(e, lugar)
  const primeiros: LancePoquer[] =
    falta === 0
      ? [{ tipo: 'passar', jogada }]
      : [
          { tipo: 'desistir', jogada },
          { tipo: 'pagar', valor: Math.min(falta, j.fichas), jogada },
        ]
  return [...primeiros, ...valoresDoAumento(e, lugar).map((para): LancePoquer => ({ tipo: 'aumentar', para, jogada }))]
}

/** Campo a campo: o que veio da rede pode trazer a mais ou noutra ordem. */
function mesmoLance(a: LancePoquer, b: LancePoquer): boolean {
  if (a.jogada !== b.jogada) return false
  if (a.tipo === 'pagar') return b.tipo === 'pagar' && a.valor === b.valor
  if (a.tipo === 'aumentar') return b.tipo === 'aumentar' && a.para === b.para
  return a.tipo === b.tipo
}

/** Pôs ficha por querer nesta mão (a cega não conta). */
function entrouNaMao(j: JogadorPoquer): void {
  if (!j.nestaMao.entrou) j.historico.entrou += 1
  j.nestaMao.entrou = true
}

function apostar(e: EstadoPoquer, lugar: number, lance: LancePoquer): void {
  const j = e.jogadores[lugar]
  if (lance.tipo === 'desistir') {
    j.situacao = 'largou'
    j.historico.largou += 1
    anotar(e, { tipo: 'largou', lugar })
  } else if (lance.tipo === 'pagar') {
    entrouNaMao(j)
    if (e.mesa.length > 0) j.nestaMao.pagou += 1
    const valor = por(e, lugar, lance.valor)
    anotar(e, { tipo: 'pagou', lugar, valor, ...comTudo(j) })
  } else if (lance.tipo === 'aumentar') {
    const antesDaMesa = e.mesa.length === 0
    entrouNaMao(j)
    if (antesDaMesa) {
      if (j.nestaMao.aumentos === 0) j.historico.aumentou += 1
      j.nestaMao.aumentos += 1
    } else j.nestaMao.apostas += 1
    por(e, lugar, lance.para - j.naRua)
    anotar(e, { tipo: e.aposta === 0 ? 'apostou' : 'aumentou', lugar, valor: lance.para, ...comTudo(j) })
    e.minimo = Math.max(e.minimo, lance.para - e.aposta)
    e.aposta = lance.para
    e.quemApostou = lugar
  } else anotar(e, { tipo: 'passou', lugar })
  j.agiuCom = e.aposta
  seguir(e, lugar)
}

/** Entre as mãos: Próxima e Mostrar. */
function entreAsMaos(e: EstadoPoquer, lugar: number, lance: LancePoquer): void {
  if (lance.tipo === 'mostrar') {
    abrir(e, lugar)
    return
  }
  e.jogadores[lugar].pronto = true
  if (naPartida(e).every((l) => e.jogadores[l].pronto)) proximaMao(e)
}

function jogar(estado: EstadoPoquer, lugar: number, lance: LancePoquer): RespostaDoLance<EstadoPoquer> {
  if (estado.fim !== null) return { ok: false, motivo: 'A partida acabou.' }
  if (typeof lance !== 'object' || lance === null) return { ok: false, motivo: 'Lance inválido.' }
  const valido = lancesValidos(estado, lugar).find((l) => mesmoLance(l, lance))
  if (valido === undefined) return { ok: false, motivo: 'Esse lance não vale agora.' }
  const e = copia(estado)
  if (e.fase === 'fimDaMao') entreAsMaos(e, lugar, valido)
  else apostar(e, lugar, valido)
  return { ok: true, estado: e }
}

/** A partida acabou no meio da mão: quem ainda joga pega de volta o que pôs, e o resto fica com o vencedor. */
function recolherOPote(e: EstadoPoquer, vencedor: number): void {
  if (e.fase === 'fimDaMao') return
  e.jogadores.forEach((j, lugar) => {
    e.jogadores[j.colocacao === null ? lugar : vencedor].fichas += j.naMao
    j.naMao = 0
    j.naRua = 0
  })
}

/** Quem sai leva a pilha; o que já pôs no pote fica. */
function desistir(estado: EstadoPoquer, lugar: number): EstadoPoquer {
  if (estado.fim !== null || !lugarValido(lugar, estado.lugares) || estado.jogadores[lugar].colocacao !== null) return estado
  const e = copia(estado)
  const j = e.jogadores[lugar]
  if (e.fase === 'fimDaMao') {
    // A mão já foi paga: quem zerou nela perde antes de quem sai.
    eliminarQuemZerou(e)
    const ficaram = naPartida(e)
    if (ficaram.length === 1) acabarAPartida(e, ficaram[0], 'ficou com todas as fichas')
    if (ficaram.length === 1 || !ficaram.includes(lugar)) return e
  }
  j.colocacao = naPartida(e).length
  j.saiu = true
  e.retiradas += j.fichas
  j.fichas = 0
  anotar(e, { tipo: 'saiu', lugar })
  const ficaram = naPartida(e)
  if (e.fase === 'fimDaMao') {
    j.situacao = 'fora'
    if (ficaram.length === 1) acabarAPartida(e, ficaram[0], 'os outros saíram da mesa')
    else e.vezDe = ficaram[0]
    if (e.fim === null && ficaram.every((l) => e.jogadores[l].pronto)) proximaMao(e)
    return e
  }
  const estavaNaMao = segue(j)
  if (estavaNaMao) j.situacao = 'largou'
  if (ficaram.length === 1) {
    recolherOPote(e, ficaram[0])
    acabarAPartida(e, ficaram[0], 'os outros saíram da mesa')
  } else if (!estavaNaMao) return e
  else if (seguemNaMao(e).length === 1) ganharSemDisputa(e)
  else if (e.fase === 'virando') e.vezDe = seguemNaMao(e)[0]
  // Sem ele, talvez ninguém mais precise responder.
  else if (!precisaAgir(e, e.vezDe)) seguir(e, e.vezDe)
  return e
}

/** O tempo de pensar acabou, a rua seguinte vai virar ou a mão nova vai começar. */
function acabouOTempo(estado: EstadoPoquer): EstadoPoquer {
  if (estado.fim !== null) return estado
  const e = copia(estado)
  if (e.fase === 'fimDaMao') proximaMao(e)
  else if (e.fase === 'apostando') {
    anotar(e, { tipo: 'tempo', lugar: e.vezDe })
    apostar(e, e.vezDe, { tipo: faltaPagar(e, e.vezDe) === 0 ? 'passar' : 'desistir', jogada: e.jogada })
  } else if (e.mesa.length === CARTAS_NA_MESA) abrirAsMaos(e)
  else {
    virarRua(e)
    e.jogada += 1
  }
  return e
}

function espera(e: EstadoPoquer): { ms: number; daVez: boolean; marco: number } | null {
  if (e.fim !== null) return null
  const marco = e.jogada
  if (e.fase === 'fimDaMao') return { ms: e.pagos.some((p) => p.cartas !== null) ? FIM_COM_CARTAS_MS : FIM_SEM_DISPUTA_MS, daVez: false, marco }
  if (e.fase === 'virando') return { ms: e.mesa.length === CARTAS_NA_MESA ? DEPOIS_DO_RIVER_MS : e.mesa.length === CARTAS_NA_MESA - 1 ? ANTES_DO_RIVER_MS : ANTES_DE_VIRAR_MS, daVez: false, marco }
  const ms = tempoDePensar(e.opcoes)
  return ms === null ? null : { ms, daVez: true, marco }
}

/** Sem ninguém para ver o resto, vence o robô com mais fichas, contando o que ele tem no pote. */
function fecharSemPessoas(estado: EstadoPoquer): EstadoPoquer {
  if (estado.fim !== null) return estado
  const e = copia(estado)
  const comOPote = (l: number): number => e.jogadores[l].fichas + (e.fase === 'fimDaMao' ? 0 : e.jogadores[l].naMao)
  const ordem = naPartida(e).sort((a, b) => comOPote(b) - comOPote(a))
  recolherOPote(e, ordem[0])
  ordem.forEach((lugar, i) => {
    e.jogadores[lugar].colocacao = i + 1
  })
  acabarAPartida(e, ordem[0], 'só sobraram robôs na mesa')
  return e
}

export const poquer: JogoDeMesa<EstadoPoquer, LancePoquer, VisaoPoquer> = {
  id: 'poquer',
  nome: 'Pôquer',
  lugares: LUGARES_DO_POQUER,
  opcoes: OPCOES_DO_POQUER,
  // Entre as mãos todos podem tocar em Próxima e Mostrar.
  foraDaVez: true,
  naoGastaAVez: (lance) => lance.tipo === 'mostrar',
  segueSemQuemSaiu: true,
  robo: roboDoPoquer,
  comecar,
  vez: (e) => (e.fim === null ? e.vezDe : null),
  lancesValidos,
  jogar,
  visaoDoLugar,
  maosAbertas: (e) => e.jogadores.map((j) => [...j.cartas]),
  resultado: (e) => e.fim,
  desistir,
  relogio: { espera, acabou: acabouOTempo },
  quemDisputa: (e) => ({ naMao: seguemNaMao(e), naPartida: naPartida(e) }),
  fecharSemPessoas,
}
