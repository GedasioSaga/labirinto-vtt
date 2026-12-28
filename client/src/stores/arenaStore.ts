import { useMemo } from 'react'
import { create } from 'zustand'
import { ajustesValidos, comAjustesDoBoneco, fichaDoBoneco } from '../lib/arena/boneco'
import { comOsCompanionsCopiados, copiasDaMontagem, novoIdDeCopia } from '../lib/arena/copias'
import { AUTOR_DA_ARENA, equipesDaArena } from '../lib/arena/estadoDaArena'
import {
  auraDaFichaNaCena,
  CASA_DA_ARENA,
  blocoLivrePertoDe,
  casaLivrePertoDe,
  casaOcupadaNaArena,
  EQUIPE_DO_LADO,
  GRADES_DA_ARENA,
  PREFIXO_DO_TOKEN,
  tokensDaArena,
  casaSobOPonto,
  type FichaNaGrade,
  type GradeDaArena,
} from '../lib/arena/grade'
import { arrastadosPor } from '../lib/batalha/agarrao'
import type { TurnosDaCena } from '../lib/batalha/turnos'
import { comInvocadoNaArena, semInvocadoNaArena, semInvocadosDaCena } from '../lib/arena/invocados'
import { comEscolha, comRecuperacaoNaRodada, judgeDoArbitro, judgeForaDoCaminho, montagemPronta, montagemVazia, semEscolha } from '../lib/arena/montagem'
import { ajustesDeVolta, andouDe, comPasso, gastoDoAndar, proximoDesfazer, quemAndou, textoDoAjusteDoBoneco, turnosAntesDoAndar, type AjusteNoRegistro, type PassoDaArena } from '../lib/arena/passos'
import { golpeNoPlacar, placarDoBoneco, type ContextoDoPlacar, type NomeDoGolpe } from '../lib/arena/placar'
import { passoDoBoneco, reacaoDosInvocados, type PassoDoBoneco } from '../lib/arena/reacaoDoBoneco'
import { ajustesDaRecuperacao, recursosQueEnchem, textoDaRecuperacao, tokensQueRecuperamNaRodada, type FichaRecuperada, type OrigemDaRecuperacao, type RecursoQueEnche } from '../lib/arena/recuperar'
import {
  BONECO_PADRAO,
  CENA_DA_ARENA,
  type AjustesDoBoneco,
  type ArenaState,
  type BonecoDaArena,
  type ContaDoPlacar,
  type GolpeNoPlacar,
  type MontagemDaArena,
  type SessaoDaArena,
} from '../lib/arena/tipos'
import { DIRECOES, direcaoDaRotacao, type Casa } from '../lib/batalha/area'
import { casasDaMuralha, paredesDaMuralha } from '../lib/batalha/zona'
import type { EfeitoDaBatalha, GolpeDaBatalha } from '../lib/batalha/combate'
import { caminhoDoDeslocamento, passoComAMuralha, type PassoDoDeslocamento } from '../lib/batalha/deslocamento'
import { fotoDoCartao } from '../lib/batalha/fotoDoCartao'
import { pendenciaPorId } from '../lib/batalha/invocacao'
import type { JudgeNaCena } from '../lib/batalha/judge'
import { recursoDoEscudo } from '../lib/batalha/leituraDaFicha'
import { JANELA_DO_REGISTRO_MS } from '../lib/ajusteDaFicha'
import { esquecerCopiaDaFicha, registrarCopiaDaFicha } from '../lib/batalha/mecanicasAMao'
import type { DeslocamentoNaMesa, MesaDaBatalha, PedidoDeDeslocamento, PontoNoMapa } from '../lib/batalha/mesa'
import { casaDoToken, passoEmBatalha } from '../lib/batalha/movimentoEmBatalha'
import { juntarPartes, proximoSeq, REGISTRO_MAX, type LinhaDoRegistro, type ParteDaFicha, type Reversao } from '../lib/batalha/registro'
import { combatentesIniciais, tokensCaidos } from '../lib/batalha/turnos'
import { gruposParaEscolha } from '../lib/caracteristicas/companions'
import { fichaComOsCompanions } from '../lib/caracteristicas/naBatalha'
import { findOccupant } from '../lib/movementRules'
import type { Personagem } from '../lib/personagem'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { isTokenPhotoData } from '../lib/tokenPhoto'
import { recursoDeVida } from '../lib/vidaDaFicha'
import type { Token } from '../types/map'
import { comMudanca, nomeDoTokenNa, personagemDoTokenNa, quemNaFicha, type LinhaNova } from './batalha/cena'
import { mexerNaFicha, reversaoDaFicha, trocarFicha } from './batalha/naMesa'
import type { BatalhaDaCena } from './batalha/tipos'
import { criarBatalhaStore, type AjusteDaColocacao, type LojaDaBatalha } from './batalhaStore'
import { useCondicoesPropriasStore } from './condicoesPropriasStore'
import { useMapStore } from './mapStore'
import { sistemaPorId, useRpgStore } from './rpgStore'

/**
 * ARENA DE TESTES DE BATALHA (fase 1 de
 * docs/planos/batalha-arena-de-testes-plano.md; decisões no fim do plano): a
 * sessão da arena (montagem, cópias, tokens, boneco, placar congelado), a
 * mesa das cópias (`mesaDaArena`) e a batalha da arena (`batalhaDaArena`),
 * uma store de batalha SEPARADA da de verdade: ninguém do App, do host ou da
 * rede a assina, e ela só grava nas cópias. Tudo em memória; sair esquece.
 *
 * O boneco reage e passa a vez sozinho (`lib/arena/reacaoDoBoneco.ts`), um
 * passo por vez, com `ATRASO_DO_BONECO_MS` antes de cada um (o d20 e o número
 * aparecem). O passo que a batalha recusar fica para o mestre resolver à mão
 * na caixa REAÇÃO.
 *
 * O DESFAZER (`desfazer`, pedido do dono de 02/11/2026) volta a última coisa
 * que aconteceu, com linha no registro ou sem (andar e virar, em
 * `sessao.passos`); as contas moram em `lib/arena/passos.ts`. Depois dele o
 * boneco espera a próxima ação do mestre (`pausaDoBoneco`).
 */

/** Espera antes de cada passo automático do boneco. */
const ATRASO_DO_BONECO_MS = 600
const SEM_FICHAS: readonly Personagem[] = []

/** O sistema do livro da sessão; `null` = não está no computador. */
function sistemaDaSessao(sessao: SessaoDaArena): SistemaDeRpg | null {
  return sistemaPorId(useRpgStore.getState().biblioteca, sessao.sistemaId) ?? null
}

/** Sessão nova do livro: montando, montagem vazia, o boneco padrão. */
function sessaoNova(sistemaId: string): SessaoDaArena {
  return { fase: 'montando', montagem: montagemVazia(BONECO_PADRAO), sistemaId, copias: [], origemDe: {}, tokens: [], ladoDe: {}, boneco: null, placarCongelado: [], passos: [], ajustesNoRegistro: {} }
}

/** A sessão de volta à montagem: a luta inteira some, as escolhas ficam. */
function semALuta(sessao: SessaoDaArena): SessaoDaArena {
  return { ...sessao, fase: 'montando', copias: [], origemDe: {}, tokens: [], ladoDe: {}, boneco: null, placarCongelado: [], passos: [], ajustesNoRegistro: {} }
}

