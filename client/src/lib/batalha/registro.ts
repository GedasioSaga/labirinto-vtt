import {
  aplicarAjustes,
  JANELA_DO_REGISTRO_MS,
  maximoBase,
  NOME_DO_MESTRE,
  rotuloDaParte,
  temMaximo,
  valorDaParte,
  type Ajuste,
} from '../ajusteDaFicha'
import { numeroDaFicha, type CartaoDaFicha, type Modificador, type ParteDoAjuste, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { CarriedItem, Token } from '../../types/map'
import type { BalaNoPente, CondicaoNaFicha } from '../itens/modelo'
import type { EmpurraoNaMesa } from './mesa'
import type { CondicoesDaFicha } from '../turnoForaDaBatalha'
import {
  combateVazio,
  type AlvoDoGolpe,
  type CombateDoPersonagem,
  type CondicaoDaMantida,
  type SubidaNaRodada,
  type ContraAtaque,
  type FormaNaBatalha,
  type FormaPendente,
  type GolpeDaBatalha,
  type InvocacaoPendente,
  type InvocadoNaBatalha,
  type LembreteDaMarca,
  type LembreteDaPassiva,
  type RastroDoCombate,
  type SeloDaBatalha,
  type ZonaDaBatalha,
  type UltimaAcaoDoRastro,
} from './combate'
import { selosComONivel } from './contador'
import { ehLembreteDoSangramento } from './condicoes'
import { ehLembreteDaSaida } from './condicoesNaVez'
import { ehLembreteDoCustoDaForma } from './custoPorTurno'
import { ehLembreteDaPreparacao } from './preparacao'
import { semEvoluida } from './escolhaEEvolucao'
import { passivasLigadas } from './passivas'
import { semUmaQueda } from './rastro'
import type { RegrasDaBatalha } from './regrasDoCampo'
import { inserirCarta, removerCarta, type AcoesExtras, type AutorDaAcao, type CartaDaOrdem, type GastoDaVez, type TurnosDaCena } from './turnos'

/**
 * REGISTRO DA BATALHA (decisão 5 de docs/planos/batalha-one-piece-2026-10-30.md):
 * cada coisa que muda na batalha vira uma linha com Desfazer. O mestre desfaz
 * qualquer linha; o jogador, só a dele e só durante a vez dele. A linha
 * desfeita FICA, riscada, com quem desfez — e não se desfaz de novo.
 *
 * Cada linha guarda o que precisa para voltar (`Reversao`). A ficha volta por
 * DELTA sobre o valor de agora, nunca pelo personagem inteiro de antes: isso
 * apagaria o que mudou depois (outro golpe, a ficha editada pelo jogador).
 *
 * Mora na sessão do mestre (`stores/batalhaStore.ts`); ao jogador sai só o
 * recorte de `registroParaJogador`. Os tipos da F2 (golpe, reação, dano,
 * ações gastas e extras) já estão aqui para a tela e o Desfazer não mudarem
 * de forma quando ela chegar; a F1 só escreve os da primeira linha.
 *
 * Puro: sem store, sem rede.
 */

export type TipoDaLinha =
  // F1
  | 'vez' | 'ordem' | 'cartaExtra' | 'combatente' | 'equipe' | 'ficha' | 'regras' | 'desempate'
  // F2: a F1 nunca escreve; a tela já sabe mostrar.
  | 'acao' | 'golpe' | 'reacao' | 'dano' | 'habilidade' | 'acoesExtras' | 'transformacao'
  // F3 (fatia T): o mestre pôs, editou ou tirou um selo.
  | 'selo'
  // Invocação: o mestre pôs um invocado no mapa (o pedido em si é uma linha "habilidade").
  | 'invocacao'

/**
 * Um número da ficha que a linha mudou, de quanto para quanto. Cartão: 1 =
 * ligado, 0 = desligado. Conserto das fichas F1: "modAtributo" = o
 * modificador do atributo (o cansaço do Overload).
 */
export interface ParteDaFicha {
  parte: Extract<ParteDoAjuste, 'recurso' | 'maximo' | 'cartao' | 'modAtributo'>
  chave: string
  de: number
  para: number
}

/** O que o Desfazer precisa para voltar a linha. */
export type Reversao =
  /** Passar a vez: a vez e a rodada de antes, as extras "só nesta rodada" que saíram (com o lugar) e os gastos zerados. */
  | {
      tipo: 'vez'
      antes: {
        vez: string | null
        rodada: number
        removidas: readonly { carta: CartaDaOrdem; indice: number }[]
        /** Os gastos da vez que acabou. O Desfazer de uma linha dela, depois da vez, tira o gasto daqui também (`semOGastoNaFotoDaVez`). */
        gastos: TurnosDaCena['gastos']
        /** F2b (revisão, Ignição): a ordem de antes, só quando a virada mudou alguém de lugar (`VezPassada.movidas`). */
        ordem?: readonly string[]
      }
      /**
       * Conserto das fichas F1 (bug 3): SÓ o que a vez mudou, para o Desfazer
       * voltar só isso. A foto inteira de antes apagava o que outra linha fez
       * depois (a recarga de uma reação, um selo posto) e devolvia o que outra
       * linha já desfez (a recarga da técnica desfeita). Ausente = a vez não
       * mexeu em extras, combate nem selos.
       */
      mudou?: MudancasDaVez
      /**
       * Conserto das fichas F1 (bug 2): as linhas "Não reagiu" que a virada
       * desta vez escreveu, da mais velha para a mais nova. O Desfazer da vez
       * as desfaz junto (a store). Ausente = a vez não fechou golpe.
       */
      fechados?: readonly string[]
      /**
       * Conserto das fichas F1 (+10 SP por vez): a ficha que ganhou SP no
       * começo da vez. O Desfazer da vez tira por diferença (a store).
       * Ausente = ninguém ganhou.
       */
      ficha?: { personagemId: string; partes: readonly ParteDaFicha[] }
      /**
       * Explorador 26/11/2026, bug 6: as linhas automáticas que o começo desta
       * vez escreveu depois dela (Fim da vez, Condições, Condições fora da
       * ordem, Recarga), da mais velha para a mais nova. O Desfazer da vez as
       * desfaz antes dela (a store); sem isso, passar de novo aplicava em dobro.
       */
      juntas?: readonly string[]
      /**
       * Bug 5 (explorador 26/11): o desconto do prazo das condições que não
       * rendeu linha (nada acabou, ninguém tomou dano). O Desfazer da vez o
       * devolve junto ("3 turnos" que virou 2 volta a 3).
       */
      prazos?: readonly Reversao[]
    }
  /** Mover, Ordenar, desempate: os ids na ordem de antes. Desfazer reaplica às cartas que ainda existem. */
  | { tipo: 'ordem'; antes: readonly string[] }
  /** Carta extra ou combatente que entrou: desfazer = tirar. */
  | { tipo: 'cartaNova'; cartaId: string }
  /** Carta que saiu: desfazer = pôr de volta no mesmo lugar. */
  | { tipo: 'cartaRemovida'; carta: CartaDaOrdem; indice: number }
  | { tipo: 'equipe'; personagemId: string; antes: string | null; depois: string | null }
  | { tipo: 'ficha'; personagemId: string; partes: readonly ParteDaFicha[] }
  | { tipo: 'regras'; antes: RegrasDaBatalha | null }
  /**
   * F2: ações gastas na vez (Simples, Movimento, Bônus). `null` = não tinha
   * gasto nenhum. `vez` (invocação): o gasto só volta se ainda é aquela vez
   * (`cartaId` na `rodada`); o pedido cancelado numa vez depois não zera o
   * gasto da vez de agora. Ausente = volta sempre.
   */
  | { tipo: 'gasto'; cartaId: string; antes: GastoDaVez | null; vez?: { cartaId: string; rodada: number } }
  /** F2: ações extras dadas pelo mestre. `null` = não tinha extra. */
  | { tipo: 'acoesExtras'; cartaId: string; antes: AcoesExtras | null }
  /**
   * F2: recargas, usos, Overload, carga, armas, lembretes, lembradas ou
   * evoluídas de um personagem, antes e depois da linha. `antes` `null` = não
   * tinha combate. Desfazer volta SÓ o que a linha mudou (`combateSemALinha`).
   */
  | { tipo: 'combate'; personagemId: string; antes: CombateDoPersonagem | null; depois: CombateDoPersonagem }
  /**
   * "Zerar" a concentração: só a carga de antes. Desfazer volta SÓ a carga,
   * sem tocar recargas, usos e armas que mudaram depois (o `combate` inteiro
   * de antes apagaria isso).
   */
  | { tipo: 'carga'; personagemId: string; antes: CombateDoPersonagem['carga'] }
  /**
   * C2 (lote de 01/11): o Zerar na mesma vez do Concentrar devolveu a ação
   * que ele gastou. Desfazer = gasta de novo, por delta, SÓ se ainda é aquela
   * vez (`cartaId` na `rodada`) e se a linha do Concentrar não foi desfeita
   * (a store confere: desfeita, a ação já voltou por ela).
   */
  | { tipo: 'acaoDevolvida'; cartaId: string; rodada: number; acao: 'simples' | 'bonus'; linhaDoConcentrar: string }
  /**
   * R1 (lote de 01/11): o golpe acertou a marca e ela saiu (o dobro do dano
   * volta pela parte "ficha"). Desfazer = a marca volta, SÓ se a linha que a
   * pôs não foi desfeita e o alvo não ganhou outra marca (a store confere).
   */
  | { tipo: 'marcaUsada'; selo: SeloDaBatalha }
  /** R1: o acerto deixou o lembrete "Marcar o alvo?". Desfazer = o lembrete sai (se ainda espera). */
  | { tipo: 'lembreteDaMarca'; lembrete: LembreteDaMarca }
  /**
   * R1: a resposta ao lembrete (marcou, ou falhou no teste). Desfazer = o
   * lembrete volta a esperar, SÓ se a linha do golpe que o deixou segue de pé
   * e o alvo não está marcado (a store confere).
   */
  | { tipo: 'lembreteDaMarcaRespondido'; lembrete: LembreteDaMarca }
  /**
   * R5 (lote de 01/11): o contador subiu (ou zerou) `delta` níveis. O
   * Desfazer tira `delta` do nível de AGORA (por diff: outra linha que subiu
   * continua valendo); `selo` é o molde para recriar no Desfazer do zerar.
   */
  | { tipo: 'contador'; selo: SeloDaBatalha; nome: string; danoPorNivel: readonly number[]; delta: number }
  /** F2: o golpe que nasceu na linha. Desfazer = tirá-lo dos pendentes (alvo que esperava não recebe mais nada) e o contra-ataque que ele deu. */
  | { tipo: 'golpe'; golpeId: string }
  /** F2 (Q6): o contra-ataque gasto na linha. Desfazer = devolvê-lo. */
  | { tipo: 'contra'; contra: ContraAtaque }
  /** F2: um golpe = a ficha de N alvos + o gasto de quem atacou, desfeitos juntos. */
  | { tipo: 'composta'; partes: readonly Reversao[] }
  /**
   * F2 (fatia B, Rapid Dash): a linha que nasceu junto desta (o 2º golpe, com
   * linha e reações próprias). O Desfazer desta desfaz aquela antes (a store);
   * sozinha, a parte não muda nada.
   */
  | { tipo: 'linhaJunto'; linhaId: string }
  /** F3: a forma (e a imagem) de um personagem antes da linha. `null` = não tinha. */
  | { tipo: 'forma'; personagemId: string; antes: FormaNaBatalha | null }
  /**
   * Fase C: o prazo das condições da ficha `tokenId` descontou no fim da vez
   * (`lib/prazoNaVez.ts`). Desfazer = as condições da ficha voltam como
   * estavam, pela mesa (o mapa da cena, fora do Ctrl+Z do mestre).
   */
  | { tipo: 'prazo'; tokenId: string; antes: CondicoesDaFicha }
  /**
   * F3: um selo antes da linha (pôr = `null`; editar e tirar = o de antes).
   * `editado` = a linha trocou o selo sem tirá-lo: se ele sumiu depois
   * (desligado, desfeito, acabou), o Desfazer não o põe de volta.
   */
  | { tipo: 'selo'; seloId: string; antes: SeloDaBatalha | null; editado?: true }
  /** Kit magnético (E4): a zona no chão nasceu (`antes` null), mudou (`antes` = como era) ou acabou (`antes` = como era, e ela não está mais lá). */
  | { tipo: 'zona'; zonaId: string; antes: ZonaDaBatalha | null }
  /**
   * Tipos de habilidade F1: a reação com técnica (`reagirComTecnica`).
   * `golpe` = o golpe logo DEPOIS da reação; `alvoAntes` = o alvo antes dela.
   * Desfazer = o alvo volta a esperar reação (e sai o contra-ataque que ela
   * deu). A store não volta o golpe cuja linha já foi desfeita.
   */
  | {
      tipo: 'reacaoComTecnica'
      golpe: GolpeDaBatalha
      tokenId: string
      alvoAntes: AlvoDoGolpe
      /**
       * L8c (b): os saltos com "para se errar" que esta reação parou (o alvo não foi acertado), como esperavam. O Desfazer
       * os devolve aos que esperam (e a store refaz a linha de cada um, como a do golpe). Ausente = nenhum.
       */
      saltosParados?: readonly GolpeDaBatalha[]
    }
  /**
   * Tipos de habilidade F4: a técnica que evoluiu na linha. Desfazer tira SÓ
   * ela de `evoluidas` (o combate inteiro de antes apagaria recarga e uso
   * posteriores).
   */
  | { tipo: 'evolucao'; personagemId: string; cartaoId: string }
  /**
   * Invocação: o pedido aceito (a pendência nasceu). Desfazer = a pendência
   * sai e, se o mestre já a pôs no mapa, o invocado que veio dela também (o
   * token e o personagem temporário saem pela mesa; o SP, a recarga e a
   * carga voltam pelas partes "ficha" e "combate" da mesma linha).
   */
  | { tipo: 'invocacaoPedida'; pendente: InvocacaoPendente }
  /**
   * Invocação: o mestre pôs a pendência no mapa. Desfazer = o invocado sai
   * (token, personagem, lista) e a pendência volta a esperar, se a linha do
   * pedido não foi desfeita.
   */
  | { tipo: 'invocacaoColocada'; pendente: InvocacaoPendente; invocado: InvocadoNaBatalha }
  /**
   * Invocação: o mestre cancelou a pendência cujo pedido já saiu do teto do
   * registro (sem custo a devolver). Desfazer = a pendência volta, SÓ se
   * ainda cabe (no teto de pendências e no máximo da opção) e não está lá.
   */
  | { tipo: 'invocacaoCancelada'; pendente: InvocacaoPendente }
  /**
   * Invocação: o invocado saiu do mapa (HP 0, ou o comum quando o Ultra
   * entra). `personagem` e `token` = como estavam ao sair (`null` = já não
   * existia). Desfazer = volta, SÓ se as linhas que o puseram (o pedido e a
   * colocação) não foram desfeitas e ele não está em campo.
   */
  | { tipo: 'invocadoSaiu'; invocado: InvocadoNaBatalha; personagem: Personagem | null; token: Token | null }
  /**
   * M3b (D4): o 1º golpe do invocado marcou `jaBateu` e trocou o Golpe da ficha temporária `personagemId`. O Desfazer volta
   * `jaBateu` a `false` e o Golpe a `danoAntes` (o 1º dano); a ficha volta pela mesa (a store), porque a parte "ficha" só
   * guarda números de recurso.
   */
  | { tipo: 'invocadoBateu'; tokenId: string; personagemId: string; danoAntes: number }
  /**
   * Construtor C6: a forma pedida ficou esperando o mestre decidir os números.
   * Desfazer = a pendência sai (a ação, os usos e o Overload voltam pelas
   * outras partes da mesma linha). Se o mestre já decidiu, a linha da decisão
   * é desfeita antes (a store), e o Desfazer volta tudo.
   */
  | { tipo: 'formaPedida'; pendente: FormaPendente }
  /**
   * C6: o mestre decidiu e a forma ligou. Desfazer = a pendência volta a
   * esperar, se a linha do pedido não foi desfeita (a ficha e a forma voltam
   * pelas outras partes da mesma linha).
   */
  | { tipo: 'formaDecidida'; pendente: FormaPendente }
  /**
   * C6: o cartão da forma antes de receber os números do mestre (modificadores
   * e a habilidade nova). Desfazer = o cartão volta como estava (a mesa), só
   * se ele ainda tem o que esta decisão escreveu (`escrito`: os modificadores
   * e o id da habilidade marcada na peça); outra decisão por cima fica.
   * Linha sem `escrito` (de antes) volta sempre.
   */
  | { tipo: 'cartaoDaForma'; personagemId: string; antes: CartaoDaFicha; escrito?: { mods: readonly Modificador[]; habilidade: string | null } }
  /**
   * MUNIÇÃO (pedido de 16/11/2026): o tiro tirou 1 da vaga `vaga` (como ela
   * estava antes) da mochila da ficha. Desfazer = a unidade volta pela mesa
   * (`devolverMunicaoNaFicha`), na vaga de agora ou no mesmo lugar `indice`.
   * `tokenId`: a aventura ainda não migrou a mochila para a ficha, e a vaga
   * era do boneco (`MesaDaBatalha.mochilaDoBoneco`): a unidade volta a ele.
   */
  | { tipo: 'municao'; personagemId: string; vaga: CarriedItem; indice: number; tokenId?: string }
  /**
   * ITENS REFEITOS, E6a: o tiro tirou `n` balas `balaId` do pente da arma `armaVagaId`. Desfazer = elas
   * voltam ao pente (`mochilaComBalasNoPente`), sobre a mochila de agora. `tokenId`: a mochila era a do
   * boneco (aventura não migrada), como na `municao`. `daBala`: a cópia da bala que o pente levava (rodada
   * 3), para o Desfazer do último tiro a devolver junto.
   */
  | { tipo: 'pente'; personagemId: string; armaVagaId: string; balaId: string; n: number; tokenId?: string; daBala?: BalaNoPente }
  /**
   * ITENS REFEITOS, E6a: a mesa mudou várias vagas de uma vez (a recarga: a bala sai da mochila e o
   * pente enche). Desfazer = cada vaga que mudou volta à de `antes` (`mochilaDesfeita`), sobre a mochila
   * de agora. `tokenId`: a mochila era a do boneco.
   */
  | { tipo: 'mochila'; personagemId: string; antes: readonly CarriedItem[]; depois: readonly CarriedItem[]; tokenId?: string }
  /**
   * ITENS REFEITOS, E6c: a linha mudou as condições da FICHA (o acerto pôs, o fim da vez descontou, o fim da
   * batalha tirou, o mestre tirou o espelho). Desfazer = volta a `antes`, só se a ficha ainda está em `depois`.
   */
  | { tipo: 'condicoes'; personagemId: string; antes: readonly CondicaoNaFicha[]; depois: readonly CondicaoNaFicha[] }
  /** E6c (A5): o golpe empurrou o token. Desfazer = volta a `de`, só se ainda está em `para` (a mesa). */
  | { tipo: 'empurrao'; tokenId: string; empurrao: EmpurraoNaMesa }
  /**
   * REQUISITOS, fase B3: a linha levou a ficha `tokenId` a 0 e a queda entrou em
   * `TurnosDaCena.jaCairam`. Desfazer = sai UMA entrada dela (a outra queda fica).
   */
  | { tipo: 'caiu'; tokenId: string }

/** O combate de um personagem antes e depois da vez (as recargas que desceram, a reação que voltou, os lembretes). */
export interface CombateNaVez {
  personagemId: string
  antes: CombateDoPersonagem | null
  depois: CombateDoPersonagem
}

/** Um selo que a vez descontou (`depois`) ou fez acabar (`depois` `null`), como estava antes. */
export interface SeloNaVez {
  antes: SeloDaBatalha
  depois: SeloDaBatalha | null
}

/** Conserto das fichas F1 (bug 3): o que a troca de vez mudou. Cada lista ausente = a vez não mexeu ali. */
export interface MudancasDaVez {
  /** As ações extras "só nesta rodada" que saíram: cartaId → a extra. */
  extras?: Readonly<Record<string, AcoesExtras>>
  combates?: readonly CombateNaVez[]
  selos?: readonly SeloNaVez[]
  /** F2 (fatia E): os lembretes da marca que venceram no fim da vez de quem atirou. */
  lembretesDaMarca?: readonly LembreteDaMarca[]
}

export interface LinhaDoRegistro {
  id: string
  /** Sobe de 1 em 1 na batalha: a ordem das linhas, mesmo com o relógio igual. */
  seq: number
  /** `Date.now()` do host. */
  quando: number
  rodada: number
  autor: AutorDaAcao
  tipo: TipoDaLinha
  /** Montado com nomes, no máximo `REGISTRO_TEXTO_MAX`. O do mestre pode ter número de NPC: nunca sai a jogador sem passar pelo recorte. */
  texto: string
  /** Quem a linha toca, para o recorte do jogador. Vazio = a linha não fala de ninguém (regras). */
  envolve: { tokenIds: readonly string[]; personagemIds: readonly string[] }
  reversao: Reversao
  /** Desfeita: o nome de quem desfez ("Mestre" ou o do jogador) e quando. */
  desfeita?: { por: string; quando: number }
}

/** A linha como o jogador a recebe: sem reversão, sem ids de quem ele não vê. Desfazer só vale com `podeDesfazer`. */
export interface LinhaParaJogador {
  id: string
  rodada: number
  /** "Mestre" ou o nome do jogador na mesa. */
  autor: string
  texto: string
  desfeita?: { por: string }
  podeDesfazer: boolean
}

/** Linhas guardadas por batalha: passou, as mais velhas saem. */
export const REGISTRO_MAX = 300
/** Quantas linhas o jogador recebe: as mais novas. */
export const REGISTRO_PARA_JOGADOR_MAX = 50
/** Teto do texto de uma linha (cortado ao montar; o fio recusa acima disso). */
export const REGISTRO_TEXTO_MAX = 200
/** Teto do nome de quem fez ou desfez, no fio. */
export const AUTOR_NO_REGISTRO_MAX = 80

/** Os tipos de linha que o JOGADOR desfaz (na vez dele, só as dele). */
export const TIPOS_QUE_O_JOGADOR_DESFAZ: ReadonlySet<TipoDaLinha> = new Set<TipoDaLinha>(['ficha', 'acao', 'golpe', 'habilidade', 'dano', 'reacao', 'transformacao'])

/** Quem pede o Desfazer: o mestre, ou o jogador desta conexão. O nome não decide nada. */
export type QuemDesfaz = { tipo: 'mestre' } | { tipo: 'jogador'; playerId: string }

/**
 * A linha pode ser desfeita por `quem`? Desfeita nunca. O mestre, qualquer
 * outra. O jogador, só a que ele fez, de tipo permitido, e só quando é a vez
 * dele (`vezDoJogador`: a carta da vez é de ficha dele).
 */
export function podeDesfazer(linha: LinhaDoRegistro, quem: QuemDesfaz, vezDoJogador: boolean): boolean {
  if (linha.desfeita !== undefined) return false
  if (quem.tipo === 'mestre') return true
  return (
    vezDoJogador &&
    linha.autor.tipo === 'jogador' &&
    linha.autor.playerId === quem.playerId &&
    TIPOS_QUE_O_JOGADOR_DESFAZ.has(linha.tipo)
  )
}

/** Quem fez ou desfez sem nome (não deveria acontecer: a mesa exige nome na entrada). */
const AUTOR_SEM_NOME = 'Jogador'

/** O nome do autor como aparece na linha. */
export function nomeDoAutor(autor: AutorDaAcao): string {
  return autor.tipo === 'mestre' ? NOME_DO_MESTRE : autor.nome
}

/** O nome no teto do fio e nunca vazio: o fio recusa autor vazio e derrubaria o estado inteiro. */
function nomeNoFio(nome: string): string {
  return nome.trim().slice(0, AUTOR_NO_REGISTRO_MAX) || AUTOR_SEM_NOME
}

/** O que o recorte do registro precisa saber do jogador. */
export interface ContextoDoRegistro {
  playerId: string
  /** É a vez dele agora (acende o Desfazer). */
  minhaVez: boolean
  /** Os tokens que a tela dele tem agora. */
  tokensNoRecorte: ReadonlySet<string>
  /** Os personagens dele e os dos aliados (`aliadosDe`). */
  personagensVisiveis: ReadonlySet<string>
  /** Os personagens de tipo NPC: linha de ficha que toca um deles nunca sai. */
  npcs: ReadonlySet<string>
}

function linhaVisivel(linha: LinhaDoRegistro, ctx: ContextoDoRegistro): boolean {
  const { tokenIds, personagemIds } = linha.envolve
  if (!tokenIds.every((id) => ctx.tokensNoRecorte.has(id))) return false
  if (!personagemIds.every((id) => ctx.personagensVisiveis.has(id))) return false
  // Ficha de NPC é número que o jogador nunca vê (decisão 1), nem a do NPC que ele controla.
  return linha.tipo !== 'ficha' || !personagemIds.some((id) => ctx.npcs.has(id))
}

/**
 * O registro como o jogador o vê: só as linhas cujas fichas estão todas no
 * recorte dele e cujos personagens são dele ou de aliado; nunca a de ficha de
 * NPC. As `REGISTRO_PARA_JOGADOR_MAX` mais novas, na mesma ordem do registro
 * (da mais velha à mais nova): a tela inverte se quiser a mais nova em cima.
 */
export function registroParaJogador(linhas: readonly LinhaDoRegistro[], ctx: ContextoDoRegistro): LinhaParaJogador[] {
  const quem: QuemDesfaz = { tipo: 'jogador', playerId: ctx.playerId }
  const saem: LinhaParaJogador[] = []
  // De trás para a frente: para nas 50 mais novas sem varrer as 300.
  for (let i = linhas.length - 1; i >= 0 && saem.length < REGISTRO_PARA_JOGADOR_MAX; i -= 1) {
    const linha = linhas[i]
    if (linha === undefined || !linhaVisivel(linha, ctx)) continue
    const paraJogador: LinhaParaJogador = {
      id: linha.id,
      rodada: linha.rodada,
      autor: nomeNoFio(nomeDoAutor(linha.autor)),
      texto: linha.texto.slice(0, REGISTRO_TEXTO_MAX),
      podeDesfazer: podeDesfazer(linha, quem, ctx.minhaVez),
    }
    if (linha.desfeita !== undefined) paraJogador.desfeita = { por: nomeNoFio(linha.desfeita.por) }
    saem.push(paraJogador)
  }
  return saem.reverse()
}

// ───────────────────────────────────────────────────────────────────────────
// Escrever e desfazer (o lado da store)
// ───────────────────────────────────────────────────────────────────────────

export function novoIdDeLinha(): string {
  return `linha_${crypto.randomUUID()}`
}

/** O registro com a linha no fim; passou de `REGISTRO_MAX`, as mais velhas saem. */
export function comLinha(registro: readonly LinhaDoRegistro[], linha: LinhaDoRegistro): LinhaDoRegistro[] {
  return [...registro, linha].slice(-REGISTRO_MAX)
}

/** O próximo `seq`: um a mais que a última linha (o teto tira as velhas, nunca a última). */
export function proximoSeq(registro: readonly LinhaDoRegistro[]): number {
  return (registro[registro.length - 1]?.seq ?? 0) + 1
}

/** O texto da linha no teto do fio. */
export function textoDaLinha(texto: string): string {
  return texto.length <= REGISTRO_TEXTO_MAX ? texto : `${texto.slice(0, REGISTRO_TEXTO_MAX - 1)}…`
}

/** A linha riscada: `por` já é o nome que aparece ("Mestre", "Lia", "Mestre (em parte)"). Já desfeita: a mesma lista. */
export function marcarDesfeita(registro: readonly LinhaDoRegistro[], linhaId: string, por: string, quando: number): readonly LinhaDoRegistro[] {
  const indice = registro.findIndex((linha) => linha.id === linhaId)
  const linha = registro[indice]
  if (linha === undefined || linha.desfeita !== undefined) return registro
  const lista = [...registro]
  lista[indice] = { ...linha, desfeita: { por, quando } }
  return lista
}

/**
 * O golpe ou a reação que deu o contra-ataque foi desfeito: a linha que já
 * o gastou perde a parte "contra", e o Desfazer dela não o devolve mais (o
 * contra não expira: ficaria uma ação extra fantasma pelo resto da batalha).
 * `tokenId` `null` = todo contra do golpe. Nenhuma linha muda = a MESMA lista.
 */
export function semOContraGasto(registro: readonly LinhaDoRegistro[], golpeId: string, tokenId: string | null): readonly LinhaDoRegistro[] {
  const ehOContra = (parte: Reversao): boolean => parte.tipo === 'contra' && parte.contra.golpeId === golpeId && (tokenId === null || parte.contra.tokenId === tokenId)
  let mudou = false
  const lista = registro.map((linha) => {
    const { reversao } = linha
    if (linha.desfeita !== undefined || reversao.tipo !== 'composta' || !reversao.partes.some(ehOContra)) return linha
    mudou = true
    return { ...linha, reversao: { ...reversao, partes: reversao.partes.filter((parte) => !ehOContra(parte)) } }
  })
  return mudou ? lista : registro
}

/**
 * Tipos de habilidade F3: o Desligar logo depois do Ligar de graça (sem
 * custo, uso, recarga nem lembrete: a linha só pôs o selo `seloId`) do mesmo
 * autor tira a linha do Ligar em vez de escrever outra. Ida e volta não fica
 * no registro (como no ajuste da ficha), e o vaivém não empurra as linhas
 * velhas para fora do teto. `null` = a última linha não é esse Ligar.
 */
export function semOLigarDeGraca(registro: readonly LinhaDoRegistro[], autor: AutorDaAcao, seloId: string): readonly LinhaDoRegistro[] | null {
  const ultima = registro[registro.length - 1]
  if (ultima === undefined || ultima.desfeita !== undefined || ultima.tipo !== 'habilidade' || !mesmoAutor(ultima.autor, autor)) return null
  const { reversao } = ultima
  const parte = reversao.tipo === 'composta' && reversao.partes.length === 1 ? reversao.partes[0] : undefined
  return parte?.tipo === 'selo' && parte.seloId === seloId && parte.antes === null ? registro.slice(0, -1) : null
}

/** A ordem nos ids de `antes`; carta que não estava lá (entrou depois) vai ao fim, na ordem em que está. */
function naOrdemDe(cartas: readonly CartaDaOrdem[], antes: readonly string[]): CartaDaOrdem[] {
  const porId = new Map(cartas.map((carta) => [carta.id, carta]))
  const ordem: CartaDaOrdem[] = []
  for (const id of antes) {
    const carta = porId.get(id)
    if (carta === undefined) continue
    ordem.push(carta)
    porId.delete(id)
  }
  return [...ordem, ...cartas.filter((carta) => porId.has(carta.id))]
}

function comValor<T>(registro: Readonly<Record<string, T>>, chave: string, valor: T | null): Readonly<Record<string, T>> {
  const novo: Record<string, T> = { ...registro }
  if (valor === null) delete novo[chave]
  else novo[chave] = valor
  return novo
}

/** Os selos com o de `seloId` trocado por `selo` (no mesmo lugar); `null` tira. Ausente: o tirado volta no fim; o `editado` fica fora. */
function comSelo(selos: readonly SeloDaBatalha[], seloId: string, selo: SeloDaBatalha | null, editado: boolean): readonly SeloDaBatalha[] {
  const indice = selos.findIndex((guardado) => guardado.id === seloId)
  if (selo === null) return indice === -1 ? selos : selos.filter((guardado) => guardado.id !== seloId)
  if (indice === -1) return editado ? selos : [...selos, selo]
  const lista = [...selos]
  lista[indice] = selo
  return lista
}

/**
 * Desfaz a reação com técnica: o alvo volta a esperar reação.
 *  - Golpe ainda pendente: o alvo volta ao de antes, salvo se ele se
 *    resolveu DEPOIS por outro caminho (rolou com a técnica e escolheu a
 *    saída do dado: o dano dessa escolha mora na linha do golpe).
 *  - Golpe fora dos pendentes (a reação resolveu o último alvo): volta à
 *    lista com este alvo esperando e só os alvos que já estavam resolvidos
 *    (um alvo que esperava e se resolveu depois não volta a esperar). Se a
 *    reação só rolou o dado, o golpe não volta.
 *  - Golpe pendente SEM este alvo (outra reação desfeita antes o refez
 *    de uma foto em que este ainda esperava): o alvo volta a esperar, no
 *    lugar dele, se a ficha segue na ordem.
 *  - O contra-ataque que a reação deu ("contra") sai.
 */
function semAReacaoComTecnica(turnos: TurnosDaCena, reversao: Extract<Reversao, { tipo: 'reacaoComTecnica' }>): TurnosDaCena {
  const { golpe, tokenId, alvoAntes } = reversao
  const depois = golpe.alvos.find((alvo) => alvo.tokenId === tokenId)
  const resolveuNaReacao = depois?.danoFinal !== undefined
  const golpes = turnos.golpes ?? []
  const pendente = golpes.find((candidato) => candidato.id === golpe.id)
  let novosGolpes: readonly GolpeDaBatalha[] = golpes
  if (pendente !== undefined) {
    const agora = pendente.alvos.find((alvo) => alvo.tokenId === tokenId)
    const resolvidoDepois = !resolveuNaReacao && agora?.danoFinal !== undefined
    const lugar = (alvo: AlvoDoGolpe): number => golpe.alvos.findIndex((candidato) => candidato.tokenId === alvo.tokenId)
    const alvosDeVolta = (alvos: readonly AlvoDoGolpe[]): readonly AlvoDoGolpe[] =>
      agora === undefined ? [...alvos, alvoAntes].sort((a, b) => lugar(a) - lugar(b)) : alvos.map((alvo) => (alvo.tokenId === tokenId ? alvoAntes : alvo))
    const volta = agora === undefined ? turnos.cartas.some((carta) => carta.tokenId === tokenId) : !resolvidoDepois
    if (volta) novosGolpes = golpes.map((candidato) => (candidato.id !== golpe.id ? candidato : { ...candidato, alvos: alvosDeVolta(candidato.alvos) }))
  } else if (resolveuNaReacao) {
    const alvos = golpe.alvos.filter((alvo) => alvo.tokenId === tokenId || alvo.danoFinal !== undefined).map((alvo) => (alvo.tokenId === tokenId ? alvoAntes : alvo))
    novosGolpes = [...golpes, { ...golpe, alvos }]
  }
  // L8c (b): os saltos que a reação parou voltam a esperar (os que já voltaram por outro caminho ficam como estão).
  const deVolta = (reversao.saltosParados ?? []).filter((parado) => !novosGolpes.some((candidato) => candidato.id === parado.id))
  if (deVolta.length > 0) novosGolpes = [...novosGolpes, ...deVolta]
  const contras = turnos.contras ?? []
  const semOContra = depois?.saida === 'contra' ? contras.filter((contra) => !(contra.golpeId === golpe.id && contra.tokenId === tokenId)) : contras
  if (novosGolpes === golpes && semOContra.length === contras.length) return turnos
  return { ...turnos, golpes: novosGolpes, contras: semOContra }
}

/** O número do cartão no mapa; ausente = 0. Só as chaves do próprio objeto (o id vem da ficha). */
function numeroDe(mapa: Readonly<Record<string, number>>, chave: string): number {
  return Object.hasOwn(mapa, chave) ? (mapa[chave] ?? 0) : 0
}

/**
 * Recargas ou usos de agora sem o que a linha somou: por delta, para não
 * apagar o uso de outra linha; 0 ou menos sai. `daVez` (bug 3): a recarga que
 * a vez desceu e que outra linha tirou depois (a técnica que a pôs foi
 * desfeita) não volta: o delta a ressuscitaria com 1.
 */
function numerosSemALinha(atual: Readonly<Record<string, number>>, antes: Readonly<Record<string, number>>, depois: Readonly<Record<string, number>>, daVez = false): Readonly<Record<string, number>> {
  const volta: Record<string, number> = { ...atual }
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    const somou = numeroDe(depois, chave) - numeroDe(antes, chave)
    if (somou === 0) continue
    if (daVez && numeroDe(depois, chave) > 0 && numeroDe(volta, chave) === 0) continue
    const valor = numeroDe(volta, chave) - somou
    if (valor > 0) volta[chave] = valor
    else delete volta[chave]
  }
  return volta
}

