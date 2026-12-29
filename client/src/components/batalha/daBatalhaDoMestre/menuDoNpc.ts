import type { BonusDaBatalha, SeloDaBatalha } from '../../../lib/batalha/combate'
import { escolhaDaAjuda, type EscolhaDaAjuda } from '../../../lib/batalha/requisitos/ajuda'
import { aliadosNaLuta, quemLutaPeloDono } from '../../../lib/batalha/equipes'
import { comOBonusDosAcumuladores } from '../../../lib/batalha/acumuladorNaBatalha'
import { cartaoDoPedido, contextoDosRequisitos, vizinhosDaTela } from '../../../lib/batalha/requisitos/montar'
import { bonusDaBatalhaNaCena } from '../../../lib/batalha/passivaEnquanto'
import { motivoDoEvoluir, portaoDoEvoluir } from '../../../lib/batalha/escolhaEEvolucao'
import { nivelDoContador } from '../../../lib/batalha/contador'
import type { PerguntaNaHora, RespostasDoPedido } from '../../../lib/batalha/perguntaNaHora'
import type { ContextoDosRequisitos } from '../../../lib/batalha/requisitos/contexto'
import { motivoDoPortao, motivoDosRequisitosNoMenu } from '../../../lib/batalha/requisitos/portao'
import { medidoresDaFicha, perguntasDosRequisitos } from '../requisitosNoMenu'
import type { EvoluirNaTela } from '../ListaDeTecnicas'
import { acoesDaCarta, sugestaoParaNpc } from '../../../lib/batalha/golpe'
import { motivoDaInvocacao, quantosNoCampo } from '../../../lib/batalha/invocacao'
import { travaDoToken } from '../../../lib/batalha/condicoes'
import { travaDaQueda } from '../../../lib/batalha/queda'
import { formasNoMenu } from '../../../lib/batalha/transformacao'
import { formasComODecidirDoMestre } from '../../../lib/batalha/mecanica/formaDoMestre'
import type { CartaDaOrdem, TurnosDaCena } from '../../../lib/batalha/turnos'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { invocacaoDaFicha, pedidoDeInvocacao } from '../dadosDaInvocacao'
import { armaPadraoNaBatalha, golpesDeAtaque, golpesDeHabilidade, golpesDeItem } from '../dadosDoMenu'
import type { InvocarNoMenu } from '../MenuDaVez'
import type { PedidosDaVez } from '../pedidosDaVez'
import type { Mesa } from './mesa'

/**
 * O QUE O MENU DO NPC LÊ (corte da Fase 3 de `BatalhaDoMestre.tsx`): os golpes da vez e do contra, com a trava e o
 * bônus, o Invocar, o retrato dos requisitos como o mestre o vê, a ajuda, o Evoluir, os medidores e a sugestão na tela.
 * A aba Batalha, o menu do centro e a mesa da janela (`espelhoOP.ts`) leem o mesmo daqui.
 */

/** Invocação F3: o Invocar do NPC da vez, com a regra da store (`motivoDaInvocacao`). */
export function invocarDoNpc(invocar: NonNullable<PedidosDaVez['invocar']>, personagem: Personagem, sistema: SistemaDeRpg | null, turnos: TurnosDaCena, carta: CartaDaOrdem, acoes: ReturnType<typeof acoesDaCarta>): InvocarNoMenu {
  return {
    leitura: (cartaoId) => {
      const lida = invocacaoDaFicha(personagem, sistema, cartaoId)
      return lida === null ? null : { opcoes: lida.opcoes, imagem: lida.imagem }
    },
    contar: (cartaoId, opcao) => quantosNoCampo(turnos, personagem.id, cartaoId, opcao.chave),
    motivo: (cartaoId) => (opcao, custo, acao) => motivoDaInvocacao({ personagem, sistema, turnos, acoes }, pedidoDeInvocacao(carta.tokenId, cartaoId, opcao.chave, custo, acao)),
    onInvocar: (cartaoId, opcao, custo, acao) => invocar(pedidoDeInvocacao(carta.tokenId, cartaoId, opcao, custo, acao)),
    esperando: [],
  }
}