/** Ajustes novos campo a campo: campo ausente fica como estava. */
function juntarAjustes(atual: AjustesDoBoneco, ajuste: Partial<AjustesDoBoneco>): AjustesDoBoneco {
  return ajustesValidos({
    infinito: ajuste.infinito ?? atual.infinito,
    hp: ajuste.hp ?? atual.hp,
    escudo: ajuste.escudo ?? atual.escudo,
    modificador: ajuste.modificador ?? atual.modificador,
    reage: ajuste.reage ?? atual.reage,
    recuperaACadaRodada: ajuste.recuperaACadaRodada ?? atual.recuperaACadaRodada,
  })
}

/** A batalha da arena agora; `undefined` = sem luta ligada. */
function cenaDaLuta(): BatalhaDaCena | undefined {
  return batalhaDaArena.getState().cenas[CENA_DA_ARENA]
}

function trocarACena(cena: BatalhaDaCena): void {
  batalhaDaArena.setState({ cenas: { ...batalhaDaArena.getState().cenas, [CENA_DA_ARENA]: cena } })
}

/** Onde o Judge está agora (o árbitro, ou o corpo do boneco); `null` = antes de ele entrar na grade. */
function judgeDaArena(): JudgeNaCena | null {
  return cenaDaLuta()?.judge ?? null
}

/**
 * Põe a ficha em `ponto` (o centro da casa), FORA do registro: o Desfazer da batalha a volta por `voltarEmpurrao`.
 * A ficha do boneco leva o Judge (que é o corpo dela) depois que a ação da batalha que a moveu termina: mexer na
 * batalha DENTRO da ação dela perderia o Judge na gravação da cena.
 */
function porFichaEm(tokenId: string, ponto: PontoNoMapa): boolean {
  const sessao = useArenaStore.getState().sessao
  if (sessao === null || !sessao.tokens.some((token) => token.id === tokenId)) return false
  useArenaStore.setState({ sessao: { ...sessao, tokens: sessao.tokens.map((token) => (token.id === tokenId ? { ...token, x: ponto.x, y: ponto.y } : token)) } })
  if (sessao.boneco !== null && sessao.boneco.tokenId === tokenId) queueMicrotask(() => batalhaDaArena.getState().moverJudge(CENA_DA_ARENA, ponto.x, ponto.y))
  else queueMicrotask(arbitroSaiDaFrente)
  return true
}

/**
 * R0 (auditor do bloco 6, print AGR-01): o Judge árbitro sai da frente de quem andou (ou foi empurrado, ou arrastado) para
 * o que ele tapa (`judgeForaDoCaminho`). No modo boneco ele É a ficha do boneco e anda com ela. Chamado depois da ação da
 * batalha que moveu a ficha: mexer na batalha dentro dela perderia o Judge na gravação da cena.
 */
function arbitroSaiDaFrente(): void {
  const sessao = useArenaStore.getState().sessao
  const judge = judgeDaArena()
  if (sessao === null || sessao.boneco !== null || judge === null) return
  const fora = judgeForaDoCaminho(judge, GRADES_DA_ARENA[sessao.montagem.grade], sessao.tokens)
  if (fora.x !== judge.x || fora.y !== judge.y) batalhaDaArena.getState().moverJudge(CENA_DA_ARENA, fora.x, fora.y)
}

/**
 * L1 (docs/design/laboratorio-de-mecanicas/PLANO.md §6): o deslocamento na grade da Arena pelo caminho único
 * (`caminhoDoDeslocamento`, o mesmo do mapa), casa por casa para longe da referência (um token ou uma casa) ou na
 * direção dela. Sem paredes: para na borda e na outra ficha (a de quem puxa = "colado"). `null` = fora da luta,
 * ficha ou referência que não está no palco.
 */
function deslocarNaArena(tokenId: string, pedido: PedidoDeDeslocamento): DeslocamentoNaMesa | null {
  const sessao = useArenaStore.getState().sessao
  const movido = sessao?.tokens.find((token) => token.id === tokenId)
  if (sessao === null || sessao.fase !== 'lutando' || movido === undefined) return null
  let referencia: Casa
  let referenciaId: string | null = null
  if (typeof pedido.de === 'string') {
    const deQuem = sessao.tokens.find((token) => token.id === pedido.de)
    if (deQuem === undefined) return null
    referencia = casaDoToken(deQuem, deQuem.size, CASA_DA_ARENA)
    referenciaId = deQuem.id
  } else referencia = pedido.de
  const grade = GRADES_DA_ARENA[sessao.montagem.grade]
  const casaDoMovido = casaDoToken(movido, movido.size, CASA_DA_ARENA)
  const pontoDa = (casa: Casa): PontoNoMapa => ({ x: movido.x + (casa.col - casaDoMovido.col) * CASA_DA_ARENA, y: movido.y + (casa.row - casaDoMovido.row) * CASA_DA_ARENA })
  const passo = (_de: Casa, para: Casa): PassoDoDeslocamento => {
    if (para.col < 0 || para.row < 0 || para.col >= grade.colunas || para.row >= grade.linhas) return 'borda'
    const ocupante = findOccupant(sessao.tokens, tokenId, pontoDa(para), CASA_DA_ARENA)
    if (ocupante === undefined) return 'livre'
    return ocupante.id === referenciaId ? 'colado' : { ficha: ocupante.id }
  }
  const caminho = caminhoDoDeslocamento(referencia, casaDoMovido, pedido.casas, pedido.rumo, passoComAMuralha(passo, pedido.muralha))
  const ultima = caminho.casas[caminho.casas.length - 1]
  const de = { x: movido.x, y: movido.y }
  if (ultima === undefined) return { de, para: de, casas: 0, parou: caminho.parou }
  const para = pontoDa(ultima)
  return porFichaEm(tokenId, para) ? { de, para, casas: caminho.casas.length, parou: caminho.parou } : null
}

/**
 * L1: os COMPANIONS na Arena (no mapa: `mesaDaAventura.porCompanionsAoLado`). Cada um nasce na casa livre mais perto
 * do dono, fora do corpo do Judge, do lado e na cor do dono; a cópia que já tem token usa o dela. `null` = fora da
 * luta, dono fora do palco ou a grade cheia, e nada fica.
 */
function porCompanionsNaArena(donoTokenId: string, quem: readonly { personagemId: string; nome: string }[]): { personagemId: string; tokenId: string; criado: boolean }[] | null {
  const sessao = useArenaStore.getState().sessao
  const dono = sessao?.tokens.find((token) => token.id === donoTokenId)
  const lado = dono === undefined ? undefined : sessao?.ladoDe[dono.id]
  if (sessao === null || sessao.fase !== 'lutando' || dono === undefined || lado === undefined) return null
  const grade = GRADES_DA_ARENA[sessao.montagem.grade]
  const judge = judgeDaArena()
  let tokens: Token[] = sessao.tokens
  const ladoDe = { ...sessao.ladoDe }
  const postos: { personagemId: string; tokenId: string; criado: boolean }[] = []
  for (const { personagemId, nome } of quem) {
    const ja = tokens.find((token) => token.characterId === personagemId)
    if (ja !== undefined) {
      postos.push({ personagemId, tokenId: ja.id, criado: false })
      continue
    }
    const onde = casaLivrePertoDe(tokens, dono, grade, judge)
    if (onde === null) return null
    const retrato = sessao.copias.find((copia) => copia.id === personagemId)?.retrato
    const token: Token = {
      id: `${PREFIXO_DO_TOKEN}companion_${crypto.randomUUID()}`,
      characterId: personagemId,
      name: nome,
      x: onde.x,
      y: onde.y,
      size: 1,
      image: null,
      imageData: isTokenPhotoData(retrato) ? retrato : null,
      color: EQUIPE_DO_LADO[lado === 'boneco' ? 'b' : lado].cor,
    }
    tokens = [...tokens, token]
    ladoDe[token.id] = lado
    postos.push({ personagemId, tokenId: token.id, criado: true })
  }
  if (tokens !== sessao.tokens) useArenaStore.setState({ sessao: { ...sessao, tokens, ladoDe } })
  return postos
}

