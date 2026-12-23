import { ajudaDaFicha, alargarDoAtributo } from '../lib/fechaduras/atributo'
import type { AtributoDoSistema } from '../lib/sistemaDeRpg'
import { duracaoFalada, fechaduraEmDia, rodadasFaladas, seloDaFechadura, senhaConfere, senhaTravada, comMaisUmErro, tentativasQueSobram } from '../lib/fechaduras/fechadura'
import { mochilaSemUm, mochilaSemUmDaVaga, NOME_DO_LOCK_PICK, temLockPick, vagaDaPeca } from '../lib/fechaduras/lockPick'
import { CHANCE_DE_QUEBRAR, NOME_DA_DIFICULDADE, NOME_DA_FECHADURA, type Fechadura, type JogadaNaFechadura } from '../lib/fechaduras/tipos'
import type { ResultadoDaTentativa } from '../lib/fechaduras/tentativas'
import { fichaComMochila } from '../lib/mochila/juncao'
import type { Personagem } from '../lib/personagem'
import { moedasDe } from '../lib/troca'
import { progressoInicial } from '../puzzles/motor'
import type { CarriedItem, DoorState, Token } from '../types/map'
import type { PuzzleMotivoDaRecusa } from './protocoloDoPuzzle'
import { fichaDoBoneco, mochilaQueConta, quemEhOBoneco, type AppliedPuzzle, type AvisoDoPuzzle } from './puzzleNoHost'

/**
 * FECHADURAS NO HOST (docs/design/fechaduras/PLANO.md, "Via de rede"): a regra
 * pura de quem tenta abrir uma porta trancada. A sessão (`hostSession`) acha a
 * porta, as fichas dele encostadas e o fôlego, e chama daqui; o resultado vira
 * a resposta pelo fio do puzzle e o `AppliedPuzzle` que destranca e abre a
 * porta, tira o lock pick quebrado ou a peça gasta e grava os erros da senha.
 *
 * Confiança: nos jogos de destreza o "venceu" vem da tela do jogador (LAN entre
 * amigos); a senha é a exceção e nunca sai do host.
 */

export interface PedidoNaFechadura {
  wallId: string
  /** A porta no mapa do mestre. */
  door: DoorState
  /** As fichas dele encostadas na porta, no mapa do mestre, sem as paradas: a primeira age. */
  fichas: readonly Token[]
  /** Havia ficha dele encostada, mas todas paradas. */
  paradas: boolean
  personagens: readonly Personagem[]
  /** Os atributos do sistema da aventura (vazio = sem sistema): o host refaz a conta do atributo que ajuda. */
  atributosDoSistema: readonly AtributoDoSistema[]
  /** `null` = ele abriu o minigame (o host recusa cedo o que já se sabe). */
  jogada: JogadaNaFechadura | null
  nomeDoJogador: string
  agora: number
  /** A rodada da batalha na cena da porta (G4, a trava da Senha por rodadas); ausente = fora de batalha. */
  rodada?: number
  /** G5: o id que o host deu à batalha dessa rodada; outra batalha não herda a trava. Ausente = fora de batalha. */
  batalha?: string
  /** Até quando (ms do host) esta ficha está sem fôlego nesta porta; ausente = descansada. */
  semFolegoAte?: number
  /** Sorteio do host, 0 a 1: a quebra do lock pick. */
  sorteio: number
}

type Aplicado = Omit<AppliedPuzzle, 'sceneId'>

/** A linha da tentativa para o registro da página Jogos (`lib/fechaduras/tentativas.ts`); a sessão põe quem, onde e quando. */
export interface RegistroDaTentativa {
  resultado: ResultadoDaTentativa
  /** O nome da ficha que tentou. */
  ficha: string
  texto: string
}

export type RespostaDaFechadura =
  | { ok: false; motivo: PuzzleMotivoDaRecusa }
  | { ok: true; tipo: 'entrou' }
  | { ok: true; tipo: 'falhou'; texto: string; barulho: boolean; aplicado: Aplicado | null; semFolegoAte?: number; registro: RegistroDaTentativa }
  | { ok: true; tipo: 'abriu'; por: string; texto: string; aplicado: Aplicado; registro: RegistroDaTentativa }

