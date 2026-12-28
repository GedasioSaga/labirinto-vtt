import type { CarriedItem, EfeitoDoItem } from '../../types/map'
import { quantidadeDe } from '../items'
import { cartoesDaAba, novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { usoComOAlvoDaAjuda } from '../itens/leitura'
import { DANO_MAX, type AcaoDaTecnica, type BonusDaBatalha, type PedidoDeAcao, type PedidoDeAlvo } from './combate'
import { ABA_DAS_TECNICAS } from './leituraDaFicha'
import type { LeituraDoDano } from './formula'
import { danoDaTecnica } from './leituraDaTecnica'
import { lerMarca } from './marca'
import { regraNoAcervo } from './municoesDoAcervo'
import { pecasDoCartao, reacaoDasPecas } from './mecanica/leitura'
import { lerMecanica, type QuemOAlvoPega, type SaltoDoGolpe } from './mecanica/modelo'
import { resumoDoEfeitoDoItem } from './mecanica/resumoDoItem'
import type { FrascoQueEstourou } from './mesa'
import { limpezaDe, mecanicaDoCartao, perfuranteDaMecanica, respostasPadrao, type AreaAMao } from './mecanicasAMao'
import { REGISTRO_TEXTO_MAX } from './registro'
import { seloPedidoValido } from './selos'
import { seloSugeridoDaTecnica, type ReacaoDoTipo } from './tiposDaHabilidade'

/**
 * "USAR ITEM" NA BATALHA (Fase 8 de docs/design/habilidades/SISTEMA.md §5.2):
 * o pedido traz só a vaga da mochila de quem usa e os alvos. O efeito sai da
 * cópia de quem resolve (o host, ou a mesa do mestre): a vaga vira uma
 * "técnica" montada só nesta conta (o mesmo caminho da arma montada e do
 * Testar do item), com a ação das peças, sem custo, o dano e o selo das peças.
 * Nada daqui grava: a ficha com o cartão do item nunca vai para a mesa.
 */

export type PedidoDoItem = Extract<PedidoDeAcao, { tipo: 'item' }>
type PedidoDaHabilidade = Extract<PedidoDeAcao, { tipo: 'habilidade' }>

/** O id do cartão do item na conta: nunca casa com um cartão de verdade (os da ficha não têm ":"). */
const PREFIXO_DO_CARTAO_DO_ITEM = 'item:'

export function idDoCartaoDoItem(vagaId: string): string {
  return `${PREFIXO_DO_CARTAO_DO_ITEM}${vagaId}`
}

/** A vaga com o efeito (o tipo estreitado). */
export type VagaComEfeito = CarriedItem & { efeito: EfeitoDoItem }

function temEfeito(vaga: CarriedItem): vaga is VagaComEfeito {
  return vaga.efeito !== undefined
}

/** As vagas que aparecem na lista Itens da batalha: com efeito e que não são só de fora (aceite 4: sem efeito não aparece). */
export function vagasDeUsarNaBatalha(mochila: readonly CarriedItem[] | undefined): VagaComEfeito[] {
  return (mochila ?? []).filter(temEfeito).filter((vaga) => vaga.efeito.onde !== 'soFora')
}

/** A frase do consumível sem efeito na lista Itens e no Usar (decisão 12). */
export const FRASE_DO_SEM_EFEITO = 'Sem efeito: não se gasta, o mestre narra'

/**
 * ITENS REFEITOS, E6b (decisão 12): o consumível sem efeito (a Ração de Viagem) aparece no Usar da
 * batalha, mas não se gasta: a mesa só registra que o mestre narra. O tipo vem do Acervo de agora;
 * sem ele (o jogador, o Worker), da vaga. O do Prelúdio de que os jogadores ainda não sabem tudo não entra: a frase diria o
 * tipo dele, e diria errado (o efeito existe, e espera com o mestre).
 */
export function narraOItem(vaga: CarriedItem): boolean {
  if (vaga.efeito !== undefined || quantidadeDe(vaga) < 1 || vaga.doVerbete?.guardado !== undefined || vaga.doVerbete?.aindaOculto !== undefined) return false
  return (regraNoAcervo(vaga.itemId)?.tipo ?? vaga.tipo) === 'consumivel'
}

/** As vagas de consumível sem efeito da mochila (o Usar delas só narra). */
export function vagasQueNarram(mochila: readonly CarriedItem[] | undefined): CarriedItem[] {
  return (mochila ?? []).filter(narraOItem)
}

/** A vaga `vagaId` se for de consumível sem efeito; `null` = não é (o Usar segue o efeito, ou recusa). */
export function vagaQueNarra(mochila: readonly CarriedItem[] | undefined, vagaId: string): CarriedItem | null {
  const vaga = (mochila ?? []).find((candidata) => candidata.id === vagaId)
  return vaga !== undefined && narraOItem(vaga) ? vaga : null
}

/** A linha do registro do consumível sem efeito: nada sai da mochila e nenhuma ação é gasta. */
export function linhaDoItemQueNarra(quem: string, vaga: CarriedItem): string {
  return `${quem} usou ${vaga.nome.trim() || 'o item'}: sem efeito, o mestre narra (nada saiu da mochila)`
}

/** Por que a vaga não serve agora, ou a vaga achada (com o lugar dela na mochila). */
export function vagaParaUsar(mochila: readonly CarriedItem[] | undefined, vagaId: string, naBatalha: boolean): { vaga: VagaComEfeito; indice: number } | string {
  const lista = mochila ?? []
  const indice = lista.findIndex((candidata) => candidata.id === vagaId)
  const vaga = lista[indice]
  // Segurança (aceite 3): a vaga só vale na mochila da ficha de quem usa; a de outra ficha cai aqui.
  if (vaga === undefined) return 'O item não está na mochila de quem usa'
  if (!temEfeito(vaga)) return 'Este item não tem efeito'
  const nome = vaga.nome.trim() || 'O item'
  if (naBatalha && vaga.efeito.onde === 'soFora') return `${nome} vale só fora da batalha`
  if (!naBatalha && vaga.efeito.onde === 'soNaBatalha') return `${nome} vale só na batalha`
  if (quantidadeDe(vaga) < 1) return `${nome} acabou`
  const lida = lerMecanica(usoComOAlvoDaAjuda(vaga.efeito.mecanica))
  if (lida.tipo === 'futura') return 'O efeito do item é de uma versão mais nova do app: atualize para usar'
  if (lida.tipo !== 'pecas') return 'O efeito do item tem uma peça torta: abra o item no Acervo'
  return { vaga, indice }
}

/** O cartão do item só para a conta: o nome da vaga e as peças do efeito. */
export function cartaoDoItem(vaga: VagaComEfeito): CartaoDaFicha {
  // REQUISITOS C: os requisitos da vaga (cópia do Acervo) vão com o cartão: o portão da técnica os confere.
  return { ...novoCartao(vaga.nome.trim() || 'Item'), id: idDoCartaoDoItem(vaga.id), mecanica: usoComOAlvoDaAjuda(vaga.efeito.mecanica), ...(vaga.requisitos === undefined ? {} : { requisitos: vaga.requisitos }) }
}

/** A ficha com o cartão do item na aba Habilidades (troca o de mesmo id). Só para a conta: não grava. */
export function fichaComOItem(personagem: Personagem, cartao: CartaoDaFicha): Personagem {
  const tecnicas = cartoesDaAba(personagem, ABA_DAS_TECNICAS).filter((atual) => atual.id !== cartao.id)
  return { ...personagem, abas: { ...personagem.abas, [ABA_DAS_TECNICAS]: [...tecnicas, cartao] } }
}

/**
 * Bloco 19 (linha 9 da fila do laboratório): o bônus da batalha de quem usa o item, lido por quem chama (o host lê o de
 * quem age, `bonusDeQuemAge`, o mesmo da técnica: os selos, o Muda atributo das passivas com "Enquanto" e os
 * acumuladores). `quemUsa` = a ficha já com o cartão do item.
 */
export type BonusDoItem = (quemUsa: Personagem, cartao: CartaoDaFicha) => BonusDaBatalha | undefined

/**
 * O dano das peças do item na ficha de quem usa (sem arma; com o bônus de quem usa). L8g: a mesma conta vai no pedido
 * do host e no recorte do jogador (`itensParaJogador`), para a mira dele não dizer "Sem dano" no item que bate.
 */
function danoDoItem(cartao: CartaoDaFicha, quemUsa: Personagem, sistema: SistemaDeRpg, bonus: BonusDoItem): LeituraDoDano {
  return danoDaTecnica(cartao, { personagem: quemUsa, sistema, arma: null, bonusDaBatalha: bonus(quemUsa, cartao) })
}

/**
 * O pedido da "técnica" do item, como a mira do mestre o mandaria: sem custo,
 * a ação das peças (`acao: null`), o perfurante e o selo das peças, e o dano
 * lido das peças na ficha de quem usa (o pedido do item não traz número:
 * quem pede não manda no efeito). L8h (decisão 34 (c)): o "Ajustar" da mira
 * do MESTRE (`daMira`, só com `doMestre`) vale como na técnica montada: o
 * número de cada alvo, a Surpresa e o Perfurante (o da mecânica vence, como
 * no `lancarGolpe`). Sem ele (o robô, o jogador), as peças e sem Surpresa.
 */
export function pedidoDaTecnicaDoItem(pedido: PedidoDoItem, cartao: CartaoDaFicha, quemUsa: Personagem, sistema: SistemaDeRpg, bonus: BonusDoItem, doMestre: boolean): PedidoDaHabilidade {
  const sugerido = lerMarca(cartao, sistema)?.tipo === 'aoAcertar' ? null : seloSugeridoDaTecnica(cartao, sistema)
  const selo = sugerido === null ? null : seloPedidoValido(sugerido, sistema)
  const ajuste = doMestre ? pedido.daMira : undefined
  const lido = danoDoItem(cartao, quemUsa, sistema, bonus)
  const dano = lido.tipo === 'valor' ? Math.min(DANO_MAX, Math.max(0, Math.floor(lido.valor))) : null
  // O número do mestre passa como veio, como o `comODanoDasPecas` deixa passar o dele na técnica montada.
  const alvos: PedidoDeAlvo[] = pedido.alvos.map((alvo) => ({ tokenId: alvo.tokenId, dano: ajuste === undefined ? dano : alvo.dano }))
  const daMecanica = perfuranteDaMecanica(cartao, respostasPadrao(cartao))
  return {
    tipo: 'habilidade',
    cartaoId: cartao.id,
    armaId: null,
    alvos,
    surpresa: ajuste?.surpresa === true,
    perfurante: daMecanica ?? ajuste?.perfurante === true,
    ...(daMecanica === undefined && ajuste?.perfuracao !== undefined ? { perfuracao: ajuste.perfuracao } : {}),
    custo: null,
    acao: null,
    ...(selo === null ? {} : { selo }),
    ...(pedido.ponto === undefined ? {} : { ponto: pedido.ponto }),
    ...(pedido.centroId === undefined ? {} : { centroId: pedido.centroId }),
    // Fase C do alcance: o lado da mira e a confirmação do "usar mesmo assim" seguem para a técnica do item.
    ...(pedido.direcao === undefined ? {} : { direcao: pedido.direcao }),
    ...(pedido.foraDoAlcance === undefined ? {} : { foraDoAlcance: pedido.foraDoAlcance }),
    // REQUISITOS C: a caixa, a escolha e o "usar mesmo assim" do mestre seguem para a técnica do item.
    ...(pedido.respostas === undefined ? {} : { respostas: pedido.respostas }),
    ...(pedido.forcarRequisitos === undefined ? {} : { forcarRequisitos: pedido.forcarRequisitos }),
    // L8e: para quem cada salto vai (a técnica do item com "quem usa escolhe"); o host confere como na técnica.
    ...(pedido.saltos === undefined ? {} : { saltos: pedido.saltos }),
  }
}

/** O uso do item resolvido: a ficha de quem usa com o cartão do item, o pedido da técnica e a vaga de onde sai. */
export interface UsoDoItem {
  quemUsa: Personagem
  cartao: CartaoDaFicha
  pedido: PedidoDaHabilidade
  vaga: VagaComEfeito
  indice: number
}

/** O item jogado em volta de um ponto ou de uma ficha: onde estourou. `null` = o item não tem área longe. */
export function estouroDoItem({ cartao, pedido, vaga }: UsoDoItem): Omit<FrascoQueEstourou, 'quemTokenId'> | null {
  const area = mecanicaDoCartao(cartao)?.area
  const centro = pedido.ponto ?? pedido.centroId
  if (area?.centro === undefined || area.forma.tipo !== 'raio' || centro === undefined || vaga.itemId === undefined) return null
  return { itemId: vaga.itemId, centro, casas: area.forma.casas }
}

/**
 * O item do pedido na mochila de `personagem` (a ficha da carta que age), virado técnica; ou o motivo da recusa.
 * `doMestre` = o autor é o mestre (L8h: só o "Ajustar" dele vale no item).
 */
export function usoDoItem(personagem: Personagem | null, sistema: SistemaDeRpg | null, pedido: PedidoDoItem, bonus: BonusDoItem, doMestre: boolean): UsoDoItem | string {
  if (personagem === null || sistema === null) return 'Ficha sem personagem não tem mochila: use "Dar dano"'
  const achada = vagaParaUsar(personagem.mochila, pedido.vagaId, true)
  if (typeof achada === 'string') return achada
  const cartao = cartaoDoItem(achada.vaga)
  const quemUsa = fichaComOItem(personagem, cartao)
  return { quemUsa, cartao, pedido: pedidoDaTecnicaDoItem(pedido, cartao, quemUsa, sistema, bonus, doMestre), vaga: achada.vaga, indice: achada.indice }
}

/**
 * O ITEM COMO O JOGADOR O RECEBE (SISTEMA.md §5.1, decisão C8): o nome, a
 * frase, quantos tem e o que a MIRA precisa (em quem vale, o alcance, a área,
 * o teto, o reviver), lidos pelo host da cópia dele. Nunca as peças do efeito:
 * o pedido traz só a vaga, e o host resolve o resto.
 */
export interface ItemParaJogador {
  vagaId: string
  nome: string
  resumo: string
  quantos: number
  /** Cada uso tira 1 (`false` = o amuleto, não acaba). */
  gasta: boolean
  acao: AcaoDaTecnica
  quem: QuemOAlvoPega
  /** Se o alvo reage com o d20, como o host decide pelas peças (`reacaoDasPecas`): o teste rolado ao usar não reage. */
  reacao: ReacaoDoTipo
  alcance?: number
  area?: AreaAMao
  tetoDeAlvos?: number
  reviver?: true
  cura?: true
  semAlvo?: true
  /** L8e: o 2º golpe que salta com "quem usa escolhe": a mira do jogador pergunta para quem cada salto vai, como na técnica. */
  salta?: SaltoDoGolpe
  /**
   * L8g: o dano que o host lê das peças na ficha de quem usa (`danoDoItem`), só para a mira dizer o número e que o alvo
   * reage; quem manda no dano continua o host. 'pelaVida' = a conta depende da vida do alvo (o host faz ao lançar).
   * Ausente = o item não dá dano (ou a conta não fecha, e o host também não dá).
   */
  dano?: number | 'pelaVida'
}

/** L8g: o dano do item como o recorte o leva (ausente = sem dano), pela mesma conta do pedido do host. */
export interface ContaDoDanoDoItem {
  quemUsa: Personagem
  sistema: SistemaDeRpg
  /** Bloco 19 (linha 9): o bônus de quem usa, o mesmo que o pedido do host lê (`bonusDeQuemAge`), não só os selos. */
  bonus: BonusDoItem
}

function danoParaJogador(cartao: CartaoDaFicha, conta: ContaDoDanoDoItem): ItemParaJogador['dano'] {
  const lido = danoDoItem(cartao, fichaComOItem(conta.quemUsa, cartao), conta.sistema, conta.bonus)
  if (lido.tipo === 'valor') return Math.min(DANO_MAX, Math.max(0, Math.floor(lido.valor)))
  return lido.tipo === 'precisaAlvo' ? 'pelaVida' : undefined
}

/** Teto de itens de um personagem no fio (a mochila tem bem menos vagas com efeito). */
export const ITENS_PARA_JOGADOR_MAX = 60

/** O consumível sem efeito na lista Itens: sem alvo, Ação Livre (nada é gasto), com a frase "o mestre narra". */
export function itensQueNarram(mochila: readonly CarriedItem[] | undefined): ItemParaJogador[] {
  return vagasQueNarram(mochila).map((vaga) => ({
    vagaId: vaga.id,
    nome: vaga.nome.trim() || 'Item',
    resumo: FRASE_DO_SEM_EFEITO,
    quantos: quantidadeDe(vaga),
    gasta: false,
    acao: 'livre',
    quem: 'si',
    reacao: 'nunca',
    semAlvo: true,
  }))
}

/**
 * Os itens da lista Itens da batalha para a tela do jogador, lidos da mochila da cópia do host. L8g: com `conta` (a ficha
 * de quem usa, o sistema e o bônus dela), o item que dá dano leva o número (`dano`).
 */
export function itensParaJogador(mochila: readonly CarriedItem[] | undefined, conta?: ContaDoDanoDoItem): ItemParaJogador[] {
  const comEfeito = vagasDeUsarNaBatalha(mochila)
    .slice(0, ITENS_PARA_JOGADOR_MAX)
    .flatMap((vaga): ItemParaJogador[] => {
      const cartao = cartaoDoItem(vaga)
      const pecas = pecasDoCartao(cartao)
      if (pecas === null) return []
      const mecanica = mecanicaDoCartao(cartao)
      const item: ItemParaJogador = {
        vagaId: vaga.id,
        nome: vaga.nome.trim() || 'Item',
        resumo: vaga.efeitoResumo ?? resumoDoEfeitoDoItem(vaga.efeito),
        quantos: quantidadeDe(vaga),
        gasta: vaga.efeito.gasta === 'um',
        // 'perguntar' não serve ao item (o pedido não traz a ação): a mira mostra a Simples, e o host recusa com o motivo.
        // Kit magnético: o fio do jogador fecha a lista das ações (net/ fica fora desta etapa); a Ação de Movimento do item
        // aparece como Simples para o jogador, e quem gasta o Movimento é o host, pela mecânica.
        acao: pecas.acao === 'perguntar' || pecas.acao === 'movimento' ? 'simples' : pecas.acao,
        quem: pecas.alvo.quem,
        reacao: reacaoDasPecas(pecas),
      }
      if (mecanica?.alcance !== undefined) item.alcance = mecanica.alcance
      if (mecanica?.area !== undefined) item.area = mecanica.area
      if (mecanica?.tetoDeAlvosComDano !== undefined) item.tetoDeAlvos = mecanica.tetoDeAlvosComDano
      if (mecanica?.reviver !== undefined) item.reviver = true
      if (limpezaDe(cartao) !== null) item.cura = true
      if (mecanica?.semAlvo === true) item.semAlvo = true
      if (mecanica?.segundoGolpe?.salta?.escolhe === true) item.salta = mecanica.segundoGolpe.salta
      const dano = pecas.dano === undefined || conta === undefined ? undefined : danoParaJogador(cartao, conta)
      if (dano !== undefined) item.dano = dano
      return [item]
    })
  // E6b (decisão 12): o consumível sem efeito vai junto, com a frase "o mestre narra".
  return [...comEfeito, ...itensQueNarram(mochila)].slice(0, ITENS_PARA_JOGADOR_MAX)
}

/** O corte do corpo da linha do item (o mesmo "…" de `textoDaLinha`). */
const RETICENCIAS = '…'

/** Quantos sobram na vaga depois deste uso; `undefined` = o item não acaba (o amuleto). */
export function sobraDoUso(vaga: VagaComEfeito): number | undefined {
  return vaga.efeito.gasta === 'um' ? Math.max(0, quantidadeDe(vaga) - 1) : undefined
}

/** O que a linha do registro diz do gasto: " · item da mochila: sobram 2". */
export function textoDaSobra(sobra: number): string {
  return ` · item da mochila: ${sobra === 0 ? 'era o último' : sobra === 1 ? 'sobra 1' : `sobram ${sobra}`}`
}

/** O gasto da vaga na linha do registro, ou nada (o amuleto não acaba). */
export function textoDoGasto(vaga: VagaComEfeito): string {
  const sobra = sobraDoUso(vaga)
  return sobra === undefined ? '' : textoDaSobra(sobra)
}

/**
 * A linha do item no teto do registro (`REGISTRO_TEXTO_MAX`): o gasto fecha a
 * linha e nunca some; quem cede é o corpo (os alvos), cortado com "…". Sem
 * isto, a granada com dois testes passava do teto e o corte comia o "sobra N".
 */
export function linhaComOGasto(corpo: string, gasto: string): string {
  if (corpo.length + gasto.length <= REGISTRO_TEXTO_MAX) return `${corpo}${gasto}`
  return `${corpo.slice(0, Math.max(0, REGISTRO_TEXTO_MAX - gasto.length - RETICENCIAS.length))}${RETICENCIAS}${gasto}`
}