/**
 * A MESA DAS CÓPIAS: a batalha da arena lê e grava só aqui. As equipes são as
 * duas virtuais; trocar de equipe não existe na arena.
 */
export const mesaDaArena: MesaDaBatalha = {
  personagens: () => useArenaStore.getState().sessao?.copias ?? SEM_FICHAS,
  sistema: () => {
    const sessao = useArenaStore.getState().sessao
    return sessao === null ? null : sistemaDaSessao(sessao)
  },
  equipes: () => {
    const sessao = useArenaStore.getState().sessao
    return sessao === null ? [] : equipesDaArena(sessao)
  },
  ajustarPersonagem: (personagemId, ajustar) => {
    const sessao = useArenaStore.getState().sessao
    const atual = sessao?.copias.find((copia) => copia.id === personagemId)
    if (sessao === null || atual === undefined) return false
    const novo = ajustar(atual)
    if (novo === atual) return true
    useArenaStore.setState({ sessao: { ...sessao, copias: sessao.copias.map((copia) => (copia.id === personagemId ? novo : copia)) } })
    return true
  },
  trocarEquipe: () => false,
  // U4 (plano de 10/11): a INVOCAÇÃO na arena (`lib/arena/invocados.ts`). O invocado é mais uma cópia em memória: entra nas
  // cópias e no palco do lado de quem invocou e sai com a luta (o `desligar` da batalha chama as duas saídas). Nada vai a ficha de verdade.
  criarInvocado: (_sceneKey, personagem, token) => {
    const sessao = useArenaStore.getState().sessao
    if (sessao === null || sessao.fase !== 'lutando') return false
    const comOInvocado = comInvocadoNaArena(sessao, personagem, token)
    if (comOInvocado === null) return false
    if (comOInvocado !== sessao) useArenaStore.setState({ sessao: comOInvocado })
    return true
  },
  tirarInvocado: (_sceneKey, personagemId, tokenId) => {
    const sessao = useArenaStore.getState().sessao
    if (sessao === null) return { personagem: null, token: null }
    const tirado = semInvocadoNaArena(sessao, personagemId, tokenId)
    if (tirado.sessao !== sessao) useArenaStore.setState({ sessao: tirado.sessao })
    return { personagem: tirado.personagem, token: tirado.token }
  },
  limparInvocados: (sceneKey) => {
    const sessao = useArenaStore.getState().sessao
    const semEles = sessao === null ? null : semInvocadosDaCena(sessao, sceneKey)
    if (semEles !== null && semEles !== sessao) useArenaStore.setState({ sessao: semEles })
  },
  // U4 (plano de 10/11): a arena tem grade: a casa e a frente de cada ficha, como no mapa (o "perto" de quem rebate vale aqui também).
  posicaoDoToken: (_sceneKey, tokenId) => {
    const token = useArenaStore.getState().sessao?.tokens.find((candidato) => candidato.id === tokenId)
    return token === undefined ? null : { casa: casaDoToken(token, token.size, CASA_DA_ARENA), direcao: direcaoDaRotacao(token.rotation) }
  },
  // L1 (laboratório de mecânicas): o catálogo das condições criadas do mestre, só para ler, como a mesa da aventura. A
  // condição do acerto vira selo da batalha com as peças dela; sem `condicoesCriadas`, nada vai para ficha nenhuma.
  catalogoDeCondicoes: () => useCondicoesPropriasStore.getState().catalogo,
  // L1: empurrão, puxão e "leva quem usa" mexem as fichas do palco pelo caminho único; o Desfazer da batalha as volta.
  deslocarToken: (_sceneKey, tokenId, pedido) => deslocarNaArena(tokenId, pedido),
  empurrarToken: (_sceneKey, tokenId, deQuemTokenId, casas) => {
    const feito = deslocarNaArena(tokenId, { de: deQuemTokenId, rumo: 'longe', casas })
    return feito === null ? null : { de: feito.de, para: feito.para, casas: feito.casas }
  },
  voltarEmpurrao: (_sceneKey, tokenId, empurrao) => {
    const token = useArenaStore.getState().sessao?.tokens.find((candidato) => candidato.id === tokenId)
    // O mestre arrastou a ficha depois: ela fica onde ele pôs.
    if (token === undefined || token.x !== empurrao.para.x || token.y !== empurrao.para.y) return false
    return porFichaEm(tokenId, empurrao.de)
  },
  // L1: os companions nascem colados no dono (fora do corpo do Judge) e saem no fim da luta.
  porCompanionsAoLado: (_sceneKey, donoTokenId, quem) => porCompanionsNaArena(donoTokenId, quem),
  tirarTokensDosCompanions: (_sceneKey, tokenIds) => {
    const sessao = useArenaStore.getState().sessao
    const saem = new Set(tokenIds)
    if (sessao === null || !sessao.tokens.some((token) => saem.has(token.id))) return
    const ladoDe = Object.fromEntries(Object.entries(sessao.ladoDe).filter(([tokenId]) => !saem.has(tokenId)))
    useArenaStore.setState({ sessao: { ...sessao, tokens: sessao.tokens.filter((token) => !saem.has(token.id)), ladoDe } })
  },
}

/**
 * L1: quem tem companion entra com a escolha de sempre da ficha (a da última batalha, senão os primeiros de pé até o
 * limite), colados no dono. A Arena não tem a caixa "Escolher os companions" do painel do mestre: quem quer outra
 * escolha muda a ficha (a última escolha) ou tira a carta pelo menu dela.
 */
function entrarComOsCompanions(sistema: SistemaDeRpg): void {
  const escolhendo = batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.escolhendoCompanions ?? []
  for (const donoId of escolhendo) {
    const copias = useArenaStore.getState().sessao?.copias ?? SEM_FICHAS
    const ficha = copias.find((copia) => copia.id === donoId)
    if (ficha === undefined) continue
    const escolhidos = gruposParaEscolha(fichaComOsCompanions(ficha, copias), copias, sistema).flatMap((grupo) => grupo.padrao)
    batalhaDaArena.getState().escolherCompanions(CENA_DA_ARENA, AUTOR_DA_ARENA, donoId, escolhidos)
  }
}

/** A batalha da arena: sempre na cena `CENA_DA_ARENA`, com as cópias. */
export const batalhaDaArena: LojaDaBatalha = criarBatalhaStore(mesaDaArena)

/**
 * RECUPERAR (pedido do dono de 30/11/2026: "na Arena não tem uma opção de só no teste o boneco recuperar a vida e SP e
 * ESCUDO"): HP, SP e Escudo das cópias de `tokenIds` ao máximo (`lib/arena/recuperar.ts`), numa linha "ficha" do
 * registro com o Desfazer por diferença de sempre (a linha guarda as partes da ficha; o `desfazer` da batalha volta).
 * Mora aqui, e não na store de batalha, porque é só da Arena: a mesa de verdade e a tela do jogador fora dela não têm
 * a ação, e o balanceador não a conhece. Condições, cargas, recargas e selos não mudam. `false` = ninguém da batalha
 * tinha o que recuperar (nada grava).
 */
