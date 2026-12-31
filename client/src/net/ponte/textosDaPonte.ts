/**
 * As linhas que a ponte do mestre (`hostBridge.ts`) escreve na Caixa e nos
 * avisos: as contas, os pedidos, as chaves, as quedas, a dança e o chat
 * salvo. Sem estado. `hostBridge.ts` reexporta as que já eram públicas.
 */
import type { PedidoAoMestre } from '../sessao/volanteNaSessao'
import type { DoorKeyUse, DoorRequest, HideRequest, ItemRequest, PedidoAoNpc, PurchaseRequest, Doacao, TradeUpdate, PinKeyUse, PersonagemSemToken, FrozenTravel, TravelRequest } from '../hostSession'
import type { DoorRequestHow } from '../protocol'
import type { DancaDesfechoSinal } from '../dancaNoHost'

/** O segredo do aparelho não foi gravado: a pessoa entrou, só vai digitar o PIN de novo da próxima vez. */
export function accountDeviceFailedText(nome: string): string {
  return `${nome} entrou, mas não deu para lembrar o aparelho: da próxima vez, o PIN de novo.`
}

/** CONTAS: "Ana entrou com a conta", e as fichas que ela recebeu (dos personagens dados à conta). */
export function accountJoinText(nome: string, tokenNames: readonly string[]): string {
  return tokenNames.length === 0 ? `${nome} entrou com a conta.` : `${nome} entrou com a conta e recebeu ${tokenNames.join(', ')}.`
}

/** MUNDO DO LIVRO: "beto entrou com Bruno Ferrolho" — os tokens das fichas ligadas ao nome que ele digitou. */
export function namedJoinText(nome: string, tokenNames: readonly string[]): string {
  return `${nome} entrou com ${tokenNames.join(', ')}.`
}

/** MUNDO DO LIVRO: o nome repetido — "Outro beto já está com a ficha de Bruno Ferrolho". */
export function namedTakenText(nome: string, tokenNames: readonly string[]): string {
  return `Outro ${nome} já está com a ficha de ${tokenNames.join(', ')}.`
}

/** D2: "Bruno entrou sem token neste mapa" — nada é criado sozinho; o mestre põe com "Pôr token". */
export function noTokenText(personagens: readonly PersonagemSemToken[]): string {
  return `${personagens.map((personagem) => personagem.nome).join(', ')} entrou sem token neste mapa.`
}

/**
 * A linha dos pedidos de porta da página de jogador de versão antiga (os três
 * botões de antes): o que o jogador tenta, depois do nome dele. O de hoje é o
 * `ask`, com o texto dele (`doorRequestLine`).
 */
export const DOOR_REQUEST_VERB: Record<Exclude<DoorRequestHow, 'ask'>, string> = {
  knock: 'bate na porta',
  force: 'tenta forçar a porta',
  key: 'tenta usar uma chave na porta',
}

/** DAR ITEM: "Ana deu Faca a Bruno", "Ana pagou 3 moedas a Bruno", mais " em Mansão" quando a cena é de fundo. */
export function doacaoLine(doacao: Pick<Doacao, 'de' | 'para' | 'verbo' | 'oQue' | 'sceneName'>): string {
  const where = doacao.sceneName === undefined ? '' : ` em ${doacao.sceneName}`
  return `${doacao.de} ${doacao.verbo} ${doacao.oQue} a ${doacao.para}${where}`
}

/**
 * LOJA: "Ana quer Xarope (50 berries) em Botica" ou "(Grátis)", mais
 * ", Mercado" quando a banca está numa cena de fundo. Sem preço, sem parênteses.
 */
export function purchaseRequestLine(request: PurchaseRequest): string {
  const preco = request.preco.trim() === '' ? '' : ` (${request.preco.trim()})`
  const where = request.sceneName === undefined ? '' : `, ${request.sceneName}`
  return `${request.playerName} quer ${request.itemName}${preco} em ${request.pinLabel}${where}`
}

/**
 * MOEDAS E TROCA — a linha da Caixa do mestre sobre o que o jogador fez:
 * "Bruno aceitou a troca com Zulmira: deu Faca e 3 moedas por Xarope",
 * "Bruno contrapropõe a Zulmira: Vela e 1 moeda por Xarope".
 */