/** O campo volta ao de antes só se a linha o mudou e ninguém mudou depois (o de agora ainda é o que ela deixou). */
function campoSemALinha<T>(atual: T, antes: T, depois: T, igual: (a: T, b: T) => boolean = Object.is): T {
  return !igual(antes, depois) && igual(atual, depois) ? antes : atual
}

function mesmaConcentracao(a: CombateDoPersonagem['concentrouCom'], b: CombateDoPersonagem['concentrouCom']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.acao === b.acao && a.linhaId === b.linhaId)
}

function mesmosAtaquesExtras(a: CombateDoPersonagem['ataquesExtras'], b: CombateDoPersonagem['ataquesExtras']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.rodada === b.rodada && a.usados === b.usados)
}

function mesmasArmas(a: readonly string[] | null, b: readonly string[] | null): boolean {
  return a === b || (a !== null && b !== null && a.length === b.length && a.every((id, i) => id === b[i]))
}

/** A lista de agora sem o que a linha pôs e com o que ela tirou (o que já saiu ou já voltou fica como está). */
function listaSemALinha(atual: readonly string[], antes: readonly string[], depois: readonly string[]): readonly string[] {
  const pos = depois.filter((item) => !antes.includes(item))
  const tirou = antes.filter((item) => !depois.includes(item) && !atual.includes(item))
  if (pos.length === 0 && tirou.length === 0) return atual
  return [...atual.filter((item) => !pos.includes(item)), ...tirou]
}

