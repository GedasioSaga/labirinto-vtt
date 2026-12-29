import type { CartaoDaFicha, Modificador, ParteDoAjuste, Personagem } from '../../personagem'
import type { CartaGuardada } from '../cartaDeVolta'
import type { AcoesExtras, AutorDaAcao, CartaDaOrdem, GastoDaVez, QuedaNaBatalha, TurnosDaCena } from '../turnos'
import type { RegrasDaBatalha } from '../regrasDoCampo'
import type { AlvoDoGolpe, CombateDoPersonagem, ContraAtaque, FormaNaBatalha, FormaPendente, GolpeDaBatalha, InvocacaoPendente, InvocadoNaBatalha, LembreteDaMarca, SeloDaBatalha, ZonaDaBatalha } from '../combate'
import type { CondicoesDaFicha } from '../../turnoForaDaBatalha'
import type { CarriedItem, Token } from '../../../types/map'
import type { BalaNoPente, CondicaoNaFicha } from '../../itens/modelo'
import type { EmpurraoNaMesa } from '../mesa'

/**
 * Os tipos do registro da batalha (corte de `registro.ts`, Fase 3): o tipo da linha, a parte da ficha,
 * a reversão de cada coisa que muda, o que a vez mudou e a linha (a do mestre e a do jogador).
 * Importe de `registro.ts`, como sempre.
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
  /** Carta que saiu: desfazer = pôr de volta no mesmo lugar, com o que era dela (as ações extras, o d20). Sem `dados` = linha de antes, ou nada a devolver. */
  | ({ tipo: 'cartaRemovida' } & CartaGuardada)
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
  /**
   * A linha mexeu na queda da peça "De pé": Desfazer = a entrada de `TurnosDaCena.quedas` volta a `antes` (ausente = a linha não
   * a mudou). `segue`: a linha veio de uma queda já aberta (a resposta, a cobrança do turno, o fim), então desfazer a que a
   * abriu desfaz esta antes (`linhasQueSeguemAQueda`, stores/batalha/desfazer.ts).
   */
  | { tipo: 'queda'; personagemId: string; antes?: QuedaNaBatalha | null; segue?: true }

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

/**
 * O que escreveu a linha, quando não foi um gesto de `autor`. Só o Desfazer lê (`regras/batalha/desfazerAUltima.ts`).
 * - `sozinha`: a aura, a zona sem teste e o par do agarrão, que se acertam a cada gravação da cena. Desfazer a linha não
 *   adianta (a gravação seguinte a escreve de novo): ela volta quando volta o que a causou.
 * - `jogador`: o mestre assina, mas foi a jogada de um jogador que a causou (o tiro de canhão, a armadilha em que ele pisou).
 */
export type CausaDaLinha = 'sozinha' | 'jogador'

export interface LinhaDoRegistro {
  id: string
  /** Sobe de 1 em 1 na batalha: a ordem das linhas, mesmo com o relógio igual. */
  seq: number
  /** `Date.now()` do host. */
  quando: number
  rodada: number
  autor: AutorDaAcao
  /** Ausente = um gesto de `autor` (e toda linha de batalha guardada de antes). Não sai a jogador: o recorte escolhe os campos. */
  causa?: CausaDaLinha
  /** B36: a linha que nenhum jogador recebe (a condição do catálogo que o mestre mudou nos selos em campo). Ausente = o recorte decide. */
  soDoMestre?: true
  tipo: TipoDaLinha
  /** Montado com nomes, no máximo `REGISTRO_TEXTO_MAX`. O do mestre pode ter número de NPC: nunca sai a jogador sem passar pelo recorte. */
  texto: string
  /** B34: a mesma linha para quem não lê as fichas de `segredoDe` (`registroParaJogador`). Ausente = o `texto` serve a todos. */
  publico?: { texto: string; segredoDe: readonly string[] }
  /**
   * O CHOQUE COM A FICHA FORA DA VISTA (29/12/2026): a mesma linha (e o `publico` dela) sem os choques, para quem não tem na tela uma das
   * `tokenIds` (o invocado que o choque tirou do mapa: para quem não é o dono nem aliado dele). Vai pronta, com o teto dela: cortar o trecho
   * da linha já no teto mostraria que faltou algo. Ausente = ninguém bateu em ninguém.
   */
  semVista?: { tokenIds: readonly string[]; texto: string; publico?: string }
  /** Quem a linha toca, para o recorte do jogador. Vazio = a linha não fala de ninguém (regras). */
  envolve: { tokenIds: readonly string[]; personagemIds: readonly string[] }
  reversao: Reversao
  /** Desfeita: o nome de quem desfez ("Mestre" ou o do jogador) e quando. */
  desfeita?: { por: string; quando: number }
}

/** Os textos de uma linha: o inteiro e, quando diferem, o de quem não lê todas as fichas e o de quem não vê todas. */
export type TextosDaLinha = Pick<LinhaDoRegistro, 'texto' | 'publico' | 'semVista'>

/** O HP (ou o Escudo) de uma ficha antes e depois da linha, com o nome que quem olha dá a ela (`regras/batalha/vidasNoRegistro.ts`). */
export interface VidaNaLinha {
  nome: string
  /** "HP" ou "Escudo", como o sistema o chama. */
  rotulo: string
  de: number
  para: number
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
  /** O HP e o Escudo antes e depois, só da ficha dele e de aliado que não é NPC. Ausente = nada a mostrar (ou o host de antes). */
  vidas?: VidaNaLinha[]
}