export function recuperarNaArena(tokenIds: readonly string[], origem: OrigemDaRecuperacao): boolean {
  const cena = batalhaDaArena.getState().cenas[CENA_DA_ARENA]
  if (cena === undefined) return false
  const personagemDe = personagemDoTokenNa(cena.turnos)
  const nomeDe = nomeDoTokenNa(cena.turnos, mesaDaArena.personagens())
  const partes: Reversao[] = []
  const fichas: FichaRecuperada[] = []
  const tokensDaLinha: string[] = []
  const personagemIds: string[] = []
  for (const tokenId of new Set(tokenIds)) {
    const personagemId = personagemDe(tokenId)
    // Fora da batalha, sem ficha ou a mesma ficha em duas cartas: uma vez só.
    if (personagemId === undefined || personagemId === null || personagemIds.includes(personagemId)) continue
    let recursos: readonly RecursoQueEnche[] = []
    const naMesa = mexerNaFicha(
      mesaDaArena,
      personagemId,
      (atual, sistema) => {
        recursos = recursosQueEnchem(atual, sistema)
        return ajustesDaRecuperacao(recursos)
      },
      quemNaFicha(AUTOR_DA_ARENA),
    )
    if (naMesa === 'recusada' || naMesa === null || naMesa.length === 0) continue
    partes.push(...reversaoDaFicha(personagemId, naMesa))
    fichas.push({ nome: nomeDe(tokenId), recursos })
    tokensDaLinha.push(tokenId)
    personagemIds.push(personagemId)
  }
  const [unica] = partes
  if (unica === undefined) return false
  const reversao: Reversao = partes.length === 1 ? unica : { tipo: 'composta', partes }
  const linha: LinhaNova = { tipo: 'ficha', texto: textoDaRecuperacao(origem, fichas, cena.turnos.rodada), autor: AUTOR_DA_ARENA, tokenIds: tokensDaLinha, personagemIds, reversao }
  const batalha = batalhaDaArena.getState()
  const atual = batalha.cenas[CENA_DA_ARENA] ?? cena
  batalhaDaArena.setState({ cenas: { ...batalha.cenas, [CENA_DA_ARENA]: comMudanca(atual, atual.turnos, linha) } })
  // A vida mudou: as auras e as zonas em dia, como toda gravação da batalha faz.
  batalhaDaArena.getState().recalcularAuras(CENA_DA_ARENA)
  return true
}

/**
 * U4: o "Colocar" da invocação na arena. No mapa o mestre clica na casa; aqui
 * o invocado nasce na casa livre mais perto de quem invocou (o mestre arrasta
 * depois, como qualquer ficha do palco). Devolve o token novo; `null` = não
 * nasceu (a pendência saiu, número fora do limite, o dono fora do palco ou a
 * grade cheia), e nada muda.
 */
export function colocarInvocadoNaArena(invocacaoId: string, ajuste?: AjusteDaColocacao): string | null {
  const sessao = useArenaStore.getState().sessao
  const pendente = pendenciaPorId(batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos ?? {}, invocacaoId)
  if (sessao === null || sessao.fase !== 'lutando' || pendente === null) return null
  const dono = sessao.tokens.find((token) => token.id === pendente.donoTokenId)
  // L1: fora do corpo do Judge (2,3 casas de altura): o invocado nascia escondido embaixo dele.
  // L2: o bloco inteiro do tamanho da peça (2x2, 3x3), sem casa de outra ficha (pelo tamanho dela).
  const onde = dono === undefined ? null : blocoLivrePertoDe(sessao.tokens, dono, pendente.tamanho ?? 1, GRADES_DA_ARENA[sessao.montagem.grade], judgeDaArena())
  return onde === null ? null : batalhaDaArena.getState().colocarInvocado(CENA_DA_ARENA, invocacaoId, onde, ajuste)
}

/**
 * L2 (laboratório §3.3, Arena): as pendências da arena nascem coladas no dono, sem clique, na ordem do pedido (o "N
 * por uso" inteiro). A que não nasce (número que o mestre precisa digitar, grade cheia) fica na lista de sempre, com
 * o "Escolher". Devolve os tokens novos.
 *
 * L2 parte 2: a imagem `midia:` do cartão vira a foto do token antes de nascer (`fotoDoCartao`, a mesma do "Colocar" do
 * mapa); sem isso a criatura nascia com o disco de iniciais. As fotos saem juntas; a colocação segue a ordem do pedido.
 */
export async function colocarPendentesNaArena(): Promise<string[]> {
  const pendentes = batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.invocacoes ?? []
  const fotos = await Promise.all(pendentes.map((pendente) => fotoDoCartao(pendente.imagem)))
  const postos: string[] = []
  pendentes.forEach((pendente, indice) => {
    const tokenId = colocarInvocadoNaArena(pendente.id, { imageData: fotos[indice] ?? null })
    if (tokenId !== null) postos.push(tokenId)
  })
  return postos
}

// ───────────────────────────────────────────────────────────────────────────
// O boneco sozinho e o placar
// ───────────────────────────────────────────────────────────────────────────

/** golpeId → nome e atacante, guardados quando o golpe nasce (o golpe resolvido some dos pendentes; o efeito sai da fila). */
const nomesDosGolpes = new Map<string, NomeDoGolpe>()
let relogioDoBoneco: ReturnType<typeof setTimeout> | null = null

function guardarNomesDosGolpes(efeitos: readonly EfeitoDaBatalha[] | undefined): void {
  for (const efeito of efeitos ?? []) {
    if (efeito.tipo === 'golpe' && !nomesDosGolpes.has(efeito.golpeId)) nomesDosGolpes.set(efeito.golpeId, { nome: efeito.nome, atacanteTokenId: efeito.atacanteTokenId, alvos: efeito.alvos })
  }
}

/** Os golpes pendentes em que o boneco ainda não reagiu (`turnos.golpes` da cena). */
function esperandoOBoneco(golpes: readonly GolpeDaBatalha[] | undefined, bonecoTokenId: string): Set<string> {
  const esperando = new Set<string>()
  for (const golpe of golpes ?? []) if (golpe.alvos.some((alvo) => alvo.tokenId === bonecoTokenId && alvo.danoFinal === undefined)) esperando.add(golpe.id)
  return esperando
}

/** O contexto do placar da sessão; `null` = sem boneco. `golpes` = os pendentes da cena (o que espera o boneco fica fora). */
function contextoDoPlacar(sessao: SessaoDaArena, sistema: SistemaDeRpg | null, golpes: readonly GolpeDaBatalha[] | undefined): ContextoDoPlacar | null {
  if (sessao.boneco === null) return null
  return {
    bonecoPersonagemId: sessao.boneco.personagemId,
    bonecoTokenId: sessao.boneco.tokenId,
    idDaVida: recursoDeVida(sistema)?.id ?? null,
    idDoEscudo: sistema === null ? null : (recursoDoEscudo(sistema)?.id ?? null),
    golpes: nomesDosGolpes,
    esperando: esperandoOBoneco(golpes, sessao.boneco.tokenId),
    nomeDoToken: (tokenId) => sessao.tokens.find((token) => token.id === tokenId)?.name ?? 'Ficha',
  }
}