function mesmoLembrete(a: LembreteDaPassiva | undefined, b: LembreteDaPassiva | undefined): boolean {
  return a === b || (a !== undefined && b !== undefined && a.tipo === b.tipo && a.chave === b.chave && a.rodada === b.rodada && a.tokenId === b.tokenId)
}

/**
 * O lembrete que o Desfazer devolve ainda vale? "A cada turno": só com a
 * passiva ligada. "Ativar": só desligada e com a chave em `lembradas` (o
 * Desfazer do dano que o pôs tira a chave: o lembrete não volta com a vida
 * acima do gatilho).
 */
function lembreteVale(lembrete: LembreteDaPassiva, lembradas: readonly string[], ligadas: ReadonlySet<string>): boolean {
  // Conserto das fichas F1 (P6): o custo por turno da FORMA volta sempre (a parte "ficha" da mesma linha religa a forma).
  if (ehLembreteDoCustoDaForma(lembrete)) return true
  // S4: o do Sangramento e o da Preparação também voltam (não dependem de passiva ligada).
  if (ehLembreteDoSangramento(lembrete) || ehLembreteDaPreparacao(lembrete)) return true
  // Rework das condições (E5/E8): o "Tentar sair" de um selo é da regra, como o do Sangramento; o Desfazer o devolve.
  if (ehLembreteDaSaida(lembrete)) return true
  return lembrete.tipo === 'porTurno' ? ligadas.has(lembrete.cartaoId) : !ligadas.has(lembrete.cartaoId) && lembradas.includes(lembrete.chave)
}

