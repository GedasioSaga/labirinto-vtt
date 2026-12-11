import type { AcaoDaTecnica } from '../combate'
import type { AutorDaAcao, CartaNoLugar } from '../turnos'
import type { CondicaoDaPeca, DesvioDoInvocado, DuracaoDoInvocado, MoldeDoInvocado } from '../mecanica/pecas'

/**
 * A invocação na batalha (corte de `combate.ts`, Fase 3): os números e o pedido, a pendência, a
 * duração, o invocado no mapa e os tetos. Só tipos e tetos; importe de `combate.ts`, como sempre.
 */

/**
 * INVOCAÇÃO (docs/planos/batalha-invocacao-plano.md): os números de um
 * invocado. `blocos` = o movimento fixo dele na vez do bando (decisão 3).
 */
export interface NumerosDoInvocado {
  hp: number
  dano: number
  blocos: number
}

/**
 * Invocação: pedir a técnica de Tipo Invocação da ficha `tokenId` (o dono).
 * Na vez de uma carta do mesmo personagem; gasta a ação da técnica, cobra o
 * custo, marca recarga e usos e, na opção que exige concentração (Ultra),
 * gasta a carga. Nasce uma invocação PENDENTE: o mestre põe no mapa depois
 * (`colocarInvocado`). `opcao` = a `chave` de `opcoesDaInvocacao`; `custo` =
 * o confirmado na tela (`null` = o da ficha); `acao` = só quando a ficha não
 * diz. Mensagem própria no fio (`batalha.invocar`): não é `PedidoDeAcao`.
 */
export interface PedidoDeInvocacao {
  tipo: 'invocar'
  tokenId: string
  cartaoId: string
  opcao: string
  custo: number | null
  acao: AcaoDaTecnica | null
}

/**
 * Invocação: o pedido aceito e ainda não posto no mapa. Só do mestre (o
 * jogador vê a linha do registro). `numeros` = os lidos do texto (ou, no
 * Ultra, os sugeridos: `sugeridos`); `null` = o texto não diz, o mestre
 * digita ao colocar. `imagem` = a do cartão da técnica (`midia:` ou embutida).
 */
export interface InvocacaoPendente {
  /** `invocacao_<uuid>`. */
  id: string
  /** A linha "habilidade" do pedido (o Desfazer dela tira a pendência, ou o invocado). */
  linhaId: string
  rodada: number
  autor: AutorDaAcao
  donoTokenId: string
  donoPersonagemId: string
  cartaoId: string
  opcao: string
  /** O nome da opção ("LOBOS COMUNS"), para o aviso ao mestre. */
  rotulo: string
  ultra: boolean
  /** O nome do invocado no mapa ("Lobo", "Ultra Lobo"). */
  nome: string
  numeros: NumerosDoInvocado | null
  sugeridos: boolean
  imagem: string | null
  /** L2 (laboratório, peça v8): o lado do token (2x2, 3x3); ausente = 1x1. */
  tamanho?: 2 | 3
  /** L2: desvia sozinho com d20 + N; ausente = não reage (a pílula "Não reage" posta ao nascer). G1: o `atributo` lê o N na ficha do molde no Colocar. */
  reage?: DesvioDoInvocado
  /** L2: as condições que o invocado ganha ao nascer (viram selos no Colocar). */
  aoNascer?: readonly CondicaoDaPeca[]
  /** L2: o bando sai quando o dono cai. */
  someComODono?: true
  /** L2 (só o Ultra): `false` = ao entrar, os comuns ficam. */
  tiraComuns?: false
  /** L2: a ficha de onde ele nasce no Colocar (NPC do bestiário ou cópia de quem invoca) e as técnicas dela (ausente = todas). */
  molde?: MoldeDoInvocado
  tecnicas?: readonly string[]
  /** L2: o jogador dono joga a vez do bando. */
  comanda?: 'dono'
  /** L2: quanto dura depois de entrar no mapa (ausente = até o fim). */
  dura?: DuracaoDoInvocado
  /** M3b (D4): o dano do 1º golpe (o Golpe da ficha temporária nasce com ele); ausente = o `numeros.dano` sempre. */
  primeiroDano?: number
}

