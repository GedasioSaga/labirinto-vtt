import { ehImagemDaMesa, ehRefDeMidia } from '../lib/midia'
import { personagemDoArquivo, type Personagem } from '../lib/personagem'
import {
  ALVOS_MAX,
  ARMAS_NA_BATALHA_MAX,
  CARGA_MAX,
  CHAVE_DA_LEMBRADA_MAX,
  CUSTO_MAX,
  DANO_MAX,
  EFEITOS_POR_MENSAGEM,
  EVOLUIDAS_MAX,
  GOLPES_PENDENTES_MAX,
  LEMBRADAS_MAX,
  LEMBRETES_MAX,
  MEMBROS_DO_BANDO_MAX,
  MODIFICADOR_DA_REACAO_MAX,
  MODS_POR_SELO_MAX,
  NATUREZAS_DO_SELO,
  NOME_DA_FORMA_MAX,
  FORMAS_PENDENTES_MAX,
  NOME_DO_GOLPE_MAX,
  NOME_DO_INVOCADO_MAX,
  NUMERO_DA_FORMA_MAX,
  NUMEROS_DA_FORMA_MAX,
  PASSIVAS_ATIVAS_MAX,
  PERFURACAO_MAX,
  PERFURACAO_MIN,
  ROTULO_DO_NUMERO_MAX,
  SAIDAS_DA_TECNICA,
  SELOS_POR_TOKEN_MAX,
  TIPOS_DO_LEMBRETE,
  TURNOS_DO_SELO_MAX,
  ACOES_DA_FORMA,
  VANTAGENS_DO_DADO,
  type AcaoDaForma,
  type AcaoDaTecnica,
  type LembreteDaPassiva,
  type ModDoSelo,
  type NumeroDaForma,
  type PedidoDeAcao,
  type PedidoDeEvolucao,
  type PedidoDeInvocacao,
  type PedidoDePassiva,
  type PedidoDeAlvo,
  type PedidoDeReacao,
  type RolagemDaReacao,
  type SaidaDaReacao,
  type SaidaDaTecnica,
  type SeloPedido,
  type VantagemDoDado,
  type VantagemNaRolagem,
  MUDANCAS_DO_AJUSTE_MAX,
  type MudancaDoAjuste,
  type PedidoDeAjusteNaBatalha,
  type PedidoDoContador,
  type PedidoDeMarca,
  type MuralhaDaZona,
  type ArmadilhaParaJogador,
  NOME_DO_SELO_MAX,
  ATRIBUTO_DO_TESTE_MAX,
  CD_DO_TESTE_MAX,
  ORIGENS_DO_TESTE,
  TESTES_POR_EFEITO_MAX,
  type ContraDoTeste,
  type OrigemDoTeste,
  type RolagemDoTeste,
  type TesteNaTela,
} from '../lib/batalha/combate'
import { NUMERO_DA_FICHA_MAX } from '../lib/ajusteDaFicha'
import { COMO_MARCA, LEMBRETES_DA_MARCA_MAX } from '../lib/batalha/marca'
import { NOME_DA_EQUIPE_MAX } from '../lib/batalha/equipes'
import { lerJudgeNaCena } from '../lib/batalha/judge'
import type { GrupoNaEscolha, OpcaoDeCompanion } from '../lib/caracteristicas/companions'
import { LIMITE_DE_ARMAS_MAX } from '../lib/batalha/leituraDaFicha'
import { LADOS_DA_MIRA, type Casa, type FormaDaArea, type LadoDaMira, type QuemEntraNaArea } from '../lib/batalha/area'
import { formaDoAlcanceGuardada } from '../lib/batalha/alcanceDoCartao'
import type { CorDoAlcance } from '../lib/batalha/alcance/cor'
import type { FormaDoAlcance } from '../lib/batalha/alcance/forma'
import type { AcaoDaMira } from '../lib/batalha/golpe'
import { ITENS_PARA_JOGADOR_MAX, type ItemParaJogador } from '../lib/batalha/itemNaBatalha'
import { lerAlcanceDoSelo, SALTO_CASAS_MAX, SALTOS_MAX, type QuemOAlvoPega, type SaltoDoGolpe } from '../lib/batalha/mecanica/modelo'
import type { ReacaoDoTipo } from '../lib/batalha/tiposDaHabilidade'
import type { AreaAMao } from '../lib/batalha/mecanicasAMao'
import { ITEM_QUANTIDADE_MAX } from '../lib/leituraDoItem'
import { lerRespostas } from '../lib/batalha/perguntaNaHora'
import { PREFIXO_DA_AJUDA, type CancelamentoDaAjuda, type RespostaDaAjuda } from '../lib/batalha/requisitos/modelo'
import type { VezEsperada } from '../lib/batalha/ponte'
import { AUTOR_NO_REGISTRO_MAX, REGISTRO_PARA_JOGADOR_MAX, REGISTRO_TEXTO_MAX, type LinhaParaJogador } from '../lib/batalha/registro'
import { lerRegrasDaBatalha, type RegrasDaBatalha } from '../lib/batalha/regrasDoCampo'
import { ehAlvoDeMod, ehNomeDeSelo } from '../lib/batalha/selos'
import type { DuracaoDaExtra } from '../lib/batalha/turnos'
import { CRITA_ATE_MAX, CRITICO_VEZES_MAX, CRITICO_VEZES_MIN } from '../lib/condicoes/modelo'
import {
  ACUMULADORES_DO_DONO_MAX,
  cartasComAsCriadas,
  CHAVE_DA_SUBIDA_MAX,
  APARENCIAS_MAX,
  CASA_DA_MURALHA_MAX,
  CASAS_DA_MURALHA_MAX,
  MURALHAS_PARA_JOGADOR_MAX,
  CARTAS_PARA_JOGADOR_MAX,
  CARTOES_NO_COMBATE_MAX,
  INVOCACOES_DO_DONO_MAX,
  MEUS_NO_COMBATE_MAX,
  NOME_NA_CARTA_MAX,
  type AcoesParaJogador,
  type AlvoParaJogador,
  type BandoParaJogador,
  type CartaParaJogador,
  type ComandoDoBando,
  type MembroNoComando,
  type EscolhaDeCompanionsParaJogador,
  type CombateParaJogador,
  type ContraParaJogador,
  type EfeitoParaJogador,
  type EstadoParaJogador,
  type GolpeParaJogador,
  type FormaEsperandoOMestre,
  type InvocacaoDoDono,
  type MarcaParaJogador,
  type AjudaParaJogador,
  AJUDAS_PARA_JOGADOR_MAX,
  TEXTO_DA_AJUDA_MAX,
  type LadoNaCarta,
  type MembroDoBandoParaJogador,
  type ReacaoParaJogador,
  type SaidaParaJogador,
  type SeloParaJogador,
  type VidaNaCarta,
} from '../lib/batalha/vistaDoJogador'
import { lerCatalogoDeCondicoes } from '../lib/condicoesProprias'
import { condicaoParaOJogador } from '../lib/condicoes/paraOJogador'
import { lerPilhas, lerSaidaDaCondicao, lerTipoDaCondicao } from '../lib/condicoes/leitura'
import { NIVEL_DO_ACUMULADOR_MAX, SUBIDAS_POR_RODADA_MAX } from '../lib/batalha/requisitos/modelo'
import { leitorTolerante, lerSoVerdadeiro, type LerOpcional } from '../lib/fio/leitorTolerante'
import { ehTextoAte as textoAte, isRecord } from '../lib/fio/validar'

/**
 * BATALHA ONE PIECE, F1 (seção 3 de docs/planos/batalha-one-piece-f1-plano.md):
 * as mensagens da ordem dos turnos entre o jogador e o host, e a validação de
 * fronteira de cada uma.
 *
 * Do jogador para o host — os ÚNICOS pedidos de batalha que passam pela rede
 * (tudo o mais é ação local do mestre na store):
 *  - `batalha.passar`: "Passar a vez", com a carta e a rodada que ele viu;
 *  - `batalha.desfazer`: Desfazer uma linha do registro;
 *  - F2 (seção 4 de docs/planos/batalha-one-piece-f2-plano.md):
 *    `batalha.agir` (Atacar, Habilidade, Concentrar, o contra-ataque gasto em
 *    Mover), `batalha.reagir` (o d20 é rolado pelo HOST: o pedido não tem
 *    campo de dado), `batalha.dano` (dano livre na ficha dele) e
 *    `batalha.armas` (as armas da batalha, quando quiser, Q8) e
 *    `batalha.zerarCarga` (zerar a concentração, a qualquer hora);
 *  - itens refeitos, E6a: `batalha.recarregar` (Recarregar / Trocar bala na
 *    vez dele: a arma da carta da vez e a bala escolhida da mochila);
 *  - F3 (fatia T): nenhuma mensagem nova; `batalha.agir` aceita `transformar`
 *    e `destransformar`, e `atacar`/`habilidade` aceitam `selo?`;
 *  - balas: `atacar` aceita `balaId?` (só com `armaId`); F2 (revisão da
 *    fatia E): `habilidade` também (a técnica que diz "Dano da Bala");
 *  - tipos de habilidade F1: `batalha.reagir` aceita `tecnica` (a técnica
 *    de reação no lugar do d20; "rolar" com `modificador`);
 *  - tipos de habilidade F2: o selo do pedido aceita `mods?` (as linhas
 *    "atributo / delta" do Buff/Debuff); a carta do recorte leva `mods` e
 *    `natureza` de cada selo.
 *  - tipos de habilidade F3: `batalha.passiva` (Ativar/Desligar, lembrete);
 *  - tipos de habilidade F4: `habilidade` e a passiva aceitam `variante?`
 *    (a opção escolhida); `batalha.evoluir` (Evoluir a técnica nesta
 *    batalha); o combate do recorte leva `evoluidas`.
 *  - invocação: `batalha.invocar` (pedir a técnica de Tipo Invocação; o
 *    mestre põe no mapa); a carta do recorte aceita `bando?` (os invocados de
 *    um dono, com a vida só do lado dele).
 * O host confere o resto (é a vez dele? a linha é dele?) e responde só
 * `ok: false`, sem motivo: motivo ensinaria ids.
 *
 * Do host para o jogador:
 *  - `batalha.estado`: o recorte dele (`vistaParaJogador`), só quando muda;
 *    `null` uma vez ao sair da batalha ou da cena;
 *  - `batalha.aliados`: os personagens dos aliados (perfil e vida), sem `dono`;
 *  - `batalha.resultado`: a resposta a cada pedido, pelo `reqId`;
 *  - F2: `batalha.efeitos`, as animações novas que a tela dele pode tocar.
 *
 * Entrada é hostil dos dois lados: campo torto derruba a mensagem inteira. O
 * host já corta nomes e textos no teto (`vistaDoJogador.ts`, `registro.ts`),
 * então acima do teto aqui é mensagem forjada.
 *
 * Este módulo não importa `protocol.ts`, que importa daqui: o ciclo entre os
 * dois deixaria um deles meio carregado conforme a ordem de import.
 */

/** Mesmo teto de `REQ_ID_MAX_LENGTH` (protocol.ts). */
const REQ_ID_MAX = 64
/** Ids de carta, linha e token no fio. */
export const ID_DA_BATALHA_MAX = 80
/** Id de personagem: o mesmo teto de `PERSONAGEM_ID_MAX` (protocoloDoPersonagem.ts). */
const PERSONAGEM_ID_MAX = 128
export const RODADA_MAX = 100_000
/** Pedidos de batalha por jogador dentro da janela; o resto morre calado. F2: 20 (golpe em 4 alvos + rerolagens cabe). */
export const PEDIDOS_DE_BATALHA_POR_JANELA = 20
export const JANELA_DOS_PEDIDOS_DE_BATALHA_MS = 5_000
/** Personagens num `batalha.aliados`: uma mesa não chega perto. */
export const ALIADOS_MAX = 64
const COR_HEX = /^#[0-9a-f]{6}$/i

export interface BatalhaPassarMessage {
  type: 'batalha.passar'
  reqId: string
  cartaId: string
  rodada: number
}

export interface BatalhaDesfazerMessage {
  type: 'batalha.desfazer'
  reqId: string
  linhaId: string
}

/** F2: agir. `vez` = a carta e a rodada que ele viu; `null` só no contra-ataque (`pedido.contraDe`, Q6). */
export interface BatalhaAgirMessage {
  type: 'batalha.agir'
  reqId: string
  vez: VezEsperada | null
  pedido: PedidoDeAcao
  /**
   * L2 (laboratório §3.2): o token do invocado que golpeia, na vez da carta do bando de "o dono comanda". Ausente = a
   * ficha da carta da vez (o de sempre). Só com `vez` (o invocado não contra-ataca).
   */
  invocado?: string
}

/** F2: reagir. Sem campo de dado: quem rola é o host. */
export interface BatalhaReagirMessage {
  type: 'batalha.reagir'
  reqId: string
  pedido: PedidoDeReacao
}

/** F2: dano livre numa ficha dele (de 1 a `DANO_MAX`). */
export interface BatalhaDanoMessage {
  type: 'batalha.dano'
  reqId: string
  tokenId: string
  valor: number
}

/** F2: as armas da aba Armas levadas para a batalha (Q8: troca quando quiser, dentro do limite). */
export interface BatalhaArmasMessage {
  type: 'batalha.armas'
  reqId: string
  personagemId: string
  armas: string[]
}

/** "Zerar" a concentração do personagem dele, a qualquer hora (perdeu a concentração ao tomar o golpe). Não devolve a ação gasta. */
export interface BatalhaZerarCargaMessage {
  type: 'batalha.zerarCarga'
  reqId: string
  personagemId: string
}

/**
 * Itens refeitos, E6a ("trocar de bala conta como recarga"): Recarregar / Trocar bala na vez `vez`. A arma
 * (`armaId`, o id dela no Atacar) é da carta da vez; a bala (`balaId`, o item da munição) sai da mochila
 * dela. O host confere a posse e a vez; a store, a arma, a bala, o pente e a ação.
 */
export interface BatalhaRecarregarMessage {
  type: 'batalha.recarregar'
  reqId: string
  vez: VezEsperada
  armaId: string
  balaId: string
}

/**
 * Tipos de habilidade F3: Ativar/Desligar uma passiva, ou responder ao
 * lembrete dela (Aplicar o "a cada turno", "Agora não"). Fora da vez, sem
 * gastar ação. Mensagem própria (não é `batalha.agir`): a passiva não é golpe.
 */
export interface BatalhaPassivaMessage {
  type: 'batalha.passiva'
  reqId: string
  pedido: PedidoDePassiva
}

/**
 * Tipos de habilidade F4: Evoluir a técnica nesta batalha. Ação livre, na vez
 * do personagem (o host confere). Mensagem própria (não é `batalha.agir`):
 * evoluir não é golpe nem gasta ação.
 */
export interface BatalhaEvoluirMessage {
  type: 'batalha.evoluir'
  reqId: string
  pedido: PedidoDeEvolucao
}