/** Os lembretes de agora com os da linha desfeitos, passiva a passiva: o que ela pôs sai e o que ela tirou volta, se ninguém mexeu depois. */
function lembretesSemALinha(
  atual: readonly LembreteDaPassiva[],
  antes: readonly LembreteDaPassiva[],
  depois: readonly LembreteDaPassiva[],
  lembradas: readonly string[],
  ligadas: ReadonlySet<string>,
): readonly LembreteDaPassiva[] {
  const daPassiva = (lista: readonly LembreteDaPassiva[], cartaoId: string): LembreteDaPassiva | undefined => lista.find((lembrete) => lembrete.cartaoId === cartaoId)
  let volta = atual
  for (const cartaoId of new Set([...antes, ...depois].map((lembrete) => lembrete.cartaoId))) {
    const deAntes = daPassiva(antes, cartaoId)
    const deixou = daPassiva(depois, cartaoId)
    if (mesmoLembrete(deAntes, deixou) || !mesmoLembrete(daPassiva(volta, cartaoId), deixou)) continue
    const ficam = volta.filter((lembrete) => lembrete.cartaoId !== cartaoId)
    volta = deAntes !== undefined && lembreteVale(deAntes, lembradas, ligadas) ? [...ficam, deAntes] : ficam
  }
  return volta
}

/**
 * O combate de agora sem o que a linha mudou (`antes` → `depois`), e nada
 * mais: recargas e usos por delta; o resto campo a campo, só se ninguém o
 * mudou depois. O combate inteiro de antes apagaria a evolução, o lembrete ou
 * o uso de uma linha posterior, e devolveria o que outra linha já desfez.
 * Lista vazia e campo ausente saem do objeto.
 */
