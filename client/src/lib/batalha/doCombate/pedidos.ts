import type { SeloPedido } from './selos'
import type { RespostasDoPedido } from '../perguntaNaHora'
import type { LadoDaMira } from '../area'
import type { AcaoDaForma, AcaoDaTecnica, SaidaDaReacao, SaidaDaTecnica, VantagemDoDado } from '../combate'

/**
 * O que se pede na batalha (corte de `combate.ts`, Fase 3): a passiva e a evolução (fora da vez), o
 * alvo, a ação, a reação, o ajuste e o contador. Só tipos e tetos; importe de `combate.ts`, como sempre.
 */

/**
 * Tipos de habilidade F3 (Passivas, seções 3.3 e 4b do plano, com as decisões
 * 3 e 4 do usuário): o que o dono (ou o mestre) pede sobre uma passiva. Vale
 * FORA da vez e não gasta ação. `tokenId` = a ficha do dono (a passiva é do
 * personagem dela). Mensagem própria no fio (`batalha.passiva`): não é
 * `PedidoDeAcao`.
 *  - "passiva": `ligar` true = Ativar (cobra o custo, conta usos e recarga do
 *    Tempo, põe o selo dourado com os mods no dono ou em `alvoTokenId`);
 *    `ligar` false = Desligar (tira o selo). `custo` = o confirmado na tela
 *    (`null` = o da ficha); `selo` = o sugerido e editado na tela (ausente =
 *    o que o host lê da ficha, `seloDaPassiva`).
 *  - "lembrete": a resposta ao lembrete. `aplicar` true = Aplicar o efeito
 *    "a cada turno" (só com a passiva ligada); false = "Agora não" / pular.
 *    O "Ativar" do lembrete é o pedido "passiva" com `ligar` true.
 *  - Tipos de habilidade F4: `variante` = a opção escolhida no Ativar da
 *    passiva com escolha (Melodia): a `chave` de `variantesDe`, até
 *    `NOME_DO_GOLPE_MAX`. Sem `selo`, o host lê o selo do texto da opção.
 */
export type PedidoDePassiva =
  | { tipo: 'passiva'; tokenId: string; cartaoId: string; ligar: boolean; alvoTokenId?: string; custo: number | null; selo?: SeloPedido; variante?: string }
  /**
   * S4: `atributoId` = o atributo escolhido no Aplicar da Preparação para a Batalha (+20); só nela.
   * Bug do dono (30/11/2026): `sair` = o caminho escolhido no "Tentar sair" da saída "pagar OU teste"; ausente = o
   * motor escolhe (paga se puder, senão rola), como o NPC e o robô.
   */
  | { tipo: 'lembrete'; tokenId: string; cartaoId: string; aplicar: boolean; atributoId?: string; sair?: 'pagar' | 'teste' }

/**
 * Tipos de habilidade F4 (Evolução, seções 3.3 e 4d do plano, decisão 5 do
 * usuário): Evoluir a técnica `cartaoId` do personagem da ficha `tokenId`
 * NESTA batalha. Ação livre (não gasta ação). O jogador, só na vez de uma
 * carta do personagem; o mestre, sempre. `custo` = o digitado na tela, em SP
 * (`null` = sem custo: o app não confere a condição, só a mostra). Mensagem
 * própria no fio (`batalha.evoluir`): não é `PedidoDeAcao`.
 */
export interface PedidoDeEvolucao {
  tipo: 'evoluir'
  tokenId: string
  cartaoId: string
  custo: number | null
  /** REQUISITOS, fase C: as respostas do grupo "Para evoluir" (a caixa e o "Um destes", chaves `req.<id>`). */
  respostas?: RespostasDoPedido
  /** REQUISITOS, fase C: o mestre evolui mesmo sem cumprir (pula o que falta e os gastos disso). Só vale com autor mestre. */
  forcarRequisitos?: true
  /** REQUISITOS, fase E (G1, G2): o tokenId do aliado a quem pede a ajuda. */
  ajudaDe?: string
}