export function tradeUpdateLine(update: TradeUpdate): string {
  switch (update.kind) {
    case 'accepted':
      return `${update.playerName} aceitou a troca com ${update.de}: deu ${update.pedido} por ${update.oferta}`
    case 'refused':
      return `${update.playerName} recusou a troca com ${update.de}`
    case 'countered':
      return `${update.playerName} contrapropõe a ${update.de}: ${update.pedido} por ${update.oferta}`
    case 'failed':
      return `A troca de ${update.playerName} com ${update.de} não deu: faltou o que pagar`
    case 'recusada':
      return `A troca de ${update.playerName} com ${update.de} não fechou: o Lobby não aceitou a ficha. Proponha de novo.`
  }
}

/** A linha da oferta aberta: "Oferta a Bruno (Zulmira): Xarope por Faca e 3 moedas". */
export function tradeOfferLine(playerName: string, de: string, oferta: string, pedido: string): string {
  return `Oferta a ${playerName} (${de}): ${oferta} por ${pedido}`
}

/** "Diego quer pegar Chave do Escudo", "Flecha (20)" na pilha, mais " em Mansão" quando o item está numa cena de fundo. */
export function itemRequestLine(request: ItemRequest): string {
  const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
  const pilha = request.quantidade === undefined ? '' : ` (${request.quantidade})`
  return `${request.playerName} quer pegar ${request.itemName}${pilha}${where}`
}

/**
 * TROCA COM NPC (N1, 02/12): "Bia (Lara) quer dar Barra de Ouro ×2 a Hector 2", "… quer pagar 3 moedas a …",
 * mais " em Porto" quando é numa cena de fundo. Os nomes de verdade do mapa do mestre: quem joga, a ficha que dá
 * e o NPC (a cópia, "Hector 2").
 */
export function linhaDoPedidoAoNpc(pedido: PedidoAoNpc): string {
  const where = pedido.sceneName === undefined ? '' : ` em ${pedido.sceneName}`
  const quem = pedido.deNome === pedido.playerName ? pedido.playerName : `${pedido.playerName} (${pedido.deNome})`
  return `${quem} quer ${pedido.verbo} ${pedido.oQue} a ${pedido.paraNome}${where}`
}

/**
 * "Duda quer se esconder", mais " em Porto" quando a ficha está numa cena de
 * fundo. Ficha com outro nome (a segunda dela, o cavalo) diz qual: "Duda quer
 * esconder Cavalo".
 */
export function hideRequestLine(request: HideRequest): string {
  const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
  const what = request.tokenName === '' || request.tokenName === request.playerName ? 'se esconder' : `esconder ${request.tokenName}`
  return `${request.playerName} quer ${what}${where}`
}

/** "Bia quer o lugar de Tomé na direção de Andorinha". Ficha sem nome: "do NPC", "do veículo". */
export function volanteRequestLine({ playerName, npc, veiculo }: PedidoAoMestre): string {
  return `${playerName} quer o lugar ${npc === '' ? 'do NPC' : `de ${npc}`} na direção ${veiculo === '' ? 'do veículo' : `de ${veiculo}`}`
}

/**
 * A linha do pedido da porta trancada na caixa do mestre, mais " em Mansão"
 * quando a porta está numa cena de fundo. "Pedir ao mestre" (caça J3): sem
 * texto, "Ryoko quer abrir a porta"; com texto, "Ryoko, na porta trancada:
 * "bato três vezes"". Página antiga: "Ana tenta forçar a porta".
 */
export function doorRequestLine(request: DoorRequest): string {
  const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
  if (request.how !== 'ask') return `${request.playerName} ${DOOR_REQUEST_VERB[request.how]}${where}`
  const quem = request.tokenName ?? request.playerName
  const texto = request.texto ?? ''
  return texto === '' ? `${quem} quer abrir a porta${where}` : `${quem}, na porta trancada${where}: "${texto}"`
}

/** "Diego abriu uma porta com Chave do Escudo", mais " em Mansão" quando a porta está numa cena de fundo. */
export function doorKeyLine(used: DoorKeyUse): string {
  const where = used.sceneName === undefined ? '' : ` em ${used.sceneName}`
  return `${used.playerName} abriu uma porta com ${used.itemName}${where}`
}

/** "Diego abriu Portão do cemitério com Chave do Escudo", mais " em Mansão" quando o pino está numa cena de fundo. */
export function pinKeyLine(used: PinKeyUse): string {
  const where = used.sceneName === undefined ? '' : ` em ${used.sceneName}`
  return `${used.playerName} abriu ${used.pinLabel} com ${used.itemName}${where}`
}

/** CONGELAR FICHA: "Pedido de Ana retirado: ficha congelada" — no lugar da linha que saiu da Caixa. */
export function frozenTravelLine(frozen: FrozenTravel): string {
  return `Pedido de ${frozen.playerName} retirado: ficha congelada`
}