/**
 * Invocação (docs/planos/batalha-invocacao-plano.md): pedir a técnica de
 * Tipo Invocação na vez dele. Nasce a pendência; quem põe no mapa é o
 * mestre. Mensagem própria (não é `batalha.agir`): não é golpe.
 */
export interface BatalhaInvocarMessage {
  type: 'batalha.invocar'
  reqId: string
  pedido: PedidoDeInvocacao
}

/**
 * R1 (lote de 01/11): responder ao lembrete da marca (Pagar SP, Teste de
 * Percepção, "rolei fora" Passou/Falhou, Agora não). Só o dono de quem atirou.
 */
export interface BatalhaMarcarMessage {
  type: 'batalha.marcar'
  reqId: string
  pedido: PedidoDeMarca
}

/** R4 (lote de 01/11): o "Ajustar..." numa ficha DELE de verdade (o mestre ajusta qualquer uma, na tela dele). */
export interface BatalhaAjustarMessage {
  type: 'batalha.ajustar'
  reqId: string
  pedido: PedidoDeAjusteNaBatalha
}

/** R5 (lote de 01/11): ganhar 1 nível do contador gastando a reação. Zerar é só do mestre: nunca pelo fio. */
export interface BatalhaContadorMessage {
  type: 'batalha.contador'
  reqId: string
  pedido: PedidoDoContador
}

/** REQUISITOS E (§7.3): responder ao pedido de ajuda (o aliado) ou cancelá-lo (quem pediu). */
export interface BatalhaAjudaMessage {
  type: 'batalha.ajuda'
  reqId: string
  pedido: RespostaDaAjuda | CancelamentoDaAjuda
}

/** COMPANION: o dono diz quem vai (`[]` = entrar sozinho). O host confere o grupo, o limite e a vida. */
export interface BatalhaCompanionsMessage {
  type: 'batalha.companions'
  reqId: string
  donoPersonagemId: string
  escolhidos: string[]
}

/** Os pedidos de batalha do jogador da F1 (entram na união `PlayerMessage`). */
export type BatalhaPlayerMessage = BatalhaPassarMessage | BatalhaDesfazerMessage

/**
 * F2: os pedidos novos do jogador. União à parte para o contrato compilar
 * sem mexer no `switch` do host: B a junta à `PlayerMessage` (`protocol.ts`)
 * junto com os `case` em `hostSession.ts`.
 */
export type BatalhaAcaoPlayerMessage =
  | BatalhaAgirMessage
  | BatalhaReagirMessage
  | BatalhaDanoMessage
  | BatalhaArmasMessage
  | BatalhaZerarCargaMessage
  | BatalhaRecarregarMessage
  | BatalhaPassivaMessage
  | BatalhaEvoluirMessage
  | BatalhaInvocarMessage
  | BatalhaMarcarMessage
  | BatalhaAjustarMessage
  | BatalhaContadorMessage
  | BatalhaAjudaMessage
  | BatalhaCompanionsMessage

export interface BatalhaEstadoMessage {
  type: 'batalha.estado'
  estado: EstadoParaJogador | null
}

export interface BatalhaAliadosMessage {
  type: 'batalha.aliados'
  personagens: Personagem[]
}

/**
 * Conserto das fichas F1 (bug 1): o teto do motivo da recusa no fio.
 * Unificação do combate (10/11/2026): de 120 para 240. A frase do Escudo
 * ("Ninguém marcado está ferido: o Escudo segurou o golpe. <técnica> cura só a
 * vida.") tem 71 letras fora o nome da técnica, e com nome comprido chegava ao
 * jogador cortada no meio. A página de antes lê até 120: motivo maior ela não
 * mostra (cai na recusa genérica), não quebra.
 */
export const MOTIVO_DA_RECUSA_MAX = 240

const RETICENCIAS = '…'

/**
 * O motivo como sai no fio: o que cabe no teto vai inteiro; o que passa é
 * cortado no fim de uma palavra, com reticências, nunca no meio dela (a
 * palavra só que sozinha passa do teto é a exceção).
 */
export function motivoNoFio(texto: string): string {
  if (texto.length <= MOTIVO_DA_RECUSA_MAX) return texto
  const corte = texto.slice(0, MOTIVO_DA_RECUSA_MAX - RETICENCIAS.length)
  const espaco = corte.lastIndexOf(' ')
  const ateAPalavra = espaco <= 0 ? corte : corte.slice(0, espaco)
  return `${ateAPalavra.replace(/[\s.,;:]+$/u, '')}${RETICENCIAS}`
}

export interface BatalhaResultadoMessage {
  type: 'batalha.resultado'
  reqId: string
  ok: boolean
  /** Só com `ok: false`: por que a mesa não aceitou, em texto curto para o jogador. Ausente = sem motivo. */
  motivo?: string
}

/** F2: as animações novas para esta conexão (`efeitosParaJogador`), até `EFEITOS_POR_MENSAGEM`, `seq` crescente. */
export interface BatalhaEfeitosMessage {
  type: 'batalha.efeitos'
  efeitos: EfeitoParaJogador[]
}

/** As mensagens de batalha do host (entram na união `HostMessage`). */
export type BatalhaHostMessage = BatalhaEstadoMessage | BatalhaAliadosMessage | BatalhaResultadoMessage | BatalhaEfeitosMessage | BatalhaMiraNaMesaMessage

function inteiroAte(value: unknown, minimo: number, maximo: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimo && value <= maximo
}

function idOuNulo(value: unknown): value is string | null {
  return value === null || textoAte(value, 1, ID_DA_BATALHA_MAX)
}

// ---- jogador → host ----

export function parseBatalhaPassar(value: unknown): BatalhaPassarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.passar') return null
  const { reqId, cartaId, rodada } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(cartaId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  return { type: 'batalha.passar', reqId, cartaId, rodada }
}

export function parseBatalhaDesfazer(value: unknown): BatalhaDesfazerMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.desfazer') return null
  const { reqId, linhaId } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(linhaId, 1, ID_DA_BATALHA_MAX)) return null
  return { type: 'batalha.desfazer', reqId, linhaId }
}

/** Id de cartão da ficha (técnica, arma): o mesmo teto do personagem (`protocoloDoPersonagem.ts`). */
const CARTAO_ID_MAX = PERSONAGEM_ID_MAX
const LADOS_DO_D20 = 20

function cartaoOuNulo(value: unknown): value is string | null {
  return value === null || textoAte(value, 1, CARTAO_ID_MAX)
}

function lerVezEsperada(value: unknown): VezEsperada | null {
  if (!isRecord(value)) return null
  const { cartaId, rodada } = value
  if (!textoAte(cartaId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  return { cartaId, rodada }
}

function lerAlvoDoPedido(value: unknown): PedidoDeAlvo | null {
  if (!isRecord(value)) return null
  const { tokenId, dano } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || (dano !== null && !inteiroAte(dano, 0, DANO_MAX))) return null
  return { tokenId, dano }
}

/** Os alvos do pedido: entre `minimo` e `ALVOS_MAX`, sem ficha repetida. */
function lerAlvosDoPedido(value: unknown, minimo: number): PedidoDeAlvo[] | null {
  const alvos = lerLista(value, ALVOS_MAX, lerAlvoDoPedido)
  if (alvos === null || alvos.length < minimo) return null
  return new Set(alvos.map((alvo) => alvo.tokenId)).size === alvos.length ? alvos : null
}

/**
 * L8c: para quem cada salto vai (a técnica com "quem usa escolhe"), até `SALTOS_MAX`, sem ficha repetida; lista vazia = não
 * saltar. Se cada um cabe no salto, quem confere é a store (`motivoDosSaltos`). Ausente, ou `false` = torto.
 */
function lerSaltosDoPedido(value: unknown): string[] | undefined | false {
  if (value === undefined) return undefined
  const saltos = lerLista(value, SALTOS_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  return saltos !== null && new Set(saltos).size === saltos.length ? saltos : false
}

function lerAcaoDaTecnica(value: unknown): AcaoDaTecnica | null {
  return value === 'simples' || value === 'completa' || value === 'bonus' || value === 'livre' ? value : null
}

/** Teto das saídas tiradas de uma reação: cada saída da reação uma vez (são 8). */
const SAIDAS_TIRADAS_MAX = 8

function lerSaida(value: unknown): SaidaDaReacao | null {
  return value === 'critico' || value === 'cheio' || value === 'metade' || value === 'esquiva' || value === 'contra' || value === 'naoReagiu' || value === 'passou' || value === 'semReacao'
    ? value
    : null
}

/** `contraDe` ausente, ou o id do golpe. `false` = torto. */
function lerContraDe(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, ID_DA_BATALHA_MAX) ? value : false
}

/** `balaId` ausente, ou o id do subcartão da bala (a mesma forma do id de cartão). `false` = torto. */
/** Fase 6: teto da coluna e da linha da casa no fio (a grade de qualquer mapa cabe). */
const CASA_DO_PONTO_MAX = 100_000

/** Fase 6: o centro da área longe: a casa da grade (dois inteiros), ausente, ou `false` = torto. */
function lerPonto(value: unknown): { col: number; row: number } | undefined | false {
  if (value === undefined) return undefined
  if (!isRecord(value) || Object.keys(value).length !== 2) return false
  const { col, row } = value
  return inteiroAte(col, -CASA_DO_PONTO_MAX, CASA_DO_PONTO_MAX) && inteiroAte(row, -CASA_DO_PONTO_MAX, CASA_DO_PONTO_MAX) ? { col, row } : false
}

/** Fase 6: a ficha no centro da área em volta de um alvo; ausente, ou `false` = torto. */
function lerCentroId(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, ID_DA_BATALHA_MAX) ? value : false
}

/** Fase C do alcance: o lado que a mira escolheu (as 4 diagonais da linha com "Inclui diagonal" também); ausente, ou `false` = torto. */
function lerDirecao(value: unknown): LadoDaMira | undefined | false {
  if (value === undefined) return undefined
  return LADOS_DA_MIRA.find((direcao) => direcao === value) ?? false
}

/** Fase C do alcance: a confirmação do "Fora do alcance, usar mesmo assim?" (só `true`); ausente, ou `false` = torto. */
function lerForaDoAlcance(value: unknown): true | undefined | false {
  if (value === undefined) return undefined
  return value === true ? true : false
}

/** Fase C do alcance: a direção e a confirmação do pedido, juntas (o `false` torna o pedido torto). */
function lerAlcanceDoPedido(value: Record<string, unknown>): { direcao?: LadoDaMira; foraDoAlcance?: true } | false {
  const direcao = lerDirecao(value.direcao)
  const foraDoAlcance = lerForaDoAlcance(value.foraDoAlcance)
  if (direcao === false || foraDoAlcance === false) return false
  return { ...(direcao === undefined ? {} : { direcao }), ...(foraDoAlcance === undefined ? {} : { foraDoAlcance }) }
}

function lerBalaId(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, CARTAO_ID_MAX) ? value : false
}

/** `perfuracao` ausente, ou o inteiro de 1 a 100. `false` = torto (fração, 0, acima de 100, texto). */
function lerPerfuracao(value: unknown): number | undefined | false {
  if (value === undefined) return undefined
  return inteiroAte(value, PERFURACAO_MIN, PERFURACAO_MAX) ? value : false
}

/**
 * F3: o selo do pedido (o sugerido na mira). Turnos de 1 a `TURNOS_DO_SELO_MAX`, ou `null` = até tirar.
 * Tipos de habilidade F2: `mods` opcional, até `MODS_POR_SELO_MAX` (lista vazia = sem mods). Se o alvo
 * é atributo do sistema, quem confere é a store (`seloPedidoValido`); natureza e cartaoId nunca vêm do fio.
 */
export function lerSeloPedido(value: unknown): SeloPedido | null {
  if (!isRecord(value)) return null
  const { nome, turnos } = value
  const mods = lerModsOpcionais(value.mods, 0)
  if (!ehNomeDeSelo(nome) || (turnos !== null && !inteiroAte(turnos, 1, TURNOS_DO_SELO_MAX)) || mods === false) return null
  return mods === undefined || mods.length === 0 ? { nome, turnos } : { nome, turnos, mods }
}

/** Tipos de habilidade F2: uma linha "atributo / delta". Alvo com a forma de id, delta inteiro dentro de ±`DANO_MAX`. */
function lerModDoSelo(value: unknown): ModDoSelo | null {
  if (!isRecord(value)) return null
  const { alvo, delta } = value
  return ehAlvoDeMod(alvo) && inteiroAte(delta, -DANO_MAX, DANO_MAX) ? { alvo, delta } : null
}

/** `mods` ausente, ou a lista de `minimo` a `MODS_POR_SELO_MAX` itens. `false` = torto. */
function lerModsOpcionais(value: unknown, minimo: number): ModDoSelo[] | undefined | false {
  if (value === undefined) return undefined
  const mods = lerLista(value, MODS_POR_SELO_MAX, lerModDoSelo)
  return mods === null || mods.length < minimo ? false : mods
}

/** `selo` ausente, ou o selo lido. `false` = torto. */
function lerSeloOpcional(value: unknown): SeloPedido | undefined | false {
  if (value === undefined) return undefined
  return lerSeloPedido(value) ?? false
}

/**
 * Tipos de habilidade F4: `variante` ausente, ou a chave da opção (1 a
 * `NOME_DO_GOLPE_MAX`). Se é opção da técnica, quem confere é a store
 * (`varianteDoPedido`). `false` = torto.
 */
function lerVarianteOpcional(value: unknown): string | undefined | false {
  if (value === undefined) return undefined
  return textoAte(value, 1, NOME_DO_GOLPE_MAX) ? value : false
}

function lerAcaoDaForma(value: unknown): AcaoDaForma | null {
  // Conserto das fichas F1 (S4): o jogador diz a ação que gastou, Livre inclusive.
  return ACOES_DA_FORMA.find((acao) => acao === value) ?? null
}

/** REQUISITOS C: `forcarRequisitos` ausente = `undefined`; `true` = o mestre força; outro valor = torto (`false`). */
function forcarDoPedido(value: Record<string, unknown>): true | undefined | false {
  if (value.forcarRequisitos === undefined) return undefined
  return value.forcarRequisitos === true ? true : false
}