/** Um alvo como chega no pedido, ANTES da reação. `dano` null = golpe sem dano. */
export interface PedidoDeAlvo {
  tokenId: string
  dano: number | null
}

/**
 * O que quem age pede. `contraDe` = é o contra-ataque (Q6) ganho no golpe com
 * esse id: fora da vez, sem gastar ação da vez. `perfurante` (Q4) = o dano vai
 * direto ao HP, sem gastar o Escudo; liga sozinho quando a habilidade diz, e
 * quem ataca pode desligar. `perfuracao` = quanto do dano perfura (inteiro de
 * `PERFURACAO_MIN` a `PERFURACAO_MAX`); ausente com `perfurante` = 100 (tudo).
 */
export type PedidoDeAcao =
  /**
   * F3: `selo` = o sugerido pela habilidade, marcado na mira; pega só se o golpe acerta (Q6).
   * `balaId` = o tipo de bala da arma (subcartão "Tipos de bala"); exige `armaId`. Ausente = como antes.
   */
  | {
      tipo: 'atacar'
      armaId: string | null
      alvos: readonly PedidoDeAlvo[]
      surpresa: boolean
      perfurante: boolean
      perfuracao?: number
      contraDe?: string
      selo?: SeloPedido
      balaId?: string
      /** F2 (fatia C): as respostas das perguntas de todo golpe do dono (o Electro da Aira). Ausente = sem pergunta. */
      respostas?: RespostasDoPedido
      /**
       * Fase C do alcance (ALCANCE.md §3.4, §5): o lado que a mira escolheu (o host confere a área
       * virada para ele; ausente = qualquer lado, como o pedido de antes) e a confirmação do
       * "Fora do alcance, usar mesmo assim?": sem ela, alvo ou centro fora das casas acesas é recusado.
       */
      direcao?: LadoDaMira
      foraDoAlcance?: true
      /** REQUISITOS, fase C: o mestre usa mesmo sem cumprir os requisitos da arma (o custo normal continua). Só vale com autor mestre. */
      forcarRequisitos?: true
      /** REQUISITOS, fase E (G1, G2): o tokenId do aliado a quem pede a ajuda. O host cria a pendência; nada é gasto antes do aceite. */
      ajudaDe?: string
      /** L8c: para quem cada salto vai, em ordem (a arma montada com "quem usa escolhe"); ver o da habilidade. */
      saltos?: readonly string[]
    }
  | {
      tipo: 'habilidade'
      cartaoId: string
      armaId: string | null
      alvos: readonly PedidoDeAlvo[]
      surpresa: boolean
      perfurante: boolean
      perfuracao?: number
      /** O custo confirmado na tela; `null` = o da ficha. */
      custo: number | null
      /** Só quando a ficha não diz; `null` = a da ficha. */
      acao: AcaoDaTecnica | null
      contraDe?: string
      selo?: SeloPedido
      /**
       * Tipos de habilidade F4: a opção escolhida nos chips da mira (a
       * `chave` de `variantesDe`), até `NOME_DO_GOLPE_MAX`. Ausente = sem
       * escolha. Vai no registro: "Harvey usa Medicina (Cirugia)".
       */
      variante?: string
      /**
       * Conserto das fichas F2 (fatia A): as respostas das perguntas na hora
       * da técnica ("cortante ou perfurante?"), chave → opção ou número. O
       * host confere contra a mecânica do cartão (`mecanicasAMao.ts`).
       * Ausente = sem pergunta.
       */
      respostas?: RespostasDoPedido
      /**
       * F2 (revisão da fatia E): o tipo de bala da arma, na técnica cuja
       * fórmula diz "Dano da Bala" (Desenhar o alvo com a Bala de Prata). O
       * dano dela já vem no de cada alvo; o host lê daqui o selo da bala e o
       * registro. Exige `armaId`. Ausente = sem bala especial.
       */
      balaId?: string
      /**
       * Fase 6: o centro da área longe que quem usa escolheu na mira: a casa
       * (`ponto`, a granada) ou a ficha (`centroId`, em volta de um alvo). O
       * host confere o alcance e que cada alvo está na área, pelo mapa.
       */
      ponto?: { col: number; row: number }
      centroId?: string
      /**
       * Fila 8 (22/12/2026): as casas da área que quem usa escolheu poupar (`alvo.poupa` da mecânica 17). O host confere a
       * quantidade e que cada uma está na área. Ausente = nenhuma.
       */
      poupadas?: readonly { col: number; row: number }[]
      /**
       * Fase C do alcance (ALCANCE.md §3.4, §5): o lado que a mira escolheu (o host confere a área
       * virada para ele; ausente = qualquer lado, como o pedido de antes) e a confirmação do
       * "Fora do alcance, usar mesmo assim?": sem ela, alvo ou centro fora das casas acesas é recusado.
       */
      direcao?: LadoDaMira
      foraDoAlcance?: true
      /** REQUISITOS, fase C: o mestre usa mesmo sem cumprir os requisitos (o custo normal continua). Só vale com autor mestre. */
      forcarRequisitos?: true
      /** REQUISITOS, fase E (G1, G2): o tokenId do aliado a quem pede a ajuda. */
      ajudaDe?: string
      /**
       * L8c: o 2º golpe que salta com "quem usa escolhe": para quem cada salto vai, em ordem (lista vazia = não saltar). O
       * host confere cada um contra os que cabem (`saltosEscolhidos`). Ausente = o mais perto, como antes (o robô).
       */
      saltos?: readonly string[]
    }
  | { tipo: 'concentrar' }
  /** Q6: o contra-ataque gasto em se mover. Só marca (e tira o atalho); o movimento em si é o arrasto de sempre. */
  | { tipo: 'mover'; contraDe: string }
  /**
   * F3: Ativar a forma pelo menu. `acao` = a escolhida na tela; `trocarImagem`
   * = a caixa "Trocar a imagem". Nunca é contra-ataque: `contraDe` existe só
   * como `undefined`, para quem lê `pedido.contraDe` sem olhar o tipo.
   * REQUISITOS D: `pela` = o id da técnica que liga a forma (a Fúria que sobe
   * a Parte, a técnica do "Só liga com"). Só a store o põe, ao trocar o pedido
   * da técnica pelo Ativar; o leitor da rede não o lê (ninguém o forja).
   */
  | { tipo: 'transformar'; cartaoId: string; acao: AcaoDaForma; trocarImagem: boolean; contraDe?: undefined; respostas?: RespostasDoPedido; forcarRequisitos?: true; pela?: string; ajudaDe?: string }
  /** F3: "Desfazer a forma" (ação livre). Nunca é contra-ataque. */
  | { tipo: 'destransformar'; cartaoId: string; contraDe?: undefined }
  /**
   * Fase 8 (SISTEMA.md §5.2): usar o item da vaga `vagaId` da mochila da
   * ficha que age. Só o id e os alvos: quem resolve lê o efeito da cópia dele
   * (`lib/batalha/itemNaBatalha.ts`), e o `dano` de cada alvo é ignorado (sai
   * das peças), fora o do mestre com `daMira`. `ponto`/`centroId` = o centro
   * da área longe (a granada), como na habilidade. Nunca é contra-ataque.
   */
  | { tipo: 'item'; vagaId: string; alvos: readonly PedidoDeAlvo[]; ponto?: { col: number; row: number }; centroId?: string; /** Fila 8: as casas poupadas, como na habilidade. */ poupadas?: readonly { col: number; row: number }[]; direcao?: LadoDaMira; foraDoAlcance?: true; contraDe?: undefined; respostas?: RespostasDoPedido; forcarRequisitos?: true; ajudaDe?: string; /** L8e: os saltos escolhidos na mira, como na técnica (o item com "quem usa escolhe"). */ saltos?: readonly string[]; daMira?: AjusteDoItem }