/** S4: com a trava (Atordoado, Paralisado), cada golpe apaga com o motivo dela; `null` = a lista como veio. */
function comATrava<T extends { motivo: string | null }>(lista: T[], trava: string | null): T[] {
  return trava === null ? lista : lista.map((item) => ({ ...item, motivo: trava }))
}

/** Linha 6 da fila do laboratório: os selos da ficha, com a regra congelada, para o menu do mestre apagar a técnica como o host. */
function selosDaFicha(turnos: TurnosDaCena, tokenId: string): SeloDaBatalha[] {
  return (turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId)
}

/**
 * O bônus da batalha de quem age no menu do mestre, num lugar só para o menu da vez e o contra-ataque (bloco 19, linha 9
 * da fila do laboratório: antes os menus de contra somavam só os selos). Tipos de habilidade F2: os selos do NPC somam na
 * conta. L4 (SOS 1 e 9b-SOS (e)): e o Muda atributo das passivas com "Enquanto" que valem agora, com o combate, os selos e
 * a ordem (`bonusDaBatalhaNaCena`, a leitura do host). REQUISITOS C: e o ganho dos acumuladores (a conta de
 * `bonusDeQuemAge`, que o host faz no golpe).
 */
function bonusDoMenuDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null): BonusDaBatalha | undefined {
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  return comOBonusDosAcumuladores(bonusDaBatalhaNaCena(turnos, carta.tokenId, personagem, mesa.sistema), personagem, combate)
}

/**
 * Pedido de 09/11/2026 (item 5): os golpes e as formas da vez do NPC, lidos
 * num lugar só, para a aba Batalha e o menu do centro (`VezDoNpcNoCentro`)
 * mostrarem o mesmo.
 */
export function golpesDaVezDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null, acoes: ReturnType<typeof acoesDaCarta>) {
  const { sistema } = mesa
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  // Construtor C8: a arma padrão da ficha entra no "Dano da arma" das técnicas (sem padrão, a 1ª levada).
  const arma = armaPadraoNaBatalha(personagem, combate)
  const bonus = bonusDoMenuDoNpc(mesa, turnos, carta, personagem)
  // Conserto das fichas F1 (S4): Atordoado ou Paralisado só passa a vez; tudo apaga com o motivo, menos o Encerrar.
  const trava = travaDoToken(turnos.selos, carta.tokenId) ?? travaDaQueda(turnos.quedas, carta.personagemId)
  // REQUISITOS C e G: o mestre vê tudo: o que falta apaga com o motivo, e ele usa mesmo assim (a leitura da tira).
  const requisitos = retratoDoMestre(mesa, turnos, carta, personagem)
  // Linha 6 da fila do laboratório (o bloqueio de quem age): os selos dele com a regra congelada (a criada também) apagam a técnica como o host.
  const selosDele = selosDaFicha(turnos, carta.tokenId)
  const habilidades = comATrava(personagem !== null && sistema !== null ? golpesDeHabilidade(personagem, sistema, combate, acoes, arma, bonus, requisitos, selosDele) : [], trava)
  const armas = comATrava(golpesDeAtaque(personagem, sistema, combate, acoes, bonus, requisitos, mesa.criadas), trava)
  // Fase 8: os itens com efeito da mochila da ficha do NPC (NPC sem ficha não tem mochila: o mestre usa Dar dano).
  const itens = comATrava(personagem !== null && sistema !== null ? golpesDeItem(personagem, sistema, combate, acoes, bonus, requisitos, selosDele) : [], trava)
  // F3: as formas do NPC (a tira Transformação). C6: a forma em que o mestre decide os números não mostra prévia; a que já espera fica apagada.
  const esperando = (turnos.formasPendentes ?? []).filter((pendente) => pendente.personagemId === personagem?.id)
  const formas = (personagem !== null && sistema !== null ? formasComODecidirDoMestre(formasNoMenu(personagem, sistema, acoes, combate, requisitos), esperando) : []).map((forma) => (trava === null ? forma : { ...forma, motivo: trava, motivoDosUsos: trava }))
  return { trava, habilidades, armas, formas, itens }
}

