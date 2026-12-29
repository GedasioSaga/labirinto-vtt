import type { Personagem } from '../personagem'
import type { AcaoDaMira, AlcanceDaMira } from './golpe'
import type { MapaDoAlcance } from './alcance/quemEntra'
import type { FichaForaDoMapa } from './cartaDeVolta'
import type {
  EfeitoDaBatalha,
  PedidoDeAcao,
  PedidoDeAjusteNaBatalha,
  PedidoDoContador,
  PedidoDeEvolucao,
  PedidoDeInvocacao,
  PedidoDeMarca,
  RespostaDaQueda,
  PedidoDePassiva,
  PedidoDeReacao,
} from './combate'
import type { JudgeNaCena } from './judge'
import type { LinhaDoRegistro } from './registro'
import type { RegrasDaBatalha } from './regrasDoCampo'
import type { CancelamentoDaAjuda, RespostaDaAjuda } from './requisitos/modelo'
import type { AutorDaAcao, TurnosDaCena } from './turnos'

/**
 * PONTE DA BATALHA: o contrato entre a store do mestre
 * (`stores/batalhaStore.ts`, `ponteDaBatalha`) e a sessão do host
 * (`net/hostSession.ts`, `HostSessionOptions.ponteDaBatalha`). O host roda no
 * mesmo processo do mestre: lê o estado da cena e repassa os pedidos do
 * JOGADOR já validados. As ações do mestre não passam por aqui — são chamada
 * direta na store.
 *
 * Mora em `lib/` e não na store para o host depender só do contrato, e a
 * store e o host serem escritos (e testados) cada um do seu lado.
 */

/**
 * A parte de uma cena em batalha que o host lê para o recorte do jogador
 * (`vistaParaJogador`) e para validar os pedidos. A `BatalhaDaCena` da store
 * traz isto e mais (caminhos, trilhas, revisões).
 */
export interface BatalhaEmTurnos {
  turnos: TurnosDaCena
  /** Da mais velha à mais nova, no máximo `REGISTRO_MAX`. */
  registro: readonly LinhaDoRegistro[]
  /** A cópia das regras do campo desta batalha; `null` = nenhuma. */
  regras: RegrasDaBatalha | null
  /**
   * F2: as animações (corte do golpe, d20 da reação, número do dano), as
   * últimas `EFEITOS_GUARDADOS`, `seq` crescente por cena. Fora de `turnos`:
   * efeito não se desfaz. Ausente = nenhum.
   */
  efeitos?: readonly EfeitoDaBatalha[]
  /**
   * F3 (fatia J): onde o Judge está no mapa. Fora de `turnos`: mover o Judge
   * não vai ao registro nem se desfaz. Ausente = ainda não posto (o App põe
   * logo que a batalha liga).
   */
  judge?: JudgeNaCena
  /** Por token: a ficha que lutava e saiu do mapa. De volta a ele, volta à ordem. Ausente = ninguém saiu. */
  foraDoMapa?: Readonly<Record<string, FichaForaDoMapa>>
}

/** O "Passar a vez" só vale se a vez ainda é esta carta nesta rodada: clique duplo e reenvio não passam duas vezes. */
export interface VezEsperada {
  cartaId: string
  rodada: number
}

/**
 * Fase C do alcance (ALCANCE.md §5): o que o host sabe da tela do JOGADOR que pede. A conta das
 * casas acesas usa só as paredes que ele vê (o recorte que saiu para ele): a recusa não conta que
 * existe parede secreta. `null` = sem tela da cena: sem parede, só a distância.
 */
export interface TelaDoPedido {
  mapaDoAlcance(tokenId: string): MapaDoAlcance | null
  /** Os ids das fichas que a tela dele mostra. Ausente = não se sabe: valem todas. */
  fichas?: ReadonlySet<string>
}

/** Por que a batalha não deixa atirar do canhão agora. */
export type RecusaNaVez = 'naoESuaVez' | 'foraDaBatalha' | 'semAcao' | 'semAgir'
/** O tiro de canhão na batalha: a recusa, ou a linha do registro com a ação gasta (`null` = nada gasto: fora de batalha, ou só a pergunta). */
export type TiroNaVez = { readonly recusa: RecusaNaVez } | { readonly linha: string | null }