/** As linhas que saíram do teto do registro viram golpes congelados no placar antes de sumir. */
function congelarOsQueSairam(antes: readonly LinhaDoRegistro[], depois: readonly LinhaDoRegistro[], pendentes: readonly GolpeDaBatalha[] | undefined): void {
  // Só o teto tira linha do registro (o Desfazer só risca).
  if (depois.length < REGISTRO_MAX) return
  const ficaram = new Set(depois.map((linha) => linha.id))
  const sairam = antes.filter((linha) => !ficaram.has(linha.id))
  const sessao = useArenaStore.getState().sessao
  const ctx = sessao === null ? null : contextoDoPlacar(sessao, sistemaDaSessao(sessao), pendentes)
  if (sessao === null || ctx === null || sairam.length === 0) return
  const golpes = sairam.flatMap((linha): GolpeNoPlacar[] => {
    const golpe = golpeNoPlacar(linha, ctx)
    return golpe === null ? [] : [golpe]
  })
  if (golpes.length > 0) useArenaStore.setState({ sessao: { ...sessao, placarCongelado: [...sessao.placarCongelado, ...golpes] } })
}

/**
 * Os turnos como o último Desfazer os deixou: enquanto forem estes, o boneco (e o invocado que desvia sozinho) espera o
 * mestre. Sem isso, desfazer o "passou a vez" do Judge devolvia a vez a ele, ele a passava de novo 600 ms depois, e o
 * Desfazer nunca chegava ao golpe de antes. `null` = sem pausa.
 */
let pausaDoBoneco: TurnosDaCena | null = null

/** Chamado DEPOIS de cada Desfazer: cancela o passo já agendado e segura o boneco. */
function pausarOBoneco(): void {
  pararOBoneco()
  pausaDoBoneco = cenaDaLuta()?.turnos ?? null
}

/** O próximo passo do boneco agora; `null` = nada esperando ele (ou fora da luta, ou parado pelo Desfazer). */
function proximoPassoDoBoneco(): PassoDoBoneco | null {
  const sessao = useArenaStore.getState().sessao
  const boneco = sessao !== null && sessao.fase === 'lutando' ? sessao.boneco : null
  const cena = cenaDaLuta()
  if (pausaDoBoneco !== null) {
    if (cena?.turnos === pausaDoBoneco) return null
    pausaDoBoneco = null
  }
  // L2: o invocado que desvia sozinho (d20 + N da peça) rola antes, com ou sem boneco na luta.
  const doInvocado = sessao === null || sessao.fase !== 'lutando' || cena === undefined ? null : reacaoDosInvocados(cena.turnos)
  if (doInvocado !== null) return { tipo: 'reagir', pedido: doInvocado }
  if (sessao === null || boneco === null || cena === undefined) return null
  const caidos = tokensCaidos(cena.turnos.cartas, sessao.copias, sistemaDaSessao(sessao))
  return passoDoBoneco(cena.turnos, boneco.tokenId, boneco.reage, boneco.modificador, caidos)
}

/** Dá o passo do boneco, relido na hora (o mestre pode ter desfeito algo na espera). */
function darOPassoDoBoneco(): void {
  relogioDoBoneco = null
  const passo = proximoPassoDoBoneco()
  if (passo === null) return
  const batalha = batalhaDaArena.getState()
  // Recusado (`false`): nada muda, nenhum passo novo é agendado, e a caixa REAÇÃO do boneco fica com o mestre.
  if (passo.tipo === 'reagir') batalha.reagir(CENA_DA_ARENA, AUTOR_DA_ARENA, passo.pedido)
  else batalha.passarVez(CENA_DA_ARENA, AUTOR_DA_ARENA, passo.esperado)
}

/** Um passo por vez: com um já esperando, ou nada a fazer, não agenda outro. */
function agendarOBoneco(): void {
  if (relogioDoBoneco !== null || proximoPassoDoBoneco() === null) return
  relogioDoBoneco = setTimeout(darOPassoDoBoneco, ATRASO_DO_BONECO_MS)
}

function pararOBoneco(): void {
  if (relogioDoBoneco === null) return
  clearTimeout(relogioDoBoneco)
  relogioDoBoneco = null
}

/** A luta que acaba (Recomeçar, Voltar, Sair, outro livro): o boneco para e os nomes guardados somem. */
function encerrarALuta(): void {
  pararOBoneco()
  pausaDoBoneco = null
  nomesDosGolpes.clear()
  batalhaDaArena.getState().desligar(CENA_DA_ARENA)
  // U5: as cópias desta luta saem do registro de origem (as mecânicas presas à ficha, `ficha:<id>`).
  for (const copiaId of Object.keys(useArenaStore.getState().sessao?.origemDe ?? {})) esquecerCopiaDaFicha(copiaId)
}

// ───────────────────────────────────────────────────────────────────────────
// O Desfazer: os ajustes do Judge no registro, e o andar e o virar que voltam
// ───────────────────────────────────────────────────────────────────────────

/**
 * O ajuste do Judge no meio da luta vira linha do registro (resposta do dono de 02/11/2026: "Entra no log e desfaz"). O
 * campo grava a cada tecla (2, 25, 250): enquanto a última coisa que aconteceu ainda é um ajuste de poucos segundos, a
 * mesma linha segue contando, do número de antes ao de agora; foi e voltou, ela sai. `novas` = o que mudou na ficha dele.
 */
function escreverOAjuste(ajuste: AjusteNoRegistro, novas: readonly ParteDaFicha[]): void {
  const sessao = useArenaStore.getState().sessao
  const cena = cenaDaLuta()
  if (sessao === null || sessao.boneco === null || cena === undefined) return
  const { tokenId, personagemId } = sessao.boneco
  const ultima = cena.registro[cena.registro.length - 1]
  const topo = sessao.passos[sessao.passos.length - 1]
  const segue =
    ultima !== undefined &&
    ultima.desfeita === undefined &&
    Object.hasOwn(sessao.ajustesNoRegistro, ultima.id) &&
    Date.now() - ultima.quando < JANELA_DO_REGISTRO_MS &&
    (topo === undefined || topo.apos <= ultima.seq)
  const contado: AjusteNoRegistro = { antes: segue ? sessao.ajustesNoRegistro[ultima.id].antes : ajuste.antes, depois: ajuste.depois }
  const partes = segue && ultima.reversao.tipo === 'ficha' ? juntarPartes(ultima.reversao.partes, novas) : [...novas]
  const sistema = sistemaDaSessao(sessao)
  const texto = textoDoAjusteDoBoneco(contado, partes, { vida: recursoDeVida(sistema)?.id ?? null, escudo: sistema === null ? null : (recursoDoEscudo(sistema)?.id ?? null) })
  if (texto === null && !segue) return
  const base = segue ? { ...cena, registro: cena.registro.slice(0, -1) } : cena
  const reversao: Reversao = partes.length === 0 ? { tipo: 'composta', partes: [] } : { tipo: 'ficha', personagemId, partes }
  const depois = comMudanca(base, cena.turnos, texto === null ? null : { ...(segue ? { id: ultima.id } : {}), tipo: 'ficha', texto, autor: AUTOR_DA_ARENA, tokenIds: [tokenId], personagemIds: [personagemId], reversao })
  const linhaId = texto === null ? undefined : depois.registro[depois.registro.length - 1]?.id
  const outros = Object.fromEntries(Object.entries(sessao.ajustesNoRegistro).filter(([id]) => !segue || id !== ultima.id))
  useArenaStore.setState({ sessao: { ...sessao, ajustesNoRegistro: linhaId === undefined ? outros : { ...outros, [linhaId]: contado } } })
  trocarACena(depois)
  batalhaDaArena.getState().recalcularAuras(CENA_DA_ARENA)
}

