/**
 * Os tipos do lado do host da batalha (Fase 3: saíram do `batalhaNoHost.ts`, que reexporta):
 * a conexão e o lugar dela, as fichas da mesa, as dependências do `criarBatalhaNoHost`, a
 * resposta a um pedido e o contrato `BatalhaNoHost`.
 */

import type { Personagem } from '../../lib/personagem'
import type { CondicaoPropria } from '../../types/map'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import type { Equipe } from '../../lib/batalha/equipes'
import type { PonteDaBatalha, TelaDoPedido } from '../../lib/batalha/ponte'
import type {
  BatalhaAgirMessage,
  BatalhaAjustarMessage,
  BatalhaAjudaMessage,
  BatalhaQuedaMessage,
  BatalhaContadorMessage,
  BatalhaCompanionsMessage,
  BatalhaMarcarMessage,
  BatalhaArmasMessage,
  BatalhaDanoMessage,
  BatalhaDesfazerMessage,
  BatalhaEvoluirMessage,
  BatalhaHostMessage,
  BatalhaInvocarMessage,
  BatalhaMiraMessage,
  MiraNaMesaNoFio,
  MiraNaTelaDoMestre,
  BatalhaPassarMessage,
  BatalhaPassivaMessage,
  BatalhaReagirMessage,
  BatalhaRecarregarMessage,
  BatalhaZerarCargaMessage,
} from '../protocoloDaBatalha'

export interface SaidaDaBatalha {
  clientId: string
  msg: BatalhaHostMessage
}

/** O que o host sabe da conexão de um jogador que está numa cena em batalha. */
export interface LugarNaBatalha {
  /** `tableSceneKey` da cena dele: a chave da batalha na store do mestre. */
  sceneKey: string
  /** As fichas dele (`ownership[playerId]`). */
  meusTokens: ReadonlySet<string>
  /** Id e nome das fichas que a tela da conexão tem agora (o último recorte da cena dele). Fora daqui, a carta não sai. */
  fichasNaTela: readonly { id: string; name: string }[]
  /** Os personagens ligados às fichas que são dele de verdade (sem as emprestadas). */
  meusPersonagens: ReadonlySet<string>
  /** F2: tokenId → personagemId das mesmas fichas de `meusPersonagens` (o dano livre só vale numa delas). */
  personagemDaFicha: ReadonlyMap<string, string>
  /**
   * Fase C do alcance: a tela que saiu para ele (as paredes que ELE vê), para a conta das casas
   * acesas do pedido dele. Ausente = sem parede, só a distância.
   */
  tela?: TelaDoPedido
}

export interface ConexaoNaBatalha {
  clientId: string
  playerId: string
  /** O nome dele na mesa, como o registro mostra quem fez ou desfez. */
  nome: string
  /** `null` = fora de batalha: sem cena, cena fora de batalha, ou a tela dele ainda não é a da cena. */
  lugar: LugarNaBatalha | null
}

/** As fichas de personagem da mesa (a forma do `RpgDoMundo`). Ausente = mapa solto: cartas sem perfil nem vida. */
export interface FichasDaMesa {
  sistema: SistemaDeRpg | null
  personagens: readonly Personagem[]
  equipes?: readonly Equipe[]
  /** LC-2 (i) do laboratório: as condições que o mestre criou (`RpgDoMundo.condicoesCriadas`). Ausente = nenhuma. */
  condicoesCriadas?: readonly CondicaoPropria[]
}

export interface DepsDaBatalhaNoHost {
  /** A store do mestre. Ausente = o integrador não ligou a batalha à rede: nada sai, e todo pedido é recusado. */
  ponte: PonteDaBatalha | undefined
  agora: () => number
  /** O personagem como vai ao jogador (sem a conta dona: `semDono` da sessão). */
  paraOFio: (personagem: Personagem) => Personagem
}

/** A resposta a um pedido (vazia quando passou do teto: morre calado) e se a batalha mudou — aí quem chama manda o recorte novo a todos. */
export interface RespostaDaBatalha {
  saidas: SaidaDaBatalha[]
  mudou: boolean
}