const TEXTO_DE_ABRIU = 'A fechadura cedeu. A porta abriu.'
const TEXTO_DE_FALHOU = 'Não abriu. Tente de novo.'

/** O que muda na mochila de quem age, no formato do `AppliedPuzzle`: a ficha de personagem ou o boneco sem ficha. */
function mochilaGravada(token: Token, ficha: Personagem | null, mochila: readonly CarriedItem[]): Pick<Aplicado, 'personagens' | 'mochilasDosBonecos'> {
  if (ficha !== null) return { personagens: [fichaComMochila(ficha, mochila, moedasDe(ficha))], mochilasDosBonecos: [] }
  return { personagens: [], mochilasDosBonecos: [{ tokenId: token.id, mochila: [...mochila] }] }
}

function aplicadoDaPorta(wallId: string, partes: Partial<Aplicado> & { aviso: AvisoDoPuzzle }): Aplicado {
  // O selo não é desafio do mapa: o progresso não grava nada (`mapaComProgressoDoPuzzle` não acha o id).
  return { desafioId: seloDaFechadura(wallId), progresso: progressoInicial({ encaixes: [] }), personagens: [], mochilasDosBonecos: [], ...partes }
}

function aviso(wallId: string, tipo: AvisoDoPuzzle['tipo'], titulo: string, linhas: string[]): AvisoDoPuzzle {
  return { desafioId: seloDaFechadura(wallId), tipo, titulo, linhas }
}

function plural(n: number): string {
  return n === 1 ? 'Resta 1 tentativa' : `Restam ${n} tentativas`
}

/** O que já se sabe antes de jogar: porta, alcance, fôlego, trava e o lock pick. `null` = pode. */
function recusaDeEntrada(p: PedidoNaFechadura, fechadura: Fechadura, mochila: readonly CarriedItem[]): PuzzleMotivoDaRecusa | null {
  if (p.semFolegoAte !== undefined && p.semFolegoAte > p.agora) return 'sem_folego'
  if (fechadura.tipo === 'senha' && senhaTravada(fechadura, p.agora, p.rodada, p.batalha)) return motivoDaTrava(fechadura)
  if (fechadura.tipo === 'lockpick' && !temLockPick(mochila)) return 'sem_lock_pick'
  return null
}

/** Por que a Senha travada recusa: por rodadas, por tempo, ou até o mestre destravar. */
function motivoDaTrava(fechadura: Fechadura): PuzzleMotivoDaRecusa {
  if (fechadura.travaRodadas !== undefined && fechadura.travadaNaRodada !== undefined) return 'fechadura_travada_por_rodadas'
  if (fechadura.travaS !== undefined && fechadura.travadaAte !== undefined) return 'fechadura_travada_por_tempo'
  return 'fechadura_travada'
}

/** A trava que o erro acabou de ligar, dita: "por 30 s", "por 2 rodadas"; `null` = até o mestre destravar. */
function quantoATravaDura(nova: Fechadura): string | null {
  if (nova.travaS !== undefined) return `por ${duracaoFalada(nova.travaS)}`
  if (nova.travaRodadas !== undefined && nova.travadaNaRodada !== undefined) return `por ${rodadasFaladas(nova.travaRodadas)}`
  return null
}

/** A folga da conta em ponto flutuante: o mesmo alargar feito na tela e no host. */
const FOLGA_DO_ALARGAR = 1e-6

/**
 * O alargar que a tela usou cabe no que a ficha dá, pela mesma conta
 * (`ajudaDaFicha`)? Menos é sempre aceito (a tela tirou a ajuda ao abrir, e a
 * ficha pode ter crescido); mais, não: era confiar na tela (G3, item 5).
 */
function alargarConfere(fechadura: Fechadura, ficha: Personagem | null, atributosDoSistema: readonly AtributoDoSistema[], usado: number | undefined): boolean {
  if (usado === undefined) return true
  const daFicha = ficha === null ? 0 : alargarDoAtributo(ajudaDaFicha(fechadura, ficha, atributosDoSistema))
  return usado <= daFicha + FOLGA_DO_ALARGAR
}