/** O pedido de ação, enum fechado no `tipo`. */
export function lerPedidoDeAcao(value: unknown): PedidoDeAcao | null {
  if (!isRecord(value)) return null
  switch (value.tipo) {
    case 'atacar': {
      const { armaId, alvos, surpresa, perfurante } = value
      const contraDe = lerContraDe(value.contraDe)
      const selo = lerSeloOpcional(value.selo)
      const perfuracao = lerPerfuracao(value.perfuracao)
      const balaId = lerBalaId(value.balaId)
      const alvosLidos = lerAlvosDoPedido(alvos, 1)
      const doAlcance = lerAlcanceDoPedido(value)
      if (doAlcance === false) return null
      // F2 (fatia C): as respostas de todo golpe do dono (Electro); se valem, quem confere é a store.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      if (respostas === null) return null
      if (!cartaoOuNulo(armaId) || alvosLidos === null || typeof surpresa !== 'boolean' || typeof perfurante !== 'boolean' || contraDe === false || selo === false || perfuracao === false || balaId === false) return null
      // Bala sem arma não existe: a bala é subcartão da arma.
      if (balaId !== undefined && armaId === null) return null
      const pedido: PedidoDeAcao = { tipo: 'atacar', armaId, alvos: alvosLidos, surpresa, perfurante, ...doAlcance }
      if (perfuracao !== undefined) pedido.perfuracao = perfuracao
      if (contraDe !== undefined) pedido.contraDe = contraDe
      if (selo !== undefined) pedido.selo = selo
      if (balaId !== undefined) pedido.balaId = balaId
      if (respostas !== undefined) pedido.respostas = respostas
      // REQUISITOS C: o "usar mesmo assim" do mestre; quem confere o autor é a store.
      if (forcarDoPedido(value) === false) return null
      if (forcarDoPedido(value) === true) pedido.forcarRequisitos = true
      // REQUISITOS E: o aliado a quem pede a ajuda (se ele pode, quem confere é a store).
      const ajudaDe = ajudaDoPedido(value)
      if (ajudaDe === false) return null
      if (ajudaDe !== undefined) pedido.ajudaDe = ajudaDe
      const saltos = lerSaltosDoPedido(value.saltos)
      if (saltos === false) return null
      if (saltos !== undefined) pedido.saltos = saltos
      return pedido
    }
    case 'habilidade': {
      const { cartaoId, armaId, alvos, surpresa, perfurante, custo, acao } = value
      const contraDe = lerContraDe(value.contraDe)
      const selo = lerSeloOpcional(value.selo)
      const perfuracao = lerPerfuracao(value.perfuracao)
      const variante = lerVarianteOpcional(value.variante)
      // F2 (revisão da fatia E): a bala da técnica que diz "Dano da Bala" (Desenhar o alvo); se vale para a técnica, quem confere é a store.
      const balaId = lerBalaId(value.balaId)
      // Fase 6: o centro da área longe; se ele vale (alcance, área), quem confere é a store, pelo mapa.
      const ponto = lerPonto(value.ponto)
      const centroId = lerCentroId(value.centroId)
      // Fase C do alcance: a direção da mira e a confirmação do fora do alcance; se valem, quem confere é a store.
      const doAlcance = lerAlcanceDoPedido(value)
      if (doAlcance === false) return null
      // F2 (fatia A): as respostas das perguntas na hora; se valem para a técnica, quem confere é a store.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      if (respostas === null) return null
      // Habilidade de suporte pode não ter alvo.
      const alvosLidos = lerAlvosDoPedido(alvos, 0)
      const acaoLida = acao === null ? null : lerAcaoDaTecnica(acao)
      if (!textoAte(cartaoId, 1, CARTAO_ID_MAX) || !cartaoOuNulo(armaId) || alvosLidos === null || typeof surpresa !== 'boolean' || typeof perfurante !== 'boolean') return null
      if ((custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) || (acao !== null && acaoLida === null) || contraDe === false || selo === false || perfuracao === false || variante === false || balaId === false || ponto === false || centroId === false) return null
      // Bala sem arma não existe: a bala é subcartão da arma.
      if (balaId !== undefined && armaId === null) return null
      const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId, alvos: alvosLidos, surpresa, perfurante, custo, acao: acaoLida, ...doAlcance }
      if (balaId !== undefined) pedido.balaId = balaId
      if (perfuracao !== undefined) pedido.perfuracao = perfuracao
      if (contraDe !== undefined) pedido.contraDe = contraDe
      if (selo !== undefined) pedido.selo = selo
      if (variante !== undefined) pedido.variante = variante
      if (respostas !== undefined) pedido.respostas = respostas
      if (ponto !== undefined) pedido.ponto = ponto
      if (centroId !== undefined) pedido.centroId = centroId
      if (forcarDoPedido(value) === false) return null
      if (forcarDoPedido(value) === true) pedido.forcarRequisitos = true
      const ajudaDe = ajudaDoPedido(value)
      if (ajudaDe === false) return null
      if (ajudaDe !== undefined) pedido.ajudaDe = ajudaDe
      // L8c: os saltos escolhidos na mira (o "quem usa escolhe").
      const saltos = lerSaltosDoPedido(value.saltos)
      if (saltos === false) return null
      if (saltos !== undefined) pedido.saltos = saltos
      return pedido
    }
    case 'concentrar':
      return { tipo: 'concentrar' }
    case 'mover': {
      const contraDe = lerContraDe(value.contraDe)
      return contraDe === undefined || contraDe === false ? null : { tipo: 'mover', contraDe }
    }
    // F3 (fatia T): Ativar e Desfazer a forma. Sempre na vez (nunca contra-ataque).
    case 'transformar': {
      const { cartaoId, trocarImagem } = value
      const acao = lerAcaoDaForma(value.acao)
      if (!textoAte(cartaoId, 1, CARTAO_ID_MAX) || acao === null || typeof trocarImagem !== 'boolean') return null
      // REQUISITOS C: a caixa e a escolha do "Para ligar" e o "usar mesmo assim" do mestre.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      const forcar = forcarDoPedido(value)
      if (respostas === null || forcar === false) return null
      return { tipo: 'transformar', cartaoId, acao, trocarImagem, ...(respostas === undefined ? {} : { respostas }), ...(forcar === true ? { forcarRequisitos: true } : {}) }
    }
    case 'destransformar': {
      const { cartaoId } = value
      return textoAte(cartaoId, 1, CARTAO_ID_MAX) ? { tipo: 'destransformar', cartaoId } : null
    }
    // Fase 8: usar item. Só a vaga e os alvos (o dano de cada um é ignorado pelo host); se a vaga é da ficha que age, quem confere é a store.
    case 'item': {
      const { vagaId } = value
      const alvosLidos = lerAlvosDoPedido(value.alvos, 0)
      const ponto = lerPonto(value.ponto)
      const centroId = lerCentroId(value.centroId)
      const doAlcance = lerAlcanceDoPedido(value)
      if (!textoAte(vagaId, 1, ID_DA_BATALHA_MAX) || alvosLidos === null || ponto === false || centroId === false || doAlcance === false || value.contraDe !== undefined) return null
      // REQUISITOS C: as respostas dos requisitos do item e o "usar mesmo assim" do mestre.
      const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
      const forcar = forcarDoPedido(value)
      if (respostas === null || forcar === false) return null
      const pedido: PedidoDeAcao = { tipo: 'item', vagaId, alvos: alvosLidos, ...doAlcance }
      if (ponto !== undefined) pedido.ponto = ponto
      if (centroId !== undefined) pedido.centroId = centroId
      if (respostas !== undefined) pedido.respostas = respostas
      if (forcar === true) pedido.forcarRequisitos = true
      const ajudaDe = ajudaDoPedido(value)
      if (ajudaDe === false) return null
      if (ajudaDe !== undefined) pedido.ajudaDe = ajudaDe
      // L8e: os saltos escolhidos na mira do item virado técnica, como na técnica.
      const saltos = lerSaltosDoPedido(value.saltos)
      if (saltos === false) return null
      if (saltos !== undefined) pedido.saltos = saltos
      return pedido
    }
    default:
      return null
  }
}

function contraDoPedido(pedido: PedidoDeAcao): string | undefined {
  return pedido.tipo === 'concentrar' || pedido.tipo === 'transformar' || pedido.tipo === 'destransformar' || pedido.tipo === 'item' ? undefined : pedido.contraDe
}

export function parseBatalhaAgir(value: unknown): BatalhaAgirMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.agir' || !('vez' in value)) return null
  const { reqId } = value
  const vez = value.vez === null ? null : lerVezEsperada(value.vez)
  const pedido = lerPedidoDeAcao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null || (value.vez !== null && vez === null)) return null
  // Sem vez SÓ o contra-ataque (Q6, fora da vez); e o contra-ataque nunca vem com vez.
  if ((vez === null) !== (contraDoPedido(pedido) !== undefined)) return null
  if (value.invocado === undefined) return { type: 'batalha.agir', reqId, vez, pedido }
  const { invocado } = value
  if (vez === null || !textoAte(invocado, 1, ID_DA_BATALHA_MAX)) return null
  return { type: 'batalha.agir', reqId, vez, pedido, invocado }
}

function lerModificador(value: unknown): value is number {
  return inteiroAte(value, -MODIFICADOR_DA_REACAO_MAX, MODIFICADOR_DA_REACAO_MAX)
}

/** O pedido de reação, enum fechado no `tipo`. Nenhum campo de dado: quem rola é o host. */
export function lerPedidoDeReacao(value: unknown): PedidoDeReacao | null {
  if (!isRecord(value)) return null
  const { golpeId, tokenId } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX)) return null
  switch (value.tipo) {
    case 'rolar': {
      const vantagem = lerVantagemDoDado(value.vantagem)
      if (!idOuNulo(golpeId) || !lerModificador(value.modificador) || vantagem === false) return null
      return { tipo: 'rolar', golpeId, tokenId, modificador: value.modificador, ...(vantagem === undefined ? {} : { vantagem }) }
    }
    case 'rerolar': {
      const vantagem = lerVantagemDoDado(value.vantagem)
      if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !lerModificador(value.modificador) || vantagem === false) return null
      return { tipo: 'rerolar', golpeId, tokenId, modificador: value.modificador, ...(vantagem === undefined ? {} : { vantagem }) }
    }
    case 'escolher': {
      const saida = lerSaida(value.saida)
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) && saida !== null ? { tipo: 'escolher', golpeId, tokenId, saida } : null
    }
    case 'naoReagir':
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'naoReagir', golpeId, tokenId } : null
    case 'passar':
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'passar', golpeId, tokenId } : null
    // R3 (lote de 01/11): passar sem tomar dano, antes ou depois do dado (o host confere que o alvo é dele e espera).
    case 'semDano':
      return textoAte(golpeId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'semDano', golpeId, tokenId } : null
    // Tipos de habilidade F1: a técnica de reação no lugar do d20.
    case 'tecnica':
      return lerReacaoComTecnica(value, golpeId, tokenId)
    default:
      return null
  }
}

/** Conserto das fichas F1 (S4): `vantagem` ausente = dado normal; fora do enum = pedido recusado. */
function lerVantagemDoDado(value: unknown): VantagemDoDado | undefined | false {
  if (value === undefined) return undefined
  return VANTAGENS_DO_DADO.find((modo) => modo === value) ?? false
}

function lerSaidaDaTecnica(value: unknown): SaidaDaTecnica | null {
  return SAIDAS_DA_TECNICA.find((saida) => saida === value) ?? null
}

/**
 * Tipos de habilidade F1: `{ tipo: 'tecnica', golpeId, tokenId, cartaoId,
 * saida, custo, modificador?, seloNoAtacante? }`. Saída em enum fechado,
 * custo de 0 a `CUSTO_MAX` ou `null`, modificador só com "rolar", selo pela
 * regra do selo do pedido. Nenhum dado: quem rola é o host.
 */
function lerReacaoComTecnica(value: Record<string, unknown>, golpeId: unknown, tokenId: string): PedidoDeReacao | null {
  const { cartaoId, custo, modificador } = value
  const saida = lerSaidaDaTecnica(value.saida)
  const selo = lerSeloOpcional(value.seloNoAtacante)
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || saida === null || selo === false) return null
  if (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) return null
  if (modificador !== undefined && (saida !== 'rolar' || !lerModificador(modificador))) return null
  const vantagem = lerVantagemDoDado(value.vantagem)
  if (vantagem === false || (vantagem !== undefined && saida !== 'rolar')) return null
  // F2 (fatia B): quem reage no lugar do alvo (o "perto" do Aplauso); a store confere se é um dos `porPerto` dele.
  const { por } = value
  if (por !== undefined && !textoAte(por, 1, ID_DA_BATALHA_MAX)) return null
  return {
    tipo: 'tecnica',
    golpeId,
    tokenId,
    cartaoId,
    saida,
    custo,
    ...(modificador === undefined ? {} : { modificador }),
    ...(vantagem === undefined ? {} : { vantagem }),
    ...(selo === undefined ? {} : { seloNoAtacante: selo }),
    ...(por === undefined ? {} : { por }),
  }
}

export function parseBatalhaReagir(value: unknown): BatalhaReagirMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.reagir') return null
  const { reqId } = value
  const pedido = lerPedidoDeReacao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.reagir', reqId, pedido }
}

export function parseBatalhaDano(value: unknown): BatalhaDanoMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.dano') return null
  const { reqId, tokenId, valor } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(valor, 1, DANO_MAX)) return null
  return { type: 'batalha.dano', reqId, tokenId, valor }
}

function lerCartaoId(value: unknown): string | null {
  return textoAte(value, 1, CARTAO_ID_MAX) ? value : null
}

/** Ids de cartão sem repetição, até `ARMAS_NA_BATALHA_MAX`. */
function lerArmas(value: unknown): string[] | null {
  const armas = lerLista(value, ARMAS_NA_BATALHA_MAX, lerCartaoId)
  return armas !== null && new Set(armas).size === armas.length ? armas : null
}

export function parseBatalhaArmas(value: unknown): BatalhaArmasMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.armas') return null
  const { reqId, personagemId } = value
  const armas = lerArmas(value.armas)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(personagemId, 1, PERSONAGEM_ID_MAX) || armas === null) return null
  return { type: 'batalha.armas', reqId, personagemId, armas }
}

export function parseBatalhaZerarCarga(value: unknown): BatalhaZerarCargaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.zerarCarga') return null
  const { reqId, personagemId } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(personagemId, 1, PERSONAGEM_ID_MAX)) return null
  return { type: 'batalha.zerarCarga', reqId, personagemId }
}

export function parseBatalhaRecarregar(value: unknown): BatalhaRecarregarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.recarregar') return null
  const { reqId } = value
  const vez = lerVezEsperada(value.vez)
  const armaId = lerCartaoId(value.armaId)
  const balaId = lerCartaoId(value.balaId)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || vez === null || armaId === null || balaId === null) return null
  return { type: 'batalha.recarregar', reqId, vez, armaId, balaId }
}

/**
 * Tipos de habilidade F3: o pedido da passiva, enum fechado no `tipo`. Ids no
 * teto, custo de 0 a `CUSTO_MAX` ou `null`, selo pela regra do selo do
 * pedido (natureza, cartaoId e dono o host tira da ficha, nunca do fio).
 */