export interface PonteDaBatalha {
  /** A cena em batalha, ou `null` (fora de batalha, ou cena desconhecida). */
  cena(sceneKey: string): BatalhaEmTurnos | null
  /**
   * 0.6.39: tokenId → o nome de AGORA de cada ficha do mapa da cena (a carta guarda o da inclusão), para o host saber se
   * a tela de um jogador a mostra disfarçada. A sala o preenche (`net/ponte/aberturaDaSalaNaPonte.ts`). Ausente = vale o da carta.
   */
  nomesNoMapa?(sceneKey: string): ReadonlyMap<string, string>
  /**
   * 0.6.39: tokenId → o nome com que os jogadores leem a ficha DE PERTO ("Nome para os jogadores"). É ele que diz se o
   * mestre a disfarçou: sem outro nome, o vulto na tela é só distância. A sala o preenche. Ausente = não se sabe, vale a tela.
   */
  nomesDePerto?(sceneKey: string): ReadonlyMap<string, string>
  /** Passa a vez se ela ainda é `esperado`; devolve se passou. Idempotente. */
  passarVez(sceneKey: string, autor: AutorDaAcao, esperado: VezEsperada): boolean
  /** Desfaz a linha se `autor` pode (`podeDesfazer`); devolve se desfez. */
  desfazer(sceneKey: string, linhaId: string, autor: AutorDaAcao): boolean
  /**
   * Um ajuste rápido da ficha foi aceito (`antes` → `depois`): vira linha no
   * registro de toda cena em batalha com o personagem na ordem. Nada mudou ou
   * personagem fora de batalha: nada. O Desfazer não passa por aqui.
   */
  registrarAjuste(personagemId: string, antes: Personagem, depois: Personagem, autor: AutorDaAcao): void
  /**
   * F2: Atacar, Habilidade, Concentrar ou o contra-ataque gasto em Mover. A
   * store confere a regra (`podeAgir`); o host já conferiu posse e vez. `vez`
   * null só com `contraDe` (o contra-ataque, Q6, é fora da vez). Devolve se agiu.
   */
  agir(sceneKey: string, autor: AutorDaAcao, vez: VezEsperada | null, pedido: PedidoDeAcao, tela?: TelaDoPedido): boolean
  /**
   * Conserto das fichas F1 (bug 1): por que o `agir` recusaria este pedido
   * agora (texto curto da regra), ou `null`. Só lê. Ausente = o host diz a
   * recusa genérica. `invocado`: o do `agirComInvocado`, com o token dele.
   */
  motivoDoAgir?(sceneKey: string, autor: AutorDaAcao, vez: VezEsperada | null, pedido: PedidoDeAcao, tela?: TelaDoPedido, invocado?: string): string | null
  /**
   * Fase D do alcance: a forma, a cor e a ajuda da mira que `tokenId` tem aberta agora (a carta da
   * vez, ou a do contra-ataque guardado), pelo cartão da ficha. Só lê. `null` = nada acende. Ausente
   * = a mira não viaja (só quem mira vê as casas).
   */
  alcanceDaMira?(sceneKey: string, autor: AutorDaAcao, tokenId: string, acao: AcaoDaMira): AlcanceDaMira | null
  /** F2: rolar (o d20 é do host), rerolar, escolher a saída ou Não reagir. Devolve se valeu. */
  reagir(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeReacao): boolean
  /** F2: dano livre numa ficha (o jogador, só na dele; o host confere). */
  darDano(sceneKey: string, autor: AutorDaAcao, tokenId: string, valor: number): boolean
  /** F2: as armas da aba Armas levadas para a batalha, dentro do limite; troca quando quiser (Q8). */
  escolherArmas(sceneKey: string, autor: AutorDaAcao, personagemId: string, armas: readonly string[]): boolean
  /** Zera a concentração guardada (carga → 0), a qualquer hora; na mesma vez do Concentrar, devolve a ação que ele gastou (C2). Sem carga: `false`. */
  zerarCarga(sceneKey: string, autor: AutorDaAcao, personagemId: string): boolean
  /**
   * Itens refeitos, E6a: Recarregar / Trocar bala na vez `vez` (a arma da carta dela, com a bala escolhida da
   * mochila). O host já conferiu a posse e a vez; a store confere a arma, a bala, o pente e a ação. `null` =
   * recarregou; texto = o motivo da recusa. Opcional: a ponte sem recarga (dublê de teste antigo) recusa.
   */
  recarregar?(sceneKey: string, autor: AutorDaAcao, vez: VezEsperada, armaId: string, balaId: string): string | null
  /**
   * Tipos de habilidade F3: Ativar/Desligar a passiva, Aplicar o "a cada
   * turno" ou "Agora não", fora da vez. A store confere a regra
   * (`motivoDaPassiva`); o host já conferiu que a ficha é dele. Opcional: a
   * ponte sem passivas (dublê de teste antigo) recusa o pedido.
   */
  passiva?(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDePassiva): boolean
  /**
   * Tipos de habilidade F4: Evoluir a técnica nesta batalha (ação livre). A
   * store confere a regra (`motivoDoEvoluir`: na vez do personagem, a técnica
   * evolui, ainda não evoluiu, SP que dá); o host já conferiu que a ficha é
   * dele. Opcional, como `passiva`: a ponte sem evolução recusa.
   */
  evoluir?(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeEvolucao): boolean
  /**
   * F2 (revisão da fatia F): por que o `evoluir` recusaria este pedido agora
   * (a regra de `motivoDoEvoluir`, também a Melodia ligada que a CAÇA pede), ou
   * `null`. Só lê. Ausente = o host diz a recusa genérica.
   */
  motivoDoEvoluir?(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeEvolucao): string | null
  /**
   * Invocação (docs/planos/batalha-invocacao-plano.md): pedir a técnica de
   * Tipo Invocação na vez do dono; nasce a pendência que o MESTRE põe no
   * mapa. A store confere a regra (`motivoDaInvocacao`); o host já conferiu
   * que a ficha é dele e a vez. Opcional: a ponte sem invocação recusa.
   */
  invocar?(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeInvocacao): boolean
  /**
   * L2 (laboratório §3.2, "Vez"): o golpe de um invocado na vez do bando, pedido pelo jogador dono quando a peça diz
   * "o dono comanda". O host já conferiu a vez e que o dono é dele (como o companion); a store confere a regra e a peça.
   * Opcional: a ponte sem invocação recusa.
   */
  agirComInvocado?(sceneKey: string, autor: AutorDaAcao, vez: VezEsperada, tokenId: string, pedido: PedidoDeAcao, tela?: TelaDoPedido): boolean
  /** R1 (lote de 01/11): responder ao lembrete da marca. Opcional, como `passiva`. */
  marcar?(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeMarca): boolean
  /** R4 (lote de 01/11): o "Ajustar..." (ficha e modificador de atributo até o fim da batalha). Opcional. */
  ajustar?(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDeAjusteNaBatalha): boolean
  /** R5 (lote de 01/11): ganhar (ou, o mestre, zerar) o contador. Opcional. */
  contador?(sceneKey: string, autor: AutorDaAcao, pedido: PedidoDoContador): boolean
  /** REQUISITOS E: responder ou cancelar o pedido de ajuda (quem pode, o host já conferiu). */
  ajuda?(sceneKey: string, autor: AutorDaAcao, pedido: RespostaDaAjuda | CancelamentoDaAjuda): boolean
  /** A peça "De pé": responder "Você caiu. Ativar X?" (de quem é a ficha, o host já conferiu). `false` = não vale mais. */
  responderQueda?(sceneKey: string, autor: AutorDaAcao, pedido: RespostaDaQueda): boolean
  /** O tiro de canhão de `tokenId`: a vez e a ação dela. `gastar` falso = só diz se pode. Ausente = a batalha não segura o canhão. */
  tiroDeCanhao?(sceneKey: string, tokenId: string, gastar: boolean): TiroNaVez
  /** COMPANION: o dono diz quem vai (o host já conferiu que o dono é do jogador). `null` = feito; texto = o motivo da recusa. */
  escolherCompanions?(sceneKey: string, autor: AutorDaAcao, donoPersonagemId: string, escolhidos: readonly string[]): string | null
}