export function agirNaFechadura(p: PedidoNaFechadura): RespostaDaFechadura {
  if (!p.door.locked) return { ok: false, motivo: 'porta_destrancada' }
  if (p.door.fechadura === undefined) return { ok: false, motivo: 'indisponivel' }
  // A trava por tempo ou por rodadas que já passou devolve as tentativas cheias antes de tudo.
  const fechadura = fechaduraEmDia(p.door.fechadura, p.agora, p.rodada, p.batalha)
  const token = p.fichas[0]
  if (token === undefined) return { ok: false, motivo: p.paradas ? 'congelado' : 'longe' }
  const ficha = fichaDoBoneco(token, p.personagens)
  const mochila = mochilaQueConta(token, ficha)
  const recusa = recusaDeEntrada(p, fechadura, mochila)
  if (recusa !== null) return { ok: false, motivo: recusa }
  const jogada = p.jogada
  if (jogada === null) return { ok: true, tipo: 'entrou' }
  const por = quemEhOBoneco(token).nome
  // Na Senha só a senha abre; nos outros tipos não há senha a conferir.
  if ((fechadura.tipo === 'senha') !== (jogada.resultado === 'senha') && jogada.resultado !== 'falhou') return { ok: false, motivo: 'indisponivel' }
  switch (jogada.resultado) {
    case 'senha':
      return senhaConfere(fechadura, jogada.senha) ? abriu(p, fechadura, por, {}) : senhaErrada(p, fechadura, por)
    case 'venceu': {
      if (!alargarConfere(fechadura, ficha, p.atributosDoSistema, jogada.alargar)) return { ok: false, motivo: 'atributo_nao_confere' }
      const peca = fechadura.tipo === 'mecanismo' ? fechadura.peca : undefined
      if (peca === undefined) return abriu(p, fechadura, por, {})
      // A peça escolhida na lista confere pelo item do Acervo; a porta de antes dela, pelo nome.
      const vaga = vagaDaPeca(mochila, fechadura)
      if (vaga === undefined) return { ok: false, motivo: 'sem_a_peca' }
      return abriu(p, fechadura, por, mochilaGravada(token, ficha, mochilaSemUmDaVaga(mochila, vaga)), `${peca} ficou no mecanismo.`)
    }
    case 'falhou':
      return falhou(p, fechadura, token, ficha, mochila)
  }
}

function abriu(p: PedidoNaFechadura, fechadura: Fechadura, por: string, mochilas: Partial<Aplicado>, linhaExtra?: string): RespostaDaFechadura {
  const linhas = [`${NOME_DA_FECHADURA[fechadura.tipo]}, ${NOME_DA_DIFICULDADE[fechadura.dificuldade]}.`, ...(linhaExtra === undefined ? [] : [linhaExtra])]
  const aplicado = aplicadoDaPorta(p.wallId, { ...mochilas, abrirPorta: p.wallId, aviso: aviso(p.wallId, 'resolveu', `${p.nomeDoJogador} abriu a porta`, linhas) })
  return { ok: true, tipo: 'abriu', por, texto: TEXTO_DE_ABRIU, aplicado, registro: { resultado: 'abriu', ficha: por, texto: linhas.join(' ') } }
}