export function lerPedidoDePassiva(value: unknown): PedidoDePassiva | null {
  if (!isRecord(value)) return null
  const { tokenId, cartaoId } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  switch (value.tipo) {
    case 'passiva': {
      const { ligar, custo, alvoTokenId } = value
      const selo = lerSeloOpcional(value.selo)
      const variante = lerVarianteOpcional(value.variante)
      if (typeof ligar !== 'boolean' || (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) || selo === false || variante === false) return null
      if (alvoTokenId !== undefined && !textoAte(alvoTokenId, 1, ID_DA_BATALHA_MAX)) return null
      const pedido: PedidoDePassiva = { tipo: 'passiva', tokenId, cartaoId, ligar, custo }
      if (alvoTokenId !== undefined) pedido.alvoTokenId = alvoTokenId
      if (selo !== undefined) pedido.selo = selo
      if (variante !== undefined) pedido.variante = variante
      return pedido
    }
    case 'lembrete': {
      // Conserto das fichas F1 (S4): a Preparação para a Batalha manda o atributo escolhido.
      const { atributoId, sair } = value
      if (typeof value.aplicar !== 'boolean' || (atributoId !== undefined && !ehAlvoDeMod(atributoId))) return null
      // Bug do dono (30/11/2026): o caminho escolhido no "Tentar sair" da saída "pagar OU teste" (enum fechado).
      if (sair !== undefined && sair !== 'pagar' && sair !== 'teste') return null
      return { tipo: 'lembrete', tokenId, cartaoId, aplicar: value.aplicar, ...(atributoId === undefined ? {} : { atributoId }), ...(sair === undefined ? {} : { sair }) }
    }
    default:
      return null
  }
}

export function parseBatalhaPassiva(value: unknown): BatalhaPassivaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.passiva') return null
  const { reqId } = value
  const pedido = lerPedidoDePassiva(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.passiva', reqId, pedido }
}

/**
 * Tipos de habilidade F4: `{ tipo: 'evoluir', tokenId, cartaoId, custo }`.
 * Ids no teto, custo de 0 a `CUSTO_MAX` ou `null`. Se a técnica evolui, se é
 * a vez e se a ficha é dele, quem confere é o host e a store.
 */
export function lerPedidoDeEvolucao(value: unknown): PedidoDeEvolucao | null {
  if (!isRecord(value) || value.tipo !== 'evoluir') return null
  const { tokenId, cartaoId, custo } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  if (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) return null
  // REQUISITOS C: as respostas do "Para evoluir" e o "evoluir mesmo assim" do mestre.
  const respostas = value.respostas === undefined ? undefined : lerRespostas(value.respostas)
  const forcar = forcarDoPedido(value)
  const ajudaDe = ajudaDoPedido(value)
  if (respostas === null || forcar === false || ajudaDe === false) return null
  return { tipo: 'evoluir', tokenId, cartaoId, custo, ...(respostas === undefined ? {} : { respostas }), ...(forcar === true ? { forcarRequisitos: true } : {}), ...(ajudaDe === undefined ? {} : { ajudaDe }) }
}

export function parseBatalhaEvoluir(value: unknown): BatalhaEvoluirMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.evoluir') return null
  const { reqId } = value
  const pedido = lerPedidoDeEvolucao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.evoluir', reqId, pedido }
}

/**
 * Invocação: `{ tipo: 'invocar', tokenId, cartaoId, opcao, custo, acao }`.
 * Ids no teto, a chave da opção de 1 a `NOME_DO_GOLPE_MAX`, custo de 0 a
 * `CUSTO_MAX` ou `null`, ação em enum fechado ou `null`. Se a técnica é de
 * invocação, se a opção existe, o máximo, a carga e a vez, quem confere é o
 * host e a store (`motivoDaInvocacao`).
 */
export function lerPedidoDeInvocacao(value: unknown): PedidoDeInvocacao | null {
  if (!isRecord(value) || value.tipo !== 'invocar') return null
  const { tokenId, cartaoId, opcao, custo, acao } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(opcao, 1, NOME_DO_GOLPE_MAX)) return null
  if (custo !== null && !inteiroAte(custo, 0, CUSTO_MAX)) return null
  const acaoLida = acao === null ? null : lerAcaoDaTecnica(acao)
  if (acao !== null && acaoLida === null) return null
  return { tipo: 'invocar', tokenId, cartaoId, opcao, custo, acao: acaoLida }
}

export function parseBatalhaInvocar(value: unknown): BatalhaInvocarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.invocar') return null
  const { reqId } = value
  const pedido = lerPedidoDeInvocacao(value.pedido)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || pedido === null) return null
  return { type: 'batalha.invocar', reqId, pedido }
}

/** R1: `{ tipo: 'marcar', lembreteId, como, modificador? }`, `como` em enum fechado, modificador só com "teste". Se o lembrete é dele, o host confere. */
export function parseBatalhaMarcar(value: unknown): BatalhaMarcarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.marcar' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tipo, lembreteId, como, modificador } = value.pedido
  const comoLido = COMO_MARCA.find((candidato) => candidato === como)
  if (!textoAte(reqId, 1, REQ_ID_MAX) || tipo !== 'marcar' || !textoAte(lembreteId, 1, ID_DA_BATALHA_MAX) || comoLido === undefined) return null
  if (modificador !== undefined && (comoLido !== 'teste' || !lerModificador(modificador))) return null
  return { type: 'batalha.marcar', reqId, pedido: { tipo: 'marcar', lembreteId, como: comoLido, ...(modificador === undefined ? {} : { modificador }) } }
}

/** R4: uma mudança do "Ajustar...": id no teto do alvo de selo, valor de 0 ao teto da ficha, delta não zero. O sistema, a store confere. */
function lerMudancaDoAjuste(value: unknown): MudancaDoAjuste | null {
  if (!isRecord(value)) return null
  const { tipo } = value
  if (tipo === 'atributo') {
    const { atributoId, delta } = value
    return ehAlvoDeMod(atributoId) && inteiroAte(delta, -DANO_MAX, DANO_MAX) && delta !== 0 ? { tipo, atributoId, delta } : null
  }
  if (tipo !== 'atual' && tipo !== 'maximo') return null
  const { recursoId, valor } = value
  return ehAlvoDeMod(recursoId) && inteiroAte(valor, 0, NUMERO_DA_FICHA_MAX) ? { tipo, recursoId, valor } : null
}

/** R4: `{ tokenId, mudancas }`, de 1 a `MUDANCAS_DO_AJUSTE_MAX` mudanças; uma torta recusa tudo. */
export function parseBatalhaAjustar(value: unknown): BatalhaAjustarMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.ajustar' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tokenId, mudancas } = value.pedido
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !Array.isArray(mudancas) || mudancas.length === 0 || mudancas.length > MUDANCAS_DO_AJUSTE_MAX) return null
  const lidas: MudancaDoAjuste[] = []
  for (const mudanca of mudancas) {
    const lida = lerMudancaDoAjuste(mudanca)
    if (lida === null) return null
    lidas.push(lida)
  }
  return { type: 'batalha.ajustar', reqId, pedido: { tokenId, mudancas: lidas } }
}

/**
 * REQUISITOS E (§7.3): `{ tipo: 'responderAjuda', ajudaId, aceita }` ou `{ tipo: 'cancelarAjuda', ajudaId }`.
 * Quem pode (o dono da ficha pedida; quem pediu) o host confere.
 */
export function parseBatalhaAjuda(value: unknown): BatalhaAjudaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.ajuda' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tipo, ajudaId, aceita } = value.pedido
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(ajudaId, PREFIXO_DA_AJUDA.length + 1, ID_DA_BATALHA_MAX) || !ajudaId.startsWith(PREFIXO_DA_AJUDA)) return null
  if (tipo === 'responderAjuda') return typeof aceita === 'boolean' ? { type: 'batalha.ajuda', reqId, pedido: { tipo, ajudaId, aceita } } : null
  return tipo === 'cancelarAjuda' && aceita === undefined ? { type: 'batalha.ajuda', reqId, pedido: { tipo, ajudaId } } : null
}

/** REQUISITOS E: `ajudaDe` ausente = `undefined`; um tokenId no teto = o aliado escolhido; outro valor = torto (`false`). */
function ajudaDoPedido(value: Record<string, unknown>): string | undefined | false {
  if (value.ajudaDe === undefined) return undefined
  return textoAte(value.ajudaDe, 1, ID_DA_BATALHA_MAX) ? value.ajudaDe : false
}

/** R5: `{ tipo: 'ganhar', tokenId, cartaoId }`. "zerar" recusa aqui: é só do mestre. */
export function parseBatalhaContador(value: unknown): BatalhaContadorMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.contador' || !isRecord(value.pedido)) return null
  const { reqId } = value
  const { tipo, tokenId, cartaoId } = value.pedido
  if (!textoAte(reqId, 1, REQ_ID_MAX) || tipo !== 'ganhar' || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  return { type: 'batalha.contador', reqId, pedido: { tipo, tokenId, cartaoId } }
}

/** COMPANION: quantas fichas uma escolha leva no fio (o limite de cada grupo o host confere). */
const ESCOLHIDOS_MAX = 60

export function parseBatalhaCompanions(value: unknown): BatalhaCompanionsMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.companions') return null
  const { reqId, donoPersonagemId } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || !textoAte(donoPersonagemId, 1, ID_DA_BATALHA_MAX)) return null
  const escolhidos = lerLista(value.escolhidos, ESCOLHIDOS_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  if (escolhidos === null || escolhidos.length !== (Array.isArray(value.escolhidos) ? value.escolhidos.length : -1)) return null
  return { type: 'batalha.companions', reqId, donoPersonagemId, escolhidos }
}

// ---- host → jogador ----

function lerLado(value: unknown): LadoNaCarta | null {
  return value === 'eu' || value === 'aliado' || value === 'outro' ? value : null
}

function lerDuracao(value: unknown): DuracaoDaExtra | null {
  return value === 'rodada' || value === 'sempre' ? value : null
}

function lerCarta(value: unknown): CartaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, tokenId, nome, lado } = value
  const ladoLido = lerLado(lado)
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_NA_CARTA_MAX) || ladoLido === null) return null
  const carta: CartaParaJogador = { id, tokenId, nome, lado: ladoLido }
  // Fase 2 da arrumação: cada opcional abaixo, torto (ou no lado errado), sai sozinho com aviso e a carta chega sem ele.
  const opcional = leitorTolerante('jogador:batalha.estado.cartas')
  // Perfil, queda e Escudo (C10) só nas cartas dele e dos aliados: na de "outro" (NPC), é forjado.
  const doLado = ladoLido !== 'outro'
  const equipe = opcional('equipe', value.equipe, (item) => (isRecord(item) && textoAte(item.nome, 1, NOME_DA_EQUIPE_MAX) && typeof item.cor === 'string' && COR_HEX.test(item.cor) ? { nome: item.nome, cor: item.cor } : null))
  if (equipe !== undefined) carta.equipe = equipe
  const personagemId = opcional('personagemId', value.personagemId, (item) => (doLado ? lerTexto(1, PERSONAGEM_ID_MAX)(item) : null))
  if (personagemId !== undefined) carta.personagemId = personagemId
  const extra = opcional('extra', value.extra, lerDuracao)
  if (extra !== undefined) carta.extra = extra
  if (opcional('caiu', value.caiu, (item) => (doLado ? lerSoVerdadeiro(item) : null))) carta.caiu = true
  const escudo = opcional('escudo', value.escudo, (item) => (doLado ? lerInteiro(1, DANO_MAX)(item) : null))
  if (escudo !== undefined) carta.escudo = escudo
  // C10: o cheio da barra só junto do Escudo e acima dele.
  const escudoMax = opcional('escudoMax', value.escudoMax, (item) => (escudo === undefined ? null : lerInteiro(escudo + 1, DANO_MAX)(item)))
  if (escudoMax !== undefined) carta.escudoMax = escudoMax
  // F3 (fatia T): o nome da forma e os selos vão a quem vê a carta, de qualquer lado (Q5).
  const forma = opcional('forma', value.forma, lerTexto(1, NOME_DA_FORMA_MAX))
  if (forma !== undefined) carta.forma = forma
  const selos = opcional('selos', value.selos, (item) => cheia(lerLista(item, SELOS_POR_TOKEN_MAX, lerSeloVisto)))
  if (selos !== undefined) carta.selos = selos
  const bando = opcional('bando', value.bando, (item) => lerBando(item, ladoLido))
  if (bando !== undefined) carta.bando = bando
  // Unificação do combate (10/11/2026): o host de antes não manda (a mira cai na equipe) e a página de antes não lê.
  const ladoNaLuta = opcional('ladoNaLuta', value.ladoNaLuta, lerInteiro(1, CARTAS_PARA_JOGADOR_MAX))
  if (ladoNaLuta !== undefined) carta.ladoNaLuta = ladoNaLuta
  // A vida na carta é só a do NPC que luta do lado dele: o da equipe (sai como "outro") e o que ele controla (sai como
  // "eu", e fora da vez do NPC a página não tem a ficha). A do aliado ele lê da ficha que já tem.
  const vida = opcional('vida', value.vida, (item) => (ladoLido === 'aliado' || carta.bando !== undefined ? null : lerVidaNaCarta(item)))
  if (vida !== undefined) carta.vida = vida
  // COMPANION: o nome do dono; o host de antes não manda, e a página de antes não lê.
  const companionDe = opcional('companionDe', value.companionDe, lerTexto(1, NOME_DO_DONO_MAX))
  if (companionDe !== undefined) carta.companionDe = companionDe
  return carta
}

/** COMPANION: o nome do dono e o do grupo no fio (o nome do personagem tem 80 de teto). */
const NOME_DO_DONO_MAX = 80
const GRUPOS_NA_ESCOLHA_MAX = 12
const OPCOES_DO_GRUPO_MAX = 40
const LIMITE_NO_FIO_MAX = 20

/** 27/11/2026: o nível do companion saiu ("serve para nada"); o `nivel` de um host antigo é ignorado, sem recusar a opção. */
function lerOpcaoDeCompanion(value: unknown): OpcaoDeCompanion | null {
  if (!isRecord(value)) return null
  const { personagemId, nome, retrato, modo, vida, agilidade, desmaiada } = value
  if (!textoAte(personagemId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 1, NOME_DO_DONO_MAX)) return null
  if ((modo !== 'luta' && modo !== 'efeito') || typeof desmaiada !== 'boolean' || typeof agilidade !== 'number' || !Number.isFinite(agilidade)) return null
  if (retrato !== null && !ehRefDeMidia(retrato)) return null
  const vidaLida = vida === null ? null : lerVidaNaCarta(vida)
  if (vida !== null && vidaLida === null) return null
  return { personagemId, nome, retrato, modo, vida: vidaLida, agilidade, desmaiada }
}

function lerGrupoNaEscolha(value: unknown): GrupoNaEscolha | null {
  if (!isRecord(value)) return null
  const { id, nome, limite } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 1, NOME_DO_DONO_MAX) || !inteiroAte(limite, 1, LIMITE_NO_FIO_MAX)) return null
  const opcoes = lerLista(value.opcoes, OPCOES_DO_GRUPO_MAX, lerOpcaoDeCompanion)
  const padrao = lerLista(value.padrao, OPCOES_DO_GRUPO_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  if (opcoes === null || padrao === null) return null
  return { id, nome, limite, opcoes, padrao: padrao.filter((ide) => opcoes.some((opcao) => opcao.personagemId === ide)) }
}