/** "Gina caiu" / "Gina e Bruno caíram" / "Gina, Bruno e Ana caíram". */
export function dropText(names: string[]): string {
  const last = names.at(-1)
  if (last === undefined) return ''
  if (names.length === 1) return `${last} caiu`
  return `${names.slice(0, -1).join(', ')} e ${last} caíram`
}

/** "Ana" / "Ana e Bruno" / "Ana, Bruno e Caio". */
export function listaDeNomes(names: readonly string[]): string {
  const last = names.at(-1)
  if (last === undefined) return ''
  return names.length === 1 ? last : `${names.slice(0, -1).join(', ')} e ${last}`
}

/**
 * MINIGAME DE DANÇA: os avisos do mestre no desfecho. Bônus e consequência
 * "no próximo teste" o app não aplica sozinho (a rolagem não sabe de
 * atributo): o aviso diz para aplicar à mão. `semFicha`: quem ficou sem o
 * item porque a ficha dele não está numa cena aberta. `recusadas`: a ficha que
 * o Lobby não aceitou, com o prêmio ainda à espera na tela do resultado dela.
 */
export function linhasDoDesfechoDaDanca(sinal: DancaDesfechoSinal, semFicha: readonly string[] = [], recusadas: readonly string[] = []): string[] {
  const npc = sinal.npc.trim()
  const quem = npc === '' ? 'Dança' : `Dança de ${npc}`
  const todos = sinal.mesa.map((linha) => linha.nome)
  const naoPassaram = sinal.mesa.filter((linha) => !linha.passou).map((linha) => linha.nome)
  const linhas: string[] = []
  if (sinal.soPremio === true) {
    if (semFicha.length + recusadas.length === 0) linhas.push(`${quem}: "${sinal.premio.texto}" agora está com ${listaDeNomes(sinal.itens.map(({ nome }) => nome))}.`)
  } else if (sinal.todosPassaram) {
    const onde = sinal.porta?.sceneName === undefined ? '' : ` em ${sinal.porta.sceneName}`
    linhas.push(`${quem}: todos passaram${sinal.porta === undefined ? '' : ` — a porta abriu${onde}`}`)
    if (sinal.premio.tipo === 'bonus') linhas.push(`Bônus para ${listaDeNomes(todos)}: ${sinal.premio.texto}. Aplique à mão no próximo teste.`)
  } else {
    linhas.push(`${quem}: ${listaDeNomes(naoPassaram)} não ${naoPassaram.length === 1 ? 'passou' : 'passaram'}`)
    if (sinal.consequencia.tipo === 'teste') linhas.push(`Consequência para ${listaDeNomes(naoPassaram)}: ${sinal.consequencia.texto}. Aplique à mão.`)
    if (sinal.consequencia.tipo === 'barulho') linhas.push('O barulho chamou atenção.')
  }
  if (semFicha.length > 0) linhas.push(`Não deu para entregar "${sinal.premio.texto}" a ${listaDeNomes(semFicha)}: a ficha não está numa cena aberta.`)
  if (recusadas.length > 0) linhas.push(`O Lobby não guardou "${sinal.premio.texto}" na ficha de ${listaDeNomes(recusadas)}. Dá para tentar de novo na tela da dança; se a tela fechar, a mesa tenta outra vez quando a pessoa voltar.`)
  return linhas
}

/** O aviso do mestre quando alguém responde ao teste secreto: quem, qual teste e o resultado. */
export function secretCheckAnswerText(playerName: string, label: string, result: number): string {
  return `${playerName} — ${label}: ${result}`
}

/**
 * ESCOLHER FICHAS NO PINO: " com Rufo" / " com Enzo e Rufo" quando o jogador
 * escolheu quais fichas passam — o mestre lê quem vai. Sem escolha, nada: a
 * linha do pedido fica a de sempre.
 */
export function travelWithText(request: TravelRequest): string {
  const names = request.tokenNames ?? []
  const last = names.at(-1)
  if (last === undefined) return ''
  if (names.length === 1) return ` com ${last}`
  return ` com ${names.slice(0, -1).join(', ')} e ${last}`
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** CHAT SALVO: o disco recusou gravar (cheio, sem permissão). Uma vez por sala: o chat segue em memória. */
export const CHAT_SAVE_FAILED_TEXT = 'O chat não está sendo salvo no disco. A conversa continua, mas não volta quando a mesa online reabrir.'

/** CHAT SALVO: o histórico guardado não abriu. */
export const CHAT_LOAD_FAILED_TEXT = 'Não deu para ler o chat salvo desta mesa. A mesa online abriu sem o histórico.'