function combateSemALinha(atual: CombateDoPersonagem, antes: CombateDoPersonagem, depois: CombateDoPersonagem, ligadas: ReadonlySet<string>, daVez = false): CombateDoPersonagem {
  const { concentrouEm: _concentrou, concentrouCom: _com, semReacao: _semReacao, ataquesExtras: _extras, lembradas: _lembradas, lembretes: _lembretes, evoluidas: _evoluidas, jaJogou: _jogou, gastouSp: _gastou, mantidas: _mantidas, condicoesDaMantida: _condicoesDaMantida, viramLutar: _viram, reordenarNaVirada: _reordenar, rastro: _rastro, acumuladores: _acumuladores, acumuladoresUsados: _usados, subidasNaRodada: _subidas, vezesDoDono: _vezesDoDono, ...fixos } = atual
  // F2 (revisão da fatia D): as técnicas mantidas voltam uma a uma (a linha que ligou o Giro desliga só ele).
  const mantidas = listaSemALinha(atual.mantidas ?? [], antes.mantidas ?? [], depois.mantidas ?? [])
  // Bug do dono (30/11/2026): as condições de cada mantida voltam chave a chave (a linha que parou o Abraço devolve só as dele).
  const condicoesDaMantida = condicoesDaMantidaSemALinha(atual.condicoesDaMantida ?? {}, antes.condicoesDaMantida ?? {}, depois.condicoesDaMantida ?? {})
  // Conserto das fichas F1: o "+10 SP por vez" (jaJogou, gastouSp) volta campo a campo.
  const jaJogou = campoSemALinha(atual.jaJogou, antes.jaJogou, depois.jaJogou)
  const gastouSp = campoSemALinha(atual.gastouSp, antes.gastouSp, depois.gastouSp)
  const semReacao = campoSemALinha(atual.semReacao, antes.semReacao, depois.semReacao)
  const ataquesExtras = campoSemALinha(atual.ataquesExtras, antes.ataquesExtras, depois.ataquesExtras, mesmosAtaquesExtras)
  const concentrouEm = campoSemALinha(atual.concentrouEm, antes.concentrouEm, depois.concentrouEm)
  const concentrouCom = campoSemALinha(atual.concentrouCom, antes.concentrouCom, depois.concentrouCom, mesmaConcentracao)
  const lembradas = listaSemALinha(atual.lembradas ?? [], antes.lembradas ?? [], depois.lembradas ?? [])
  const lembretes = lembretesSemALinha(atual.lembretes ?? [], antes.lembretes ?? [], depois.lembretes ?? [], lembradas, ligadas)
  const evoluidas = listaSemALinha(atual.evoluidas ?? [], antes.evoluidas ?? [], depois.evoluidas ?? [])
  // F2b (revisão): quem viu o dono lutar sai um a um (o Desfazer do golpe devolve a Surpresa só aos que ele marcou).
  const viramLutar = listaSemALinha(atual.viramLutar ?? [], antes.viramLutar ?? [], depois.viramLutar ?? [])
  // F2b (revisão, Ignição): a marca de reordenar na virada volta campo a campo (a da forma e a da virada).
  const reordenarNaVirada = campoSemALinha(atual.reordenarNaVirada, antes.reordenarNaVirada, depois.reordenarNaVirada)
  // REQUISITOS B3: o rastro campo a campo (as contagens por delta) e o nível dos acumuladores por delta.
  const rastro = rastroSemALinha(atual.rastro ?? {}, antes.rastro ?? {}, depois.rastro ?? {})
  const acumuladores = numerosSemALinha(atual.acumuladores ?? {}, antes.acumuladores ?? {}, depois.acumuladores ?? {})
  // REQUISITOS C: a rodada do último uso de cada acumulador, também por delta.
  const acumuladoresUsados = numerosSemALinha(atual.acumuladoresUsados ?? {}, antes.acumuladoresUsados ?? {}, depois.acumuladoresUsados ?? {})
  // Kit magnético (E2): o teto por rodada de cada regra de subir volta chave a chave (a linha que subiu devolve a conta dela).
  const subidasNaRodada = subidasSemALinha(atual.subidasNaRodada ?? {}, antes.subidasNaRodada ?? {}, depois.subidasNaRodada ?? {})
  // G1 (L2): a conta das vezes do dono volta por diferença (a vez desfeita tira só a dela).
  const vezesDoDono = Math.max(0, (atual.vezesDoDono ?? 0) - ((depois.vezesDoDono ?? 0) - (antes.vezesDoDono ?? 0)))
  return {
    ...fixos,
    recargas: numerosSemALinha(atual.recargas, antes.recargas, depois.recargas, daVez),
    usos: numerosSemALinha(atual.usos, antes.usos, depois.usos),
    overload: campoSemALinha(atual.overload, antes.overload, depois.overload),
    carga: campoSemALinha(atual.carga, antes.carga, depois.carga),
    armas: campoSemALinha(atual.armas, antes.armas, depois.armas, mesmasArmas),
    ...(concentrouEm === undefined ? {} : { concentrouEm }),
    ...(concentrouCom === undefined ? {} : { concentrouCom }),
    ...(semReacao === undefined ? {} : { semReacao }),
    ...(ataquesExtras === undefined ? {} : { ataquesExtras }),
    ...(lembradas.length === 0 ? {} : { lembradas }),
    ...(lembretes.length === 0 ? {} : { lembretes }),
    ...(evoluidas.length === 0 ? {} : { evoluidas }),
    ...(mantidas.length === 0 ? {} : { mantidas }),
    ...(Object.keys(condicoesDaMantida).length === 0 ? {} : { condicoesDaMantida }),
    ...(jaJogou === undefined ? {} : { jaJogou }),
    ...(gastouSp === undefined ? {} : { gastouSp }),
    ...(viramLutar.length === 0 ? {} : { viramLutar }),
    ...(reordenarNaVirada === undefined ? {} : { reordenarNaVirada }),
    ...(rastro === undefined ? {} : { rastro }),
    ...(Object.keys(acumuladores).length === 0 ? {} : { acumuladores }),
    ...(Object.keys(acumuladoresUsados).length === 0 ? {} : { acumuladoresUsados }),
    ...(Object.keys(subidasNaRodada).length === 0 ? {} : { subidasNaRodada }),
    ...(vezesDoDono === 0 ? {} : { vezesDoDono }),
  }
}

/** Bug do dono (30/11/2026): a técnica cuja lista a linha mudou (e que ninguém mudou depois) volta à de antes; as outras ficam. */
function condicoesDaMantidaSemALinha(
  atual: Readonly<Record<string, readonly CondicaoDaMantida[]>>,
  antes: Readonly<Record<string, readonly CondicaoDaMantida[]>>,
  depois: Readonly<Record<string, readonly CondicaoDaMantida[]>>,
): Record<string, readonly CondicaoDaMantida[]> {
  const ids = (lista: readonly CondicaoDaMantida[] | undefined): string => (lista ?? []).map((condicao) => condicao.seloId).join('|')
  const volta: Record<string, readonly CondicaoDaMantida[]> = { ...atual }
  for (const cartaoId of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    if (ids(antes[cartaoId]) === ids(depois[cartaoId]) || ids(atual[cartaoId]) !== ids(depois[cartaoId])) continue
    const deAntes = antes[cartaoId]
    if (deAntes === undefined || deAntes.length === 0) delete volta[cartaoId]
    else volta[cartaoId] = deAntes
  }
  return volta
}

/** Kit magnético (E2): a chave que a linha mudou (e que ninguém mudou depois) volta ao antes; o resto fica como está. */
function subidasSemALinha(atual: Readonly<Record<string, SubidaNaRodada>>, antes: Readonly<Record<string, SubidaNaRodada>>, depois: Readonly<Record<string, SubidaNaRodada>>): Record<string, SubidaNaRodada> {
  const volta: Record<string, SubidaNaRodada> = { ...atual }
  const mesma = (a: SubidaNaRodada | undefined, b: SubidaNaRodada | undefined): boolean => a === b || (a !== undefined && b !== undefined && a.rodada === b.rodada && a.n === b.n)
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    const deAntes = antes[chave]
    if (mesma(deAntes, depois[chave]) || !mesma(atual[chave], depois[chave])) continue
    if (deAntes === undefined) delete volta[chave]
    else volta[chave] = deAntes
  }
  return volta
}

function mesmaUltimaAcao(a: UltimaAcaoDoRastro | undefined, b: UltimaAcaoDoRastro | undefined): boolean {
  if (a === b) return true
  if (a === undefined || b === undefined || a.tipo !== b.tipo) return false
  return a.tipo !== 'cartao' || (b.tipo === 'cartao' && a.cartaoId === b.cartaoId && a.nome === b.nome)
}

function mesmaVezDoRastro(a: RastroDoCombate['vez'], b: RastroDoCombate['vez']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.chave === b.chave && a.acoes === b.acoes && a.acertou === b.acertou)
}

function mesmasContagens(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const chaves = Object.keys(a)
  return chaves.length === Object.keys(b).length && chaves.every((chave) => numeroDe(a, chave) === numeroDe(b, chave))
}

function mesmaRodadaDoRastro(a: RastroDoCombate['naRodada'], b: RastroDoCombate['naRodada']): boolean {
  return a === b || (a !== undefined && b !== undefined && a.rodada === b.rodada && mesmasContagens(a.usadas, b.usadas))
}

/**
 * B3: a vez do rastro sem o que a linha mudou. Ninguém mexeu depois = a de antes; outra vez depois
 * (ou a vez sumiu) = a de agora; a mesma vez mexida depois = tira só a parte desta linha (as ações
 * por delta, o "acertou" campo a campo).
 */
function vezDoRastroSemALinha(atual: RastroDoCombate['vez'], antes: RastroDoCombate['vez'], depois: RastroDoCombate['vez']): RastroDoCombate['vez'] {
  if (mesmaVezDoRastro(antes, depois)) return atual
  if (mesmaVezDoRastro(atual, depois)) return antes
  if (atual === undefined || depois === undefined || atual.chave !== depois.chave) return atual
  const desta = antes?.chave === depois.chave ? antes : undefined
  const acoes = Math.max(0, atual.acoes - (depois.acoes - (desta?.acoes ?? 0)))
  const acertou = campoSemALinha(atual.acertou, desta?.acertou, depois.acertou)
  if (desta === undefined && acoes === 0 && acertou === undefined) return antes
  return { chave: atual.chave, acoes, ...(acertou === undefined ? {} : { acertou }) }
}

/** B3: as técnicas da rodada sem as que a linha contou (por delta), se ainda é a rodada dela. */
function rodadaDoRastroSemALinha(atual: RastroDoCombate['naRodada'], antes: RastroDoCombate['naRodada'], depois: RastroDoCombate['naRodada']): RastroDoCombate['naRodada'] {
  if (mesmaRodadaDoRastro(antes, depois)) return atual
  if (mesmaRodadaDoRastro(atual, depois)) return antes
  if (atual === undefined || depois === undefined || atual.rodada !== depois.rodada) return atual
  const desta = antes?.rodada === depois.rodada ? antes.usadas : {}
  const usadas = numerosSemALinha(atual.usadas, desta, depois.usadas)
  if (Object.keys(usadas).length > 0) return { rodada: atual.rodada, usadas }
  return antes?.rodada === depois.rodada ? undefined : antes
}

/**
 * B3: o rastro de agora sem o que a linha mudou. A ação de antes e o último ataque campo a campo
 * (só se ninguém trocou depois); as usadas e o dano desde a vez por delta (o de outra linha fica).
 * Nada sobrou = `undefined`.
 */
function rastroSemALinha(atual: RastroDoCombate, antes: RastroDoCombate, depois: RastroDoCombate): RastroDoCombate | undefined {
  const volta: RastroDoCombate = {}
  const vez = vezDoRastroSemALinha(atual.vez, antes.vez, depois.vez)
  if (vez !== undefined) volta.vez = vez
  const ultimoAtaque = campoSemALinha(atual.ultimoAtaque, antes.ultimoAtaque, depois.ultimoAtaque)
  if (ultimoAtaque !== undefined) volta.ultimoAtaque = ultimoAtaque
  const ultimaAcao = campoSemALinha(atual.ultimaAcao, antes.ultimaAcao, depois.ultimaAcao, mesmaUltimaAcao)
  if (ultimaAcao !== undefined) volta.ultimaAcao = ultimaAcao
  const usadas = numerosSemALinha(atual.usadas ?? {}, antes.usadas ?? {}, depois.usadas ?? {})
  if (Object.keys(usadas).length > 0) volta.usadas = usadas
  const naRodada = rodadaDoRastroSemALinha(atual.naRodada, antes.naRodada, depois.naRodada)
  if (naRodada !== undefined) volta.naRodada = naRodada
  const dano = (atual.danoDesdeAVez ?? 0) - ((depois.danoDesdeAVez ?? 0) - (antes.danoDesdeAVez ?? 0))
  if (dano > 0) volta.danoDesdeAVez = dano
  return Object.keys(volta).length === 0 ? undefined : volta
}

