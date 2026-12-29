import type { DuracaoDaExtra, TurnoNoM } from '../turnos'
import type { GrupoNaEscolha } from '../../caracteristicas/companions'
import { type ArmadilhaParaJogador, type EfeitoDaBatalha, INVOCACOES_PENDENTES_MAX, type LembreteDaPassiva, MEMBROS_DO_BANDO_MAX, type ModDoSelo, type MuralhaDaZona, type NaturezaDoSelo, type RegraDoSeloNaBatalha, type RegrasDoSelo, type RolagemDaReacao, type SaidaDaReacao, type SoForaDaVez, type SubidaNaRodada } from '../combate'
import type { AlcanceDoSelo } from '../mecanica/modelo'
import type { TipoDaCondicao } from '../../condicoes/modelo'
import type { SaidaPagando } from '../condicoesNaVez'
import type { LinhaParaJogador } from '../registro'
import type { RegrasDaBatalha } from '../regrasDoCampo'
import type { ContaDeDerrubados } from '../requisitos/contexto'
import type { ValeEmDoGolpe } from '../requisitos/modelo'
import type { JudgeNaCena } from '../judge'
import type { CondicaoPropria } from '../../../types/map'
import type { AcoesDaVez } from '../acoes'
import type { ItemParaJogador } from '../itemNaBatalha'
import type { Equipe } from '../equipes'
import type { Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import type { RegraDaFicha } from '../../../regras/batalha/regraDaFicha'
import type { BloqueiosNaTela } from '../condicoes'

/**
 * Os tipos do recorte do jogador (corte de `vistaDoJogador.ts`, Fase 3): a carta, o selo, o estado,
 * o combate dele, a reação, o golpe, o contra, o contexto e os tetos do fio.
 * Importe de `vistaDoJogador.ts`, como sempre.
 */

export type LadoNaCarta = 'eu' | 'aliado' | 'outro'

export interface CartaParaJogador {
  id: string
  tokenId: string
  /** O nome do token como a tela dele o mostra. */
  nome: string
  lado: LadoNaCarta
  equipe?: { nome: string; cor: string }
  /** Só "eu" e "aliado": abre o perfil. */
  personagemId?: string
  extra?: DuracaoDaExtra
  /** Só "eu" e "aliado": a vida chegou a 0. */
  caiu?: true
  /** Só onde a carta já diz a vida (a dele, a do aliado): está com 0 e não caiu, pela peça "De pé" ou pela pergunta da queda. */
  dePe?: true
  /** F3: o nome da forma ativada pelo menu e ainda ligada ("Punho Negro"). Para todos que veem a carta, também de NPC. */
  forma?: string
  /** F3 (Q5): os selos da ficha ("Atordoado 2"). Para todos que veem a carta, também de NPC (fora o "Ajustar..." do mestre, R4). */
  selos?: SeloParaJogador[]
  /** C10 (lote de 01/11): só "eu" e "aliado": o Escudo atual. Sem Escudo (0, ou o sistema não tem) = ausente. Nunca de NPC. */
  escudo?: number
  /** C10: o cheio da barra do Escudo (o maior na batalha), só quando passa do atual. Vai junto do `escudo`. */
  escudoMax?: number
  /** Invocação: a carta é a do BANDO de um dono (`tokenId` = `bando_<dono>`, ou `bando_fora_N` com o dono fora da vista; não é token do mapa). */
  bando?: BandoParaJogador
  /**
   * Unificação do combate (10/11/2026): o lado da ficha NA LUTA (`ladoNaBatalha`, o que o host confere), como um número
   * de 1 em diante que só vale dentro deste estado: mesmo número = mesmo lado. É por ele que a mira sabe os aliados do NPC
   * emprestado. Na carta do bando, o lado do dono. Ausente = ficha sem lado (ou host antigo): a mira cai na equipe.
   */
  ladoNaLuta?: number
  /**
   * Unificação do combate (10/11/2026): só na carta de NPC que luta do MESMO lado de um personagem dele e cuja ficha a
   * página não tem: a "outro" do NPC da equipe dos jogadores e a "eu" do NPC que ele controla. A vida, de onde a mira
   * tira o ferido e o caído. Nunca de quem luta contra ele.
   */
  vida?: VidaNaCarta
  /** COMPANION: o nome do dono ("Companion de Aira"). Para todos que veem a carta. */
  companionDe?: string
}

/**
 * COMPANION: uma escolha que espera ESTE jogador ("Quem vai com a Aira?"): os
 * grupos do personagem dele, com nome, nível, vida e modo de cada ficha
 * ligada. Só das fichas dele de verdade; nunca de outro jogador.
 */
export interface EscolhaDeCompanionsParaJogador {
  donoPersonagemId: string
  donoNome: string
  grupos: GrupoNaEscolha[]
}

/** A vida que sai numa carta ou num invocado: inteiros no teto do fio, o máximo nunca abaixo de 1. */
export interface VidaNaCarta {
  atual: number
  maximo: number
}

/** G1 (L2): um membro que ele comanda na vez do bando (o token, a ficha temporária que vem em `batalha.aliados` e as ações). */
export interface MembroNoComando {
  tokenId: string
  personagemId: string
  acoes: AcoesParaJogador
}

/** G1 (L2): o comando do bando na vez dele (`EstadoParaJogador.comando`); `cartaId` é o id da carta como sai no fio. */
export interface ComandoDoBando {
  cartaId: string
  membros: MembroNoComando[]
}

/**
 * Invocação (decisões 3 e 7 de docs/planos/batalha-invocacao-plano.md): o
 * bando como a carta o mostra. A carta sai se a tela dele tem o dono ou algum
 * invocado; `membros` = só os invocados que a tela dele tem.
 */
export interface BandoParaJogador {
  /** O dono, só se a tela dele tem a ficha. */
  donoTokenId?: string
  membros: MembroDoBandoParaJogador[]
}

export interface MembroDoBandoParaJogador {
  tokenId: string
  /** O nome do token como a tela dele o mostra. */
  nome: string
  /** SÓ do lado do dono ("eu" ou "aliado"): a vida do invocado, como a de um aliado. Nunca ao lado oposto. */
  vida?: VidaNaCarta
  /** L6g ("Ficou da L6f" (c)): o caído erguido no bando (o painel conta "1 erguido", não "1 invocado"). */
  erguido?: true
}

/**
 * F3: um selo como sai na carta. `turnos` null = até o mestre tirar.
 * Tipos de habilidade F2: os mods (só deltas, nunca o número da ficha) e a
 * natureza (cor da pílula; ausente = condição).
 */
export interface SeloParaJogador {
  nome: string
  turnos: number | null
  mods?: ModDoSelo[]
  natureza?: NaturezaDoSelo
  /**
   * Fase B do alcance (ALCANCE.md §3.3): o que o selo faz no alcance de quem o tem, para o aviso
   * da mira do jogador ("Alcance 6 → 4 (Ofuscado)"). Aditivo: o jogador de antes ignora. Vem do
   * selo montado e, sem ele, da tabela de condições (`mudancaDoSelo`).
   */
  alcance?: AlcanceDoSelo
  /**
   * Rework das condições (E9): negativa ou positiva, pela condição do selo (`tipoDoSelo`, a mesma leitura do host).
   * Ausente = selo comum (vale a natureza). Aditivo: o jogador de antes ignora.
   */
  tipo?: TipoDaCondicao
  /** E9: as pilhas, de 2 ao teto (`PILHAS_MAX`), como a pílula do mestre ("Envenenado ×2"). Ausente = 1. */
  pilhas?: number
  /**
   * L6 do laboratório (PRO, o Provocar forte): quem tem este selo só mira esta ficha no golpe de alvo escolhido (a mira apaga
   * os outros com "Provocado: só mira Bastião"; o host confere do mesmo jeito). Ausente = o selo não prende a mira. Aditivo.
   */
  soMira?: { tokenId: string; nome: string }
  /**
   * LC-2 (i) do laboratório (o 23): o id da condição criada pelo mestre (em `EstadoParaJogador.condicoesCriadas`) cuja regra
   * este selo congelou. Ausente = de fábrica, de nome livre ou variação (o ajuste mora na técnica de quem pôs). Aditivo.
   */
  criada?: string
  /**
   * B34: a regra deste selo mora numa técnica, e o nome não a conta. O que a mira usa dela, quando quem olha já lê aquela
   * ficha; `'incerta'` = a mira não promete número (`regraDaFichaNaTela`). Ausente = vale o nome ou a `criada`. Presente,
   * vence os dois (B33: a `criada` que o mestre mudou depois de posta). Aditivo.
   */
  regraDaFicha?: RegraDaFicha
  /**
   * B36: o que esta condição proíbe, quando a tela leria outra coisa pelo nome (`regras/batalha/bloqueiosNaTela.ts`);
   * `'incertos'` = a tela não apaga botão e o host responde. Ausente = vale o nome ou a `criada`. Presente, vence os dois.
   * Aditivo: o jogador de antes ignora.
   */
  bloqueios?: BloqueiosNaTela
  /**
   * LC-2 (i) (o 23): a regra da `criada`, lida NA TELA DO JOGADOR como o host a lê (`cartasComAsCriadas`), para o menu e a
   * mira dele apagarem o que o host recusaria (`seloComBloqueio`, `motivoDoNaoAlvoNosSelos`). Nunca no fio: o host não a
   * manda (`RegrasDoSelo` é só do host) e o leitor do fio não a lê.
   */
  regras?: RegrasDoSelo
  /** B33: a outra parte da `criada`, o que vai na regra do selo ("recebe +25%"), lida e guardada como as `regras`: nunca no fio. */
  regra?: RegraDoSeloNaBatalha
  /** B33: a marca da `criada` (a mira multiplica por ela), lida e guardada como as `regras`: nunca no fio. */
  marca?: true
  marcaVezes?: number
  marcaSo?: ValeEmDoGolpe
}

/**
 * Rework das condições (E9): o "Tentar sair" de um selo do personagem DELE, esperando na vez dele: o nome do selo e a
 * 1ª saída pagando (a mesma que o host usa, `saidasPagandoDe`), para o lembrete dizer qual selo e como sai. Só a saída,
 * nunca o resto da regra do selo.
 */
export interface SaidaParaJogador {
  /** O id do selo: o `cartaoId` do lembrete "Tentar sair" (`lembreteDaSaida`). */
  seloId: string
  nome: string
  saida: SaidaPagando
}

export interface EstadoParaJogador {
  rodada: number
  turno: TurnoNoM
  /** A carta da vez, se ele a vê. */
  vez: string | null
  /** A próxima carta que ele vê e que joga (a caída é pulada). */
  proxima: string | null
  /** A carta da vez é de ficha dele. */
  minhaVez: boolean
  /** Há vez, mas é de uma carta que ele não vê: "Vez de alguém fora da sua vista". */
  vezForaDaVista: boolean
  /**
   * L6e (g2): a carta da vez é de ficha dele, mas encantada por outro: o mestre comanda até o prazo (`minhaVez` é `false`
   * e o host recusa o pedido dele). A faixa diz "o mestre comanda". Ausente = não é o caso (o estado de antes, byte a byte).
   */
  vezDoMestre?: true
  cartas: CartaParaJogador[]
  registro: LinhaParaJogador[]
  regras: RegrasDaBatalha | null
  /** F2: só com `minhaVez`. */
  acoes?: AcoesParaJogador
  /**
   * G1 (L2, "quem comanda: o dono"): na vez da carta do bando cujos membros ele comanda (a peça "o dono comanda", o dono
   * entre as fichas dele), a carta e, membro a membro, a ficha temporária e as ações de agora. A tela dele monta o painel
   * do bando com isto e pede `batalha.agir` com `invocado`. Ausente = ele não comanda nada agora.
   */
  comando?: ComandoDoBando
  /** F2: um por personagem DELE com carta na ordem. */
  meus?: CombateParaJogador[]
  /** F2: golpes pendentes cujo alvo é ficha DELE. */
  reacoes?: ReacaoParaJogador[]
  /** F2: golpes pendentes com atacante E alvos no recorte dele. */
  golpes?: GolpeParaJogador[]
  /** F2 (Q6): contra-ataques ganhos por ficha dele e ainda não usados. */
  contras?: ContraParaJogador[]
  /**
   * Conserto de 19/11/2026: só com `minhaVez`, a vez dele ESPERA o
   * contra-ataque que outra ficha (NPC, colega) ganhou nesta vez escolher o
   * golpe. `tokenId` = quem contra-ataca, se a tela dele tem a ficha; `null` =
   * fora da vista ("alguém"). Ausente = não espera nada.
   */
  esperaContra?: { tokenId: string | null }
  /** COMPANION: as escolhas de quem vai que esperam este jogador. Ausente = nenhuma. */
  companions?: EscolhaDeCompanionsParaJogador[]
  /** F3 (fatia J): onde o Judge está, só `{ x, y }` (a direção cada tela calcula). Sempre que a batalha tem Judge. */
  judge?: JudgeNaCena
  /**
   * F3: tokenId → a imagem da forma (`midia:<id>` ou a embutida) que vence a
   * foto do token e o retrato. Só fichas com carta no recorte dele, só forma
   * com imagem escolhida e cartão ainda ligado.
   */
  aparencias?: Record<string, string>
  /**
   * C8/C9: tokenId → o retrato (só `midia:<id>`, uma referência curta) da
   * ficha de JOGADOR cuja carta sai, para a foto no círculo das faixas quando
   * o token não tem foto (decisão do usuário 01/11: todo jogador vê a foto do
   * colega). Nunca de NPC.
   */
  retratos?: Record<string, string>
  /**
   * L7 (MUR): as Muralhas de pé na batalha (as casas que viraram parede e se barram a visão também), para a mira dele
   * não atravessar a "passagem e visão" (`mapaDaMiraDaFicha`). Ausente = nenhuma.
   */
  muralhas?: MuralhaDaZona[]
  /** L8 (ARM): as casas das armadilhas que ele pode ver (a não escondida, e a escondida que ele pôs). Ausente = nenhuma. */
  armadilhas?: ArmadilhaParaJogador[]
  /**
   * LC-2 (i) do laboratório (o 23 e o E6): as condições criadas pelo mestre dos selos que saem nas cartas dele, cada uma uma
   * vez e no recorte do jogador (`condicaoParaOJogador`: sem o "Confira" e sem a origem). Só leitura: o menu dele lê o
   * bloqueio delas e o seletor do editor dele as lista, sem o "Criar". Ausente = nenhuma (o estado de antes, byte a byte).
   */
  condicoesCriadas?: CondicaoPropria[]
}

/** "Simples 0/1 · Bônus 0/0 · Mov 2/4": a mesma forma de `acoesDaVez`. */
export type AcoesParaJogador = AcoesDaVez

/** REQUISITOS E: um pedido de ajuda como vai ao jogador (os nomes e a frase; nada do pedido congelado). */
export interface AjudaParaJogador {
  id: string
  papel: 'pede' | 'responde'
  frase: string
  nomeDe: string
  nomePara: string
  tecnica: string
  paga?: { recurso: 'sp' | 'hp' | 'escudo'; n: number }
  estado: 'esperando' | 'recusado' | 'venceu' | 'cancelado' | 'naoPassou'
  motivo?: string
  /** O prazo inteiro em segundos (a tela conta a partir de quando viu); `null` = sem prazo (o mestre responde). */
  prazoS: number | null
}

/** REQUISITOS E: textos do pedido de ajuda no fio. */
export const TEXTO_DA_AJUDA_MAX = 160
export const AJUDAS_PARA_JOGADOR_MAX = 8
/** Quantas técnicas cabem na pergunta da queda, no recorte. */
export const TECNICAS_DA_QUEDA_MAX = 8

export interface CombateParaJogador {
  personagemId: string
  /** cartaoId → turnos que faltam. */
  recargas: Record<string, number>
  /** cartaoId → vezes usadas nesta batalha. */
  usos: Record<string, number>
  overload: boolean
  carga: number
  /** Já concentrou na vez de agora. */
  concentrouNestaVez: boolean
  /** As armas levadas; `null` = ainda não escolheu. */
  armas: string[] | null
  /** A escolha "Armas por batalha"; `null` = sem limite. */
  limiteDeArmas: number | null
  /** Tipos de habilidade F3: os lembretes de passiva esperando ESTE dono ("Ativar / Agora não", "Aplicar / pular"). Ausente = nenhum. */
  lembretes?: LembreteDaPassiva[]
  /** Rework das condições (E9): o selo e a saída de cada lembrete "Tentar sair" de `lembretes`. Ausente = nenhum. */
  saidas?: SaidaParaJogador[]
  /** Tipos de habilidade F3: as chaves de gatilho que já lembraram. Ausente = nenhuma. */
  lembradas?: string[]
  /** Tipos de habilidade F3: os cartaoIds das passivas ligadas (o "Ativa" da tira; o selo na carta não leva o cartaoId). Ausente = nenhuma. */
  passivasAtivas?: string[]
  /** Tipos de habilidade F4: os cartaoIds base que evoluíram nesta batalha (o menu apaga e libera por eles). Ausente = nenhum. */
  evoluidas?: string[]
  /** REQUISITOS C: o nível de cada acumulador DELE (id → nível), para o menu apagar "Falta: Polaridade 2, tem 1". Ausente = todos em 0. */
  acumuladores?: Record<string, number>
  /**
   * L4 (ACU, sobra do kit magnético): o que cada regra de subir com teto já deu NESTA rodada ("<id>#<regra>" → quantas),
   * para o chip "1/1 nesta rodada" no topo do menu dele. Ausente = nenhuma subiu nesta rodada.
   */
  subidasNaRodada?: Record<string, SubidaNaRodada>
  /**
   * Invocação F3: os invocados DESTE dono, esperando o mestre colocar (`posto` false) ou já no mapa. Só do
   * personagem dele: o nome e a opção, nunca números (o HP do invocado vai no bando, só do lado do dono).
   * A tela conta o máximo da opção e mostra "esperando o mestre colocar". Ausente = nenhum.
   */
  invocacoes?: InvocacaoDoDono[]
  /** Construtor C6: as formas dele que esperam o mestre decidir os números ("o mestre está decidindo"). Ausente = nenhuma. */
  formasEsperando?: FormaEsperandoOMestre[]
  /** R5 (lote de 01/11): gastou a reação no contador e não reage até a vez dele. Ausente = reage. */
  semReacao?: true
  /**
   * R1 (lote de 01/11): os lembretes da marca DESTE atirador ("Marcar o
   * alvo? Pagar SP · Teste · Agora não"). O custo e o teste a tela lê da
   * ficha dele (`passivaDaMarca`); responde por `batalha.marcar`. Ausente = nenhum.
   */
  marcas?: MarcaParaJogador[]
  /**
   * REQUISITOS E (§7.2): os pedidos de ajuda deste personagem. `pede` = ele pediu (o "Esperando..." e
   * os avisos de recusa, prazo e cancelamento); `responde` = pediram a ele (o "Aceitar / Recusar").
   * Ausente = nenhum.
   */
  ajudas?: AjudaParaJogador[]
  /**
   * A peça "De pé": o personagem DELE caiu a 0 e a mesa espera a resposta ("Você caiu. Ativar X?"). `tecnicas` = os ids das
   * técnicas abertas naquela hora; o preço, o dado e os turnos a tela lê da ficha dele. Ausente = nenhuma pergunta.
   */
  queda?: { tokenId: string; tecnicas: string[] }
  /** A peça "De pé": o personagem DELE já caiu a 0 nesta batalha (o "Só abre quando" aberto depois da queda). Ausente = não. */
  jaCaiu?: true
  /** O "Só abre quando": quantos ELE já derrubou, só os números (nunca quem). Ausente = nenhum, ou a ficha não conta. */
  derrubados?: ContaDeDerrubados
  /**
   * Fase 8: os itens com efeito da mochila DESTE personagem (as vagas sem
   * efeito não vêm), com a frase e o que a mira precisa; nunca as peças do
   * efeito (`itensParaJogador`). Ausente = nenhum.
   */
  itens?: ItemParaJogador[]
}

/** R1: um lembrete da marca como a tela do atirador o mostra. */
export interface MarcaParaJogador {
  id: string
  /** O token de quem atirou (dele). */
  tokenId: string
  alvoTokenId: string
  /** A passiva da marca (Olhar Artístico). */
  cartaoId: string
}

/** Invocação F3: um invocado do dono, como a tela dele o mostra. */
/** C6: uma forma pedida esperando o mestre, como o dono a vê (sem números). */
export interface FormaEsperandoOMestre {
  /** O id da pendência (`decisao_<uuid>`). */
  id: string
  cartaoId: string
  /** O nome da forma ("Sulong"). */
  nome: string
}

export interface InvocacaoDoDono {
  /** O id da pendência (`invocacao_<uuid>`) ou o tokenId do invocado posto. */
  id: string
  cartaoId: string
  /** A chave da opção (`lerInvocacao`), para contar o máximo dela. */
  opcao: string
  /** O nome no mapa ("Lobo"). */
  nome: string
  /** O nome da opção na ficha ("LOBOS COMUNS"). */
  rotulo: string
  posto: boolean
}

/** Invocação F3: teto da lista do dono (as pendências da mesa + um bando cheio). */
export const INVOCACOES_DO_DONO_MAX = INVOCACOES_PENDENTES_MAX + MEMBROS_DO_BANDO_MAX

export interface ReacaoParaJogador {
  golpeId: string
  /** A ficha DELE que reage. */
  tokenId: string
  /** O nome de quem ataca, como a tela dele o mostra (ou `ATACANTE_FORA_DA_VISTA`). */
  atacante: string
  /** O nome do golpe. */
  nome: string
  /** O dano que chega nele; `null` = golpe sem dano. */
  dano: number | null
  /** Q4: o dano vai direto ao HP. */
  perfurante?: true
  /** Só com `perfurante`, quando é parcial: quanto do dano vai direto ao HP (1 a 99). */
  perfuracao?: number
  /** Conserto das fichas F1: golpe Overload (o d20 não defende; só outra Overload). Ausente = golpe comum. */
  overload?: true
  /** F2 (revisão da fatia E): golpe Surpresa que espera a técnica que vale contra ela (o d20 não defende). Ausente = golpe comum. */
  surpresa?: true
  rolagem?: RolagemDaReacao
  /**
   * Rework das habilidades (D3): as saídas que a raça de quem ATACOU tira de quem reage ("quem o dono
   * acerta não pode desviar" tira a Esquiva). A tela dele esconde o botão; o host já recusa. Ausente =
   * o atacante não tira nada (ou host de antes, que não manda: o botão aparece e o host recusa).
   */
  semSaidas?: SaidaDaReacao[]
  /**
   * F2 (fatia B, o "perto" do Aplauso): a ficha DELE que pode rebater no
   * lugar do alvo `tokenId` (que pode ser de outro). Ausente = a ficha que
   * reage é o próprio alvo.
   */
  por?: string
}

export interface AlvoParaJogador {
  tokenId: string
  d20?: number
  total?: number
  saida?: SaidaDaReacao
}

export interface GolpeParaJogador {
  golpeId: string
  atacanteTokenId: string
  nome: string
  alvos: AlvoParaJogador[]
  /** Tipos de habilidade F4: o rótulo da opção escolhida ("Cirugia"), até `NOME_DO_GOLPE_MAX`. Ausente = sem escolha. */
  variante?: string
}

export interface ContraParaJogador {
  golpeId: string
  /** A ficha DELE que ganhou a ação. */
  tokenId: string
  /** Quem a atacou, se a tela dele tem a ficha; `null` = fora da vista. L3 (FORA): quem usou a técnica que deu a ação. */
  atacanteTokenId: string | null
  /** L3 (FORA): a técnica que deu a ação, o que ela deixa e se é de graça (`ContraAtaque`). Ausentes = o contra-ataque de hoje. */
  origem?: string
  so?: SoForaDaVez
  deGraca?: true
  /**
   * L7d (p): o ataque de oportunidade: quem fugiu (ou chegou) de perto, se a tela dele tem a ficha (como `atacanteTokenId`).
   * O menu dele o marca na mira e não o confere no alcance. Ausente = não é oportunidade, ou a ficha está fora da vista.
   */
  oportunidade?: string
  /**
   * L3 (FORA): ganha NESTA vez por outra ficha que não a da vez (`contrasQueSeguramAVez`): a Presa pelo Comando da Mira.
   * Com a vez dele, a tela abre o menu dessa ficha, fora da vez, antes de seguir. Ausente = guardado de antes.
   */
  seguraAVez?: true
}

/** O efeito como o jogador o recebe: só com fichas que a tela dele tem. */
export type EfeitoParaJogador = EfeitoDaBatalha

/** O que o host sabe da conexão para montar o recorte. */
export interface ContextoDoJogador {
  playerId: string
  /** As fichas (tokens) dele: `ownership[playerId]`. */
  meusTokens: ReadonlySet<string>
  /** tokenId → nome, das fichas que a tela dele TEM agora. Fora daqui, a carta não sai. */
  tokensNoRecorte: ReadonlyMap<string, string>
  /**
   * 0.6.39: tokenId → o nome que a ficha tem AGORA no mapa do mestre. O disfarce é o nome da tela diferente DESTE, e não do
   * que a luta guardou: a ficha renomeada com a luta aberta não virou disfarce. Ausente (o site, a Arena) = vale o guardado.
   */
  nomesNoMapa?: ReadonlyMap<string, string>
  /** 0.6.39: tokenId → o nome com que os jogadores leem a ficha de perto (`PonteDaBatalha.nomesDePerto`). Ausente = vale a tela. */
  nomesDePerto?: ReadonlyMap<string, string>
  /** 0.6.39: as fichas do lado dele que o mestre não disfarçou (`comOsDoMeuLado`): em vulto, seguem inteiras na batalha. */
  doMeuLado?: ReadonlySet<string>
  /** Os personagens ligados às fichas dele. */
  meusPersonagens: ReadonlySet<string>
  /** `aliadosDe(meusPersonagens, equipes, personagens)`. */
  aliados: ReadonlySet<string>
  equipes: readonly Equipe[] | undefined
  /** Todos os personagens do mundo (para o tipo e a vida). */
  personagens: readonly Personagem[]
  sistema: SistemaDeRpg | null
  /** LC-2 (i): as condições que o mestre criou (o catálogo da pasta). Ausente = nenhuma (o robô, a Arena, o site). */
  condicoesCriadas?: readonly CondicaoPropria[]
  /**
   * Transformações (M4b, pendência 15): a mesa tem mestre (a LAN). A vez da ficha dele com a forma no controle do mestre ou
   * do robô (D7) é do mestre: `minhaVez` falso e a faixa "o mestre comanda". Ausente = como antes (o site, a Arena, o robô:
   * sem mestre, a vez segue do dono).
   */
  comMestre?: true
}

/** Teto de cartas no fio (o mesmo número de fichas que o recorte aguenta com folga). */
export const CARTAS_PARA_JOGADOR_MAX = 200
/** Teto do nome da carta no fio: o nome do token é livre, e o fio não. */
export const NOME_NA_CARTA_MAX = 80
/** Personagens dele em `meus` (uma mesa não chega perto). */
export const MEUS_NO_COMBATE_MAX = 16
/** Técnicas em `recargas` e em `usos` de um personagem. */
export const CARTOES_NO_COMBATE_MAX = 200
/** O atacante que a tela dele não tem. */
export const ATACANTE_FORA_DA_VISTA = 'Alguém fora da sua vista'
/**
 * O atacante que a tela dele tem SEM nome ("Nome para os jogadores: nenhum", o vulto). O fio exige nome com 1 letra
 * ou mais: com o nome vazio, o leitor recusava o estado inteiro e a caixa REAÇÃO não abria (sessão de 09/12/2026).
 */
export const ATACANTE_SEM_NOME = 'Alguém'
/** F3: imagens de forma em `aparencias` (uma por ficha com carta no recorte). */
export const APARENCIAS_MAX = CARTAS_PARA_JOGADOR_MAX