function lerEscolhaDeCompanions(value: unknown): EscolhaDeCompanionsParaJogador | null {
  if (!isRecord(value)) return null
  const { donoPersonagemId, donoNome } = value
  if (!textoAte(donoPersonagemId, 1, ID_DA_BATALHA_MAX) || !textoAte(donoNome, 1, NOME_DO_DONO_MAX)) return null
  const grupos = lerLista(value.grupos, GRUPOS_NA_ESCOLHA_MAX, lerGrupoNaEscolha)
  return grupos === null || grupos.length === 0 ? null : { donoPersonagemId, donoNome, grupos }
}

/** A vida no fio: o atual de 0 ao teto, o máximo de 1 ao teto. */
function lerVidaNaCarta(value: unknown): VidaNaCarta | null {
  if (!isRecord(value) || !inteiroAte(value.atual, 0, DANO_MAX) || !inteiroAte(value.maximo, 1, DANO_MAX)) return null
  return { atual: value.atual, maximo: value.maximo }
}

/**
 * Invocação: o bando na carta. Dono opcional (só se a tela dele tem a
 * ficha), até `MEMBROS_DO_BANDO_MAX` membros. A vida do invocado só vem do
 * lado do dono: vida numa carta de "outro" é mensagem forjada (decisão 7).
 */
function lerBando(value: unknown, lado: LadoNaCarta): BandoParaJogador | null {
  if (!isRecord(value)) return null
  const { donoTokenId } = value
  if (donoTokenId !== undefined && !textoAte(donoTokenId, 1, ID_DA_BATALHA_MAX)) return null
  const membros = lerLista(value.membros, MEMBROS_DO_BANDO_MAX, (membro) => lerMembroDoBando(membro, lado))
  if (membros === null) return null
  const bando: BandoParaJogador = { membros }
  if (donoTokenId !== undefined) bando.donoTokenId = donoTokenId
  return bando
}

function lerMembroDoBando(value: unknown, lado: LadoNaCarta): MembroDoBandoParaJogador | null {
  if (!isRecord(value)) return null
  const { tokenId, nome, vida, erguido } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_NA_CARTA_MAX)) return null
  const membro: MembroDoBandoParaJogador = { tokenId, nome }
  // L6g: o erguido no bando (só `true`; o resto é ignorado).
  if (erguido === true) membro.erguido = true
  if (vida === undefined) return membro
  const vidaLida = lerVidaNaCarta(vida)
  if (lado === 'outro' || vidaLida === null) return null
  membro.vida = vidaLida
  return membro
}

/**
 * F3: o selo na carta. Turnos de 0 a `TURNOS_DO_SELO_MAX` (0 = acaba no fim desta vez), ou `null` = até tirar.
 * Tipos de habilidade F2: `mods` (1 a `MODS_POR_SELO_MAX`) e `natureza` em enum fechado, os dois opcionais.
 */
function lerSeloVisto(value: unknown): SeloParaJogador | null {
  if (!isRecord(value)) return null
  const { nome, turnos, natureza } = value
  const mods = lerModsOpcionais(value.mods, 1)
  const naturezaLida = NATUREZAS_DO_SELO.find((candidata) => candidata === natureza)
  if (!ehNomeDeSelo(nome) || (turnos !== null && !inteiroAte(turnos, 0, TURNOS_DO_SELO_MAX)) || mods === false) return null
  if (natureza !== undefined && naturezaLida === undefined) return null
  const selo: SeloParaJogador = { nome, turnos }
  if (mods !== undefined) selo.mods = mods
  if (naturezaLida !== undefined) selo.natureza = naturezaLida
  // Fase B do alcance: aditivo e tolerante; o torto (de um host mais novo) sai calado, sem recusar o selo nem a lista.
  const alcance = value.alcance === undefined ? null : lerAlcanceDoSelo(value.alcance)
  if (alcance !== null) selo.alcance = alcance
  // Rework das condições (E9): o tipo e as pilhas, aditivos e tolerantes como o alcance.
  const tipo = lerTipoDaCondicao(value.tipo)
  if (tipo !== null) selo.tipo = tipo
  const pilhas = lerPilhas(value.pilhas)
  if (pilhas !== null) selo.pilhas = pilhas
  // L6e (g): o Provocado forte ("só mira quem pôs") chega à mira do jogador na LAN (`dadosDoMenu.ts`, o `soMira` do selo
  // de quem age). Aditivo e tolerante como o alcance: o torto sai calado.
  const soMira = isRecord(value.soMira) ? value.soMira : null
  if (soMira !== null && textoAte(soMira.tokenId, 1, ID_DA_BATALHA_MAX) && textoAte(soMira.nome, 0, NOME_DO_SELO_MAX)) selo.soMira = { tokenId: soMira.tokenId, nome: soMira.nome }
  // LC-2 (i) (o 23): a marca da criada do mestre, aditiva e tolerante como o alcance (a regra NUNCA vem do fio: `cartasComAsCriadas`).
  if (textoAte(value.criada, 1, ID_DA_BATALHA_MAX)) selo.criada = value.criada
  return selo
}

function lerLinha(value: unknown): LinhaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, rodada, autor, texto, desfeita, podeDesfazer } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  if (!textoAte(autor, 1, AUTOR_NO_REGISTRO_MAX) || !textoAte(texto, 0, REGISTRO_TEXTO_MAX) || typeof podeDesfazer !== 'boolean') return null
  const linha: LinhaParaJogador = { id, rodada, autor, texto, podeDesfazer }
  // Fase 2 da arrumação: o "desfeita" torto sai sozinho com aviso e a linha chega sem ele.
  const lida = leitorTolerante('jogador:batalha.estado.registro')('desfeita', desfeita, (item) => (isRecord(item) && textoAte(item.por, 1, AUTOR_NO_REGISTRO_MAX) ? { por: item.por } : null))
  if (lida !== undefined) linha.desfeita = lida
  return linha
}

/** Lista do fio, item a item; um item torto ou lista acima do teto recusa tudo. */
function lerLista<T>(value: unknown, maximo: number, ler: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > maximo) return null
  const lidos: T[] = []
  for (const item of value) {
    const lido = ler(item)
    if (lido === null) return null
    lidos.push(lido)
  }
  return lidos
}

/** A lista vazia como torta (campo que, quando vem, traz ao menos um item). */
function cheia<T>(lista: T[] | null): T[] | null {
  return lista === null || lista.length === 0 ? null : lista
}

/** Leitores curtos para o `leitorTolerante`: texto e inteiro nos tetos do fio (`null` = torto). */
function lerTexto(minimo: number, maximo: number): (item: unknown) => string | null {
  return (item) => (textoAte(item, minimo, maximo) ? item : null)
}

function lerInteiro(minimo: number, maximo: number): (item: unknown) => number | null {
  return (item) => (inteiroAte(item, minimo, maximo) ? item : null)
}

// ---- F2: os campos novos do recorte ----

/** Teto de uma contagem de ações (1 + as extras do mestre). */
const CONTAGEM_MAX = 1_000
/** Teto dos blocos andados e do limite. */
const BLOCOS_NO_FIO_MAX = 100_000
/** Teto de uma recarga ou de um contador de usos. */
const CONTADOR_DE_TECNICA_MAX = 1_000
/** Teto das rerolagens de uma reação (sem limite na regra; o fio tem). */
const REROLAGENS_MAX = 10_000
/** O `seq` dos efeitos sobe de 1 em 1 por cena. */
const SEQ_MAX = Number.MAX_SAFE_INTEGER
/** Dados 3D, E0 (D-4): o teto do nome de um tipo de efeito que este leitor não conhece (acima disso é lixo, não versão nova). */
const TIPO_DE_EFEITO_MAX = 32

function lerContagem(value: unknown): { usadas: number; total: number } | null {
  if (!isRecord(value)) return null
  const { usadas, total } = value
  return inteiroAte(usadas, 0, CONTAGEM_MAX) && inteiroAte(total, 0, CONTAGEM_MAX) ? { usadas, total } : null
}

function lerAcoes(value: unknown): AcoesParaJogador | null {
  if (!isRecord(value) || !isRecord(value.blocos)) return null
  const simples = lerContagem(value.simples)
  const movimento = lerContagem(value.movimento)
  const bonus = lerContagem(value.bonus)
  const { andados, limite } = value.blocos
  if (simples === null || movimento === null || bonus === null || !inteiroAte(andados, 0, BLOCOS_NO_FIO_MAX)) return null
  if (limite !== null && !inteiroAte(limite, 0, BLOCOS_NO_FIO_MAX)) return null
  const acoes: AcoesParaJogador = { simples, movimento, bonus, blocos: { andados, limite } }
  // R6 (lote de 01/11): o ataque adicional da forma ligada (Ignição). Ausente = a forma não dá.
  if (value.ataqueExtra !== undefined) {
    const extra = isRecord(value.ataqueExtra) ? lerContagem(value.ataqueExtra) : null
    const liberado = isRecord(value.ataqueExtra) ? value.ataqueExtra.liberado : undefined
    if (extra === null || typeof liberado !== 'boolean') return null
    acoes.ataqueExtra = { ...extra, liberado }
  }
  return acoes
}

/** cartaoId → contador, até `CARTOES_NO_COMBATE_MAX` chaves. */
function lerContadores(value: unknown): Record<string, number> | null {
  if (!isRecord(value)) return null
  const entradas = Object.entries(value)
  if (entradas.length > CARTOES_NO_COMBATE_MAX) return null
  const lidos: Record<string, number> = {}
  for (const [chave, numero] of entradas) {
    if (!textoAte(chave, 1, CARTAO_ID_MAX) || !inteiroAte(numero, 0, CONTADOR_DE_TECNICA_MAX)) return null
    lidos[chave] = numero
  }
  return lidos
}

function lerCombate(value: unknown): CombateParaJogador | null {
  if (!isRecord(value)) return null
  const { personagemId, overload, carga, concentrouNestaVez, limiteDeArmas } = value
  const recargas = lerContadores(value.recargas)
  const usos = lerContadores(value.usos)
  const armas = value.armas === null ? null : lerArmas(value.armas)
  if (!textoAte(personagemId, 1, PERSONAGEM_ID_MAX) || recargas === null || usos === null || typeof overload !== 'boolean') return null
  if (!inteiroAte(carga, 0, CARGA_MAX) || typeof concentrouNestaVez !== 'boolean' || (value.armas !== null && armas === null)) return null
  if (limiteDeArmas !== null && !inteiroAte(limiteDeArmas, 1, LIMITE_DE_ARMAS_MAX)) return null
  const combate: CombateParaJogador = { personagemId, recargas, usos, overload, carga, concentrouNestaVez, armas, limiteDeArmas }
  return comPassivasLidas(combate, value)
}

/** Tipos de habilidade F3: um lembrete de passiva. Tipo em enum fechado; ids, chave e rodada no teto. */
function lerLembrete(value: unknown): LembreteDaPassiva | null {
  if (!isRecord(value)) return null
  const { cartaoId, tokenId, chave, rodada } = value
  const tipo = TIPOS_DO_LEMBRETE.find((candidato) => candidato === value.tipo)
  if (!textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || tipo === undefined) return null
  if (!textoAte(chave, 1, CHAVE_DA_LEMBRADA_MAX) || !inteiroAte(rodada, 1, RODADA_MAX)) return null
  return { cartaoId, tokenId, tipo, chave, rodada }
}

function lerChaveLembrada(value: unknown): string | null {
  return textoAte(value, 1, CHAVE_DA_LEMBRADA_MAX) ? value : null
}

/** Rework das condições (E9): o selo e a saída de um "Tentar sair" do dono; a saída pelo leitor das condições (só a "pagar"). */
function lerSaidaParaJogador(value: unknown): SaidaParaJogador | null {
  if (!isRecord(value)) return null
  const { seloId, nome } = value
  const saida = lerSaidaDaCondicao(value.saida)
  if (!textoAte(seloId, 1, CARTAO_ID_MAX) || !ehNomeDeSelo(nome) || saida === null || saida.tipo !== 'pagar') return null
  return { seloId, nome, saida }
}

/**
 * Tipos de habilidade F3: `lembretes`, `lembradas` e `passivasAtivas`, cada um ausente ou lista no teto.
 * F4: `evoluidas` também. Torto = `null` (derruba o combate).
 */
function comPassivasLidas(combate: CombateParaJogador, value: Record<string, unknown>): CombateParaJogador | null {
  const lembretes = value.lembretes === undefined ? undefined : lerLista(value.lembretes, LEMBRETES_MAX, lerLembrete)
  const lembradas = value.lembradas === undefined ? undefined : lerLista(value.lembradas, LEMBRADAS_MAX, lerChaveLembrada)
  const ativas = value.passivasAtivas === undefined ? undefined : lerLista(value.passivasAtivas, PASSIVAS_ATIVAS_MAX, lerCartaoId)
  const evoluidas = value.evoluidas === undefined ? undefined : lerLista(value.evoluidas, EVOLUIDAS_MAX, lerCartaoId)
  // Invocação F3: as pendências e os postos do dono (nome, rótulo, opção; nada de números).
  const invocacoes = value.invocacoes === undefined ? undefined : lerLista(value.invocacoes, INVOCACOES_DO_DONO_MAX, lerInvocacaoDoDono)
  // Construtor C6: as formas dele esperando o mestre decidir os números (só o nome).
  const formasEsperando = value.formasEsperando === undefined ? undefined : lerLista(value.formasEsperando, FORMAS_PENDENTES_MAX, lerFormaEsperando)
  if (lembretes === null || lembradas === null || ativas === null || evoluidas === null || invocacoes === null || formasEsperando === null) return null
  if (invocacoes !== undefined) combate.invocacoes = invocacoes
  if (formasEsperando !== undefined) combate.formasEsperando = formasEsperando
  if (lembretes !== undefined) combate.lembretes = lembretes
  if (lembradas !== undefined) combate.lembradas = lembradas
  if (ativas !== undefined) combate.passivasAtivas = ativas
  if (evoluidas !== undefined) combate.evoluidas = evoluidas
  // E9: o selo e a saída de cada "Tentar sair" dele; aditivo e tolerante (a lista torta sai calada, o combate fica).
  const saidas = value.saidas === undefined ? null : lerLista(value.saidas, LEMBRETES_MAX, lerSaidaParaJogador)
  if (saidas !== null && saidas.length > 0) combate.saidas = saidas
  // REQUISITOS C: os níveis dos acumuladores dele (id no teto, inteiro de 1 ao máximo).
  if (value.acumuladores !== undefined) {
    if (!isRecord(value.acumuladores)) return null
    const entradas = Object.entries(value.acumuladores)
    if (entradas.length > ACUMULADORES_DO_DONO_MAX || entradas.some(([id, nivel]) => !textoAte(id, 1, CARTAO_ID_MAX) || !inteiroAte(nivel, 1, NIVEL_DO_ACUMULADOR_MAX))) return null
    const niveis: Record<string, number> = {}
    for (const [id, nivel] of entradas) if (typeof nivel === 'number') niveis[id] = nivel
    combate.acumuladores = niveis
  }
  // L4 (ACU): as contas do teto por rodada; aditivo e tolerante (a torta sai calada, o combate fica).
  if (isRecord(value.subidasNaRodada)) {
    const contas: Record<string, { rodada: number; n: number }> = {}
    for (const [chave, conta] of Object.entries(value.subidasNaRodada).slice(0, ACUMULADORES_DO_DONO_MAX)) {
      if (textoAte(chave, 1, CHAVE_DA_SUBIDA_MAX) && isRecord(conta) && inteiroAte(conta.rodada, 1, Number.MAX_SAFE_INTEGER) && inteiroAte(conta.n, 1, SUBIDAS_POR_RODADA_MAX)) contas[chave] = { rodada: conta.rodada, n: conta.n }
    }
    if (Object.keys(contas).length > 0) combate.subidasNaRodada = contas
  }
  // R5: sem reação até a vez dele; R1: os lembretes da marca do atirador.
  if (value.semReacao !== undefined) {
    if (value.semReacao !== true) return null
    combate.semReacao = true
  }
  if (value.marcas !== undefined) {
    const marcas = lerLista(value.marcas, LEMBRETES_DA_MARCA_MAX, lerMarcaParaJogador)
    if (marcas === null || marcas.length === 0) return null
    combate.marcas = marcas
  }
  // REQUISITOS E: os pedidos de ajuda dele (quem pede e a quem pediram).
  if (value.ajudas !== undefined) {
    const ajudas = lerLista(value.ajudas, AJUDAS_PARA_JOGADOR_MAX, lerAjudaParaJogador)
    if (ajudas === null || ajudas.length === 0) return null
    combate.ajudas = ajudas
  }
  // Fase 8: os itens da mochila dele (frase e mira, sem as peças do efeito).
  if (value.itens !== undefined) {
    const itens = lerLista(value.itens, ITENS_PARA_JOGADOR_MAX, lerItemParaJogador)
    if (itens === null || itens.length === 0) return null
    combate.itens = itens
  }
  return combate
}