/**
 * Conserto das fichas F1 (bug 3): o que a troca de vez mudou de `antes` para
 * `depois` (as extras que saíram, o combate de quem mudou, os selos que
 * descontaram ou acabaram). Nada = `undefined`.
 */
export function mudancasDaVez(antes: TurnosDaCena, depois: TurnosDaCena): MudancasDaVez | undefined {
  const extras: Record<string, AcoesExtras> = {}
  for (const [cartaId, extra] of Object.entries(antes.extras)) if (!Object.hasOwn(depois.extras, cartaId)) extras[cartaId] = extra
  const combates: CombateNaVez[] = []
  for (const [personagemId, combate] of Object.entries(depois.combate ?? {})) {
    const deAntes = antes.combate?.[personagemId]
    if (combate !== deAntes) combates.push({ personagemId, antes: deAntes ?? null, depois: combate })
  }
  const selos: SeloNaVez[] = []
  const selosDepois = new Map((depois.selos ?? []).map((selo) => [selo.id, selo]))
  for (const selo of antes.selos ?? []) {
    const depoisDele = selosDepois.get(selo.id) ?? null
    if (depoisDele !== selo) selos.push({ antes: selo, depois: depoisDele })
  }
  const ficam = new Set((depois.lembretesDaMarca ?? []).map((lembrete) => lembrete.id))
  const vencidos = (antes.lembretesDaMarca ?? []).filter((lembrete) => !ficam.has(lembrete.id))
  const mudou: MudancasDaVez = {
    ...(vencidos.length === 0 ? {} : { lembretesDaMarca: vencidos }),
    ...(Object.keys(extras).length === 0 ? {} : { extras }),
    ...(combates.length === 0 ? {} : { combates }),
    ...(selos.length === 0 ? {} : { selos }),
  }
  return Object.keys(mudou).length === 0 ? undefined : mudou
}

/** O selo de agora com o desconto da vez desfeito, campo a campo: o que alguém mudou depois (o mestre editou os turnos) fica. */
function seloSemAVez(atual: SeloDaBatalha, antes: SeloDaBatalha, depois: SeloDaBatalha): SeloDaBatalha {
  const turnos = campoSemALinha(atual.turnos, antes.turnos, depois.turnos)
  const contado = campoSemALinha(atual.contadoNaRodada, antes.contadoNaRodada, depois.contadoNaRodada)
  const naCarta = campoSemALinha(atual.contadoNaCarta, antes.contadoNaCarta, depois.contadoNaCarta)
  if (turnos === atual.turnos && contado === atual.contadoNaRodada && naCarta === atual.contadoNaCarta) return atual
  const { contadoNaRodada: _contado, contadoNaCarta: _naCarta, ...resto } = atual
  return { ...resto, turnos, ...(contado === undefined ? {} : { contadoNaRodada: contado }), ...(naCarta === undefined ? {} : { contadoNaCarta: naCarta }) }
}

/** Os selos de agora sem o desconto da vez: o descontado volta 1 (se ainda está lá); o que acabou volta no fim (se não voltou por outro caminho). */
function selosSemAVez(atual: readonly SeloDaBatalha[], mudancas: readonly SeloNaVez[]): readonly SeloDaBatalha[] {
  let volta = atual
  for (const { antes, depois } of mudancas) {
    const indice = volta.findIndex((selo) => selo.id === antes.id)
    const agora = volta[indice]
    if (depois === null) {
      if (agora === undefined) volta = [...volta, antes]
      continue
    }
    // Saiu depois da vez (desligado, desfeito, tirado pelo mestre): não volta.
    if (agora === undefined) continue
    const seloDeVolta = seloSemAVez(agora, antes, depois)
    if (seloDeVolta === agora) continue
    const lista = [...volta]
    lista[indice] = seloDeVolta
    volta = lista
  }
  return volta
}

/** Os turnos de agora sem o que a vez mudou (`mudancasDaVez`), e nada mais. */
function semAVez(turnos: TurnosDaCena, mudou: MudancasDaVez): TurnosDaCena {
  let volta = turnos
  if (mudou.extras !== undefined) {
    // A extra que saiu volta; a carta que ganhou outra extra depois fica com a nova.
    const extras: Record<string, AcoesExtras> = { ...volta.extras }
    for (const [cartaId, extra] of Object.entries(mudou.extras)) if (!Object.hasOwn(extras, cartaId)) extras[cartaId] = extra
    volta = { ...volta, extras }
  }
  if (mudou.combates !== undefined) {
    const combate: Record<string, CombateDoPersonagem> = { ...(volta.combate ?? {}) }
    for (const { personagemId, antes, depois } of mudou.combates) {
      combate[personagemId] = combateSemALinha(combate[personagemId] ?? combateVazio(), antes ?? combateVazio(), depois, passivasLigadas(volta.selos, personagemId), true)
    }
    volta = { ...volta, combate }
  }
  if (mudou.selos !== undefined) volta = { ...volta, selos: selosSemAVez(volta.selos ?? [], mudou.selos) }
  // F2 (fatia E): o lembrete da marca que venceu volta (se não voltou por outro caminho).
  if (mudou.lembretesDaMarca !== undefined) {
    const agora = volta.lembretesDaMarca ?? []
    const voltam = mudou.lembretesDaMarca.filter((lembrete) => !agora.some((outro) => outro.id === lembrete.id))
    if (voltam.length > 0) volta = { ...volta, lembretesDaMarca: [...agora, ...voltam] }
  }
  return volta
}

/** O selo foi posto por uma linha que já foi desfeita (a parte "selo" que o criou). A linha que saiu do teto conta como de pé. */
function seloDeLinhaDesfeita(registro: readonly LinhaDoRegistro[], seloId: string): boolean {
  return registro.some((linha) => linha.desfeita !== undefined && partesDe(linha.reversao).some((parte) => parte.tipo === 'selo' && parte.seloId === seloId && parte.antes === null))
}

/**
 * Bug 3: a reversão da vez como o Desfazer deve aplicá-la AGORA: o selo que
 * acabou na vez e cuja linha (o golpe que o pôs) foi desfeita depois não
 * volta. Nada a tirar = a MESMA reversão.
 */
export function vezSemOsSelosDesfeitos(registro: readonly LinhaDoRegistro[], reversao: Extract<Reversao, { tipo: 'vez' }>): Extract<Reversao, { tipo: 'vez' }> {
  const selos = reversao.mudou?.selos
  if (reversao.mudou === undefined || selos === undefined) return reversao
  const ficam = selos.filter(({ antes, depois }) => depois !== null || !seloDeLinhaDesfeita(registro, antes.id))
  if (ficam.length === selos.length) return reversao
  const { selos: _selos, ...resto } = reversao.mudou
  return { ...reversao, mudou: ficam.length === 0 ? resto : { ...resto, selos: ficam } }
}

/**
 * Bug 3 ("o jogador quer trocar a ação"): a `linha` desfeita é de uma vez que
 * já passou. O gasto dela sai também dos gastos guardados na primeira linha
 * "Vez" de pé depois dela (a que encerrou aquela vez), como o Desfazer faria
 * dentro da vez. Sem isso, o Desfazer da Vez devolveria a ação gasta por uma
 * linha já desfeita. Nada a mudar = o MESMO registro.
 */
export function semOGastoNaFotoDaVez(registro: readonly LinhaDoRegistro[], linha: LinhaDoRegistro): readonly LinhaDoRegistro[] {
  const gastos = partesDe(linha.reversao).filter((parte): parte is Extract<Reversao, { tipo: 'gasto' }> => parte.tipo === 'gasto')
  if (gastos.length === 0) return registro
  const indice = registro.findIndex((candidata) => candidata.seq > linha.seq && candidata.desfeita === undefined && candidata.reversao.tipo === 'vez')
  const daVez = registro[indice]
  if (daVez === undefined || daVez.reversao.tipo !== 'vez') return registro
  const { reversao } = daVez
  let foto = reversao.antes.gastos
  // Da última parte para a primeira, como o Desfazer da composta.
  for (const parte of [...gastos].reverse()) {
    const outraVez = parte.vez !== undefined && (parte.vez.cartaId !== reversao.antes.vez || parte.vez.rodada !== reversao.antes.rodada)
    if (outraVez || !Object.hasOwn(foto, parte.cartaId)) continue
    foto = comValor(foto, parte.cartaId, parte.antes)
  }
  if (foto === reversao.antes.gastos) return registro
  const lista = [...registro]
  lista[indice] = { ...daVez, reversao: { ...reversao, antes: { ...reversao.antes, gastos: foto } } }
  return lista
}

/** As recargas que a parte "combate" PÔS ou subiu (a técnica usada), por personagem. */
function recargasPostas(parte: Reversao): { personagemId: string; cartaoId: string }[] {
  if (parte.tipo !== 'combate') return []
  const antes = parte.antes?.recargas ?? {}
  return Object.keys(parte.depois.recargas)
    .filter((cartaoId) => numeroDe(parte.depois.recargas, cartaoId) > numeroDe(antes, cartaoId))
    .map((cartaoId) => ({ personagemId: parte.personagemId, cartaoId }))
}

/** A reversão da vez sem a recarga `cartaoId` de `personagemId` (antes e depois): o Desfazer dela não mexe mais nessa recarga. */
function vezSemARecarga(reversao: Extract<Reversao, { tipo: 'vez' }>, personagemId: string, cartaoId: string): Extract<Reversao, { tipo: 'vez' }> {
  const combates = reversao.mudou?.combates
  if (reversao.mudou === undefined || combates === undefined) return reversao
  const semAChave = (recargas: Readonly<Record<string, number>>): Readonly<Record<string, number>> => {
    const { [cartaoId]: _fora, ...resto } = recargas
    return resto
  }
  let mudou = false
  const novos = combates.map((combate): CombateNaVez => {
    const tinha = Object.hasOwn(combate.depois.recargas, cartaoId) || (combate.antes !== null && Object.hasOwn(combate.antes.recargas, cartaoId))
    if (combate.personagemId !== personagemId || !tinha) return combate
    mudou = true
    const antes = combate.antes === null ? null : { ...combate.antes, recargas: semAChave(combate.antes.recargas) }
    return { personagemId, antes, depois: { ...combate.depois, recargas: semAChave(combate.depois.recargas) } }
  })
  return mudou ? { ...reversao, mudou: { ...reversao.mudou, combates: novos } } : reversao
}