/** A linha de um ajuste do Judge foi riscada: a ficha já voltou por ela; aqui voltam os campos (a reação, a vida infinita, o modificador). */
function voltarOsAjustesDesfeitos(registro: readonly LinhaDoRegistro[]): void {
  const sessao = useArenaStore.getState().sessao
  if (sessao === null) return
  const riscadas = registro.filter((linha) => linha.desfeita !== undefined && Object.hasOwn(sessao.ajustesNoRegistro, linha.id))
  if (riscadas.length === 0) return
  const fora = new Set(riscadas.map((linha) => linha.id))
  const ajustes = riscadas.reduceRight((agora, linha) => ajustesDeVolta(agora, sessao.ajustesNoRegistro[linha.id]), sessao.montagem.boneco)
  const ajustesNoRegistro = Object.fromEntries(Object.entries(sessao.ajustesNoRegistro).filter(([linhaId]) => !fora.has(linhaId)))
  useArenaStore.setState({ sessao: { ...sessao, montagem: { ...sessao.montagem, boneco: ajustes }, boneco: sessao.boneco === null ? null : { ...sessao.boneco, ...ajustes }, ajustesNoRegistro } })
}

/** Põe o passo na pilha, depois que tudo o que ele causou já aconteceu. */
function empilhar(passo: PassoDaArena): void {
  const sessao = useArenaStore.getState().sessao
  if (sessao !== null) useArenaStore.setState({ sessao: { ...sessao, passos: comPasso(sessao.passos, passo) } })
}

/** O caminho (ou a trilha) de uma ficha de volta ao de antes; sem valor antes, ela sai da conta. */
function comOValorDeAntes<V>(porToken: Readonly<Record<string, V>>, tokenId: string, antes: V | undefined): Record<string, V> {
  const { [tokenId]: _agora, ...outros } = porToken
  return antes === undefined ? outros : { ...outros, [tokenId]: antes }
}

/** Volta um passo da pilha: as linhas que ele escreveu, as fichas (as que ainda estão onde ele as pôs), o caminho e o Judge. */
function voltarOPasso(passo: PassoDaArena): void {
  if (passo.tipo === 'andar') for (const linhaId of [...passo.linhas].reverse()) batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linhaId, AUTOR_DA_ARENA)
  const sessao = useArenaStore.getState().sessao
  if (sessao === null) return
  const tokens = sessao.tokens.map((token): Token => {
    if (passo.tipo === 'virar') return token.id === passo.tokenId ? { ...token, rotation: passo.antes } : token
    const andou = passo.fichas.find((ficha) => ficha.tokenId === token.id)
    return andou !== undefined && token.x === andou.para.x && token.y === andou.para.y ? { ...token, x: andou.de.x, y: andou.de.y } : token
  })
  useArenaStore.setState({ sessao: { ...sessao, tokens, passos: sessao.passos.filter((candidato) => candidato !== passo) } })
  const cena = cenaDaLuta()
  if (passo.tipo !== 'andar' || cena === undefined) return
  trocarACena({
    ...cena,
    caminhos: comOValorDeAntes(cena.caminhos, passo.tokenId, passo.caminho),
    trilhas: comOValorDeAntes(cena.trilhas, passo.tokenId, passo.trilha),
    turnos: turnosAntesDoAndar(cena.turnos, passo),
    rev: cena.rev + 1,
    turnosRev: cena.turnosRev + 1,
  })
  if (passo.judge !== null && cena.judge?.x === passo.judge.para.x && cena.judge.y === passo.judge.para.y) batalhaDaArena.getState().moverJudge(CENA_DA_ARENA, passo.judge.de.x, passo.judge.de.y)
  batalhaDaArena.getState().recalcularAuras(CENA_DA_ARENA)
}

// ───────────────────────────────────────────────────────────────────────────
// A store
// ───────────────────────────────────────────────────────────────────────────

/**
 * Agarrão completo (pedido de 30/11/2026, parte 4): quem segura (`tokenId`) andou de `de` para `para`; quem ele arrasta
 * (`arrastadosPor`) anda o mesmo tanto, ou vai para a casa que ele deixou quando a do mesmo passo está ocupada ou fora da
 * grade. Sem arrastado = os MESMOS tokens.
 */
function comOsArrastados(tokens: Token[], turnos: TurnosDaCena | undefined, tokenId: string, de: { x: number; y: number }, para: { x: number; y: number }, grade: GradeDaArena): Token[] {
  const quem = turnos === undefined ? null : (personagemDoTokenNa(turnos)(tokenId) ?? null)
  const arrastados = quem === null || turnos === undefined ? [] : arrastadosPor(turnos.selos, quem).filter((id) => id !== tokenId)
  let depois = tokens
  for (const id of arrastados) {
    const preso = depois.find((candidato) => candidato.id === id)
    if (preso === undefined) continue
    const dentro = (ponto: { x: number; y: number }): boolean => {
      const casa = casaSobOPonto(ponto)
      return casa.col >= 0 && casa.row >= 0 && casa.col < grade.colunas && casa.row < grade.linhas
    }
    const destino = [{ x: preso.x + para.x - de.x, y: preso.y + para.y - de.y }, de].find((ponto) => dentro(ponto) && !casaOcupadaNaArena(depois, id, ponto))
    if (destino !== undefined) depois = depois.map((candidato) => (candidato.id === id ? { ...candidato, x: destino.x, y: destino.y } : candidato))
  }
  return depois
}

/** L4 (9b-SOS (a)): os graus de cada frente (norte 0, leste 90, sul 180, oeste 270), a conta de `direcaoDaRotacao`. */
const QUARTO_DE_VOLTA_DA_FRENTE = 90