const QUEM_DO_ITEM: readonly QuemOAlvoPega[] = ['inimigos', 'aliados', 'todos', 'si', 'escolha']
const QUEM_NA_AREA: readonly QuemEntraNaArea[] = ['inimigos', 'aliados', 'todos']
const REACOES_DO_ITEM: readonly ReacaoDoTipo[] = ['nunca', 'sempre', 'comDano']
/** Fase 8: casas no alcance e na área do item (a grade de um mapa não passa disso). */
const CASAS_DO_ITEM_MAX = 200
/** Fase 8: o nome da vaga e a frase do efeito no fio (a frase tem até 200 letras, `efeitoResumoLido`). */
const NOME_DO_ITEM_MAX = 200
const RESUMO_DO_ITEM_MAX = 200

/** Fase 8: a forma da área do item (raio, frente ou linha), no teto das casas. */
function lerFormaDaArea(forma: Record<string, unknown>): FormaDaArea | null {
  if (forma.tipo === 'raio' && inteiroAte(forma.casas, 0, CASAS_DO_ITEM_MAX)) return { tipo: 'raio', casas: forma.casas }
  if (forma.tipo === 'frente' && inteiroAte(forma.lado, 1, CASAS_DO_ITEM_MAX)) return { tipo: 'frente', lado: forma.lado }
  if (forma.tipo === 'linha' && inteiroAte(forma.alcance, 1, CASAS_DO_ITEM_MAX)) return { tipo: 'linha', alcance: forma.alcance }
  // Fase C do alcance: a cruz e o leque também são área de quem usa.
  if ((forma.tipo === 'cruz' || forma.tipo === 'leque') && inteiroAte(forma.casas, 1, CASAS_DO_ITEM_MAX)) return { tipo: forma.tipo, casas: forma.casas }
  return null
}

/** Fase 8: a área do item na mira (a forma, quem entra e o centro). */
function lerAreaDoItem(value: unknown): AreaAMao | null {
  if (!isRecord(value) || !isRecord(value.forma)) return null
  const forma = lerFormaDaArea(value.forma)
  const quem = QUEM_NA_AREA.find((candidato) => candidato === value.quem)
  if (forma === null || quem === undefined) return null
  const { centro } = value
  if (centro === undefined) return { forma, quem }
  return centro === 'ponto' || centro === 'alvo' ? { forma, quem, centro } : null
}

/** L8e: o salto com "quem usa escolhe" do item no recorte (as casas e os saltos no teto da peça); torto = `null`. */
function lerSaltoDoItem(value: unknown): SaltoDoGolpe | null {
  if (!isRecord(value) || !inteiroAte(value.casas, 1, SALTO_CASAS_MAX) || !inteiroAte(value.saltos, 1, SALTOS_MAX) || value.escolhe !== true) return null
  if (value.paraSeErrar !== undefined && value.paraSeErrar !== true) return null
  return { casas: value.casas, saltos: value.saltos, escolhe: true, ...(value.paraSeErrar === true ? { paraSeErrar: true } : {}) }
}

/** Fase 8: um item no recorte. Ids, nome e frase no teto; enums fechados; nada de peças. */
function lerItemParaJogador(value: unknown): ItemParaJogador | null {
  if (!isRecord(value)) return null
  const { vagaId, nome, resumo, quantos, gasta } = value
  const acao = lerAcaoDaTecnica(value.acao)
  const quem = QUEM_DO_ITEM.find((candidato) => candidato === value.quem)
  const reacao = REACOES_DO_ITEM.find((candidata) => candidata === value.reacao)
  if (!textoAte(vagaId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 1, NOME_DO_ITEM_MAX) || !textoAte(resumo, 0, RESUMO_DO_ITEM_MAX)) return null
  if (!inteiroAte(quantos, 0, ITEM_QUANTIDADE_MAX) || typeof gasta !== 'boolean' || acao === null || quem === undefined || reacao === undefined) return null
  const item: ItemParaJogador = { vagaId, nome, resumo, quantos, gasta, acao, quem, reacao }
  if (value.alcance !== undefined) {
    if (!inteiroAte(value.alcance, 0, CASAS_DO_ITEM_MAX)) return null
    item.alcance = value.alcance
  }
  if (value.tetoDeAlvos !== undefined) {
    if (!inteiroAte(value.tetoDeAlvos, 1, ITENS_PARA_JOGADOR_MAX)) return null
    item.tetoDeAlvos = value.tetoDeAlvos
  }
  if (value.area !== undefined) {
    const area = lerAreaDoItem(value.area)
    if (area === null) return null
    item.area = area
  }
  for (const chave of ['reviver', 'cura', 'semAlvo'] as const) {
    if (value[chave] === undefined) continue
    if (value[chave] !== true) return null
    item[chave] = true
  }
  if (value.salta !== undefined) {
    const salta = lerSaltoDoItem(value.salta)
    if (salta === null) return null
    item.salta = salta
  }
  // L8g: o dano que o host lê das peças (só para a mira); o número no teto do dano, ou 'pelaVida'.
  if (value.dano !== undefined) {
    if (value.dano === 'pelaVida') item.dano = 'pelaVida'
    else if (inteiroAte(value.dano, 0, DANO_MAX)) item.dano = value.dano
    else return null
  }
  return item
}

/** R1: um lembrete da marca no recorte do atirador. Só ids, no teto. */
function lerMarcaParaJogador(value: unknown): MarcaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, tokenId, alvoTokenId, cartaoId } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(alvoTokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX)) return null
  return { id, tokenId, alvoTokenId, cartaoId }
}

const ESTADOS_DA_AJUDA = ['esperando', 'recusado', 'venceu', 'cancelado', 'naoPassou'] as const
const RECURSOS_DO_ALIADO = ['sp', 'hp', 'escudo'] as const

/** REQUISITOS E: um pedido de ajuda no recorte. Textos no teto, enums fechados, prazo inteiro ou `null`. */
function lerAjudaParaJogador(value: unknown): AjudaParaJogador | null {
  if (!isRecord(value)) return null
  const { id, papel, frase, nomeDe, nomePara, tecnica, motivo, prazoS, paga } = value
  const estado = ESTADOS_DA_AJUDA.find((candidato) => candidato === value.estado)
  const texto = (campo: unknown): campo is string => textoAte(campo, 0, TEXTO_DA_AJUDA_MAX)
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || (papel !== 'pede' && papel !== 'responde') || estado === undefined) return null
  if (!texto(frase) || !texto(nomeDe) || !texto(nomePara) || !texto(tecnica) || (motivo !== undefined && !texto(motivo))) return null
  if (prazoS !== null && !inteiroAte(prazoS, 1, 3_600)) return null
  const lida: AjudaParaJogador = { id, papel, frase, nomeDe, nomePara, tecnica, estado, prazoS }
  if (typeof motivo === 'string') lida.motivo = motivo
  if (paga !== undefined) {
    if (!isRecord(paga)) return null
    const recurso = RECURSOS_DO_ALIADO.find((candidato) => candidato === paga.recurso)
    if (recurso === undefined || !inteiroAte(paga.n, 1, CUSTO_MAX)) return null
    lida.paga = { recurso, n: paga.n }
  }
  return lida
}

/** Invocação F3: um invocado do dono no recorte. Ids, opção, nome e rótulo no teto; `posto` booleano. */
function lerFormaEsperando(value: unknown): FormaEsperandoOMestre | null {
  if (!isRecord(value)) return null
  const { id, cartaoId, nome } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(nome, 0, NOME_DA_FORMA_MAX)) return null
  return { id, cartaoId, nome }
}

function lerInvocacaoDoDono(value: unknown): InvocacaoDoDono | null {
  if (!isRecord(value)) return null
  const { id, cartaoId, opcao, nome, rotulo, posto } = value
  if (!textoAte(id, 1, ID_DA_BATALHA_MAX) || !textoAte(cartaoId, 1, CARTAO_ID_MAX) || !textoAte(opcao, 1, NOME_DO_GOLPE_MAX)) return null
  if (!textoAte(nome, 0, NOME_DO_INVOCADO_MAX) || !textoAte(rotulo, 0, NOME_DO_GOLPE_MAX) || typeof posto !== 'boolean') return null
  return { id, cartaoId, opcao, nome, rotulo, posto }
}

function lerD20(value: unknown): value is number {
  return inteiroAte(value, 1, LADOS_DO_D20)
}

/** A rolagem do host: o total tem de bater com o dado e o modificador. */
function lerRolagem(value: unknown): RolagemDaReacao | null {
  if (!isRecord(value)) return null
  const { d20, modificador, total, vezes } = value
  if (!lerD20(d20) || !lerModificador(modificador) || total !== d20 + modificador || !inteiroAte(vezes, 1, REROLAGENS_MAX)) return null
  const rolagem: RolagemDaReacao = { d20, modificador, total, vezes }
  if (value.vantagem !== undefined) {
    const vantagem = lerVantagemNaRolagem(value.vantagem, d20)
    if (vantagem === null) return null
    rolagem.vantagem = vantagem
  }
  // F2 (revisão da fatia E, Marcado): o dado da esquiva é um d20 e nunca passa do que ficou (é o menor dos dois).
  const { d20DaEsquiva } = value
  if (d20DaEsquiva !== undefined) {
    if (!lerD20(d20DaEsquiva) || d20DaEsquiva > d20) return null
    rolagem.d20DaEsquiva = d20DaEsquiva
  }
  // L10 (CRI, "Ficou da L10" (d)): a faixa e o multiplicador do crítico da Marca e do Ataca com, na faixa do editor
  // (`criticoLido`); sem eles o jogador pela LAN via o dano do crítico com o x1,5 de sempre no botão.
  const { critaAte, critico } = value
  if (critaAte !== undefined) {
    if (!inteiroAte(critaAte, 2, CRITA_ATE_MAX)) return null
    rolagem.critaAte = critaAte
  }
  if (critico !== undefined) {
    if (!inteiroAte(critico, CRITICO_VEZES_MIN, CRITICO_VEZES_MAX)) return null
    rolagem.critico = critico
  }
  return rolagem
}

/** Conserto das fichas F1 (S4): o outro d20 tem de ser dado e o que ficou tem de ser o melhor (ou o pior). */
function lerVantagemNaRolagem(value: unknown, d20: number): VantagemNaRolagem | null {
  if (!isRecord(value)) return null
  const { outro } = value
  const modo = VANTAGENS_DO_DADO.find((candidato) => candidato === value.modo)
  if (modo === undefined || !lerD20(outro)) return null
  const ficouCerto = modo === 'vantagem' ? d20 >= outro : d20 <= outro
  return ficouCerto ? { modo, outro } : null
}

function lerReacao(value: unknown): ReacaoParaJogador | null {
  if (!isRecord(value)) return null
  const { golpeId, tokenId, atacante, nome, dano } = value
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(atacante, 1, NOME_NA_CARTA_MAX)) return null
  if (!textoAte(nome, 0, NOME_DO_GOLPE_MAX) || (dano !== null && !inteiroAte(dano, 0, DANO_MAX))) return null
  const reacao: ReacaoParaJogador = { golpeId, tokenId, atacante, nome, dano }
  // A CAIXA DE REAÇÃO (Fase 2 da arrumação): os opcionais abaixo, tortos, saem sozinhos com aviso e a caixa chega
  // sem eles (antes um torto recusava o recorte inteiro, e a caixa não aparecia). Ausente = o host de antes não manda.
  const opcional = leitorTolerante('jogador:batalha.estado.reacoes')
  // F2 (fatia B): a ficha dele que rebate no lugar do alvo (o "perto" do Aplauso); ausente = o próprio alvo.
  const por = opcional('por', value.por, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
  if (por !== undefined) reacao.por = por
  if (opcional('perfurante', value.perfurante, lerSoVerdadeiro)) reacao.perfurante = true
  // A porcentagem só anda com o Perfurante (sem ele não há o que perfurar).
  const perfuracao = opcional('perfuracao', value.perfuracao, (item) => (reacao.perfurante === true && inteiroAte(item, PERFURACAO_MIN, PERFURACAO_MAX) ? item : null))
  if (perfuracao !== undefined) reacao.perfuracao = perfuracao
  // Conserto das fichas F1: o golpe Overload. F2 (revisão da fatia E): o golpe Surpresa que espera a técnica contra ela.
  if (opcional('overload', value.overload, lerSoVerdadeiro)) reacao.overload = true
  if (opcional('surpresa', value.surpresa, lerSoVerdadeiro)) reacao.surpresa = true
  const rolagem = opcional('rolagem', value.rolagem, lerRolagem)
  if (rolagem !== undefined) reacao.rolagem = rolagem
  // Rework das habilidades (D3): as saídas que a raça de quem atacou tira (lista vazia = torta).
  const semSaidas = opcional('semSaidas', value.semSaidas, (item) => {
    const lidas = lerLista(item, SAIDAS_TIRADAS_MAX, lerSaida)
    return lidas === null || lidas.length === 0 ? null : [...new Set(lidas)]
  })
  if (semSaidas !== undefined) reacao.semSaidas = semSaidas
  return reacao
}