/**
 * Bug 3, a recarga que a vez levou a 0: a `linha` desfeita pôs recarga numa
 * técnica. As linhas "Vez" de pé depois dela que desceram ESSA recarga deixam
 * de guardá-la, senão o Desfazer delas devolveria recarga a uma técnica que
 * não foi usada (a proteção `daVez` de `numerosSemALinha` só pega a recarga
 * que a vez deixou acima de 0). Para na linha de pé seguinte que pôs a mesma
 * recarga de novo: dali em diante a recarga é a dela. Nada a mudar = o MESMO
 * registro.
 */
export function semARecargaNasVezes(registro: readonly LinhaDoRegistro[], linha: LinhaDoRegistro): readonly LinhaDoRegistro[] {
  const postas = partesDe(linha.reversao).flatMap(recargasPostas)
  if (postas.length === 0) return registro
  let lista: LinhaDoRegistro[] | null = null
  for (const { personagemId, cartaoId } of postas) {
    for (let indice = 0; indice < registro.length; indice += 1) {
      const candidata = (lista ?? registro)[indice]
      if (candidata === undefined || candidata.seq <= linha.seq || candidata.desfeita !== undefined) continue
      const { reversao } = candidata
      if (reversao.tipo !== 'vez') {
        if (partesDe(reversao).flatMap(recargasPostas).some((posta) => posta.personagemId === personagemId && posta.cartaoId === cartaoId)) break
        continue
      }
      const semEla = vezSemARecarga(reversao, personagemId, cartaoId)
      if (semEla === reversao) continue
      lista ??= [...registro]
      lista[indice] = { ...candidata, reversao: semEla }
    }
  }
  return lista ?? registro
}

/**
 * Bugs da batalha, rodada 2 (28/11/2026): o Desfazer do "X entrou na luta" tira a carta do dono de
 * companions, e a escolha dele ("quem vai") não fica esperando por quem já não está na ordem (o
 * `escolherCompanions` o recusaria). Ainda com outra carta na ordem, a escolha fica.
 */
function semAEscolhaDeQuemSaiu(turnos: TurnosDaCena, personagemId: string | null): TurnosDaCena {
  const escolhendo = turnos.escolhendoCompanions
  if (personagemId === null || escolhendo === undefined || !escolhendo.includes(personagemId) || turnos.cartas.some((carta) => carta.personagemId === personagemId)) return turnos
  const resto = escolhendo.filter((id) => id !== personagemId)
  const { escolhendoCompanions: _saiu, ...semEscolha } = turnos
  return resto.length === 0 ? semEscolha : { ...semEscolha, escolhendoCompanions: resto }
}

/**
 * Desfaz na ordem dos turnos o que a reversão guarda. Ficha, equipe e regras
 * não moram aqui (a store as volta por outro caminho): para elas, o MESMO
 * estado. A composta volta da última parte para a primeira.
 */
export function reverterTurnos(turnos: TurnosDaCena, reversao: Reversao): TurnosDaCena {
  switch (reversao.tipo) {
    case 'vez': {
      const { antes } = reversao
      let volta: TurnosDaCena = { ...turnos, vez: antes.vez, rodada: antes.rodada, gastos: antes.gastos }
      if (reversao.mudou !== undefined) volta = semAVez(volta, reversao.mudou)
      // Em ordem crescente de lugar: cada uma volta ao índice que tinha antes de a rodada virar.
      for (const { carta, indice } of [...antes.removidas].sort((a, b) => a.indice - b.indice)) volta = inserirCarta(volta, carta, indice)
      // F2b (revisão, Ignição): a carta que a virada mudou de lugar volta ao de antes (a que entrou depois fica no fim).
      if (antes.ordem !== undefined) volta = { ...volta, cartas: naOrdemDe(volta.cartas, antes.ordem) }
      // A vez de antes pode ter sido tirada depois: aí fica onde está.
      return volta.vez !== null && !volta.cartas.some((carta) => carta.id === volta.vez) ? { ...volta, vez: turnos.vez } : volta
    }
    case 'ordem':
      return { ...turnos, cartas: naOrdemDe(turnos.cartas, reversao.antes) }
    case 'cartaNova': {
      const tirada = removerCarta(turnos, reversao.cartaId)
      return tirada === null ? turnos : semAEscolhaDeQuemSaiu(tirada.turnos, tirada.removida.carta.personagemId)
    }
    case 'cartaRemovida':
      return inserirCarta(turnos, reversao.carta, reversao.indice)
    case 'gasto':
      // Outra vez (a vez passou e o gasto zerou): voltar a foto zeraria o gasto da vez de agora.
      if (reversao.vez !== undefined && (turnos.vez !== reversao.vez.cartaId || turnos.rodada !== reversao.vez.rodada)) return turnos
      return { ...turnos, gastos: comValor(turnos.gastos, reversao.cartaId, reversao.antes) }
    case 'acoesExtras':
      return { ...turnos, extras: comValor(turnos.extras, reversao.cartaId, reversao.antes) }
    case 'combate': {
      const { personagemId } = reversao
      const volta = combateSemALinha(turnos.combate?.[personagemId] ?? combateVazio(), reversao.antes ?? combateVazio(), reversao.depois, passivasLigadas(turnos.selos, personagemId))
      return { ...turnos, combate: { ...(turnos.combate ?? {}), [personagemId]: volta } }
    }
    case 'caiu':
      return semUmaQueda(turnos, reversao.tokenId)
    case 'carga': {
      const atual = turnos.combate?.[reversao.personagemId] ?? combateVazio()
      return { ...turnos, combate: { ...(turnos.combate ?? {}), [reversao.personagemId]: { ...atual, carga: reversao.antes } } }
    }
    case 'acaoDevolvida': {
      // Outra vez (a vez passou e o gasto zerou): gastar agora tiraria a ação de outra vez.
      if (turnos.vez !== reversao.cartaId || turnos.rodada !== reversao.rodada) return turnos
      const gasto = turnos.gastos[reversao.cartaId] ?? { simples: 0, movimento: 0, bonus: 0, blocos: 0 }
      return { ...turnos, gastos: { ...turnos.gastos, [reversao.cartaId]: { ...gasto, [reversao.acao]: gasto[reversao.acao] + 1 } } }
    }
    case 'marcaUsada': {
      const { selo } = reversao
      const selos = turnos.selos ?? []
      // Uma marca por alvo: com outra marca (ou esta) lá, nada volta.
      if (selos.some((guardado) => guardado.id === selo.id || (guardado.tokenId === selo.tokenId && guardado.marca === true))) return turnos
      return { ...turnos, selos: [...selos, selo] }
    }
    case 'lembreteDaMarca': {
      const lembretes = turnos.lembretesDaMarca ?? []
      const ficam = lembretes.filter((lembrete) => lembrete.id !== reversao.lembrete.id)
      return ficam.length === lembretes.length ? turnos : { ...turnos, lembretesDaMarca: ficam }
    }
    case 'contador':
      return { ...turnos, selos: selosComONivel(turnos.selos ?? [], reversao.selo, reversao.nome, reversao.danoPorNivel, -reversao.delta) }
    case 'lembreteDaMarcaRespondido': {
      const lembretes = turnos.lembretesDaMarca ?? []
      if (lembretes.some((lembrete) => lembrete.id === reversao.lembrete.id)) return turnos
      return { ...turnos, lembretesDaMarca: [...lembretes, reversao.lembrete] }
    }
    case 'golpe': {
      const golpes = (turnos.golpes ?? []).filter((golpe) => golpe.id !== reversao.golpeId)
      const contras = (turnos.contras ?? []).filter((contra) => contra.golpeId !== reversao.golpeId)
      if (golpes.length === (turnos.golpes?.length ?? 0) && contras.length === (turnos.contras?.length ?? 0)) return turnos
      return { ...turnos, golpes, contras }
    }
    case 'contra': {
      const { contra } = reversao
      const contras = turnos.contras ?? []
      // Já está lá (desfeito duas vezes por caminhos diferentes): nada.
      if (contras.some((guardado) => guardado.golpeId === contra.golpeId && guardado.tokenId === contra.tokenId)) return turnos
      return { ...turnos, contras: [...contras, contra] }
    }
    case 'composta':
      return [...reversao.partes].reverse().reduce(reverterTurnos, turnos)
    case 'forma':
      return { ...turnos, formas: comValor(turnos.formas ?? {}, reversao.personagemId, reversao.antes) }
    case 'selo':
      return { ...turnos, selos: comSelo(turnos.selos ?? [], reversao.seloId, reversao.antes, reversao.editado === true) }
    case 'zona': {
      // Kit magnético (E4): a zona volta como era (ou sai, se nasceu na linha); a lista vazia some dos turnos.
      const { antes, zonaId } = reversao
      const outras = (turnos.zonas ?? []).filter((zona) => zona.id !== zonaId)
      const zonas = antes === null ? outras : [...outras, antes]
      if (zonas.length > 0) return { ...turnos, zonas }
      const { zonas: _fora, ...semZonas } = turnos
      return semZonas
    }
    case 'reacaoComTecnica':
      return semAReacaoComTecnica(turnos, reversao)
    case 'invocadoBateu': {
      const invocados = turnos.invocados ?? []
      if (!invocados.some((invocado) => invocado.tokenId === reversao.tokenId && invocado.jaBateu === true)) return turnos
      return { ...turnos, invocados: invocados.map((invocado) => (invocado.tokenId === reversao.tokenId ? { ...invocado, jaBateu: false } : invocado)) }
    }
    case 'evolucao': {
      const atual = turnos.combate?.[reversao.personagemId]
      const depois = atual === undefined ? undefined : semEvoluida(atual, reversao.cartaoId)
      return atual === undefined || depois === undefined || depois === atual ? turnos : { ...turnos, combate: { ...(turnos.combate ?? {}), [reversao.personagemId]: depois } }
    }
    // A ficha, a equipe e as regras voltam pela mesa; as da invocação mexem no mapa, no personagem temporário e na ficha do dono (a store).
    case 'equipe':
    case 'ficha':
    case 'regras':
    // Fase C: o prazo mora na ficha do mapa e volta pela mesa (a store).
    case 'prazo':
    case 'invocacaoPedida':
    case 'invocacaoColocada':
    case 'invocacaoCancelada':
    case 'invocadoSaiu':
    // C6: a pendência da forma olha o registro (a linha do pedido desfeita) e o cartão volta pela mesa (a store).
    case 'formaPedida':
    case 'formaDecidida':
    case 'cartaoDaForma':
    // A munição mora na mochila da ficha e volta pela mesa (a store).
    case 'municao':
    // E6a: o pente e a recarga moram na mochila (a store as volta pela mesa).
    case 'pente':
    case 'mochila':
    // E6c: as condições moram na ficha e o empurrão no mapa; voltam pela mesa (a store).
    case 'condicoes':
    case 'empurrao':
    // A linha que nasceu junto volta pelo Desfazer dela (a store).
    case 'linhaJunto':
      return turnos
  }
}