export interface BatalhaNoHost {
  /** A cada broadcast, com todas as conexões de jogador: cada uma recebe só o que mudou para ela. */
  sync(conexoes: readonly ConexaoNaBatalha[], mesa: FichasDaMesa | undefined): SaidaDaBatalha[]
  /** Conexão nova (entrada, volta, "É ela"): começa sem nada, e o recorte de agora sai já. */
  entrou(conexao: ConexaoNaBatalha, mesa: FichasDaMesa | undefined): SaidaDaBatalha[]
  /**
   * A conexão caiu ou foi expulsa: o que ela tinha não vale para a próxima. Fase D do alcance: a
   * mira dela sai, e o `off` vai a quem a recebeu (sai junto com a queda).
   */
  caiu(clientId: string): SaidaDaBatalha[]
  /**
   * A conexão segue aberta, mas a tela dela não tem mais o que o host conta como entregue (conserto de
   * 18/11/2026). `vazia`: ela apagou a faixa sozinha (o `scene.changed`, que no atalho deixa o jogador na
   * MESMA cena: o recorte igual não saía de novo e ele ficava fora da batalha). `incerta`: um envio da
   * batalha falhou e não se sabe o que ficou lá. O próximo `sync` manda os aliados e o recorte de novo;
   * na incerta, até o `null` do fim da batalha.
   */
  perdeuAFaixa(clientId: string, como: 'vazia' | 'incerta'): void
  /** Expulso: o teto de pedidos dele também sai. */
  esquecer(playerId: string): void
  /** "Passar a vez": só a carta da vez, nesta rodada, de ficha dele. */
  passar(conexao: ConexaoNaBatalha, msg: BatalhaPassarMessage): RespostaDaBatalha
  /** Desfazer: só a linha dele, de tipo que o jogador desfaz, e só na vez dele (`podeDesfazer`). */
  desfazer(conexao: ConexaoNaBatalha, msg: BatalhaDesfazerMessage): RespostaDaBatalha
  /**
   * F2: agir. Na vez: a carta da vez nesta rodada, token dele e personagem
   * dele. Fora da vez (`vez` null): só um contra-ataque guardado de ficha dele
   * (Q6). Alvos só entre as fichas que a tela dele tem.
   * F3: `transformar` e `destransformar` só na vez (a forma é do personagem da
   * carta da vez; a store confere o cartão). Selo à mão é só do mestre (direto
   * na store): pelo fio, só o sugerido que vai no golpe. Tipos de habilidade
   * F2: os mods desse selo a store filtra pelo sistema (`seloPedidoValido`);
   * natureza e cartaoId ela tira da técnica, nunca do pedido.
   */
  agir(conexao: ConexaoNaBatalha, msg: BatalhaAgirMessage): RespostaDaBatalha
  /** F2: reagir. Com golpe: o golpe está pendente e a ficha é alvo dele ainda sem resolver. Livre: token dele. */
  reagir(conexao: ConexaoNaBatalha, msg: BatalhaReagirMessage): RespostaDaBatalha
  /** F2: dano livre só numa ficha dele com personagem. */
  dano(conexao: ConexaoNaBatalha, msg: BatalhaDanoMessage): RespostaDaBatalha
  /**
   * DANO PELA FICHA (Nº 4 do levantamento): o "-50" da vida que o jogador deu no ajuste rápido da ficha, com o
   * personagem na batalha da cena dele, vai pelo dano livre (Escudo, redução, registro, Desfazer, queda). Mesma
   * posse do `dano`: ficha DELE de verdade, com o personagem, na ordem. `false` = fora de batalha (ou recusado):
   * o host segue o ajuste de sempre. Sem `reqId`: quem responde é o pedido da ficha.
   */
  danoPelaFicha(conexao: ConexaoNaBatalha, personagemId: string, valor: number): boolean
  /**
   * Transformações, rodada 2 (rede-1): o personagem tem carta na ordem da batalha da cena da conexão. Nela, a forma liga
   * e desliga só pelo menu da batalha (custo, ação, limite, a trava D12 e o controle D7), não pelo botão da ficha.
   */
  naOrdemDaBatalha(conexao: ConexaoNaBatalha, personagemId: string): boolean
  /** F2: as armas levadas, só de personagem dele com carta na ordem; troca quando quiser (Q8). */
  armas(conexao: ConexaoNaBatalha, msg: BatalhaArmasMessage): RespostaDaBatalha
  /** Zerar a concentração: só de personagem dele com carta na ordem, a qualquer hora (não só na vez). */
  zerarCarga(conexao: ConexaoNaBatalha, msg: BatalhaZerarCargaMessage): RespostaDaBatalha
  /**
   * Tipos de habilidade F3: a passiva de ficha DELE de verdade (token e
   * personagem dele, carta na ordem), fora da vez. O alvo escolhido, só entre
   * as fichas que a tela dele tem. A regra (é passiva, ligada ou não, custo,
   * teto de selos, Aplicar só com o lembrete) a store confere.
   */
  passiva(conexao: ConexaoNaBatalha, msg: BatalhaPassivaMessage): RespostaDaBatalha
  /**
   * Tipos de habilidade F4: Evoluir a técnica de ficha DELE de verdade (token
   * e personagem dele, carta na ordem), só na vez de uma carta dele com o
   * mesmo personagem. A regra (a técnica evolui, ainda não evoluiu, SP) a
   * store confere.
   */
  evoluir(conexao: ConexaoNaBatalha, msg: BatalhaEvoluirMessage): RespostaDaBatalha
  /**
   * Invocação: pedir a técnica de Tipo Invocação de ficha DELE de verdade
   * (token dele, ligado ao personagem dele: `personagemDaFicha`), só na vez
   * de uma carta dele com o mesmo personagem. Nasce a pendência; quem põe no
   * mapa é o mestre. A regra (técnica, opção, máximo, carga, SP) a store
   * confere. Mesmo limite de taxa e dedupe de `reqId` dos outros pedidos.
   */
  invocar(conexao: ConexaoNaBatalha, msg: BatalhaInvocarMessage): RespostaDaBatalha
  /**
   * R1 (lote de 01/11): responder ao lembrete da marca. Só o dono de quem
   * atirou, com a ficha DELE de verdade (o SP e o teste são do personagem
   * dele). A regra (passiva, alvo sem marca, SP) a store confere.
   */
  marcar(conexao: ConexaoNaBatalha, msg: BatalhaMarcarMessage): RespostaDaBatalha
  /** R4 (lote de 01/11): o "Ajustar..." só na ficha DELE de verdade (nunca a emprestada, o NPC que ele controla nem o invocado). */
  ajustar(conexao: ConexaoNaBatalha, msg: BatalhaAjustarMessage): RespostaDaBatalha
  /** R5 (lote de 01/11): ganhar 1 nível do contador, na ficha DELE de verdade. A regra (reação livre, máximo) a store confere. */
  contador(conexao: ConexaoNaBatalha, msg: BatalhaContadorMessage): RespostaDaBatalha
  /**
   * REQUISITOS E (§7.3): responder ao pedido de ajuda (só o dono da ficha pedida; o NPC aliado só o
   * mestre, na tela dele) ou cancelá-lo (só quem pediu). O prazo e o portão a store confere.
   */
  ajuda(conexao: ConexaoNaBatalha, msg: BatalhaAjudaMessage): RespostaDaBatalha
  /**
   * A peça "De pé": o "Você caiu. Ativar X?" da ficha DELE de verdade (a emprestada e o NPC que ele controla, o mestre
   * responde). A técnica, o preço e se a pergunta ainda espera, a store confere.
   */
  queda(conexao: ConexaoNaBatalha, msg: BatalhaQuedaMessage): RespostaDaBatalha
  /** COMPANION: quem vai com o personagem DELE de verdade (nunca o emprestado). O grupo, o limite e a vida a store confere. */
  companions(conexao: ConexaoNaBatalha, msg: BatalhaCompanionsMessage): RespostaDaBatalha
  /**
   * Itens refeitos, E6a: Recarregar / Trocar bala na vez. Só na carta da vez, nesta rodada, que a tela dele
   * mostra como "sua vez" (a mesma posse do Atacar, `podePedirAcao`); a arma é da mochila dela. A arma, a
   * bala (aceita e na mochila), o pente e a ação a store confere, e a recusa diz o motivo.
   */
  recarregar(conexao: ConexaoNaBatalha, msg: BatalhaRecarregarMessage): RespostaDaBatalha
  /**
   * Fase D do alcance (ALCANCE.md §6): a mira aberta de um jogador. Só em ficha que ele opera, na
   * vez dela (ou com o contra-ataque guardado); a forma e a cor saem do cartão do host
   * (`ponte.alcanceDaMira`), nunca do pedido. `true` = as miras mudaram: quem chama manda
   * `mirasNaMesa` a todos. Acima do teto (`MIRAS_POR_JANELA`) morre calado; o `off` passa sempre.
   */
  mira(conexao: ConexaoNaBatalha, msg: BatalhaMiraMessage): boolean
  /** Fase D: a mira do mestre (a store local dele, que já é a do host); `null` = fechou. `true` = mudou. */
  miraDoMestre(mira: MiraNaMesaNoFio | null): boolean
  /** Fase D: o que mudou nas miras de cada tela: a nova, a virada e o `off` da que sumiu (a vez passou, a ficha saiu da tela). */
  mirasNaMesa(conexoes: readonly ConexaoNaBatalha[]): SaidaDaBatalha[]
  /** Fase D: as miras dos jogadores para a tela do mestre (ele vê todas as fichas), com os marcados; a mesma lista enquanto nada muda. */
  mirasDosJogadores(): readonly MiraNaTelaDoMestre[]
}