function lerAlvoVisto(value: unknown): AlvoParaJogador | null {
  if (!isRecord(value)) return null
  const { tokenId, d20, total } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX)) return null
  const alvo: AlvoParaJogador = { tokenId }
  // Fase 2 da arrumação: o opcional torto sai sozinho com aviso e o alvo (e o golpe) chega sem ele.
  const opcional = leitorTolerante('jogador:batalha.estado.golpes')
  // O dado e o total andam juntos: um sem o outro, ou o total fora do alcance do dado, tira os dois.
  const dado = d20 === undefined && total === undefined ? undefined : opcional('d20', { d20, total }, () => (lerD20(d20) && inteiroAte(total, d20 - MODIFICADOR_DA_REACAO_MAX, d20 + MODIFICADOR_DA_REACAO_MAX) ? { d20, total } : null))
  if (dado !== undefined) Object.assign(alvo, dado)
  const saida = opcional('saida', value.saida, lerSaida)
  if (saida !== undefined) alvo.saida = saida
  return alvo
}

function lerGolpeVisto(value: unknown): GolpeParaJogador | null {
  if (!isRecord(value)) return null
  const { golpeId, atacanteTokenId, nome } = value
  const alvos = cheia(lerLista(value.alvos, ALVOS_MAX, lerAlvoVisto))
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(atacanteTokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_DO_GOLPE_MAX) || alvos === null) return null
  // Tipos de habilidade F4: a opção escolhida, opcional; torta sai sozinha com aviso (Fase 2 da arrumação).
  const variante = leitorTolerante('jogador:batalha.estado.golpes')('variante', value.variante, lerTexto(1, NOME_DO_GOLPE_MAX))
  return variante === undefined ? { golpeId, atacanteTokenId, nome, alvos } : { golpeId, atacanteTokenId, nome, alvos, variante }
}

function lerContra(value: unknown): ContraParaJogador | null {
  if (!isRecord(value)) return null
  const { golpeId, tokenId, atacanteTokenId } = value
  if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !idOuNulo(atacanteTokenId)) return null
  const contra: ContraParaJogador = { golpeId, tokenId, atacanteTokenId }
  // L3 (FORA): a técnica que deu a ação, o "só isto" e o "de graça" (ausente = o contra-ataque de hoje). Fase 2 da
  // arrumação: cada um, torto, sai sozinho com aviso e o contra chega sem ele.
  const opcional = leitorTolerante('jogador:batalha.estado.contras')
  const origem = opcional('origem', value.origem, lerTexto(1, NOME_DO_GOLPE_MAX))
  if (origem !== undefined) contra.origem = origem
  const so = opcional('so', value.so, (item) => (item === 'atacar' ? item : isRecord(item) && Object.keys(item).length === 1 && textoAte(item.tecnica, 1, NOME_DO_GOLPE_MAX) ? { tecnica: item.tecnica } : null))
  if (so !== undefined) contra.so = so
  if (opcional('deGraca', value.deGraca, lerSoVerdadeiro)) contra.deGraca = true
  if (opcional('seguraAVez', value.seguraAVez, lerSoVerdadeiro)) contra.seguraAVez = true
  // L7d (p): quem fugiu de perto no ataque de oportunidade (o menu o marca na mira).
  const oportunidade = opcional('oportunidade', value.oportunidade, lerTexto(1, ID_DA_BATALHA_MAX))
  if (oportunidade !== undefined) contra.oportunidade = oportunidade
  return contra
}

/** Os campos da F2 já lidos (cada um torto saiu sozinho, com aviso). */
interface CamposDaF2 {
  acoes?: AcoesParaJogador
  meus?: CombateParaJogador[]
  reacoes?: ReacaoParaJogador[]
  golpes?: GolpeParaJogador[]
  contras?: ContraParaJogador[]
}

function lerCamposDaF2(value: Record<string, unknown>, minhaVez: boolean, opcional: LerOpcional): CamposDaF2 {
  // As ações só vêm na vez dele: fora dela é forjado (sai o campo).
  const acoes = opcional('acoes', value.acoes, (item) => (minhaVez ? lerAcoes(item) : null))
  const meus = opcional('meus', value.meus, (item) => lerLista(item, MEUS_NO_COMBATE_MAX, lerCombate))
  const reacoes = opcional('reacoes', value.reacoes, (item) => lerLista(item, GOLPES_PENDENTES_MAX, lerReacao))
  const golpes = opcional('golpes', value.golpes, (item) => lerLista(item, GOLPES_PENDENTES_MAX, lerGolpeVisto))
  const contras = opcional('contras', value.contras, (item) => lerLista(item, GOLPES_PENDENTES_MAX, lerContra))
  const campos: CamposDaF2 = {}
  if (acoes !== undefined) campos.acoes = acoes
  if (meus !== undefined) campos.meus = meus
  if (reacoes !== undefined) campos.reacoes = reacoes
  if (golpes !== undefined) campos.golpes = golpes
  if (contras !== undefined) campos.contras = contras
  return campos
}

/** O recorte inteiro. A vez e a próxima, quando há, têm de ser cartas da lista. */
export function lerEstadoParaJogador(value: unknown): EstadoParaJogador | null {
  if (!isRecord(value)) return null
  const { rodada, turno, vez, proxima, minhaVez, vezForaDaVista, cartas, registro, regras } = value
  if (!inteiroAte(rodada, 1, RODADA_MAX) || !isRecord(turno)) return null
  const { n, m } = turno
  if (!inteiroAte(m, 0, CARTAS_PARA_JOGADOR_MAX) || !inteiroAte(n, 0, m)) return null
  if (!idOuNulo(vez) || !idOuNulo(proxima) || typeof minhaVez !== 'boolean' || typeof vezForaDaVista !== 'boolean') return null
  const cartasLidas = lerLista(cartas, CARTAS_PARA_JOGADOR_MAX, lerCarta)
  const linhas = lerLista(registro, REGISTRO_PARA_JOGADOR_MAX, lerLinha)
  if (cartasLidas === null || linhas === null) return null
  const ids = new Set(cartasLidas.map((carta) => carta.id))
  if ((vez !== null && !ids.has(vez)) || (proxima !== null && !ids.has(proxima))) return null
  let regrasLidas: RegrasDaBatalha | null = null
  if (regras !== null) {
    regrasLidas = lerRegrasDaBatalha(regras)
    if (regrasLidas === null) return null
  }
  // Fase 2 da arrumação: daqui para baixo, cada opcional torto (ou fora da vez certa) sai sozinho com aviso e o
  // recorte chega sem ele. Antes, um só recusava o estado inteiro e a batalha sumia da tela do jogador.
  const opcional = leitorTolerante('jogador:batalha.estado')
  const daF2 = lerCamposDaF2(value, minhaVez, opcional)
  // F3 (fatia J): o Judge, só `{ x, y }` finitos no teto.
  const judge = opcional('judge', value.judge, lerJudgeNaCena)
  // F3 (fatia T): as imagens de forma, só de fichas com carta na lista.
  const tokensDasCartas = new Set(cartasLidas.map((carta) => carta.tokenId))
  const aparencias = opcional('aparencias', value.aparencias, (item) => lerAparencias(item, tokensDasCartas))
  // C8/C9: os retratos dos colegas, só referência de mídia (curta), de fichas com carta na lista.
  const retratos = opcional('retratos', value.retratos, (item) => lerAparencias(item, tokensDasCartas, ehRefDeMidia))
  // Conserto de 19/11: a vez dele espera o contra-ataque de outra ficha (só na vez dele; quem contra-ataca, carta da lista ou fora da vista).
  const esperaContra = opcional('esperaContra', value.esperaContra, (item) => (minhaVez ? lerEsperaDoContra(item, tokensDasCartas) : null))
  // G1 (L2): o comando do bando, só na vez da carta de bando que saiu, com membros dela.
  const comando = opcional('comando', value.comando, (item) => lerComandoDoBando(item, vez, cartasLidas))
  // L6e (g2): a vez da ficha dele que o mestre comanda (encantada por outro): só `true`, com a vez na lista e sem `minhaVez`.
  const vezDoMestre = opcional('vezDoMestre', value.vezDoMestre, (item) => (vez === null || minhaVez ? null : lerSoVerdadeiro(item)))
  // LC-2 (i) (o 23 e o E6): as criadas do mestre nos selos à vista, aditivas e tolerantes (a torta sai calada) e de novo no
  // recorte do jogador; cada selo marcado ganha aqui, na tela dele, a regra dela (o menu e a mira a leem). Nunca do fio.
  const condicoesCriadas = lerCatalogoDeCondicoes(value.condicoesCriadas).map(condicaoParaOJogador)
  const estado: EstadoParaJogador = { rodada, turno: { n, m }, vez, proxima, minhaVez, vezForaDaVista, cartas: cartasComAsCriadas(cartasLidas, condicoesCriadas), registro: linhas, regras: regrasLidas, ...daF2 }
  if (vezDoMestre === true) estado.vezDoMestre = true
  if (judge !== undefined) estado.judge = judge
  if (aparencias !== undefined) estado.aparencias = aparencias
  if (retratos !== undefined) estado.retratos = retratos
  if (esperaContra !== undefined) estado.esperaContra = esperaContra
  if (comando !== undefined) estado.comando = comando
  // COMPANION: as escolhas de quem vai que esperam este jogador.
  const companions = opcional('companions', value.companions, (item) => lerLista(item, GRUPOS_NA_ESCOLHA_MAX, lerEscolhaDeCompanions))
  if (companions !== undefined && companions.length > 0) estado.companions = companions
  // L7 (MUR): as Muralhas de pé (casas na grade e se barram a visão).
  const muralhas = opcional('muralhas', value.muralhas, (item) => lerLista(item, MURALHAS_PARA_JOGADOR_MAX, lerMuralha))
  if (muralhas !== undefined && muralhas.length > 0) estado.muralhas = muralhas
  // L8 (ARM): as armadilhas que ele vê, com os tetos da Muralha.
  const armadilhas = opcional('armadilhas', value.armadilhas, (item) => lerLista(item, MURALHAS_PARA_JOGADOR_MAX, lerArmadilha))
  if (armadilhas !== undefined && armadilhas.length > 0) estado.armadilhas = armadilhas
  if (condicoesCriadas.length > 0) estado.condicoesCriadas = condicoesCriadas
  return estado
}

/**
 * G1 (L2): o comando do bando (`EstadoParaJogador.comando`). Só com a `vez` na carta de bando da lista, `cartaId` igual a
 * ela, e cada membro um token da carta (até `MEMBROS_DO_BANDO_MAX`, ao menos 1), com ficha e ações lidas. Torto = `null`.
 */
function lerComandoDoBando(value: unknown, vez: string | null, cartas: readonly CartaParaJogador[]): ComandoDoBando | null {
  if (!isRecord(value) || vez === null || value.cartaId !== vez) return null
  const doBando = cartas.find((carta) => carta.id === vez)?.bando
  if (doBando === undefined) return null
  const tokens = new Set(doBando.membros.map((membro) => membro.tokenId))
  const membros = lerLista(value.membros, MEMBROS_DO_BANDO_MAX, (item) => lerMembroNoComando(item, tokens))
  if (membros === null || membros.length === 0) return null
  return { cartaId: vez, membros }
}

function lerMembroNoComando(value: unknown, tokens: ReadonlySet<string>): MembroNoComando | null {
  if (!isRecord(value)) return null
  const { tokenId, personagemId } = value
  if (typeof tokenId !== 'string' || !tokens.has(tokenId) || !textoAte(personagemId, 1, PERSONAGEM_ID_MAX)) return null
  const acoes = lerAcoes(value.acoes)
  return acoes === null ? null : { tokenId, personagemId, acoes }
}

/** `{ tokenId }`: o token de uma carta da lista; o que não é carta dela vira "alguém" (`null`). Torto = `null` do leitor. */
function lerEsperaDoContra(value: unknown, tokensDasCartas: ReadonlySet<string>): { tokenId: string | null } | null {
  if (!isRecord(value)) return null
  const { tokenId } = value
  if (tokenId === null) return { tokenId: null }
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX)) return null
  return { tokenId: tokensDasCartas.has(tokenId) ? tokenId : null }
}

/** F3: tokenId → imagem da forma (referência de mídia ou a embutida). Token sem carta na lista = forjado; vazio também. */
function lerAparencias(value: unknown, tokensDasCartas: ReadonlySet<string>, imagemValida: (imagem: unknown) => imagem is string = ehImagemDaMesa): Record<string, string> | null {
  if (!isRecord(value)) return null
  const entradas = Object.entries(value)
  if (entradas.length === 0 || entradas.length > APARENCIAS_MAX) return null
  const lidas: Record<string, string> = {}
  for (const [tokenId, imagem] of entradas) {
    if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !tokensDasCartas.has(tokenId) || !imagemValida(imagem)) return null
    lidas[tokenId] = imagem
  }
  return lidas
}

/** L7 (MUR): uma Muralha no fio: as casas (no teto, dentro da grade) e se barra a visão. Sem casa nenhuma = torta. */
/** L8 (ARM): uma armadilha no fio: só as casas, nos tetos da Muralha. */
function lerArmadilha(value: unknown): ArmadilhaParaJogador | null {
  if (!isRecord(value)) return null
  const casas = lerCasasDaZona(value.casas)
  return casas === null || casas.length === 0 ? null : { casas }
}

/** As casas da Muralha e da armadilha no fio (o teto e a maior coluna ou linha). */
function lerCasasDaZona(value: unknown): { col: number; row: number }[] | null {
  return lerLista(value, CASAS_DA_MURALHA_MAX, (item) => {
    if (!isRecord(item)) return null
    const { col, row } = item
    return inteiroAte(col, 0, CASA_DA_MURALHA_MAX) && inteiroAte(row, 0, CASA_DA_MURALHA_MAX) ? { col, row } : null
  })
}

function lerMuralha(value: unknown): MuralhaDaZona | null {
  if (!isRecord(value) || typeof value.visao !== 'boolean') return null
  const casas = lerCasasDaZona(value.casas)
  return casas === null || casas.length === 0 ? null : { casas, visao: value.visao }
}

export function parseBatalhaEstado(value: unknown): BatalhaEstadoMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.estado' || !('estado' in value)) return null
  if (value.estado === null) return { type: 'batalha.estado', estado: null }
  const estado = lerEstadoParaJogador(value.estado)
  return estado === null ? null : { type: 'batalha.estado', estado }
}

/** Personagem torto sai sozinho (como no `personagens`); a lista que não é lista, ou acima do teto, recusa. */
export function parseBatalhaAliados(value: unknown): BatalhaAliadosMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.aliados') return null
  if (!Array.isArray(value.personagens) || value.personagens.length > ALIADOS_MAX) return null
  const personagens = value.personagens.map(personagemDoArquivo).filter((p): p is Personagem => p !== null)
  return { type: 'batalha.aliados', personagens }
}