/**
 * L8h (decisão 34 (c) do laboratório): o "Ajustar" da mira do MESTRE no item, como na técnica montada: com ele, o número
 * de cada alvo (`alvos[].dano`), a Surpresa e o Perfurante do pedido valem. Só com autor mestre (o do jogador o host não
 * ouve; o leitor do fio nem o lê); ausente = o dano sai das peças, sem Surpresa (o robô, que manda o dano cru, e o pedido
 * de antes).
 */
export interface AjusteDoItem {
  surpresa: boolean
  perfurante: boolean
  /** A porcentagem do Perfurante (1 a 99); ausente = 100%, como na técnica. */
  perfuracao?: number
}

/** Os tipos de pedido de ação, para o enum fechado do fio. */
export type TipoDoPedidoDeAcao = PedidoDeAcao['tipo']

export type PedidoDeReacao =
  /** `golpeId` null = reação livre (o botão Reação sem golpe esperando). */
  | { tipo: 'rolar'; golpeId: string | null; tokenId: string; modificador: number; vantagem?: VantagemDoDado }
  | { tipo: 'rerolar'; golpeId: string; tokenId: string; modificador: number; vantagem?: VantagemDoDado }
  /** Só uma das saídas que o dado liberou (`saidasPossiveis`). */
  | { tipo: 'escolher'; golpeId: string; tokenId: string; saida: SaidaDaReacao }
  | { tipo: 'naoReagir'; golpeId: string; tokenId: string }
  /** Só DEPOIS do dado: toma o golpe inteiro sem usar a reação (`saidaDoPassar`: o 1 natural continua crítico). */
  | { tipo: 'passar'; golpeId: string; tokenId: string }
  /**
   * Tipos de habilidade F1: reagir COM a técnica de reação `cartaoId`, antes do
   * d20 e sem ele. `saida` = a lida da ficha ou a trocada na tela (uma de
   * `SAIDAS_DA_TECNICA`); "rolar" rola o d20 do host com `modificador` (só
   * nela). Cobra o custo (`custo` = o confirmado na tela; `null` = o da
   * ficha), marca recarga, usos e Overload e não gasta ação da vez.
   * `seloNoAtacante` = o selo sugerido ("Marcado"), marcado na caixa.
   */
  | {
      tipo: 'tecnica'
      golpeId: string
      tokenId: string
      cartaoId: string
      saida: SaidaDaTecnica
      custo: number | null
      modificador?: number
      seloNoAtacante?: SeloPedido
      vantagem?: VantagemDoDado
      /** F2 (fatia B): o token de quem reage no lugar do alvo `tokenId` (um dos `porPerto` dele); ausente = o próprio alvo. */
      por?: string
    }
  /**
   * R3 (lote de 01/11): passa SEM tomar dano, antes ou depois do dado (o mestre
   * decidiu na mesa que não pegou). Não é acerto: sem dano, sem selo, sem marca.
   * Linha "reacao" própria, com Desfazer que devolve o alvo à espera.
   */
  | { tipo: 'semDano'; golpeId: string; tokenId: string }