/** Uma senha errada: a fechadura com mais um erro, o que o jogador lê e o que o mestre lê. A porta e o objeto (`senhaDoObjetoNoHost`) usam a mesma. */
export function erroDaSenha(fechadura: Fechadura, quando: Pick<PedidoNaFechadura, 'agora' | 'rodada' | 'batalha'>, dita: { oQue: 'senha' | 'combinação'; onde: string }): { nova: Fechadura; travou: boolean; texto: string; linhas: string[] } {
  const nova = comMaisUmErro(fechadura, quando.agora, quando.rodada, quando.batalha)
  const travou = senhaTravada(nova, quando.agora, quando.rodada, quando.batalha)
  const sobram = tentativasQueSobram(nova)
  const dura = quantoATravaDura(nova)
  const { onde } = dita
  const errada = dita.oQue === 'senha' ? 'Senha errada.' : 'Combinação errada.'
  const texto = travou ? (dura === null ? `${errada} A fechadura travou.` : `${errada} A fechadura travou ${dura}.`) : sobram === null ? errada : `${errada} ${plural(sobram)}.`
  // A trava por rodadas que pegou fora da batalha: não há rodada para contar, e o mestre lê por quê.
  const semRodada = nova.travaRodadas !== undefined && dura === null ? `A fechadura travou: fora da batalha as rodadas não passam; destrave ${onde}.` : null
  const linhas = travou ? [semRodada ?? (dura === null ? `A fechadura travou: destrave ${onde}.` : `A fechadura travou ${dura} (ou destrave ${onde}).`)] : [texto]
  return { nova, travou, texto, linhas }
}

function senhaErrada(p: PedidoNaFechadura, fechadura: Fechadura, por: string): RespostaDaFechadura {
  const { nova, travou, texto, linhas } = erroDaSenha(fechadura, p, { oQue: 'senha', onde: 'no editor da porta' })
  const aplicado = aplicadoDaPorta(p.wallId, { fechadura: { wallId: p.wallId, fechadura: nova }, aviso: aviso(p.wallId, 'errou', `${p.nomeDoJogador} errou a senha`, linhas) })
  return { ok: true, tipo: 'falhou', texto, barulho: false, aplicado, registro: { resultado: travou ? 'travou' : 'senha_errada', ficha: por, texto } }
}

function falhou(p: PedidoNaFechadura, fechadura: Fechadura, token: Token, ficha: Personagem | null, mochila: readonly CarriedItem[]): RespostaDaFechadura {
  const por = quemEhOBoneco(token).nome
  if (fechadura.tipo === 'lockpick' && fechadura.quebra !== false && p.sorteio < CHANCE_DE_QUEBRAR[fechadura.dificuldade]) {
    const aplicado = aplicadoDaPorta(p.wallId, {
      ...mochilaGravada(token, ficha, mochilaSemUm(mochila, NOME_DO_LOCK_PICK)),
      aviso: aviso(p.wallId, 'errou', `${p.nomeDoJogador} quebrou um ${NOME_DO_LOCK_PICK}`, [`Na fechadura ${NOME_DA_DIFICULDADE[fechadura.dificuldade]}.`]),
    })
    return { ok: true, tipo: 'falhou', texto: `Seu ${NOME_DO_LOCK_PICK} quebrou.`, barulho: false, aplicado, registro: { resultado: 'quebrou', ficha: por, texto: `Quebrou um ${NOME_DO_LOCK_PICK} na fechadura.` } }
  }
  if (fechadura.tipo === 'arrombar') {
    const semFolegoAte = fechadura.cansaS === undefined ? undefined : p.agora + fechadura.cansaS * 1000
    const texto = fechadura.cansaS === undefined ? 'A porta aguentou.' : `A porta aguentou. Recupere o fôlego por ${fechadura.cansaS} s.`
    const barulho = fechadura.barulho !== false
    const aplicado = barulho ? aplicadoDaPorta(p.wallId, { aviso: aviso(p.wallId, 'errou', `Barulho: ${p.nomeDoJogador} tentou arrombar uma porta`, ['A porta aguentou.']) }) : null
    const registro: RegistroDaTentativa = barulho ? { resultado: 'barulho', ficha: por, texto: 'A porta aguentou. Fez barulho.' } : { resultado: 'nao_abriu', ficha: por, texto }
    return { ok: true, tipo: 'falhou', texto, barulho, aplicado, registro, ...(semFolegoAte === undefined ? {} : { semFolegoAte }) }
  }
  return { ok: true, tipo: 'falhou', texto: TEXTO_DE_FALHOU, barulho: false, aplicado: null, registro: { resultado: 'nao_abriu', ficha: por, texto: TEXTO_DE_FALHOU } }
}