/** A linha existe e foi desfeita (a que saiu do teto do registro conta como NÃO desfeita). */
export function linhaDesfeita(registro: readonly LinhaDoRegistro[], linhaId: string): boolean {
  return registro.find((linha) => linha.id === linhaId)?.desfeita !== undefined
}

/** As partes de uma reversão, abrindo as compostas. */
function partesDe(reversao: Reversao): Reversao[] {
  return reversao.tipo === 'composta' ? reversao.partes.flatMap(partesDe) : [reversao]
}

/**
 * Invocação: o personagem foi o temporário de um invocado desta batalha (uma
 * linha o pôs no mapa). O Desfazer de outra linha que mexeu na ficha dele,
 * depois que ele saiu, volta "em parte" em vez de falhar inteiro.
 */
export function ehPersonagemDeInvocado(registro: readonly LinhaDoRegistro[], personagemId: string): boolean {
  return registro.some((linha) => partesDe(linha.reversao).some((parte) => parte.tipo === 'invocacaoColocada' && parte.invocado.personagemId === personagemId))
}

/**
 * Invocação: o invocado do token saiu do mapa por uma linha ainda de pé (HP
 * 0, o Ultra que entrou). O Desfazer da colocação não devolve a pendência
 * dele: passaria do máximo e ele voltaria com o HP cheio. Saiu sem linha
 * (Ctrl+Z do mapa logo depois de pôr) = `false`.
 */
export function invocadoSaiuPorLinha(registro: readonly LinhaDoRegistro[], tokenId: string): boolean {
  return registro.some((linha) => linha.desfeita === undefined && partesDe(linha.reversao).some((parte) => parte.tipo === 'invocadoSaiu' && parte.invocado.tokenId === tokenId))
}

/**
 * C10: o maior Escudo que a ficha teve nesta batalha, lido do registro (toda
 * mudança da ficha na batalha vai numa linha com o "de" e o "para"). É o
 * cheio da barra do Escudo, que não tem máximo na ficha. Nenhuma linha mexeu
 * no Escudo = 0 (quem chama usa o atual). Conserto das fichas F1 (bug 12): a
 * linha desfeita não conta (o Escudo 500 posto por engano e desfeito deixava
 * a barra quase vazia até o fim da luta).
 */
export function escudoMaisAlto(registro: readonly Pick<LinhaDoRegistro, 'reversao' | 'desfeita'>[], personagemId: string, escudoId: string): number {
  let maior = 0
  for (const linha of registro) {
    if (linha.desfeita !== undefined) continue
    for (const parte of partesDe(linha.reversao)) {
      if (parte.tipo !== 'ficha' || parte.personagemId !== personagemId) continue
      for (const mudanca of parte.partes) if (mudanca.parte === 'recurso' && mudanca.chave === escudoId) maior = Math.max(maior, mudanca.de, mudanca.para)
    }
  }
  return maior
}

/**
 * Os números que mudaram de `antes` para `depois`: o atual de cada recurso,
 * o máximo BASE (gravar o máximo de uma ficha de antes não conta) e as
 * transformações ligadas ou desligadas. Na ordem recurso, máximo, cartão.
 */
export function partesDoAjuste(antes: Personagem, depois: Personagem, sistema: SistemaDeRpg | null): ParteDaFicha[] {
  const partes: ParteDaFicha[] = []
  const recursos = sistema === null ? [...new Set([...Object.keys(antes.recursos), ...Object.keys(depois.recursos)])] : sistema.recursos.map((recurso) => recurso.id)
  for (const chave of recursos) {
    const de = numeroDaFicha(antes.recursos, chave)
    const para = numeroDaFicha(depois.recursos, chave)
    if (de !== para) partes.push({ parte: 'recurso', chave, de, para })
  }
  for (const chave of recursos) {
    if (sistema !== null && !temMaximo(sistema, chave)) continue
    const de = maximoBase(antes, chave)
    const para = maximoBase(depois, chave)
    if (de !== para) partes.push({ parte: 'maximo', chave, de, para })
  }
  for (const chave of new Set([...antes.cartoesAtivos, ...depois.cartoesAtivos])) {
    const de = antes.cartoesAtivos.includes(chave) ? 1 : 0
    const para = depois.cartoesAtivos.includes(chave) ? 1 : 0
    if (de !== para) partes.push({ parte: 'cartao', chave, de, para })
  }
  // Conserto das fichas F1: o modificador do atributo (o cansaço do Overload) volta no Desfazer da linha.
  if (antes.modificadoresDosAtributos !== depois.modificadoresDosAtributos) {
    const atributos = sistema === null ? [...new Set([...Object.keys(antes.modificadoresDosAtributos), ...Object.keys(depois.modificadoresDosAtributos)])] : sistema.atributos.map((atributo) => atributo.id)
    for (const chave of atributos) {
      const de = numeroDaFicha(antes.modificadoresDosAtributos, chave)
      const para = numeroDaFicha(depois.modificadoresDosAtributos, chave)
      if (de !== para) partes.push({ parte: 'modAtributo', chave, de, para })
    }
  }
  return partes
}

/** "Lia: HP 450 → 380, ativou Forma Híbrida". */
export function textoDaFicha(personagem: Personagem, partes: readonly ParteDaFicha[], sistema: SistemaDeRpg | null): string {
  const rotulo = (parte: ParteDaFicha): string => (sistema === null ? parte.chave : rotuloDaParte(sistema, personagem, parte.parte, parte.chave))
  const pedacos = partes.map((parte) => {
    if (parte.parte === 'cartao') return `${parte.para === 1 ? 'ativou' : 'desativou'} ${rotulo(parte)}`
    const nome = parte.parte === 'maximo' ? `${rotulo(parte)} máx.` : parte.parte === 'modAtributo' ? `${rotulo(parte)} (modificador)` : rotulo(parte)
    return `${nome} ${parte.de} → ${parte.para}`
  })
  return textoDaLinha(`${personagem.nome}: ${pedacos.join(', ')}`)
}

function mesmoAutor(a: AutorDaAcao, b: AutorDaAcao): boolean {
  return a.tipo === 'mestre' ? b.tipo === 'mestre' : b.tipo === 'jogador' && a.playerId === b.playerId
}

/** Um ajuste rápido aceito, como a store o passa ao registro. */
export interface AjusteNoRegistro {
  antes: Personagem
  depois: Personagem
  autor: AutorDaAcao
  sistema: SistemaDeRpg | null
  quando: number
  rodada: number
  /** As fichas da ordem ligadas ao personagem: o recorte do jogador olha por elas. */
  tokenIds: readonly string[]
}

/**
 * O ajuste vira linha "ficha". Dentro de `JANELA_DO_REGISTRO_MS` da última
 * linha do MESMO autor e personagem (não desfeita), funde com ela — dez
 * cliques no "−" são uma linha, como o histórico da ficha; ida e volta tira a
 * linha. Nada mudou = a MESMA lista.
 */
export function registrarAjuste(registro: readonly LinhaDoRegistro[], ajuste: AjusteNoRegistro): readonly LinhaDoRegistro[] {
  const novas = partesDoAjuste(ajuste.antes, ajuste.depois, ajuste.sistema)
  if (novas.length === 0) return registro
  const personagemId = ajuste.depois.id
  let indice = -1
  for (let i = registro.length - 1; i >= 0; i -= 1) {
    const linha = registro[i]
    if (linha !== undefined && linha.reversao.tipo === 'ficha' && linha.reversao.personagemId === personagemId) {
      indice = i
      break
    }
  }
  const anterior = registro[indice]
  const passou = anterior === undefined ? Infinity : ajuste.quando - anterior.quando
  if (anterior !== undefined && anterior.reversao.tipo === 'ficha' && anterior.desfeita === undefined && mesmoAutor(anterior.autor, ajuste.autor) && passou >= 0 && passou < JANELA_DO_REGISTRO_MS) {
    const juntas = juntarPartes(anterior.reversao.partes, novas)
    const lista = [...registro]
    if (juntas.length === 0) {
      lista.splice(indice, 1)
      return lista
    }
    lista[indice] = { ...anterior, quando: ajuste.quando, texto: textoDaFicha(ajuste.depois, juntas, ajuste.sistema), reversao: { tipo: 'ficha', personagemId, partes: juntas } }
    return lista
  }
  return comLinha(registro, {
    id: novoIdDeLinha(),
    seq: proximoSeq(registro),
    quando: ajuste.quando,
    rodada: ajuste.rodada,
    autor: ajuste.autor,
    tipo: 'ficha',
    texto: textoDaFicha(ajuste.depois, novas, ajuste.sistema),
    envolve: { tokenIds: [...ajuste.tokenIds], personagemIds: [personagemId] },
    reversao: { tipo: 'ficha', personagemId, partes: novas },
  })
}

/** As partes da linha velha com as novas por cima: o `de` fica o de quando começou, o `para` é o último. Ida e volta sai. */
function juntarPartes(velhas: readonly ParteDaFicha[], novas: readonly ParteDaFicha[]): ParteDaFicha[] {
  const juntas = velhas.map((parte) => ({ ...parte }))
  for (const nova of novas) {
    const igual = juntas.find((parte) => parte.parte === nova.parte && parte.chave === nova.chave)
    if (igual === undefined) juntas.push({ ...nova })
    else igual.para = nova.para
  }
  return juntas.filter((parte) => parte.de !== parte.para)
}

/**
 * Os ajustes que desfazem as partes sobre o personagem de AGORA, da última
 * para a primeira: número = o valor de agora menos o que a linha mudou
 * (delta, para não apagar o que mudou depois); cartão = como estava.
 */
export function ajustesParaDesfazer(partes: readonly ParteDaFicha[], atual: Personagem): Ajuste[] {
  return [...partes].reverse().map((parte): Ajuste => {
    if (parte.parte === 'cartao') return { parte: 'cartao', chave: parte.chave, valor: parte.de }
    return { parte: parte.parte, chave: parte.chave, valor: valorDaParte(atual, parte.parte, parte.chave) - (parte.para - parte.de) }
  })
}

/**
 * Desfaz a linha de ficha sobre `atual`, pelas regras do ajuste (limite entre
 * 0 e o máximo) e com linha nova no histórico da ficha em nome de `quem` (o
 * histórico só cresce). `emParte` = algum número bateu no limite e não voltou
 * todo o caminho.
 */
export function desfazerFicha(
  atual: Personagem,
  sistema: SistemaDeRpg,
  partes: readonly ParteDaFicha[],
  quem: string,
  quando: number,
): { personagem: Personagem; emParte: boolean } {
  const ajustes = ajustesParaDesfazer(partes, atual)
  const personagem = aplicarAjustes(atual, sistema, ajustes, quem, quando)
  const emParte = ajustes.some((ajuste) => valorDaParte(personagem, ajuste.parte, ajuste.chave) !== ajuste.valor)
  return { personagem, emParte }
}