/**
 * R4 (lote de 01/11): o "Ajustar..." da carta. "atual" e "maximo" mexem na
 * ficha (o atual do HP do NPC com força é o HP NORMAL, decisão do usuário:
 * `ajusteDoAtualDigitado`); "atributo" põe um selo sem turnos com o delta no
 * atributo, até a batalha acabar. O mestre ajusta qualquer ficha; o jogador
 * só a dele de verdade (o host confere).
 */
export type MudancaDoAjuste =
  | { tipo: 'atual' | 'maximo'; recursoId: string; valor: number }
  | { tipo: 'atributo'; atributoId: string; delta: number }

export interface PedidoDeAjusteNaBatalha {
  tokenId: string
  mudancas: readonly MudancaDoAjuste[]
}

/** Mudanças num "Ajustar..." só (HP, SP, Escudo, os máximos e um atributo cabem). */
export const MUDANCAS_DO_AJUSTE_MAX = 8

/**
 * R5 (lote de 01/11): subir 1 nível do contador `cartaoId` gastando a reação
 * (o jogador, na ficha dele), ou zerar (só o mestre). A regra é da store
 * (`motivoDoContador`).
 */
export interface PedidoDoContador {
  tipo: 'ganhar' | 'zerar'
  tokenId: string
  cartaoId: string
}