/**
 * Bloco 19 (linha 9 da fila do laboratório, os menus de contra): as ações do NPC que contra-ataca, fora da vez (sem a
 * ação da vez: `acoes` null), com a trava dele, num lugar só para o contra no centro, o contra que o NPC da vez guarda e
 * o contra pela Mesa da janela (`espelhoOP.ts`).
 */
export function golpesDoContraDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null) {
  const { sistema } = mesa
  const combate = carta.personagemId === null ? undefined : turnos.combate?.[carta.personagemId]
  const arma = armaPadraoNaBatalha(personagem, combate)
  // O bônus do menu da vez: os selos, o Muda atributo das passivas (com a ordem) e os acumuladores.
  const bonus = bonusDoMenuDoNpc(mesa, turnos, carta, personagem)
  const trava = travaDoToken(turnos.selos, carta.tokenId) ?? travaDaQueda(turnos.quedas, carta.personagemId)
  const habilidades = comATrava(personagem !== null && sistema !== null ? golpesDeHabilidade(personagem, sistema, combate, null, arma, bonus, undefined, selosDaFicha(turnos, carta.tokenId)) : [], trava)
  const armas = comATrava(golpesDeAtaque(personagem, sistema, combate, null, bonus, undefined, mesa.criadas), trava)
  return { armas, habilidades }
}

/** REQUISITOS G: o retrato de quem age como o mestre o vê (tudo), para o menu, a mira e o Evoluir. */
function retratoDoMestre(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null): ContextoDosRequisitos | undefined {
  const { sistema } = mesa
  if (personagem === null || sistema === null) return undefined
  return contextoDosRequisitos({ personagem, sistema, tokenId: carta.tokenId, cartaId: carta.id, turnos, personagens: mesa.personagens, personagemDoToken: (tokenId) => turnos.cartas.find((daOrdem) => daOrdem.tokenId === tokenId)?.personagemId, visao: 'tudo', autorEhMestre: true })
}

/**
 * REQUISITOS E e G: a quem o NPC pode pedir ajuda (os do lado dele na luta, a mesma regra do host), com as
 * respostas da mira (o "Um destes" escolhido pode ser o da ajuda). `null` = não pede ajuda.
 */
export function escolhaDaAjudaDoNpc(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null, cartaoId: string, para: 'usar' | 'evoluir', respostas?: RespostasDoPedido): EscolhaDaAjuda | null {
  const { sistema, equipes, personagens } = mesa
  const ctx = retratoDoMestre(mesa, turnos, carta, personagem)
  if (personagem === null || sistema === null || ctx === undefined) return null
  const cartao = cartaoDoPedido(personagem, cartaoId)
  if (cartao === undefined) return null
  const lados = aliadosNaLuta(carta.personagemId, turnos.cartas.map((daOrdem) => daOrdem.personagemId), { equipes, personagens, invocados: quemLutaPeloDono(turnos) })
  const doLado = turnos.cartas.flatMap((daOrdem) => {
    const ficha = daOrdem.tokenId === carta.tokenId || daOrdem.personagemId === null || !lados.has(daOrdem.personagemId) ? undefined : personagens.find((candidata) => candidata.id === daOrdem.personagemId)
    return ficha === undefined ? [] : [{ tokenId: daOrdem.tokenId, personagem: ficha }]
  })
  return escolhaDaAjuda(cartao.requisitos, para, { ...ctx, aliados: { ...vizinhosDaTela(doLado, sistema), completa: true } }, respostas)
}