export const useArenaStore = create<ArenaState>()((set, get) => {
  /** Muda a montagem (só montando). A mesma montagem de volta = nada. */
  const mudarMontagem = (mudar: (montagem: MontagemDaArena) => MontagemDaArena): void => {
    const sessao = get().sessao
    if (sessao === null || sessao.fase !== 'montando') return
    const montagem = mudar(sessao.montagem)
    if (montagem !== sessao.montagem) set({ sessao: { ...sessao, montagem } })
  }

  /**
   * Começa (ou recomeça) a luta da montagem da sessão com as fichas reais de
   * AGORA: cópias, boneco, tokens, a batalha ligada pela Agilidade e o Judge
   * no lugar. Nada muda se a montagem não está pronta ou o livro não tem
   * sistema no computador.
   */
  const comecar = (sessao: SessaoDaArena, fichas: readonly Personagem[]): boolean => {
    const sistema = sistemaDaSessao(sessao)
    if (sistema === null || !montagemPronta(sessao.montagem, fichas)) return false
    const montadas = copiasDaMontagem(sessao.montagem, fichas)
    if (montadas.length === 0) return false
    // L1: as fichas ligadas como companion também viram cópia, fora da grade (entram coladas no dono depois de ligar).
    const { copias, companions } = comOsCompanionsCopiados(montadas, fichas)
    const grade = GRADES_DA_ARENA[sessao.montagem.grade]
    // A aura vem do token da mesma ficha na cena aberta do mapa (pedido de 14/11/2026: "herda do mapa").
    const tokensDaCena = useMapStore.getState().map.tokens
    const naGrade: FichaNaGrade[] = copias.map((copia) => {
      const aura = auraDaFichaNaCena(tokensDaCena, copia.origem)
      return aura === undefined ? { personagem: copia.personagem, lado: copia.lado } : { personagem: copia.personagem, lado: copia.lado, aura }
    })
    const ajustes = ajustesValidos(sessao.montagem.boneco)
    const fichaBoneco = sessao.montagem.modo === 'boneco' ? fichaDoBoneco(sistema, ajustes, novoIdDeCopia()) : null
    if (fichaBoneco !== null) naGrade.push({ personagem: fichaBoneco, lado: 'boneco' })
    const { tokens, ladoDe } = tokensDaArena(naGrade, grade)
    const tokenDoBoneco = fichaBoneco === null ? undefined : tokens.find((token) => token.characterId === fichaBoneco.id)
    const boneco: BonecoDaArena | null = fichaBoneco === null || tokenDoBoneco === undefined ? null : { ...ajustes, tokenId: tokenDoBoneco.id, personagemId: fichaBoneco.id }
    const personagens = [...naGrade.map((ficha) => ficha.personagem), ...companions.map((companion) => companion.personagem)]
    const todasAsCopias = [...copias, ...companions]

    encerrarALuta()
    // U5: cada cópia diz de qual ficha veio, ANTES de ligar: a regra presa à ficha (a esquiva normal da Ryoko, a pergunta da
    // arma do Siegfried) vale na cópia desde a primeira vez.
    for (const copia of todasAsCopias) registrarCopiaDaFicha(copia.personagem.id, copia.origem)
    // A sessão vem ANTES de ligar: a ordem pela Agilidade lê as cópias pela mesa da arena.
    set({
      sessao: {
        ...sessao,
        fase: 'lutando',
        copias: personagens,
        origemDe: Object.fromEntries(todasAsCopias.map((copia) => [copia.personagem.id, copia.origem])),
        tokens,
        ladoDe,
        boneco,
        placarCongelado: [],
        passos: [],
        ajustesNoRegistro: {},
      },
    })
    const batalha = batalhaDaArena.getState()
    const combatentes = combatentesIniciais(tokens, personagens, sistema, new Set(tokens.map((token) => token.id)))
    batalha.ligar(CENA_DA_ARENA, {}, { combatentes, regras: null, desempate: 'd20' })
    // O Judge: no modo boneco ele É o boneco; nos dois lados, árbitro perto da 1ª ficha da ordem, sem o corpo (2,3 casas)
    // tapar ninguém nem passar da borda de cima (L1). Ele entra ANTES dos companions: eles nascem fora do corpo dele.
    const primeiraId = batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.cartas[0]?.tokenId
    const primeira = tokens.find((token) => token.id === primeiraId) ?? null
    const judge = tokenDoBoneco ?? judgeDoArbitro(primeira, grade, tokens)
    batalhaDaArena.getState().moverJudge(CENA_DA_ARENA, judge.x, judge.y)
    entrarComOsCompanions(sistema)
    return true
  }

  return {
    sessao: null,

    abrir: (sistemaId) => {
      const sessao = get().sessao
      if (sessao !== null && sessao.sistemaId === sistemaId) return
      if (sessao !== null) encerrarALuta()
      set({ sessao: sessaoNova(sistemaId) })
    },

    escolher: (personagemId, lado, vezes) => mudarMontagem((montagem) => comEscolha(montagem, personagemId, lado, vezes)),

    tirar: (personagemId, lado) => mudarMontagem((montagem) => semEscolha(montagem, personagemId, lado)),

    trocarModo: (modo) => mudarMontagem((montagem) => (montagem.modo === modo ? montagem : { ...montagem, modo })),

    trocarGrade: (grade) => mudarMontagem((montagem) => (montagem.grade === grade ? montagem : { ...montagem, grade })),

    lutar: (fichas) => {
      const sessao = get().sessao
      if (sessao === null || sessao.fase !== 'montando') return false
      return comecar(sessao, fichas)
    },

    moverFicha: (tokenId, x, y) => {
      const sessao = get().sessao
      const token = sessao?.tokens.find((candidato) => candidato.id === tokenId)
      if (sessao === null || sessao.fase !== 'lutando' || token === undefined || !Number.isFinite(x) || !Number.isFinite(y)) return false
      const grade = GRADES_DA_ARENA[sessao.montagem.grade]
      // Sem paredes nem terreno na arena (fora da 1ª entrega); outra ficha ocupa a casa. L7 (MUR): a Muralha é parede (o andar dá a volta).
      const paredes = paredesDaMuralha(casasDaMuralha(batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.zonas), CASA_DA_ARENA)
      const passo = passoEmBatalha({
        grid: CASA_DA_ARENA,
        colunas: grade.colunas,
        linhas: grade.linhas,
        de: { x: token.x, y: token.y },
        para: { x, y },
        tamanho: token.size,
        passoMaximo: null,
        paredesDoHost: paredes,
        paredesDoJogador: paredes,
        noChao: () => true,
        ocupada: (ponto) => casaOcupadaNaArena(sessao.tokens, tokenId, ponto),
      })
      if (!passo.ok || (passo.x === token.x && passo.y === token.y)) return false
      const andou = sessao.tokens.map((candidato) => (candidato.id === tokenId ? { ...candidato, x: passo.x, y: passo.y } : candidato))
      const batalha = batalhaDaArena.getState()
      const antes = cenaDaLuta()
      const tokens = comOsArrastados(andou, antes?.turnos, tokenId, { x: token.x, y: token.y }, { x: passo.x, y: passo.y }, grade)
      set({ sessao: { ...sessao, tokens } })
      // Agarrão completo (parte 4): o registro diz quem foi arrastado. A linha não guarda o que voltar: o andar inteiro, com
      // quem foi arrastado, volta pelo passo (`sessao.passos`).
      const arrastados = tokens.filter((depois) => depois.id !== tokenId && andou.find((antes) => antes.id === depois.id) !== depois)
      if (antes !== undefined && arrastados.length > 0) {
        const nomeDe = nomeDoTokenNa(antes.turnos, mesaDaArena.personagens())
        const linha: LinhaNova = { tipo: 'selo', texto: `${nomeDe(tokenId)} arrastou ${arrastados.map((arrastado) => nomeDe(arrastado.id)).join(', ')}`, autor: AUTOR_DA_ARENA, tokenIds: [tokenId, ...arrastados.map((arrastado) => arrastado.id)], reversao: { tipo: 'composta', partes: [] } }
        trocarACena(comMudanca(antes, antes.turnos, linha))
      }
      if (passo.blocos > 0) batalha.somarCaminho(CENA_DA_ARENA, tokenId, passo.blocos, passo.caminho)
      // O boneco anda e o Judge (que é ele) vai junto; o árbitro sai da frente de quem andou (e de quem foi arrastado).
      if (sessao.boneco !== null && sessao.boneco.tokenId === tokenId) batalha.moverJudge(CENA_DA_ARENA, passo.x, passo.y)
      else arbitroSaiDaFrente()
      const depois = cenaDaLuta()
      if (antes !== undefined && depois !== undefined) {
        const seq = proximoSeq(antes.registro)
        empilhar({
          tipo: 'andar',
          tokenId,
          fichas: quemAndou(sessao.tokens, tokens),
          judge: andouDe(antes.judge, depois.judge),
          caminho: antes.caminhos[tokenId],
          trilha: antes.trilhas[tokenId],
          dentroDasZonas: Object.fromEntries((antes.turnos.zonas ?? []).map((zona) => [zona.id, zona.dentro])),
          gasto: gastoDoAndar(antes.turnos, depois.turnos),
          // A linha sozinha (a aura, a zona sem teste) fica de fora: ao voltar a ficha, elas se acertam de novo.
          linhas: depois.registro.filter((linha) => linha.seq >= seq && linha.causa !== 'sozinha').map((linha) => linha.id),
          apos: proximoSeq(depois.registro),
        })
      }
      return true
    },

    virarFicha: (tokenId, frente) => {
      const sessao = get().sessao
      const token = sessao?.tokens.find((candidato) => candidato.id === tokenId)
      if (sessao === null || sessao.fase !== 'lutando' || token === undefined || direcaoDaRotacao(token.rotation) === frente) return false
      const rotation = DIRECOES.indexOf(frente) * QUARTO_DE_VOLTA_DA_FRENTE
      set({ sessao: { ...sessao, tokens: sessao.tokens.map((candidato) => (candidato.id === tokenId ? { ...candidato, rotation } : candidato)) } })
      empilhar({ tipo: 'virar', tokenId, antes: token.rotation, apos: proximoSeq(cenaDaLuta()?.registro ?? []) })
      return true
    },

    ajustarBoneco: (ajuste) => {
      const sessao = get().sessao
      if (sessao === null) return
      const ajustes = juntarAjustes(sessao.montagem.boneco, ajuste)
      const montagem: MontagemDaArena = { ...sessao.montagem, boneco: ajustes }
      if (sessao.boneco === null) {
        set({ sessao: { ...sessao, montagem } })
        return
      }
      set({ sessao: { ...sessao, montagem, boneco: { ...sessao.boneco, ...ajustes } } })
      // Só o que foi pedido: trocar o Escudo no meio da luta não enche a vida de volta.
      const naFicha = { vida: ajuste.infinito !== undefined || ajuste.hp !== undefined, escudo: ajuste.escudo !== undefined }
      const partes = naFicha.vida || naFicha.escudo ? trocarFicha(mesaDaArena, sessao.boneco.personagemId, (atual, sistema) => comAjustesDoBoneco(atual, sistema, ajustes, naFicha)) : null
      escreverOAjuste({ antes: ajustesValidos(sessao.montagem.boneco), depois: ajustes }, partes === null || partes === 'recusada' ? [] : partes)
      // "Parado" ↔ "d20" pode destravar um golpe que espera o boneco, também depois de um Desfazer.
      pausaDoBoneco = null
      agendarOBoneco()
    },

    desfazer: () => {
      const sessao = get().sessao
      const cena = cenaDaLuta()
      const proximo = sessao === null || sessao.fase !== 'lutando' || cena === undefined ? null : proximoDesfazer(sessao, cena.registro)
      if (proximo === null) return null
      if (proximo.tipo === 'passo') voltarOPasso(proximo.passo)
      else if (!batalhaDaArena.getState().desfazer(CENA_DA_ARENA, proximo.linhaId, AUTOR_DA_ARENA)) return null
      pausarOBoneco()
      return proximo.texto
    },

    desfazerLinha: (linhaId) => {
      const sessao = get().sessao
      const cena = cenaDaLuta()
      const proximo = sessao === null || cena === undefined ? null : proximoDesfazer(sessao, cena.registro)
      // "Ana arrastou o Judge" é a linha do próprio andar: se ele ainda é a última coisa que aconteceu, voltam os dois.
      if (proximo?.tipo === 'passo' && proximo.passo.tipo === 'andar' && proximo.passo.fichas.length > 1 && proximo.passo.linhas[0] === linhaId) return get().desfazer() !== null
      const ok = batalhaDaArena.getState().desfazer(CENA_DA_ARENA, linhaId, AUTOR_DA_ARENA)
      if (ok) pausarOBoneco()
      return ok
    },

    ligarRecuperacaoNaRodada: (quem, liga) => {
      // Na montagem e na luta (a montagem fica guardada na luta): sem linha no registro, vale na próxima rodada nova.
      const sessao = get().sessao
      if (sessao === null) return
      const montagem = comRecuperacaoNaRodada(sessao.montagem, quem, liga)
      if (montagem !== sessao.montagem) set({ sessao: { ...sessao, montagem } })
    },

    recomecar: (fichas) => {
      const sessao = get().sessao
      return sessao === null ? false : comecar(sessao, fichas)
    },

    voltarAMontagem: () => {
      const sessao = get().sessao
      if (sessao === null || sessao.fase === 'montando') return
      encerrarALuta()
      set({ sessao: semALuta(sessao) })
    },

    sair: () => {
      if (get().sessao === null) return
      encerrarALuta()
      set({ sessao: null })
    },
  }
})