/**
 * L2: quanto dura o invocado em campo. `vezes`: sai no começo da `vezes`-ésima vez do dono depois do Colocar. G1: a conta
 * é pelas vezes do dono (`CombateDoPersonagem.vezesDoDono`, a carta extra também conta), a partir de `desdeAVez` (a conta
 * no Colocar); o invocado de antes (sem `desdeAVez`) segue pela rodada: `desde + vezes`, `desde` = a rodada do Colocar.
 * `'ligada'`: sai quando a técnica dele para no dono. M3 (D4): `'forma'`: sai quando a forma dele (`cartaoId`) desliga no dono.
 */
export type DuracaoNaBatalha = { vezes: number; desde: number; desdeAVez?: number } | 'ligada' | 'forma'

/**
 * Invocação: um invocado no mapa. Tem token e personagem temporário próprios
 * (o HP mora no personagem); não tem carta: age na carta do bando do dono
 * (`CartaDaOrdem.bando`). L2 (laboratório): reage pela peça. Sem `reage`, nasce
 * com a pílula "Não reage" (o golpe nele vai direto ao dano, à vista); com
 * `reage`, o host rola o d20 + `mod` na hora.
 */
export interface InvocadoNaBatalha {
  tokenId: string
  personagemId: string
  donoTokenId: string
  donoPersonagemId: string
  cartaoId: string
  opcao: string
  ultra: boolean
  nome: string
  /** Movimento fixo por vez do bando. */
  blocos: number
  /** O dano do golpe dele (a técnica "Golpe" da ficha temporária). */
  dano: number
  /** A pendência de onde veio (o Desfazer do pedido tira o invocado). */
  pedidoId: string
  /** A linha "habilidade" do pedido. Desfeita = nada traz este invocado de volta. */
  linhaDoPedido: string
  /** A linha "invocacao" que o pôs no mapa. Desfeita = nada traz este invocado de volta. */
  linhaId: string
  /** L2: o lado do token (2x2, 3x3); ausente = 1x1. */
  tamanho?: 2 | 3
  /** L2: desvia sozinho com d20 + `mod` (o host rola); ausente = não reage. */
  reage?: { mod: number }
  /** L2: sai quando o dono cai. */
  someComODono?: true
  /** L2 (o Ultra): `false` = os comuns ficam ao lado dele. */
  tiraComuns?: false
  /** L2: o jogador dono joga a vez do bando (o host confere como o pedido do companion). */
  comanda?: 'dono'
  /** L2: quanto dura (ausente = até o fim da batalha ou a vida acabar). */
  dura?: DuracaoNaBatalha
  /**
   * M3b (D4): o invocado com o dano do 1º golpe. `false` = o Golpe da ficha ainda está no 1º dano; `true` = já bateu, e o
   * Golpe passou ao `dano`. Ausente = sem 1º dano (o de antes). O Desfazer da linha do 1º golpe volta a `false`.
   */
  jaBateu?: boolean
  /**
   * L6f (LAD, o Erguer): não é invocado, é a ficha de verdade erguida por um reviver com o "Luta por quem pôs" (o selo
   * `seloId`, marcado com `SeloDaBatalha.erguido`). Age na carta do bando de quem a ergueu; as cartas próprias saíram da
   * ordem e voltam quando o selo sai (`comErguidosEmDia`), cada uma no lugar (o `indice` conta só as cartas que não são de
   * bando). Nunca sai do mapa nem é apagada: cair de novo tira o selo (`semOsCaidos`) e o fim da luta a pula.
   */
  erguido?: { seloId: string; cartas: readonly CartaNoLugar[] }
}

/** Invocação: pendências numa cena. */
export const INVOCACOES_PENDENTES_MAX = 20
/** Invocação: invocados no mapa numa cena. */
export const INVOCADOS_MAX = 60
/** Invocação: membros de um bando no recorte do jogador. */
export const MEMBROS_DO_BANDO_MAX = 16
/** Invocação: teto do nome do invocado (o nome do token). */
export const NOME_DO_INVOCADO_MAX = 40
/** Invocação: teto do movimento fixo de um invocado. */
export const BLOCOS_DO_INVOCADO_MAX = 99