/** A escolha do aliado aberta antes de o pedido ir (técnica, arma ou Evoluir). */
export type EscolhendoAjuda = { escolha: EscolhaDaAjuda; mandar: (ajudaDe: string) => boolean }

/**
 * REQUISITOS G: o Evoluir do mestre (no menu do centro e no painel da aba): evolui sempre, fora da vez
 * também; o pedido ao aliado não apaga o botão (a escolha de quem ajuda vem depois, como na técnica); o
 * "Um destes" e a caixa perguntam no próprio Evoluir; o que falta dos requisitos dá o "Evoluir mesmo assim".
 */
export function evoluirDoMestre(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null, pedidos: PedidosDaVez, escolher: (escolhendo: EscolhendoAjuda) => void): EvoluirNaTela {
  const { sistema, personagens } = mesa
  const ctx = retratoDoMestre(mesa, turnos, carta, personagem)
  const requisitosDe = (cartaoId: string): unknown => (personagem === null ? undefined : cartaoDoPedido(personagem, cartaoId)?.requisitos)
  return {
    motivo: (cartaoId, custo, respostas) => {
      const daEvolucao = { personagem, sistema, turnos, soNaVez: false, personagens, autorEhMestre: true }
      const pedido = { tipo: 'evoluir' as const, tokenId: carta.tokenId, cartaoId, custo, ...(respostas === undefined ? {} : { respostas }) }
      const motivo = motivoDoEvoluir(daEvolucao, pedido)
      if (motivo === null) return null
      // O pedido ao aliado (a escolha vem depois) e o teste (o host rola) não apagam o botão: são do caminho, não do que falta.
      const portao = portaoDoEvoluir(daEvolucao, pedido)
      return (portao.tipo === 'perguntaAoAliado' || portao.tipo === 'teste') && motivoDoPortao(portao) === motivo ? null : motivo
    },
    onEvoluir: (cartaoId, custo, extra) => {
      const pedido = { tipo: 'evoluir' as const, tokenId: carta.tokenId, cartaoId, custo, ...(extra ?? {}) }
      const escolha = extra?.forcarRequisitos === true ? null : escolhaDaAjudaDoNpc(mesa, turnos, carta, personagem, cartaoId, 'evoluir', extra?.respostas)
      if (escolha === null) return pedidos.evoluir(pedido)
      escolher({ escolha, mandar: (ajudaDe) => pedidos.evoluir({ ...pedido, ajudaDe }) })
      return true
    },
    faltaDosRequisitos: (cartaoId) => motivoDosRequisitosNoMenu(requisitosDe(cartaoId), 'evoluir', ctx),
    perguntas: (cartaoId, respostas): readonly PerguntaNaHora[] => (ctx === undefined ? [] : perguntasDosRequisitos(requisitosDe(cartaoId), 'evoluir', ctx, respostas)),
  }
}

/** REQUISITOS G: os medidores da ficha da vez no topo do menu ("POLARIDADE 1/3"); sem ficha = nenhum. */
export function medidoresDoMestre(mesa: Mesa, turnos: TurnosDaCena, carta: CartaDaOrdem, personagem: Personagem | null) {
  const { sistema } = mesa
  if (personagem === null || sistema === null) return undefined
  return medidoresDaFicha(personagem, sistema, turnos.combate?.[personagem.id], (cartaoId) => nivelDoContador(turnos, carta.tokenId, cartaoId), turnos.rodada)
}

/** A sugestão do app para a vez do NPC, na forma que o menu e o painel leem: a chave do golpe e o alvo. */
export function sugestaoNaTela(sugestao: ReturnType<typeof sugestaoParaNpc> | null): { chave: string | null; alvoTokenId: string | null } {
  if (sugestao === null) return { chave: null, alvoTokenId: null }
  return { chave: sugestao.cartaoId !== null ? `tecnica:${sugestao.cartaoId}` : sugestao.armaId !== null ? `arma:${sugestao.armaId}` : null, alvoTokenId: sugestao.alvoTokenId }
}