/**
 * Um efeito do fio. Dados 3D, E0 (D-4): `'desconhecido'` = `seq` válido e um `tipo` texto curto que este leitor não conhece
 * (host de versão mais nova): o lote o pula. `null` = tipo CONHECIDO com campo torto (forjado): recusa a mensagem, como antes.
 */
const opcionalNosEfeitos = leitorTolerante('jogador:batalha.efeitos')

function lerEfeito(value: unknown): EfeitoParaJogador | 'desconhecido' | null {
  if (!isRecord(value) || !inteiroAte(value.seq, 1, SEQ_MAX)) return null
  const { seq } = value
  switch (value.tipo) {
    case 'golpe': {
      const { golpeId, atacanteTokenId, nome, surpresa, overload } = value
      const alvos = lerLista(value.alvos, ALVOS_MAX, (item) => (textoAte(item, 1, ID_DA_BATALHA_MAX) ? item : null))
      if (!textoAte(golpeId, 1, ID_DA_BATALHA_MAX) || !textoAte(atacanteTokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(nome, 0, NOME_DO_GOLPE_MAX)) return null
      if (alvos === null || alvos.length === 0 || typeof surpresa !== 'boolean' || typeof overload !== 'boolean') return null
      return { seq, tipo: 'golpe', golpeId, atacanteTokenId, nome, alvos, surpresa, overload }
    }
    case 'reacao': {
      const { golpeId, tokenId, d20, modificador, total } = value
      if (!idOuNulo(golpeId) || !textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !lerD20(d20) || !lerModificador(modificador) || total !== d20 + modificador) return null
      return { seq, tipo: 'reacao', golpeId, tokenId, d20, modificador, total }
    }
    case 'dano': {
      const { tokenId, valor } = value
      const saida = value.saida === 'direto' ? 'direto' : lerSaida(value.saida)
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !inteiroAte(valor, 0, DANO_MAX) || saida === null) return null
      return { seq, tipo: 'dano', tokenId, valor, saida }
    }
    case 'judge':
      // F3 (fatia J): um gesto só por enquanto; outro valor é forjado.
      return value.gesto === 'carta' ? { seq, tipo: 'judge', gesto: 'carta' } : null
    // F3 (fatia T): a forma ligou (números só a dono e aliado: quem monta é o host), desfez, selo acabou.
    case 'transformacao': {
      const { tokenId, forma, imagem } = value
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(forma, 0, NOME_DA_FORMA_MAX) || (imagem !== null && !ehImagemDaMesa(imagem))) return null
      const efeito: EfeitoParaJogador = { seq, tipo: 'transformacao', tokenId, forma, imagem }
      // Fase 2 da arrumação: a prévia torta sai sozinha com aviso e a forma liga sem ela.
      const numeros = opcionalNosEfeitos('numeros', value.numeros, (item) => cheia(lerLista(item, NUMEROS_DA_FORMA_MAX, lerNumeroDaForma)))
      if (numeros !== undefined) efeito.numeros = numeros
      return efeito
    }
    case 'forma': {
      const { tokenId, forma } = value
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !textoAte(forma, 0, NOME_DA_FORMA_MAX) || value.ligou !== false) return null
      return { seq, tipo: 'forma', tokenId, forma, ligou: false }
    }
    case 'selo': {
      const { tokenId, nome } = value
      if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || !ehNomeDeSelo(nome) || value.acabou !== true) return null
      return { seq, tipo: 'selo', tokenId, nome, acabou: true }
    }
    // Dados 3D, E2 (D-2): os testes contra CD de uma origem; de 1 a TESTES_POR_EFEITO_MAX (acima é forjado: o host fatia).
    case 'teste': {
      const origem = lerOrigemDoTeste(value.origem)
      const testes = lerLista(value.testes, TESTES_POR_EFEITO_MAX, lerTesteNaTela)
      if (origem === null || testes === null || testes.length === 0) return null
      return { seq, tipo: 'teste', origem, testes }
    }
    default:
      return textoAte(value.tipo, 1, TIPO_DE_EFEITO_MAX) ? 'desconhecido' : null
  }
}

/**
 * Dados 3D, E0 (D-4): os efeitos do lote. O de tipo desconhecido sai sozinho (antes derrubava o lote inteiro, e o golpe e o
 * dano junto dele sumiam da tela do jogador). A lista acima do teto, o tipo conhecido torto e o `seq` fora de ordem
 * (contando também os pulados) recusam tudo, como no `lerLista`, que segue estrito para as outras listas.
 */
function lerEfeitos(value: unknown): EfeitoParaJogador[] | null {
  if (!Array.isArray(value) || value.length > EFEITOS_POR_MENSAGEM) return null
  const lidos: EfeitoParaJogador[] = []
  let seqAnterior = 0
  for (const item of value) {
    if (!isRecord(item) || !inteiroAte(item.seq, 1, SEQ_MAX) || item.seq <= seqAnterior) return null
    seqAnterior = item.seq
    const lido = lerEfeito(item)
    if (lido === null) return null
    if (lido !== 'desconhecido') lidos.push(lido)
  }
  return lidos
}

/** Dados 3D, E2 (D-3): a origem do teste; a que este leitor não conhece (host mais novo) vira 'outro' (a tela diz Passou / Não passou). */
function lerOrigemDoTeste(value: unknown): OrigemDoTeste | null {
  if (!textoAte(value, 1, TIPO_DE_EFEITO_MAX)) return null
  return ORIGENS_DO_TESTE.find((origem) => origem === value) ?? 'outro'
}

/** Dados 3D, E2: um d20 do teste; o total bate com o dado e o modificador; `outro` (o d20 descartado da vantagem) é um d20. */
function lerRolagemDoTeste(value: Record<string, unknown>): RolagemDoTeste | null {
  const { d20, modificador, total } = value
  if (!lerD20(d20) || !lerModificador(modificador) || total !== d20 + modificador) return null
  // Fase 2 da arrumação: o `outro` torto sai sozinho com aviso e o teste chega sem ele.
  const outro = opcionalNosEfeitos('outro', value.outro, (item) => (lerD20(item) ? item : null))
  return outro === undefined ? { d20, modificador, total } : { d20, modificador, total, outro }
}

/** Dados 3D, E2: contra a CD, ou contra o d20 de quem resiste (`tokenId` null = fora da tela do jogador). */
function lerContraDoTeste(value: unknown): ContraDoTeste | null {
  if (!isRecord(value)) return null
  if (value.tipo === 'cd') return inteiroAte(value.cd, -CD_DO_TESTE_MAX, CD_DO_TESTE_MAX) ? { tipo: 'cd', cd: value.cd } : null
  if (value.tipo !== 'rolagem') return null
  const { tokenId, atributo } = value
  const rolagem = lerRolagemDoTeste(value)
  if (!idOuNulo(tokenId) || !textoAte(atributo, 0, ATRIBUTO_DO_TESTE_MAX) || rolagem === null) return null
  return { tipo: 'rolagem', tokenId, atributo, ...rolagem }
}

/** Dados 3D, E2: um teste do efeito 'teste'. Obrigatório torto = forjado (recusa a mensagem, como o resto dos tipos conhecidos). */
function lerTesteNaTela(value: unknown): TesteNaTela | null {
  if (!isRecord(value)) return null
  const { tokenId, lado, atributo, passou } = value
  if (!textoAte(tokenId, 1, ID_DA_BATALHA_MAX) || (lado !== 'quemUsa' && lado !== 'alvo') || !textoAte(atributo, 0, ATRIBUTO_DO_TESTE_MAX) || typeof passou !== 'boolean') return null
  const rolagem = lerRolagemDoTeste(value)
  const contra = lerContraDoTeste(value.contra)
  if (rolagem === null || contra === null) return null
  return { tokenId, lado, atributo, ...rolagem, contra, passou }
}

/** F3: uma linha da prévia da forma ("FOR 160 → 220"). */
function lerNumeroDaForma(value: unknown): NumeroDaForma | null {
  if (!isRecord(value)) return null
  const { rotulo, de, para, nota } = value
  if (!textoAte(rotulo, 0, ROTULO_DO_NUMERO_MAX) || !inteiroAte(de, -NUMERO_DA_FORMA_MAX, NUMERO_DA_FORMA_MAX) || !inteiroAte(para, -NUMERO_DA_FORMA_MAX, NUMERO_DA_FORMA_MAX)) return null
  const numero: NumeroDaForma = { rotulo, de, para }
  const notaLida = opcionalNosEfeitos('nota', nota, lerTexto(0, ROTULO_DO_NUMERO_MAX))
  if (notaLida !== undefined) numero.nota = notaLida
  return numero
}

/** Os efeitos novos; o `seq` sobe estritamente (fora de ordem = forjado); o de tipo desconhecido sai sozinho (`lerEfeitos`). */
export function parseBatalhaEfeitos(value: unknown): BatalhaEfeitosMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.efeitos') return null
  const efeitos = lerEfeitos(value.efeitos)
  return efeitos === null ? null : { type: 'batalha.efeitos', efeitos }
}

export function parseBatalhaResultado(value: unknown): BatalhaResultadoMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.resultado') return null
  const { reqId, ok } = value
  if (!textoAte(reqId, 1, REQ_ID_MAX) || typeof ok !== 'boolean') return null
  const { motivo } = value
  // O motivo torto só sai da mensagem: sem ele, o pedido ainda sai do ar e o jogador lê a recusa genérica.
  if (ok || !textoAte(motivo, 1, MOTIVO_DA_RECUSA_MAX)) return { type: 'batalha.resultado', reqId, ok }
  return { type: 'batalha.resultado', reqId, ok, motivo }
}

// ---- Fase D do alcance: a mira viaja (docs/design/habilidades/ALCANCE.md §6) ----

/**
 * Jogador → host: a mira que ele tem aberta, no molde do laser (leve, fora do `batalha.estado`,
 * sem `reqId` nem resposta). Só o id da ação: a forma e a cor quem resolve é o host, pelo cartão
 * dele. Sai ao abrir, ao virar, ao escolher o ponto ou o centro e ao fechar (`off`); o passar do
 * mouse fica só na tela dele.
 */
export type BatalhaMiraMessage =
  | { type: 'batalha.mira'; tokenId: string; acao: AcaoDaMira; direcao?: LadoDaMira; ponto?: Casa; centroId?: string }
  | { type: 'batalha.mira'; off: true }

/**
 * A mira de alguém como sai a cada tela: só a forma (já com as condições), a cor, se as casas de
 * quem usa acendem e para onde olha. Sem nome, sem id de cartão, sem número de dano, sem aviso.
 */
export interface MiraNaMesaNoFio {
  tokenId: string
  forma: FormaDoAlcance
  cor: CorDoAlcance
  acendeQuemUsa: boolean
  direcao?: LadoDaMira
  /** O centro da área num ponto (a casa da granada). */
  ponto?: Casa
  /** O centro da área numa ficha; só vai a quem vê essa ficha. */
  centroId?: string
}

/** Host → cada tela que vê a ficha de quem mira. `off` = a mira fechou, a vez passou ou a ficha sumiu da tela dele. */
export type BatalhaMiraNaMesaMessage = ({ type: 'batalha.miraNaMesa' } & MiraNaMesaNoFio) | { type: 'batalha.miraNaMesa'; tokenId: string; off: true }

/** A casa no fio: o maior mapa do app cabe com folga; acima é forjado. */
const CASA_DA_MIRA_MAX = 10_000

function lerCasaDaMira(value: unknown): Casa | null {
  if (!isRecord(value)) return null
  const { col, row } = value
  return inteiroAte(col, 0, CASA_DA_MIRA_MAX) && inteiroAte(row, 0, CASA_DA_MIRA_MAX) ? { col, row } : null
}

function lerDirecaoDaMira(value: unknown): LadoDaMira | null {
  return LADOS_DA_MIRA.find((direcao) => direcao === value) ?? null
}

function lerAcaoDaMira(value: unknown): AcaoDaMira | null {
  if (!isRecord(value)) return null
  switch (value.tipo) {
    case 'atacar':
      return idOuNulo(value.armaId) ? { tipo: 'atacar', armaId: value.armaId } : null
    case 'habilidade':
      return textoAte(value.cartaoId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'habilidade', cartaoId: value.cartaoId } : null
    case 'item':
      return textoAte(value.vagaId, 1, ID_DA_BATALHA_MAX) ? { tipo: 'item', vagaId: value.vagaId } : null
    default:
      return null
  }
}

/** Os campos opcionais da mira (lado, ponto, centro): ausente fica ausente; torto derruba a mensagem inteira. */
function lerOndeDaMira(value: Record<string, unknown>): { direcao?: LadoDaMira; ponto?: Casa; centroId?: string } | null {
  const onde: { direcao?: LadoDaMira; ponto?: Casa; centroId?: string } = {}
  if (value.direcao !== undefined) {
    const direcao = lerDirecaoDaMira(value.direcao)
    if (direcao === null) return null
    onde.direcao = direcao
  }
  if (value.ponto !== undefined) {
    const ponto = lerCasaDaMira(value.ponto)
    if (ponto === null) return null
    onde.ponto = ponto
  }
  if (value.centroId !== undefined) {
    if (!textoAte(value.centroId, 1, ID_DA_BATALHA_MAX)) return null
    onde.centroId = value.centroId
  }
  return onde
}

/** Jogador → host. A forma, a cor e o nome que o jogador mandasse nem são lidos: o host os tira do cartão dele. */
export function parseBatalhaMira(value: unknown): BatalhaMiraMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.mira') return null
  if (value.off === true) return { type: 'batalha.mira', off: true }
  const acao = lerAcaoDaMira(value.acao)
  const onde = lerOndeDaMira(value)
  if (!textoAte(value.tokenId, 1, ID_DA_BATALHA_MAX) || acao === null || onde === null) return null
  return { type: 'batalha.mira', tokenId: value.tokenId, acao, ...onde }
}

/** Host → jogador. A forma pela mesma leitura do campo guardado (`formaDoAlcanceGuardada`): torta derruba a mensagem. */
export function parseBatalhaMiraNaMesa(value: unknown): BatalhaMiraNaMesaMessage | null {
  if (!isRecord(value) || value.type !== 'batalha.miraNaMesa' || !textoAte(value.tokenId, 1, ID_DA_BATALHA_MAX)) return null
  const { tokenId } = value
  if (value.off === true) return { type: 'batalha.miraNaMesa', tokenId, off: true }
  const forma = formaDoAlcanceGuardada(value.forma)
  const cor = value.cor === 'azul' || value.cor === 'verde' ? value.cor : null
  const onde = lerOndeDaMira(value)
  if (forma === null || cor === null || typeof value.acendeQuemUsa !== 'boolean' || onde === null) return null
  return { type: 'batalha.miraNaMesa', tokenId, forma, cor, acendeQuemUsa: value.acendeQuemUsa, ...onde }
}