// Cada mudança da batalha da arena: guarda os nomes dos golpes, congela o que sai do registro, devolve o ajuste desfeito e agenda o boneco.
batalhaDaArena.subscribe((estado, anterior) => {
  const cena = estado.cenas[CENA_DA_ARENA]
  if (cena === undefined) return
  guardarNomesDosGolpes(cena.efeitos)
  const antes = anterior.cenas[CENA_DA_ARENA]
  if (antes !== undefined && antes.registro !== cena.registro) {
    congelarOsQueSairam(antes.registro, cena.registro, cena.turnos.golpes)
    voltarOsAjustesDesfeitos(cena.registro)
  }
  if (antes !== undefined && cena.turnos.rodada > antes.turnos.rodada) recuperarNaRodada(cena.turnos.rodada)
  agendarOBoneco()
})

/**
 * O "Recupera tudo no começo de cada rodada" (pedido de 30/11/2026): a rodada subiu = quem tem a chave ligada volta ao
 * HP, SP e Escudo cheios, numa linha curta só (`tokensQueRecuperamNaRodada`: o Judge com a chave dele; P5, no modo
 * "Dois lados", a ficha com a chave do menu da carta ou a luta inteira). Numa microtarefa, depois da ação que virou a
 * rodada: ela ainda escreve as linhas do começo da vez (e as junta ao Desfazer dela); a recuperação entra depois, numa
 * linha própria. A rodada já mudou de novo (o Desfazer da vez) ou ninguém tem a chave: nada.
 */
function recuperarNaRodada(rodada: number): void {
  queueMicrotask(() => {
    const sessao = useArenaStore.getState().sessao
    if (sessao === null || batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.rodada !== rodada) return
    const tokenIds = tokensQueRecuperamNaRodada(sessao)
    if (tokenIds.length > 0) recuperarNaArena(tokenIds, 'rodada')
  })
}

/**
 * O placar do modo boneco (`PlacarDoBoneco`): cada golpe que tirou algo dele,
 * o total e a média por rodada, do registro não desfeito mais os congelados.
 * `null` = fora da luta ou modo "lados".
 */
export function usePlacarDaArena(): ContaDoPlacar | null {
  const sessao = useArenaStore((state) => state.sessao)
  const registro = batalhaDaArena((state) => state.cenas[CENA_DA_ARENA]?.registro)
  const rodada = batalhaDaArena((state) => state.cenas[CENA_DA_ARENA]?.turnos.rodada)
  const golpes = batalhaDaArena((state) => state.cenas[CENA_DA_ARENA]?.turnos.golpes)
  const biblioteca = useRpgStore((state) => state.biblioteca)
  return useMemo(() => {
    if (sessao === null || registro === undefined || rodada === undefined) return null
    const ctx = contextoDoPlacar(sessao, sistemaPorId(biblioteca, sessao.sistemaId) ?? null, golpes)
    return ctx === null ? null : placarDoBoneco(registro, ctx, sessao.placarCongelado, rodada)
  }, [sessao, registro, rodada, golpes, biblioteca])
}
