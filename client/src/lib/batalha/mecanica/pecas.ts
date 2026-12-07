import type { Modificador } from '../../personagem'
import { ehTipoDeAura, type TipoDeAura } from '../../auras'
import { NOME_DO_GOLPE_MAX, NOME_DO_SELO_MAX, SAIDAS_DA_TECNICA, type SaidaDaTecnica, type SoForaDaVez } from '../combate'
import type { ComoPagaAMarca } from '../comoMarca'
import { ANULA_DE_PARTIDA, CD_DO_ANULA_MAX, CD_DO_ANULA_MIN, corteLido, excecaoLida, MENOS_DO_ANULA_MAX, NOME_DA_EXCECAO_MAX, SP_DO_ANULA_MAX, VEZES_DO_ANULA_MAX, type ExcecaoDoAnula, type RegraDoAnula } from '../anulaODano'
import type { Numero, NumeroSimples, TipoQueBate } from './modelo'
import { lerAjusteDaCondicao } from '../../condicoes/leitura'
import { FORCA_MAX, FORCA_MIN, PILHAS_MAX, TIPOS_DE_DANO, type AjusteDaCondicao, type CondicaoNaHabilidade, type SaidaDaCondicao } from '../../condicoes/modelo'
import { lerCondicaoNaHabilidade } from '../../condicoes/variacao'
import { valeEmDoGolpeLido } from '../requisitos/ler'
import type { ValeEmDoGolpe } from '../requisitos/modelo'
import { lerSoSe, type SoSe } from '../requisitos/soSe'

/**
 * AS PEÇAS DA VERSÃO 5 (rework do editor de habilidades, E1; docs/design/habilidades-rework/PLANO.md
 * D1 a D3, protótipo aprovado `prototipo.html`, `PECAS` e `pecaNova`). A `mecanica` da versão 5 é a 4
 * com a lista `pecas`: as famílias do protótipo, menos o Acumulador, que mora no `cartao.acumulador`
 * (D9). Cada peça guarda só o que difere do padrão (`PECA_DE_PARTIDA`, o `pecaNova` do protótipo):
 * o leitor completa o resto e `pecaParaGuardar` tira o que é igual ao padrão.
 *
 * Tudo ou nada, como as outras peças: família desconhecida, chave desconhecida ou número fora da faixa
 * = a mecânica inteira é inválida (o cartão fica à mão). O motor nunca lê a peça crua: a tradução para
 * a linha da tabela à mão (`MecanicaAMao`) mora em `leitura.ts` (D3), e o "Muda atributo" vira selo dos
 * Efeitos na leitura do motor (`pecasParaOMotor`, `golpe.ts`).
 *
 * Fora da peça, de propósito (uma coisa, um lugar): os usos por batalha da forma (`limite.usosPorBatalha`
 * da mecânica), a defesa da reação que devolve (`reacao.defesa`), a técnica que a forma libera (o
 * requisito B3 da técnica liberada, D8) e o acumulador (`cartao.acumulador`, D9). A tela da peça mostra
 * e muda esses lugares.
 *
 * API pública (estável para E2 a E7):
 * - tipos: `FamiliaDaPeca`, `PecaDaMecanica` e uma interface por família (`PecaPergunta` ... `PecaDevolve`),
 *   `CondicaoDaPeca`, `RespostaDaPeca`, `PerguntaDaPeca`, `ElementoDaPeca`, `EfeitoDoGatilho`,
 *   `QuandoOGatilhoDispara`, `ModDaForma`, `ItemDoStatus`; condições personalizáveis (mecânica 7):
 *   `PedidoDaCondicaoPosta` e `MarcaDaForma`;
 * - dados: `FAMILIAS_DAS_PECAS` (a ordem da tela), `PECA_DE_PARTIDA`, `ELEMENTOS_DE_FABRICA`,
 *   `NOME_DA_FADIGA`, `ATRIBUTO_DA_VELOCIDADE` e os tetos (`PECAS_MAX` ...);
 * - funções: `lerPecas` (nunca lança), `pecaNova`, `pecaParaGuardar`, `pecasParaGuardar`, `pecasDo`,
 *   `motivoDasPecasComOUso`, `lerPedidoDaCondicao` (nunca lança; o selo dos Efeitos usa o mesmo).
 *
 * Puro: sem store, sem rede.
 */

// ─── Os tetos ───────────────────────────────────────────────────────────────

/** Teto de peças numa mecânica. */
export const PECAS_MAX = 8
/** Teto de gatilhos ("Dispara sozinha") numa passiva; as outras famílias entram uma vez só. */
export const GATILHOS_MAX = 5
/** Até 3 perguntas por técnica, de 2 a 6 respostas cada (decisão 8 do protótipo). */
export const PERGUNTAS_MAX = 3
export const RESPOSTAS_POR_PERGUNTA_MIN = 2
export const RESPOSTAS_POR_PERGUNTA_MAX = 6
/** O texto da pergunta e o aviso ao mestre (os tetos do protótipo). */
export const TEXTO_DA_PERGUNTA_MAX = 60
export const AVISO_DO_GATILHO_MAX = 80
/** Nomes curtos: resposta, elemento, grupo da forma, criatura. */
export const NOME_CURTO_MAX = 24
/** Teto do id de atributo (o mesmo `ATRIBUTO_MAX` do modelo). */
export const ATRIBUTO_DA_PECA_MAX = 64
/** M1: teto da CD do teste da Marca (o mesmo `CD_MAX` do modelo, que importa este arquivo). */
export const CD_DA_MARCA_MAX = 99
/** M3 (D6): o teto do id da forma dona da Passiva (o id do cartão). */
const ID_DA_FORMA_MAX = 120
/** Elementos do Imbuir: os 7 de fábrica e alguns próprios. */
export const ELEMENTOS_MAX = 10
export const EFEITOS_DO_GATILHO_MAX = 5
export const MODS_DA_FORMA_MAX = 8
export const ITENS_DO_STATUS_MAX = 6
/** Turnos de uma condição posta por peça. */
export const TURNOS_DA_PECA_MAX = 20
/** O corte de dano da Passiva de raça: de 1 a 100% (pedido de 27/11/2026; antes ia até 90). */
export const CORTE_DA_RACA_MAX = 100

/** O nome da condição comum que a forma deixa no dono quando acaba (D10; a E5 a põe no catálogo de fábrica). */
export const NOME_DA_FADIGA = 'Fadiga'
/** "Velocidade" nas peças = a Agilidade que ordena a vez (D10, como na Ignição: `agilidadeDe`, turnos.ts). */
export const ATRIBUTO_DA_VELOCIDADE = 'velocidade'
/** O id do atributo que a Velocidade mexe no motor. */
const ATRIBUTO_DA_AGILIDADE = 'agilidade'

/** Os nomes dos atributos que as peças oferecem (`ATRIBUTOS` do protótipo). Fora da lista, o id com a 1ª letra maiúscula. */
const NOMES_DOS_ATRIBUTOS: Readonly<Record<string, string>> = {
  forca: 'Força',
  agilidade: 'Agilidade',
  percepcao: 'Percepção',
  resistencia: 'Resistência',
  intuicao: 'Intuição',
  espirito: 'Espírito',
  carisma: 'Carisma',
  determinacao: 'Determinação',
  velocidade: 'Velocidade',
  ca: 'CA',
  escudo: 'Escudo',
  sp: 'SP',
  vida: 'Vida',
  dano: 'Dano',
  alcance: 'Alcance',
}

/** O nome do atributo da peça na frase e na fórmula ("Determinação * 50 / 100"). */
export function nomeDoAtributoDaPeca(id: string): string {
  return NOMES_DOS_ATRIBUTOS[id] ?? `${id.charAt(0).toLocaleUpperCase('pt-BR')}${id.slice(1)}`
}

/** O id que o motor mexe: a Velocidade é a Agilidade (D10); o resto passa igual. */
export function atributoNoMotor(id: string): string {
  return id === ATRIBUTO_DA_VELOCIDADE ? ATRIBUTO_DA_AGILIDADE : id
}

// ─── Os tipos ───────────────────────────────────────────────────────────────

/** As famílias guardadas na `mecanica` (o Acumulador do protótipo mora no `cartao.acumulador`, D9). */
export type FamiliaDaPeca = 'pergunta' | 'imbuir' | 'gatilho' | 'raca' | 'transformacao' | 'status' | 'diminui' | 'marca' | 'invocacao' | 'devolve' | 'valor' | 'resiste' | 'seloPelasRespostas' | 'ligada' | 'reageComoSempre'

/**
 * As famílias na ordem da tela (`ORDEM_DAS_PECAS` do protótipo, sem o Acumulador). Kit magnético: os Valores da ficha e o
 * Resiste no fim; a migração das habilidades (P5), o Selo pelas respostas depois deles.
 */
export const FAMILIAS_DAS_PECAS: readonly FamiliaDaPeca[] = ['pergunta', 'imbuir', 'gatilho', 'raca', 'transformacao', 'status', 'diminui', 'marca', 'invocacao', 'devolve', 'valor', 'resiste', 'seloPelasRespostas', 'ligada', 'reageComoSempre']

/**
 * Kit magnético (PLANO.md D7, E3): contra o quê o teste é ("teste contra deslocamento"), no teste da técnica, no do
 * selo e no do Mover (sempre "deslocamento"). A peça Resiste da passiva dá vantagem ou imunidade nos testes da
 * categoria (`lib/batalha/resiste.ts`). Mora aqui (e não em `modelo.ts`) porque `modelo.ts` já lê as peças daqui.
 */
export type CategoriaDoTeste = 'deslocamento' | 'desarme' | 'derrubar'
/** As categorias, na ordem da tela. */
export const CATEGORIAS_DO_TESTE: readonly CategoriaDoTeste[] = ['deslocamento', 'desarme', 'derrubar']
/** Teto das casas do Mover (da técnica e da resposta da Pergunta). */
export const CASAS_DO_MOVER_MAX = 12
/** Teto da CD do "testa sempre" do Resiste. */
export const CD_DO_RESISTE_MAX = 40

/** Kit magnético (PLANO.md D8): teto de valores na peça "Valores da ficha" e do número de cada um. */
export const VALORES_MAX = 6
export const VALOR_DA_FICHA_MAX = 999
/** As palavras que a fórmula já lê (o dano da arma e o da bala): nunca nome de valor. */
export const NOMES_QUE_NAO_SAO_VALOR: readonly string[] = ['arma', 'dano da arma', 'dano de arma', 'dano do arma', 'dano da bala', 'mod', 'x']

/**
 * Condições personalizáveis (docs/design/condicoes-personalizaveis/PLANO.md D6, mecânica 7): o que quem põe a condição
 * pede dela, no Efeito selo e em toda `CondicaoDaPeca`. Tudo opcional; ausente = hoje (1 pilha, força x1, a regra da
 * condição pelo nome). O igual ao padrão (1 pilha, força 1, "só o nome" desligado) é lido como ausente.
 */
export interface PedidoDaCondicaoPosta {
  /** "Aplica N pilhas": de 2 a `PILHAS_MAX` (lib/condicoes/modelo.ts); o teto da condição corta na hora. Só vale na que soma pilha. */
  pilhas?: number
  /** "Força xN": de 2 a `FORCA_MAX`; multiplica o que `pilhasMultiplicam` da condição diz, não conta no teto. */
  forca?: number
  /** "Só o nome (sem a regra de X)": a condição posta não traz regra nenhuma, nem a de fábrica pelo nome. Sem pilhas nem força. */
  semRegra?: true
}

/** Uma condição que a peça põe: o nome (o comportamento vem dele, como no selo dos Efeitos) e por quantos turnos de quem a tem. */
export interface CondicaoDaPeca extends PedidoDaCondicaoPosta {
  nome: string
  turnos: number
  /**
   * LC-2 (PENDENCIAS das condições personalizáveis, nº 5): "Ajustar só nesta habilidade", a variação da condição do
   * nome, como no selo dos Efeitos (a store a resolve ao pôr, `pedidoComACondicao`). Não junta com o "só o nome".
   * Mecânica 9 (`precisaDaVersao9`).
   */
  ajuste?: AjusteDaCondicao
  /**
   * LC-3c (PENDENCIAS das condições personalizáveis, nº 5, parte 5 da LC-3): "+ Criar condição nova" na peça, a condição
   * inteira morando nela (como a `propria` do selo dos Efeitos), com o nome da peça. Uma só entre ela, o ajuste e o "só o
   * nome". Mecânica 9 (`precisaDaVersao9`).
   */
  propria?: CondicaoNaHabilidade
}

/** Uma resposta da Pergunta na hora: o que ela muda no golpe. */
export interface RespostaDaPeca {
  nome: string
  /** Troca como o golpe bate (o selo e a perfuração do tipo, `mecanica/golpe.ts`). Ausente = não troca. */
  bate?: TipoQueBate
  /** Soma no dano de cada alvo (negativo tira); 0 = não muda. */
  dano: number
  /** A condição que deixa no acerto; ausente = nenhuma. */
  condicao?: CondicaoDaPeca
  /** A parte do dano que passa do Escudo, de 0 (nada) a 100 (tudo). */
  perfuracao: number
  /**
   * Kit magnético (E3): a resposta puxa (`perto`) ou empurra (`longe`) o alvo N casas (a Polaridade: Atração e
   * Repulsão), com o teste, a colisão e a condição do efeito Mover da técnica, se houver. Ausente = não move: na
   * técnica cuja Pergunta move em alguma resposta, a resposta sem `mover` tira o Mover do golpe.
   */
  mover?: MoverDaResposta
  /**
   * L10 do laboratório (PCU): a resposta custa +N de SP ou de HP, cobrado com a técnica (soma no custo dela). A que quem
   * usa não paga fica apagada na mira, e o host a recusa. Ausente = de graça, como antes. Versão 13; as balas (L10e), 14.
   */
  custo?: CustoDaResposta
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P1): a fórmula do dano no lugar da da técnica com
   * esta resposta (o fogo que troca a conta). O `dano` (+N) soma por cima. Ausente = a fórmula da técnica, como antes.
   */
  formula?: string
  /**
   * P1: a forma (o id do cartão da Transformação da ficha) com que esta resposta NÃO vale: com ela ligada, a mira tira a
   * resposta e o host a recusa (`respostaVetada`). Uma por técnica. Ausente = vale sempre, como antes.
   */
  naoValeCom?: string
}

/**
 * L10 (PCU): o preço de uma resposta da Pergunta. L10e: `balas` = mais N balas da bala com que a técnica atira (a do
 * pedido), além da do tiro; sem bala contada, não há o que gastar.
 */
export interface CustoDaResposta {
  recurso: RecursoDaResposta
  valor: number
}
/** L10 (PCU) e L10e: do que a resposta cobra. */
export type RecursoDaResposta = 'sp' | 'hp' | 'balas'
export const RECURSOS_DA_RESPOSTA: readonly RecursoDaResposta[] = ['sp', 'hp', 'balas']
/** L10e: o preço da resposta como se lê, num lugar só (o rótulo da mira e a frase do editor): "20 HP", "2 balas", "1 bala". */
export function precoDaResposta(custo: CustoDaResposta): string {
  if (custo.recurso === 'balas') return `${custo.valor} ${custo.valor === 1 ? 'bala' : 'balas'}`
  return `${custo.valor} ${custo.recurso === 'sp' ? 'SP' : 'HP'}`
}
/** L10 (PCU): o teto do preço de uma resposta. */
export const CUSTO_DA_RESPOSTA_MAX = 999

/** Kit magnético (E3): o deslocamento que a resposta da Pergunta escolhe. */
export interface MoverDaResposta {
  rumo: 'longe' | 'perto'
  casas: number
}

export interface PerguntaDaPeca {
  texto: string
  respostas: readonly RespostaDaPeca[]
  /**
   * P1 (migração das habilidades): a resposta é ESCOLHA de quem usa (o "Imbuir fogo?"), não um fato do golpe ("acertou o
   * ponto vital?"): o robô Esperto pesa a fórmula que ela troca (`PerguntaNaHora.escolha`). Ausente = fato, como antes.
   */
  escolha?: true
}

/** P1: o teto do id do cartão da forma que veta a resposta (o `naoValeCom`). */
export const ID_DA_FORMA_QUE_VETA_MAX = 80
/** P1: a técnica tem no máximo UMA resposta que a forma ligada veta (a linha da batalha guarda um veto só). */
export function respostasVetadas(perguntas: readonly PerguntaDaPeca[]): number {
  return perguntas.reduce((total, pergunta) => total + pergunta.respostas.filter((resposta) => resposta.naoValeCom !== undefined).length, 0)
}

/** Antes de bater, a batalha pergunta; cada resposta muda o golpe (mecânica 1). */
export interface PecaPergunta {
  tipo: 'pergunta'
  perguntas: readonly PerguntaDaPeca[]
  /** NPC: vale a primeira resposta, ou o mestre responde. */
  npc: 'primeira' | 'mestre'
}

export type IdDoElemento = 'fogo' | 'gelo' | 'eletricidade' | 'veneno' | 'luz' | 'trevas' | 'vento'

/** Um elemento que o dono pode pôr no golpe. Os de fábrica completam o que faltar pela `ELEMENTOS_DE_FABRICA`. */
export interface ElementoDaPeca {
  /** O de fábrica, ou `proprio` (nome do mestre; mais de um, desde que com nomes diferentes). */
  id: IdDoElemento | 'proprio'
  nome: string
  /** O dano a mais (negativo tira). */
  dano: number
  condicao?: CondicaoDaPeca
  /** O SP que o golpe com o elemento custa ("Não" é sempre grátis). */
  sp: number
  /** O alvo reage com desvantagem. */
  desvantagem: boolean
}

/** A cada golpe do dono, com a técnica "Ligar e manter" ligada, ele escolhe um elemento (mecânica 2). Só os elementos ligados entram. */
export interface PecaImbuir {
  tipo: 'imbuir'
  elementos: readonly ElementoDaPeca[]
  /** Kit magnético (PLANO.md D4, lacuna 14): em que golpes a pergunta "Imbuir?" vem (o filtro de golpe). Ausente = todo golpe, como antes. */
  valeEm?: ValeEmDoGolpe
  /**
   * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, P6): vale SEM ligar a técnica, em todo golpe do
   * dono (Atacar e técnicas) enquanto o cartão está na ficha, com UM elemento sem condição e sem "Vale em": a pergunta
   * "Imbuir <elemento>? (+N de dano, -M SP)" (`linha.emTodoGolpe`). Em qualquer jeito de usar. Ausente = só com a técnica
   * "Ligar e manter" ligada, como antes. Versão 15.
   */
  sempre?: true
}

/** P6: o Imbuir sem ligar pede um elemento só (a pergunta de todo golpe é "Sim ou Não"). */
export const ELEMENTOS_DO_IMBUIR_SEMPRE = 1

/**
 * Migração das habilidades (P5): o selo pelas respostas. Ao usar, a batalha pergunta quantos turnos (número de `minimo` a
 * `maximo`) e, com `atributo`, qual atributo ganha (as `opcoes`) e o quanto (a `formula`, lida na ficha de quem usa); o selo
 * `nome` sai com isso (`linha.seloDasRespostas`). `soNosAliados` = o selo só nos aliados marcados e o dano só nos outros
 * (`seloSoNosAliados`). `reforcaOAtacar` = enquanto o selo posto por este cartão está num aliado, o Atacar do dono vira
 * `golpes` golpes, cada um com a `formula` a mais no dano e a `condicao` no acerto (`ataqueBasico`). Uma por técnica.
 */
export interface PecaSeloPelasRespostas {
  tipo: 'seloPelasRespostas'
  nome: string
  natureza: 'buff' | 'debuff'
  turnos: { minimo: number; maximo: number }
  atributo?: { opcoes: readonly string[]; formula: string }
  soNosAliados?: true
  reforcaOAtacar?: { golpes: number; formula: string; condicao: CondicaoDaPeca }
}

/** P5: tetos do Selo pelas respostas (os turnos perguntados, os atributos oferecidos, os golpes do Atacar reforçado, a fórmula). */
export const TURNOS_DO_SELO_PERGUNTADO_MAX = 99
export const ATRIBUTOS_DO_SELO_MAX = 8
export const GOLPES_DO_ATACAR_REFORCADO_MAX = 5
export const FORMULA_DA_PECA_MAX = 200

/**
 * Quando o gatilho dispara (`GATILHOS` do protótipo). Pedido de 27/11/2026: `aoSerAtingido` = "Ao ser
 * atingido (antes do dano)", que dispara dentro do golpe, sozinho, e só leva o "Anula o dano". L5 do laboratório (GAT):
 * `aoDerrubar` = quem bate leva alguém a 0; `aoEsquivar` = desviou do golpe (a reação deu "esquiva").
 */
export type QuandoOGatilhoDispara = 'inicio' | 'comeco' | 'rodada' | 'vidaAbaixo' | 'aoReceber' | 'aoAcertar' | 'aoCair' | 'aoSerAtingido' | 'aoDerrubar' | 'aoEsquivar' | 'inimigoEntra' | 'inimigoSai'

/**
 * L7 do laboratório (PER, o "perto"): o inimigo que, andando, entra a até N casas do dono ou sai de perto dele (estava a
 * até N casas e ficou mais longe). O `n` do gatilho são as casas. Só o andar conta (decisão do Claude, a regra clássica do
 * ataque de oportunidade): o empurrão, o puxão e o salto levam a ficha, não a fazem andar.
 */
export const GATILHOS_DE_PERTO: readonly QuandoOGatilhoDispara[] = ['inimigoEntra', 'inimigoSai']

/** L7 (PER): o teto do "a até N casas" do perto. */
export const CASAS_DO_PERTO_MAX = 12

/**
 * L5 do laboratório (GAT): de quem é o acontecimento que dispara o gatilho. Ausente = do próprio dono (o de antes);
 * `criaturas` = de um invocado ou companion dele; `aliado` = de um aliado na luta a até `casas` casas (sem mapa, vale).
 */
export type DeQuemDoGatilho = { tipo: 'criaturas' } | { tipo: 'aliado'; casas: number }

/** L5 (GAT): os gatilhos que vêm de um acontecimento com alguém (o "de quem" só vale neles). */
export const GATILHOS_COM_DE_QUEM: readonly QuandoOGatilhoDispara[] = ['vidaAbaixo', 'aoReceber', 'aoAcertar', 'aoCair', 'aoDerrubar', 'aoEsquivar']

/** L5 (GAT): o teto do "aliado a até N casas". */
export const CASAS_DO_DE_QUEM_MAX = 30

/** O gatilho que dispara antes do dano, no golpe (o único que leva o "Anula o dano"). */
export const GATILHO_ANTES_DO_DANO: QuandoOGatilhoDispara = 'aoSerAtingido'

/**
 * L5c do laboratório (a Pele de Pedra do Kael): no "Ao ser atingido (antes do dano)", o "Age fora da vez" com "só a
 * técnica X" é o "Liga a forma X": a forma liga dentro do golpe, antes dos cortes, e o mesmo golpe já sai cortado.
 */
export function ligaAFormaAntesDoDano(efeito: EfeitoDoGatilho | undefined): efeito is Extract<EfeitoDoGatilho, { tipo: 'foraDaVez' }> & { acao: SoForaDaVez & object } {
  return efeito !== undefined && efeito.tipo === 'foraDaVez' && typeof efeito.acao === 'object'
}

/** O que o gatilho faz (`EFEITOS_DO_GATILHO` do protótipo). `anula` = "Anula o dano (toma 0)", só no `aoSerAtingido`. */
export type EfeitoDoGatilho =
  | { tipo: 'atributo'; atributo: string; valor: number; turnos: number }
  | { tipo: 'recuperar'; recurso: 'hp' | 'sp'; valor: number; turnos: number }
  | { tipo: 'escudo'; valor: number }
  /**
   * Pedido de 07/12/2026 (a condição que dura até ser gasta): `ateTirar` = a condição posta pelo gatilho fica até alguém
   * tirar (a técnica que a gasta, o mestre, o fim da batalha), no lugar dos turnos da peça. Mecânica 16.
   */
  | { tipo: 'condSi'; condicao: CondicaoDaPeca; ateTirar?: true }
  | { tipo: 'condAlvo'; condicao: CondicaoDaPeca; ateTirar?: true }
  | { tipo: 'aviso'; texto: string }
  | ({ tipo: 'anula' } & RegraDoAnula)
  /**
   * L5 do laboratório (GAT): o "Age fora da vez" do gatilho: o dono ganha uma ação na hora (o contra-ataque de hoje,
   * generalizado na L3): qualquer, só o Atacar (o golpe grátis) ou só a técnica X (ligar a forma, chamar a invocação).
   */
  | { tipo: 'foraDaVez'; acao: 'qualquer' | SoForaDaVez; deGraca: boolean }

/** Quando algo acontece, faz o efeito sem gastar ação (mecânica 3; só na passiva). */
export interface PecaGatilho {
  tipo: 'gatilho'
  quando: QuandoOGatilhoDispara
  /** A rodada ("na rodada N") ou a % da vida ("abaixo de N%"); nos outros gatilhos não conta. */
  n: number
  /** L7 (PER, versão 13): `umaPorRodada` = 1 vez por rodada (o ataque de oportunidade), em todo gatilho. */
  vezes: 'sempre' | 'umaPorBatalha' | 'umaPorRodada'
  /** "Pergunta antes de disparar" (o "Ativar / Agora não" de hoje); desligado = dispara sozinha, com Desfazer (D6). */
  pergunta: boolean
  /** Só no "Ao cair": em vez de cair, fica com esta vida. Ausente = cai. */
  ficaCom?: number
  /**
   * Kit magnético (docs/design/kit-magnetico/PLANO.md E2): só dispara no golpe que passa no filtro de golpe de
   * todos (o "Alvo Polarizado só corpo a corpo"); só nos gatilhos de golpe (`GATILHOS_DE_GOLPE`). Ausente = todo golpe.
   */
  se?: ValeEmDoGolpe
  efeitos: readonly EfeitoDoGatilho[]
  /** L4 (SOS 1, versão 10): o "Enquanto": só dispara enquanto o estado do dono for verdade. Ausente = sempre. */
  soSe?: SoSe
  /** M3 (D6, mecânica 15): a Passiva que a forma (pelo id) mantém por baixo; o editor a mostra só para ler. Ausente = a de sempre. */
  daForma?: { id: string; nome: string }
  /** L5 (GAT, versão 11): de quem é o acontecimento (`GATILHOS_COM_DE_QUEM`). Ausente = do próprio dono. */
  deQuem?: DeQuemDoGatilho
}

/** Kit magnético (E2): os gatilhos que vêm de um golpe, os únicos com o "só em" (o "Ao ser atingido" filtra pelo Anula, E4). */
export const GATILHOS_DE_GOLPE: readonly QuandoOGatilhoDispara[] = ['aoAcertar', 'aoReceber', 'aoDerrubar', 'aoEsquivar']

/** Sempre ligada: corta dano, soma dano, proíbe desviar (mecânica 4; só na passiva). */
export interface PecaRaca {
  tipo: 'raca'
  corta: boolean
  /** A % de todo dano que o dono recebe que cai (antes do Escudo, decisão 13). */
  cortaPorcento: number
  soma: boolean
  somaValor: number
  /** Em que golpes soma: os físicos (Impacto, Cortante, Perfurante) ou só os corpo a corpo. */
  somaEm: 'fisico' | 'corpo'
  naoDesvia: boolean
  /** Quem não pode desviar: o próprio dono (grande demais) ou quem o dono acerta. */
  naoDesviaQuem: 'dono' | 'alvo'
  /** L4 (SOS 1, versão 10): o "Enquanto": a raça só vale enquanto o estado do dono for verdade. Ausente = sempre. */
  soSe?: SoSe
}

/** Um atributo que a forma muda enquanto dura, ou que a Fadiga tira. */
export interface ModDaForma {
  atributo: string
  valor: number
  /**
   * Transformações (M1, D2, mecânica 15): `multiplica` = o `valor` é % do atributo (120 = x1,2; de 101 a 300), feito
   * depois das somas. Só nos atributos da forma (a Fadiga só soma). Ausente = soma, como antes.
   */
  modo?: 'multiplica'
}

/** Transformações (M1, D2): o "multiplica" da forma vai de 101% a 300% (x1,01 a x3). */
export const MULTIPLICA_DA_FORMA_MIN = 101
export const MULTIPLICA_DA_FORMA_MAX = 300
/** Transformações (M1, D1): a Fadiga que tira X% de todos os atributos, de 10% a 90% (o editor nasce com 50). */
export const FADIGA_PORCENTO_MIN = 10
export const FADIGA_PORCENTO_MAX = 90
export const FADIGA_PORCENTO_PADRAO = 50

/** L10b (FRM): quem a área da forma pega em volta de quem a liga (quem liga nunca entra). */
export type QuemNaAreaDaForma = 'inimigos' | 'aliados' | 'todos'
export const QUEM_NA_AREA_DA_FORMA: readonly QuemNaAreaDaForma[] = ['inimigos', 'aliados', 'todos']
/** L10b (FRM): a área da forma vai de 1 a 10 casas, o dano dela de 1 a 999 e o Escudo da forma de 1 a 9.999. */
export const CASAS_DA_FORMA_MAX = 10
export const DANO_DA_FORMA_MAX = 999
export const ESCUDO_DA_FORMA_MAX = 9999
/** L10b (FRM): as saídas da forma no "acaba quando" (a de dano com tipo é uma só por tipo). */
export const SAIDAS_DA_FORMA_MAX = 3

/**
 * L10b (FRM, versão 13): o que a forma faz em volta de quem a liga, ao ligar ou ao acabar. Cada efeito liga e desliga com o
 * valor dele: a condição (pelo nome, por N turnos) e o dano fixo, em quem está a até `casas` casas (de borda a borda), dos
 * inimigos, dos aliados ou de todos. Ao menos um dos dois.
 */
export interface EfeitoDaForma {
  casas: number
  quem: QuemNaAreaDaForma
  condicao?: { nome: string; turnos: number }
  dano?: number
}

/** L10b (FRM): as saídas da condição que a batalha vê acontecer, que também acabam a forma (tomou dano, recebeu cura, agiu). */
export type SaidaDaForma = Extract<SaidaDaCondicao, { tipo: 'dano' | 'cura' | 'agir' }>

/** L10b (FRM): por que a forma acaba sozinha, além do "Dura" e do Desfazer. Cada um liga e desliga; ao menos um. */
export interface FimDaForma {
  /** O Escudo do dono chegou a 0 depois de um dano (o Escudo da forma zerou). Só com o `escudo` da forma. */
  escudoZerou?: true
  saidas?: readonly SaidaDaForma[]
  /** O "Enquanto": a forma acaba quando o estado do dono deixa de valer (conferido depois do dano e na troca de vez). */
  enquanto?: SoSe
}

/**
 * A forma (mecânica 5, D5 e D10): dura alguns turnos, dá ações a mais, muda atributos, marca e deixa a
 * Fadiga no fim. Os `mods` viram os `modificadores` do cartão ao gravar (o app de antes e o site leem
 * por eles); os usos por batalha moram em `limite.usosPorBatalha`.
 */
export interface PecaTransformacao {
  tipo: 'transformacao'
  /** Quantas vezes do dono dura depois da vez em que ligou; 0 = até desligar. */
  dura: number
  /** Ações a mais em cada vez do dono enquanto dura (ataca `acoes + 1` vezes). */
  acoes: number
  mods: readonly ModDaForma[]
  /** O dano recebido, em %: -10 = leva 10% a menos. */
  danoRecebido: number
  deslocamento: number
  /** O teto do deslocamento; 0 = sem teto. */
  deslocamentoMax: number
  /** Formas do mesmo grupo trocam uma pela outra; '' = sem grupo. */
  grupo: string
  /** Só na Overload: os golpes enquanto dura também não erram (só outra Overload defende). */
  naoErra: boolean
  /** Cada acerto do dono deixa uma marca no alvo; o golpe DELE na marca segue a peça Marca de partida (D10: 2× o dano, a marca sai com o golpe). `marcaComo` muda isso. */
  marca: boolean
  /** Quando acaba, vem a Fadiga (`NOME_DA_FADIGA`), por `fadigaTurnos`, tirando `fadigaMods`. `fadigaCond` troca a condição. */
  fadiga: boolean
  fadigaTurnos: number
  fadigaMods: readonly ModDaForma[]
  /**
   * Condições personalizáveis (§1 linha 5, mecânica 7): a marca da forma com as opções da peça Marca. Só com `marca`.
   * Ausente = a de hoje (x2, só do dono, some, 3 turnos, "Marcado", e o "desvia" pelo nome).
   */
  marcaComo?: MarcaDaForma
  /** Condições personalizáveis (§1 linha 6, mecânica 7): "Quando acaba, vem: [condição]", pelo nome. Só com `fadiga`. Ausente = a Fadiga. */
  fadigaCond?: string
  /** L10b (FRM, versão 13): ao ligar, a área em volta de quem liga. Ausente = nada, como antes. */
  aoLigar?: EfeitoDaForma
  /** L10b: o Escudo da forma, somado ao Escudo do dono ao ligar (o Desfazer da linha o tira). Ausente = nenhum. */
  escudo?: number
  /**
   * Transformações (M3, D3, mecânica 15): o Escudo da forma vale o atributo da ficha (a Resistência da Resiliente) no
   * momento em que a forma liga, no lugar do número fixo. Nunca junto do `escudo`. Ausente = o `escudo` (ou nenhum).
   */
  escudoDe?: string
  /** L10b: o "acaba quando". Ausente = só o "Dura" e o Desfazer, como antes. */
  acabaQuando?: FimDaForma
  /** L10b: ao acabar (pelo "Dura", pelo Desfazer ou pelo "acaba quando"), a área em volta do dono. A Fadiga segue nos campos dela. */
  aoAcabar?: EfeitoDaForma
  /**
   * Transformações (M1, D1, mecânica 15): a Fadiga tira X% de TODOS os atributos do sistema (de 10 a 90), pelos turnos
   * dela, no lugar dos `fadigaMods`. A conta usa a ficha sem os bônus da forma, para baixo. HP e SP atuais não mudam.
   * Só com `fadiga`. Ausente = os `fadigaMods` (a Fadiga de antes, -10 de Agilidade).
   */
  fadigaPorcento?: number
  /** M1 (D1): com o `fadigaPorcento`, também o máximo de HP e SP cai X% (o atual acima do novo máximo é cortado e não volta). */
  fadigaMaximos?: true
  /** M1 (D12): "Não deixa desligar antes do fim da batalha": só o Desfazer fica bloqueado (o "Dura", o "acaba quando", a descida e o Encerrar desligam). */
  travada?: true
  /**
   * Transformações (M2, D5, mecânica 15): sem recurso para pagar o custo por vez, a forma desce para a Parte de baixo do
   * grupo E paga o custo dela na mesma vez; sem recurso de novo, desce outra (até a base). Ausente = desce uma Parte sem
   * cobrar, como antes.
   */
  semRecurso?: 'desceECobra'
  /**
   * Transformações (M3, D6, mecânica 15): a forma liga sozinha por este gatilho. Um lugar só: o dono edita aqui, e o app cria
   * e mantém a Passiva por baixo (`PecaGatilho.daForma`, "Age fora da vez, só a técnica <forma>"). Ausente = não liga sozinha.
   */
  ligaSozinha?: LigaSozinha
  /**
   * Transformações (M4, D8, mecânica 15): a aura que a ficha mostra enquanto a forma está ligada, no lugar da do token e sem
   * gravar no token (`auraNaTela`, lib/auras.ts). Ao acabar, a de antes volta sozinha. Ausente = a forma não mexe na aura.
   */
  aura?: TipoDeAura
  /**
   * M4 (D7, mecânica 15): quem decide as ações da ficha com a forma ligada. 'mestre': o jogador não age (o host recusa, com o
   * motivo); 'robo': no começo da vez, o app ataca o mais perto. Ausente = o dono, como antes.
   */
  controle?: ControleDaForma
  /** M4 (D7): o descontrolado bate também no aliado mais perto (o tipo Descontrole liga). Só com `controle`. */
  atacaAliados?: true
}

/** M4 (D7): quem controla a ficha com a forma ligada, além do dono. */
export type ControleDaForma = 'mestre' | 'robo'
export const CONTROLES_DA_FORMA: readonly ControleDaForma[] = ['mestre', 'robo']

/** M3 (D6): o gatilho da forma que liga sozinha (os campos da peça Gatilho). */
export interface LigaSozinha {
  quando: QuandoOGatilhoDispara
  n: number
  vezes: 'sempre' | 'umaPorBatalha' | 'umaPorRodada'
  pergunta: boolean
}

/** Uma linha do "Muda atributo". */
export interface ItemDoStatus {
  atributo: string
  /** Fixo, ou uma parte de outro atributo de quem usa (`porcento`% de `de`). */
  modo: 'fixo' | 'formula'
  valor: number
  porcento: number
  de: string
  /** Por alguns turnos, até o fim da batalha, ou para sempre (grava na ficha: o app lembra o mestre). */
  dura: 'turnos' | 'batalha' | 'permanente'
  turnos: number
}

/** Soma ou tira atributo do dono ou de um aliado (mecânica 6: vira o selo dos Efeitos na leitura do motor). */
export interface PecaStatus {
  tipo: 'status'
  quem: 'si' | 'aliado' | 'todos'
  itens: readonly ItemDoStatus[]
  /**
   * L4 (SOS 1, versão 10): na passiva, os números valem no dono enquanto o estado dele for verdade (o Limiar Sangrento:
   * +20 de Força enquanto a vida estiver abaixo de 30%), conferidos a cada leitura. Só na passiva. Ausente = sempre.
   */
  soSe?: SoSe
}

/** Ao acertar, o alvo perde atributo de uma vez, por turno ou a partir de um turno (mecânica 8, D10). */
export interface PecaDiminui {
  tipo: 'diminui'
  /** O atributo; `ATRIBUTO_DA_VELOCIDADE` = a Agilidade que ordena a vez. */
  atributo: string
  modo: 'fixo' | 'porcento'
  valor: number
  /** De uma vez (por `dura` turnos), a cada turno (somando), ou depois de `depoisDe` turnos. */
  ritmo: 'umaVez' | 'cadaTurno' | 'depois'
  dura: number
  depoisDe: number
  depoisVezes: 'uma' | 'cada'
  teto: boolean
  tetoValor: number
  /** Volta ao normal depois de `voltaEm` turnos do golpe, no fim da batalha, ou quando tirarem a condição. */
  volta: 'turnos' | 'batalha' | 'curar'
  voltaEm: number
  /** O nome da condição no alvo. */
  nome: string
  /**
   * Condições personalizáveis (§1 linha 7, mecânica 7): a condição no alvo é só o nome, sem a regra da de fábrica
   * dele (o "Lento" sem o "só ação simples"). Ausente = "Com a regra de Lento", como hoje; a peça nova nasce com ele.
   */
  semRegra?: true
}

/** Deixa uma marca no alvo; o próximo golpe nela dá mais dano. */
export interface PecaMarca {
  tipo: 'marca'
  quando: 'aoAcertar' | 'pergunta' | 'tiro'
  /** Só no "pergunta": o SP para marcar e o teste ('' = sem teste). */
  paga: number
  teste: string
  /**
   * Migração das habilidades (M1): a CD do `teste` (1 a `CD_DA_MARCA_MAX`), só na passiva com teste: a batalha rola d20 + o
   * atributo contra ela. Ausente = sem CD, como antes (o teste é da mesa: só o "rolei fora").
   */
  cd?: number
  /**
   * Pedido de 27/11/2026 ("paga x e/ou passa num teste"): com os dois, 'e' = paga E passa; 'ou' = quem marca
   * escolhe na hora (pagar OU fazer o teste). Ausente = 'e', como antes (`lib/batalha/comoMarca.ts`).
   */
  como?: ComoPagaAMarca
  nome: string
  /**
   * O próximo golpe na marca dá `vezes` × o dano (de 1 a 5). Na 6, o 1 só com `vantagem` (a marca que só dá vantagem);
   * condições personalizáveis (§1 linha 4, mecânica 7): o 1 vale sozinho (1 = não multiplica; a marca sem nada é aviso, não erro).
   */
  vezes: number
  quem: 'dono' | 'todos'
  some: boolean
  turnos: number
  /**
   * Migração das habilidades (rodada 3): a marca dura até ser usada, sem prazo de turnos (o "Marcado" da passiva de texto):
   * os `turnos` ficam guardados e não contam. Só com `some` (sai no golpe que a aproveita). Ausente = vence nos `turnos`, como antes.
   */
  ateUsada?: true
  /** Kit magnético (PLANO.md E1, lacuna 6): o golpe de quem aproveita sai com vantagem (o marcado reage com desvantagem). Ausente = não. */
  vantagem?: true
  /** Kit magnético: só o golpe que passa neste filtro aproveita a marca (o "só corpo a corpo"). Ausente = todo golpe. */
  so?: ValeEmDoGolpe
  /**
   * Condições personalizáveis (§1 linha 3, D2, mecânica 7): o marcado desvia com desvantagem. Ausente = a peça de antes,
   * em que o nome decide como hoje (o "Marcado" desvia, pela de fábrica): `desviaComDesvantagem` (lib/condicoes/fabrica.ts)
   * lê isso. A peça nova nasce com `false` (`pecaNova`): nada vem escondido pelo nome.
   */
  desvDesv?: boolean
}

/** Condições personalizáveis (§1 linha 5): a marca da forma (`PecaTransformacao.marcaComo`), com as opções da peça Marca. */
export type MarcaDaForma = Pick<PecaMarca, 'nome' | 'vezes' | 'quem' | 'some' | 'turnos' | 'vantagem' | 'so' | 'desvDesv'>

/** Kit magnético (PLANO.md D8): um valor da ficha, pelo nome que as fórmulas, o alcance e a área leem. */
export interface ValorDaPeca {
  nome: string
  n: number
}

/** Os valores da ficha ("Campo 2"): qualquer uso, uma por técnica; lidos na hora na ficha de quem usa (`valoresDaFicha`). */
export interface PecaValor {
  tipo: 'valor'
  valores: readonly ValorDaPeca[]
}

/**
 * L2 (laboratório de mecânicas §3.5, versão 8): um número da invocação. O número puro é o fixo de antes (v7); o
 * Número da v8 é a fórmula da ficha de quem invoca ("Espírito x 5") ou por carga, lido na hora do Invocar
 * (`lib/batalha/invocacao.ts`). O `{ fixo }` volta número puro na leitura: o fixo mora num lugar só.
 */
export type NumeroDaInvocacao = number | Numero

/** L2: o tamanho do token do invocado, em casas por lado (1 = 1x1, o de antes). */
export type TamanhoDoInvocado = 1 | 2 | 3
export const TAMANHOS_DO_INVOCADO: readonly TamanhoDoInvocado[] = [1, 2, 3]

/**
 * L2: a força do Ultra. Ausente = os comuns juntos + 1 (decisão 10, o de antes); `vezes` = N vezes o comum (vida,
 * dano e anda); os números próprios = vida, dano e anda do Ultra, sem conta.
 */
export type ForcaDoUltra = { vezes: number } | { vida: NumeroDaInvocacao; dano: NumeroDaInvocacao; casas: number }

/**
 * L2 (§3.1, frase 1): a ficha do invocado. `bestiario` = a de um NPC da aventura (o id dele); `copia` = a de quem
 * invoca. Com molde, a vida da peça é a vida dele e as técnicas são as do molde (`tecnicas`); a ficha que não está mais
 * na mesa nasce a criatura simples de sempre (só o Golpe).
 */
export type MoldeDoInvocado = { bestiario: string } | { copia: true }

/**
 * L2 (§3.2, "Reação"): o desvio sozinho, d20 + N. `mod` = o N da peça. G1 (sobra da L2): com `atributo` e molde, o N é o
 * modificador desse atributo na ficha do molde (metade do rank, a regra do teste da Marca: `modificadorDoTeste`), lido no
 * Colocar e congelado no invocado; sem molde (a criatura simples), vale o `mod`. Sem `atributo`, o de sempre: o `mod`.
 */
export interface DesvioDoInvocado {
  mod: number
  atributo?: string
}

/** O teto do id do atributo do desvio (os ids do sistema são curtos: "agilidade"). */
const ATRIBUTO_DO_DESVIO_MAX = 40

/**
 * L2 (§3.1, frase 5): quanto dura. `vezes` = N vezes do dono depois da vez em que nasceu (contadas como a duração da
 * forma); `'ligada'` = enquanto a técnica "Ligar e manter" estiver ligada. Ausente = até o fim da batalha.
 * Transformações (M3, D4, mecânica 15): `'forma'` = enquanto a forma da mesma mecânica estiver ligada (somem todos quando ela acaba).
 */
export type DuracaoDoInvocado = { vezes: number } | 'ligada' | 'forma'

/** L2: teto do movimento do invocado (o `BLOCOS_DO_INVOCADO_MAX` do motor). */
export const CASAS_DO_INVOCADO_MAX = 99
/** L2: quantos nascem por uso e o teto do "N vezes o comum". */
export const POR_USO_MAX = 6
export const VEZES_DO_ULTRA_MAX = 6
/** L2: as condições "ao nascer". */
export const CONDICOES_AO_NASCER_MAX = 3
/** L2: o N do "desvia sozinho, d20 + N". */
export const MOD_DO_DESVIO_MAX = 30
/** L2: as técnicas do molde que o invocado leva ("só estas, até 3"). */
export const TECNICAS_DO_MOLDE_MAX = 3
/** L2: o N do "dura N vezes do dono" (o teto dos turnos das peças). */
export const VEZES_DO_INVOCADO_MAX = 20
/** L2: o teto do id do NPC do molde e das técnicas escolhidas (o id gravado na ficha). */
const ID_DO_MOLDE_MAX = 120
/**
 * L2: teto da imagem própria (`data:image/...`), o mesmo da foto que sai na rede (`TOKEN_PHOTO_SEND_MAX_CHARS`,
 * lib/tokenPhoto.ts; não importado aqui porque esta pasta vai embutida no Worker).
 */
export const IMAGEM_DA_PECA_MAX = 48_000
const IMAGEM_DA_PECA = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/
/** L2: teto da fórmula de um número da invocação (o `FORMULA_MAX` de modelo.ts). */
const FORMULA_DA_INVOCACAO_MAX = 200

/**
 * Chama uma criatura com vida, dano e limite de quantas. L2 (versão 8, toda chave nova é opcional e ausente = o de
 * antes, §3.4): a imagem e o tamanho do token, quantas nascem por uso, o desvio sozinho, as condições ao nascer, o
 * "some quando o dono cai" e a força, o nome, a imagem e o tamanho do Ultra.
 */
export interface PecaInvocacao {
  tipo: 'invocacao'
  nome: string
  vida: NumeroDaInvocacao
  dano: NumeroDaInvocacao
  /** O MOVIMENTO por vez do bando, de 0 a 99 (0 = fica parado). A v7 dizia "blocos que ocupa", e o motor sempre leu como movimento. */
  casas: number
  max: number
  /** Concentração (×); 0 = não usa. A v7 aceita até 5 e o motor lê no máximo 3 (`CARGA_MAX`). */
  concentracao: number
  ultra: boolean
  carga: number
  /** v8: a imagem do token (`data:image/...`); ausente = a do cartão. */
  imagem?: string
  /** v8: ocupa 2x2 ou 3x3; ausente = 1x1. */
  tamanho?: 2 | 3
  /** v8: quantos nascem por uso, de 2 a 6; ausente = 1. Os que passam do máximo não nascem. */
  porUso?: number
  /** v8: a carga exigida NÃO é gasta; ausente = gasta toda (o de antes). */
  gastaCarga?: false
  /** v8: desvia sozinho com d20 + N (o host rola na hora); ausente = não reage (a pílula "Não reage"). */
  reage?: DesvioDoInvocado
  /** v8: as condições que ganha ao nascer (até 3). */
  aoNascer?: readonly CondicaoDaPeca[]
  /** v8: o bando sai quando o dono cai. */
  someComODono?: true
  /** v8: a força do Ultra; ausente = os comuns juntos + 1. */
  ultraForca?: ForcaDoUltra
  /** v8: o nome do Ultra; ausente = "Ultra <nome>". */
  ultraNome?: string
  /** v8: a imagem do Ultra; ausente = a do comum. */
  ultraImagem?: string
  /** v8: o tamanho do Ultra; ausente = o do comum. */
  ultraTamanho?: TamanhoDoInvocado
  /** v8: ao entrar, o Ultra NÃO tira os comuns; ausente = tira (o de antes). */
  ultraTiraComuns?: false
  /** v8: a carga do Ultra NÃO é gasta; ausente = gasta toda (o de antes). */
  ultraGastaCarga?: false
  /** v8: a ficha do invocado (NPC do bestiário ou cópia de quem invoca); ausente = a criatura simples (só o Golpe). */
  molde?: MoldeDoInvocado
  /** v8 (só com molde): as técnicas do molde que ele leva, pelo id (até 3; vazia = nenhuma, só o Atacar); ausente = todas. */
  tecnicas?: readonly string[]
  /** v8: o jogador dono de quem invoca joga a vez do bando (na LAN); ausente = o mestre. */
  comanda?: 'dono'
  /** v8: nasce colado no dono, sem o clique do Colocar; ausente = onde o mestre clicar. */
  nasce?: 'colado'
  /** v8: N vezes do dono ou enquanto a técnica estiver ligada (só na "Ligar e manter"); ausente = até o fim. */
  dura?: DuracaoDoInvocado
  /**
   * Transformações (M3, D4, mecânica 15): só com a peça Transformação na mesma mecânica: cada ataque do dono com a forma
   * ligada chama um (até o `max`), em vez de nascer ao usar. Ausente = nasce ao usar, como antes.
   */
  porAtaque?: true
  /**
   * Transformações (M3b, D4, mecânica 15): o dano do 1º golpe de cada um (o Lobo da Caçada: a Percepção de quem invoca);
   * depois dele, o `dano`. Ausente = o `dano` desde o 1º golpe, como antes.
   */
  primeiroDano?: NumeroDaInvocacao
}

/** L3 (o Devolve combinável): de que parte sai o que volta: o golpe inteiro, o que quem reage tomou, ou o que a defesa segurou. */
export type DeOndeVolta = 'golpe' | 'tomou' | 'segurou'
export const DE_ONDE_VOLTA: readonly DeOndeVolta[] = ['golpe', 'tomou', 'segurou']
/** L3: só se a defesa anular o golpe (desviou: o d20 passou, ou a defesa "Anula"), ou só se não anular. */
export type QuandoVolta = 'desviou' | 'naoDesviou'
export const QUANDO_VOLTA: readonly QuandoVolta[] = ['desviou', 'naoDesviou']
/** L3: a parte que volta, em %. */
export const PORCENTO_DO_DEVOLVE_MAX = 100

/**
 * Na reação: devolve dano em quem bateu (o dano recebido ÷ `divide`, mais o atributo `soma`). A parte
 * que a reação segura mora em `reacao.defesa` da mecânica; com `escolha`, o jogador escolhe na hora entre
 * defender e devolver.
 *
 * L3 (o Devolve combinável, versão 10 da mecânica): com `porcento`, `de`, `quando` ou `revida`, a peça é a nova
 * (`devolveCombinavel`): volta N% do golpe inteiro, do que tomou ou do que a defesa segurou (mais a `soma`), ou "revida
 * com um golpe"; só quando o `quando` deixa; e a `escolha` vira "só defender, ou defender e devolver". Sem nenhuma das
 * quatro, a peça é a de antes e lê igual (o "Devolver" toma o golpe inteiro e devolve o que ficou ÷ `divide`).
 */
export interface PecaDevolve {
  tipo: 'devolve'
  escolha: boolean
  divide: number
  /** O atributo de quem reage somado ao que volta; '' = nada. */
  soma: string
  /** L3: volta esta parte (1 a 100%) de `de`, no lugar do ÷ `divide`; ausente = o ÷ de antes. */
  porcento?: number
  /** L3: de onde sai o que volta; ausente = o que quem reage tomou (o de antes). */
  de?: DeOndeVolta
  /** L3: ausente = sempre. */
  quando?: QuandoVolta
  /** L3: no lugar do dano, revida com um golpe (o contra-ataque de hoje: uma ação a mais na hora, e quem atacou reage). */
  revida?: true
  /**
   * L5f (DEV (a), versão 13): a parte em % volta como um golpe de quem reagiu em quem atacou, que espera a reação dele
   * (como o golpe do contra-ataque); ausente = volta direto, sem reação. Só com `porcento` e sem `revida`.
   */
  comReacao?: true
  /**
   * Migração das habilidades (P10, versão 15): o REBATE. Na saída Contra, quem reage não toma o golpe e o dano que chegou,
   * mais a `soma` (o atributo de quem reage), volta em quem atacou (a linha `rebate` da tabela à mão). `perto`: a área em
   * volta de quem reage onde o golpe Overload em QUALQUER alvo também pergunta a ele (o "sim" anula o golpe naquele alvo).
   * Não junta com as outras voltas (`porcento`, `de`, `quando`, `revida`) nem com a defesa da Reação; `escolha` e `divide`
   * não valem nele. Ausente = a peça de antes.
   */
  doQueChega?: RebateDaPeca
}

/** P10: a área do "perto" do rebate: o quadrado de lado N à frente de quem reage, ou o raio de N casas em volta. */
export type PertoDoRebate = { tipo: 'frente'; lado: number } | { tipo: 'raio'; casas: number }
/** P10: o rebate da peça Devolve; sem `perto`, só quando o golpe é em quem reage. */
export interface RebateDaPeca {
  perto?: PertoDoRebate
}
/** P10: o teto do lado (ou do raio) do "perto". */
export const PERTO_DO_REBATE_MAX = 15

/**
 * L3 (laboratório, o Devolve o golpe combinável): o que volta em quem atacou depois da defesa. `porcento` (1 a 100) de
 * `de`, ou, sem ele, `de` ÷ `divididoPor`; mais o atributo `soma` de quem reage (lido na ficha dele). Com `revida`, no
 * lugar do dano, quem reage ganha o golpe fora da vez (o contra-ataque de hoje; quem atacou reage a ele). Só quando o
 * `quando` deixa: `desviou` = a defesa anulou o golpe (o d20 passou, ou "Anula").
 */
export interface VoltaDoGolpe {
  porcento?: number
  divididoPor: number
  de: DeOndeVolta
  quando: QuandoVolta | 'sempre'
  revida: boolean
  soma?: string
  /** L5f (DEV (a)): o que volta vira um golpe em quem atacou, que reage a ele; ausente = direto, sem reação. */
  comReacao?: true
}

/** L3: o que volta em palavras, para o botão da caixa REAÇÃO e o resumo: "devolve o golpe inteiro + Força (só se desviar)". */
export function textoDaVolta(volta: VoltaDoGolpe): string {
  const quando = volta.quando === 'desviou' ? ' (só se desviar)' : volta.quando === 'naoDesviou' ? ' (só se não desviar)' : ''
  if (volta.revida) return `revida com um golpe${quando}`
  const soma = volta.soma === undefined ? '' : ` + ${volta.soma}`
  const deQue = volta.de === 'golpe' ? 'do golpe' : volta.de === 'segurou' ? 'do que segurou' : 'do que tomou'
  const reage = volta.comReacao === true ? ' (quem atacou reage)' : ''
  if (reage !== '') return `devolve ${volta.porcento === PORCENTO_DO_DEVOLVE_MAX && volta.de === 'golpe' ? 'o golpe inteiro' : `${volta.porcento ?? 0}% ${deQue}`}${soma}${reage}${quando}`
  if (volta.porcento === undefined) return `devolve ${volta.de === 'golpe' ? 'o golpe' : volta.de === 'segurou' ? 'o que segurou' : 'o que tomou'} ÷ ${volta.divididoPor}${soma}${quando}`
  if (volta.porcento === PORCENTO_DO_DEVOLVE_MAX && volta.de === 'golpe') return `devolve o golpe inteiro${soma}${quando}`
  return `devolve ${volta.porcento}% ${deQue}${soma}${quando}`
}

/** L3: a peça Devolve nova (alguma das quatro opções da versão 10); sem elas, a de antes. */
export function devolveCombinavel(peca: PecaDevolve): boolean {
  return peca.porcento !== undefined || peca.de !== undefined || peca.quando !== undefined || peca.revida === true
}

/** O acumulador da ficha (o id, ou o nome quando a peça veio do catálogo), como nos requisitos. */
export interface AcumuladorDaPeca {
  id?: string
  nome: string
}

/**
 * Kit magnético (PLANO.md D7, E3): só na passiva. Nos testes contra as categorias de `contra`, quem tem a passiva rola
 * com vantagem (`vantagem`) ou passa sem rolar (`imune`). `enquanto` = só com o acumulador da ficha no nível ou acima (a
 * Âncora Magnética: Carga 1 ou mais); `testaSempre` = até o deslocamento sem teste pede um teste a ela (o atributo
 * contra a CD fixa; passou, não é movida).
 */
export interface PecaResiste {
  tipo: 'resiste'
  contra: readonly CategoriaDoTeste[]
  como: 'vantagem' | 'imune'
  enquanto?: { acumulador: AcumuladorDaPeca; nivel: number }
  testaSempre?: { atributo: string; cd: number }
  /**
   * L4 (SOS 1, versão 10): o "Enquanto" com os estados do dono (o mesmo componente do "Só se"). O `enquanto` de antes
   * continua gravado igual e é lido como o estado "contador" deste mesmo componente (`leitura.ts`). Ausente = sempre.
   */
  soSe?: SoSe
}

/** Migração das habilidades (rodada 2, M2): o teto das opções do Ativar, do "a partir da rodada N" e do HP/SP a cada vez. */
export const OPCOES_DA_LIGADA_MAX = 3
export const RODADA_DA_LIGADA_MAX = 99
export const RECURSO_A_CADA_VEZ_MAX = 999

/** M2: uma opção do Ativar além da principal: o selo leva só os mods dela e a marca da opção (o nome é a chave do pedido). */
export interface OpcaoDaLigada {
  nome: string
  mods: readonly ModDaForma[]
}

/** M2: o que o Aplicar faz no começo de cada vez do dono, enquanto a passiva está ligada: HP e SP (negativo tira) e os mods. */
export interface ACadaVezDaLigada {
  hp: number
  sp: number
  /** Somam no MESMO selo da passiva a cada Aplicar, sem fim (Força +5, +5, +5 = +15), em vez de um selo novo por vez. */
  mods: readonly ModDaForma[]
}

/**
 * Migração das habilidades (rodada 2, M2): "Liga à mão", a passiva que o dono ATIVA (como a passiva de texto de hoje):
 * o Ativar vale em qualquer rodada, cobra o custo e conta os usos da mecânica e põe UM selo da passiva até desligar
 * (natureza passiva), no dono (alvo "si") ou no oponente escolhido. O nome e os mods do selo principal vêm do 1º selo
 * dos Efeitos (sem ele, o nome da passiva). Tudo opcional: `lembra` = o lembrete do Ativar ("a partir da rodada N" ou
 * "vida abaixo de N%"; ausente = só à mão); `aCadaVez` = o Aplicar do começo da vez; `opcoes` = as opções do Ativar.
 * Não junta com o Dispara sozinha nem com a Marca (cada uma tem o próprio Ativar). Versão 15.
 */
export interface PecaLigada {
  tipo: 'ligada'
  lembra?: { quando: 'rodada' | 'vidaAbaixo'; n: number }
  aCadaVez?: ACadaVezDaLigada
  opcoes?: readonly OpcaoDaLigada[]
}

/**
 * Migração das habilidades (rodada 2, M3): "Reage como sempre", a técnica de reação SEM defesa própria (a "Reação/Ação
 * Simples" de texto de hoje): na caixa REAÇÃO ela dá as saídas de partida de toda técnica de reação (o d20, esquivar,
 * defender, contra-atacar, tomar cheio), pagando o custo e a recarga da mecânica, e o efeito dela não roda na reação.
 * `sugerida` = a saída que já vem marcada no botão (e a que o robô usa); ausente = nenhuma marcada (quem reage escolhe).
 * Só na técnica "no lugar da reação" (ou na vez e no lugar da reação), sem a defesa montada nem o Devolve. Versão 15.
 */
export interface PecaReageComoSempre {
  tipo: 'reageComoSempre'
  sugerida?: SaidaDaTecnica
}

export type PecaDaMecanica = PecaPergunta | PecaImbuir | PecaGatilho | PecaRaca | PecaTransformacao | PecaStatus | PecaDiminui | PecaMarca | PecaInvocacao | PecaDevolve | PecaValor | PecaResiste | PecaSeloPelasRespostas | PecaLigada | PecaReageComoSempre

/** A peça de uma família. */
export type PecaDa<F extends FamiliaDaPeca> = Extract<PecaDaMecanica, { tipo: F }>

// ─── Os padrões (o `pecaNova` do protótipo) ────────────────────────────────

/** Os 7 elementos de fábrica (`ELEMENTOS` do protótipo). A cor e o ícone são da tela (`components/batalha/editor/pecas/registro.ts`). */
export const ELEMENTOS_DE_FABRICA: readonly (ElementoDaPeca & { id: IdDoElemento })[] = [
  { id: 'fogo', nome: 'Fogo', dano: 10, condicao: { nome: 'Queimando', turnos: 3 }, sp: 5, desvantagem: false },
  { id: 'gelo', nome: 'Gelo', dano: 5, condicao: { nome: 'Congelado', turnos: 2 }, sp: 5, desvantagem: true },
  { id: 'eletricidade', nome: 'Eletricidade', dano: 10, condicao: { nome: 'Eletrizado', turnos: 2 }, sp: 5, desvantagem: false },
  { id: 'veneno', nome: 'Veneno', dano: 5, condicao: { nome: 'Envenenado', turnos: 3 }, sp: 5, desvantagem: false },
  { id: 'luz', nome: 'Luz', dano: 5, condicao: { nome: 'Cego', turnos: 1 }, sp: 10, desvantagem: false },
  { id: 'trevas', nome: 'Trevas', dano: 10, condicao: { nome: 'Enfraquecido', turnos: 2 }, sp: 10, desvantagem: false },
  { id: 'vento', nome: 'Vento', dano: 5, sp: 5, desvantagem: true },
]

const IDS_DOS_ELEMENTOS: readonly IdDoElemento[] = ELEMENTOS_DE_FABRICA.map((elemento) => elemento.id)

function elementoDeFabrica(id: IdDoElemento): ElementoDaPeca {
  const achado = ELEMENTOS_DE_FABRICA.find((elemento) => elemento.id === id)
  // A lista de ids sai da própria tabela: todo id dela tem a linha.
  if (achado === undefined) throw new Error(`elemento de fábrica sem linha: ${id}`)
  return achado
}

/** O que cada família traz ao nascer (o `pecaNova` do protótipo, sem os ids da tela). */
export const PECA_DE_PARTIDA: { readonly [F in FamiliaDaPeca]: PecaDa<F> } = {
  pergunta: {
    tipo: 'pergunta',
    perguntas: [
      {
        texto: 'Como o golpe bate?',
        respostas: [
          { nome: 'Impacto', bate: 'impacto', dano: 0, condicao: { nome: 'Atordoado', turnos: 1 }, perfuracao: 0 },
          { nome: 'Perfurante', bate: 'perfurante', dano: 0, perfuracao: 100 },
          { nome: 'Cortante', bate: 'cortante', dano: -5, condicao: { nome: 'Sangrando', turnos: 3 }, perfuracao: 0 },
        ],
      },
    ],
    npc: 'primeira',
  },
  imbuir: { tipo: 'imbuir', elementos: [elementoDeFabrica('fogo'), elementoDeFabrica('gelo')] },
  gatilho: { tipo: 'gatilho', quando: 'comeco', n: 2, vezes: 'sempre', pergunta: false, efeitos: [{ tipo: 'recuperar', recurso: 'hp', valor: 10, turnos: 1 }] },
  raca: { tipo: 'raca', corta: true, cortaPorcento: 30, soma: true, somaValor: 20, somaEm: 'fisico', naoDesvia: false, naoDesviaQuem: 'dono' },
  transformacao: {
    tipo: 'transformacao',
    dura: 3,
    acoes: 1,
    mods: [{ atributo: 'agilidade', valor: 20 }],
    danoRecebido: 0,
    deslocamento: 0,
    deslocamentoMax: 0,
    grupo: '',
    naoErra: true,
    marca: false,
    fadiga: true,
    fadigaTurnos: 2,
    fadigaMods: [{ atributo: 'agilidade', valor: -10 }],
  },
  status: { tipo: 'status', quem: 'si', itens: [{ atributo: 'forca', modo: 'fixo', valor: 10, porcento: 50, de: 'determinacao', dura: 'turnos', turnos: 3 }] },
  diminui: { tipo: 'diminui', atributo: ATRIBUTO_DA_VELOCIDADE, modo: 'fixo', valor: 10, ritmo: 'umaVez', dura: 3, depoisDe: 1, depoisVezes: 'cada', teto: false, tetoValor: 20, volta: 'turnos', voltaEm: 3, nome: 'Lento' },
  marca: { tipo: 'marca', quando: 'aoAcertar', paga: 40, teste: 'percepcao', nome: 'Marcado', vezes: 2, quem: 'dono', some: true, turnos: 3 },
  invocacao: { tipo: 'invocacao', nome: 'Lobo', vida: 80, dano: 20, casas: 1, max: 2, concentracao: 0, ultra: false, carga: 3 },
  devolve: { tipo: 'devolve', escolha: true, divide: 7, soma: 'forca' },
  valor: { tipo: 'valor', valores: [{ nome: 'Campo', n: 2 }] },
  resiste: { tipo: 'resiste', contra: ['deslocamento'], como: 'vantagem' },
  seloPelasRespostas: { tipo: 'seloPelasRespostas', nome: 'Bênção', natureza: 'buff', turnos: { minimo: 1, maximo: 3 } },
  ligada: { tipo: 'ligada' },
  reageComoSempre: { tipo: 'reageComoSempre' },
}

/**
 * Condições personalizáveis (E2): a peça nova nasce sem nada escondido pelo nome. A Marca nasce sem o "desvia com
 * desvantagem" e o Diminui sem a regra de Lento, os dois gravados (a peça de antes, sem a chave, segue pelo nome).
 * O padrão do disco (`PECA_DE_PARTIDA`) não muda: é ele que diz o que falta na peça guardada.
 */
const PECA_NOVA: { readonly [F in FamiliaDaPeca]: PecaDa<F> } = {
  ...PECA_DE_PARTIDA,
  marca: { ...PECA_DE_PARTIDA.marca, desvDesv: false },
  diminui: { ...PECA_DE_PARTIDA.diminui, semRegra: true },
}

/** A peça nova da família, com o padrão (o editor põe na lista). */
export function pecaNova<F extends FamiliaDaPeca>(familia: F): PecaDa<F> {
  return PECA_NOVA[familia]
}

/** As peças de uma família, na ordem da lista. */
export function pecasDo<F extends FamiliaDaPeca>(pecas: readonly PecaDaMecanica[] | undefined, familia: F): PecaDa<F>[] {
  return (pecas ?? []).filter((peca): peca is PecaDa<F> => peca.tipo === familia)
}

/**
 * D5: os `modificadores` que a peça Transformação dá ao cartão (a Velocidade é a Agilidade); a última
 * peça vale, como no motor. `null` = a mecânica não tem a peça. Gravados pelo texto gerado (o Salvar do
 * editor), pelo "+ Transformação" e pelo "Pôr em" do catálogo: a forma ligada os aplica, e o app de antes,
 * o site e a Arena já os leem. Rodada 2 (motor-5): `recursoDaChave` troca a chave do status ('vida', 'sp') pelo recurso do
 * sistema (`recursoDaChaveDaPeca`); sem ela, a chave passa igual (a forma nova de partida não mexe em recurso).
 */
export function modificadoresDaPecaDaForma(mecanica: { readonly pecas?: readonly PecaDaMecanica[] }, recursoDaChave: (chave: string) => string = (chave) => chave): Modificador[] | null {
  const forma = pecasDo(mecanica.pecas, 'transformacao').at(-1)
  const chave = (atributo: string): string => recursoDaChave(atributoNoMotor(atributo))
  // M1 (D2): o "multiplica" vai como `vezes` com delta 0 (o app de antes e o site leem 0: a forma fica sem o bônus, nada quebra).
  return forma === undefined ? null : forma.mods.map((mod) => (mod.modo === 'multiplica' ? { atributo: chave(mod.atributo), delta: 0, vezes: mod.valor } : { atributo: chave(mod.atributo), delta: mod.valor }))
}

// ─── A leitura ──────────────────────────────────────────────────────────────

/** O que a leitura das peças dá. Nunca lança: a peça torta volta com o motivo em português simples. */
export type PecasLidas = { ok: true; pecas: readonly PecaDaMecanica[] } | { ok: false; motivo: string }

class PecaTorta extends Error {}

function torta(motivo: string): never {
  throw new PecaTorta(motivo)
}

type Cru = Readonly<Record<string, unknown>>

function registro(valor: unknown, onde: string): Cru {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) torta(`${onde} não é uma peça`)
  return { ...valor }
}

function soChaves(peca: Cru, permitidas: readonly string[], onde: string): void {
  const sobra = Object.keys(peca).find((chave) => !permitidas.includes(chave))
  if (sobra !== undefined) torta(`${onde} tem "${sobra}", que este app não conhece`)
}

function umDe<T extends string>(valor: unknown, opcoes: readonly T[], onde: string): T {
  const achada = opcoes.find((opcao) => opcao === valor)
  if (achada === undefined) torta(`${onde} fora da lista`)
  return achada
}

function inteiro(valor: unknown, minimo: number, maximo: number, onde: string): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < minimo || valor > maximo) torta(`${onde} precisa ser inteiro de ${minimo} a ${maximo}`)
  return valor
}

/** Texto numa linha; `vazio` = aceita '' (o "sem grupo", o "sem teste"). */
function texto(valor: unknown, maximo: number, onde: string, vazio = false): string {
  if (typeof valor !== 'string' || valor.length > maximo || /[\r\n]/.test(valor) || (!vazio && valor.trim().length === 0)) torta(`${onde} precisa ter ${vazio ? 'até' : `de 1 a`} ${maximo} letras, numa linha`)
  return valor
}

function simOuNao(valor: unknown, onde: string): boolean {
  if (typeof valor !== 'boolean') torta(`${onde} precisa ser sim ou não`)
  return valor
}

function lista(valor: unknown, minimo: number, maximo: number, onde: string): unknown[] {
  if (!Array.isArray(valor)) torta(`${onde} não é uma lista`)
  if (valor.length < minimo || valor.length > maximo) torta(`${onde} precisa ter de ${minimo} a ${maximo}`)
  return valor
}

const BATIDAS: readonly TipoQueBate[] = ['impacto', 'cortante', 'perfurante']
const ONDE: Readonly<Record<FamiliaDaPeca, string>> = {
  pergunta: 'a Pergunta na hora',
  imbuir: 'o Imbuir',
  gatilho: 'o Dispara sozinha',
  raca: 'a Passiva de raça',
  transformacao: 'a Transformação',
  status: 'o Muda atributo',
  diminui: 'o Diminui atributo',
  marca: 'a Marca',
  invocacao: 'a Invocação',
  devolve: 'o Devolve o golpe',
  valor: 'os Valores da ficha',
  resiste: 'o Resiste',
  seloPelasRespostas: 'o Selo pelas respostas',
  ligada: 'o Liga à mão',
  reageComoSempre: 'o Reage como sempre',
}

/** O filtro de golpe da peça (o mesmo leitor do acumulador); torto = a peça inteira é inválida. */
function valeEm(valor: unknown, onde: string): ValeEmDoGolpe {
  return valeEmDoGolpeLido(valor) ?? torta(`${onde}: o "vale em" está torto`)
}

/** As chaves do pedido (`PedidoDaCondicaoPosta`), para o `soChaves` de quem o lê. */
export const CHAVES_DO_PEDIDO_DA_CONDICAO: readonly string[] = ['pilhas', 'forca', 'semRegra']

/** O pedido da condição posta, estrito; o igual ao padrão sai como ausente (a peça de antes regrava igual). */
function pedidoDaCondicao(peca: Cru, onde: string): PedidoDaCondicaoPosta {
  const pedido: PedidoDaCondicaoPosta = {}
  if (peca.pilhas !== undefined) {
    const pilhas = inteiro(peca.pilhas, 1, PILHAS_MAX, `${onde} (pilhas que aplica)`)
    if (pilhas > 1) pedido.pilhas = pilhas
  }
  if (peca.forca !== undefined) {
    const forca = inteiro(peca.forca, FORCA_MIN, FORCA_MAX, `${onde} (força)`)
    if (forca > FORCA_MIN) pedido.forca = forca
  }
  if (peca.semRegra !== undefined && simOuNao(peca.semRegra, `${onde} (só o nome)`)) {
    if (pedido.pilhas !== undefined || pedido.forca !== undefined) torta(`${onde}: "só o nome" não traz regra, então não tem pilhas nem força`)
    pedido.semRegra = true
  }
  return pedido
}

/** O que `lerPedidoDaCondicao` dá. */
export type PedidoLido = { ok: true; pedido: PedidoDaCondicaoPosta } | { ok: false; motivo: string }

/**
 * Condições personalizáveis (mecânica 7): o pedido da condição posta (`pilhas`, `forca`, `semRegra`) de uma peça crua,
 * pelas mesmas regras da `CondicaoDaPeca`. Nunca lança: o leitor da mecânica (o selo dos Efeitos, a pega da zona, a
 * condição do puxão) transforma o motivo na peça torta dele. As outras chaves da peça ficam com quem chama.
 */
export function lerPedidoDaCondicao(peca: Readonly<Record<string, unknown>>, onde: string): PedidoLido {
  try {
    return { ok: true, pedido: pedidoDaCondicao(peca, onde) }
  } catch (erro) {
    if (erro instanceof PecaTorta) return { ok: false, motivo: erro.message }
    throw erro
  }
}

/** As chaves de uma `CondicaoDaPeca` gravada (a da peça, a da pega da zona e a do puxão), para o `soChaves` de quem a lê. */
export const CHAVES_DA_CONDICAO_DA_PECA: readonly string[] = ['nome', 'turnos', 'ajuste', 'propria', ...CHAVES_DO_PEDIDO_DA_CONDICAO]

/** O que `lerAjusteDaPeca` dá: a variação (ausente = nenhuma) ou o motivo de estar torta. */
export type AjusteDaPecaLido = { ok: true; ajuste: AjusteDaCondicao | undefined } | { ok: false; motivo: string }

/** LC-2 (nº 5): o "Ajustar" de uma `CondicaoDaPeca`, estrito como o do selo; com "só o nome" é torto (uma coisa, um lugar). Nunca lança. */
export function lerAjusteDaPeca(cru: unknown, pedido: PedidoDaCondicaoPosta, onde: string): AjusteDaPecaLido {
  if (cru === undefined) return { ok: true, ajuste: undefined }
  const ajuste = lerAjusteDaCondicao(cru)
  if (ajuste === null) return { ok: false, motivo: `${onde}: o ajuste da condição (só nesta habilidade) está torto` }
  if (pedido.semRegra === true) return { ok: false, motivo: `${onde}: "só o nome" não traz regra, então não tem ajuste` }
  return { ok: true, ajuste }
}

/** O que `lerEscolhaDaPeca` dá: a variação ou a criada (ausentes = a condição pelo nome), ou o motivo de estar torta. */
export type EscolhaDaPecaLida = { ok: true; escolha: Pick<CondicaoDaPeca, 'ajuste' | 'propria'> } | { ok: false; motivo: string }

/**
 * LC-3c (parte 5): o "Ajustar" (`lerAjusteDaPeca`) e o "+ Criar condição nova" (`propria`, com o nome da peça) de uma
 * `CondicaoDaPeca`, pelas mesmas regras do selo dos Efeitos: uma só entre a ajustada, a criada e o "só o nome"; as pilhas
 * pedem a condição que soma pilha. Nunca lança.
 */
export function lerEscolhaDaPeca(peca: Readonly<Record<string, unknown>>, pedido: PedidoDaCondicaoPosta, onde: string): EscolhaDaPecaLida {
  const ajuste = lerAjusteDaPeca(peca.ajuste, pedido, onde)
  if (!ajuste.ok) return ajuste
  if (peca.propria === undefined) return { ok: true, escolha: ajuste.ajuste === undefined ? {} : { ajuste: ajuste.ajuste } }
  const propria = lerCondicaoNaHabilidade(peca.propria)
  if (propria === null) return { ok: false, motivo: `${onde}: a condição criada na técnica está torta` }
  if (propria.nome !== peca.nome) return { ok: false, motivo: `${onde}: a peça e a condição criada na técnica têm nomes diferentes` }
  if (ajuste.ajuste !== undefined || pedido.semRegra === true) return { ok: false, motivo: `${onde}: a condição é uma só (a ajustada, a criada na técnica ou só o nome)` }
  if (pedido.pilhas !== undefined && propria.prazo.deNovo !== 'pilha') return { ok: false, motivo: `${onde}: "aplica N pilhas" só vale na condição que soma uma pilha` }
  return { ok: true, escolha: { propria } }
}

function condicao(valor: unknown, onde: string): CondicaoDaPeca {
  const ondeDela = `${onde} (condição)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, CHAVES_DA_CONDICAO_DA_PECA, ondeDela)
  const pedido = pedidoDaCondicao(peca, ondeDela)
  const escolha = lerEscolhaDaPeca(peca, pedido, ondeDela)
  if (!escolha.ok) torta(escolha.motivo)
  return { nome: texto(peca.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`), turnos: inteiro(peca.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos da condição)`), ...pedido, ...escolha.escolha }
}

function atributo(valor: unknown, onde: string): string {
  return texto(valor, ATRIBUTO_DA_PECA_MAX, `${onde} (atributo)`)
}

function resposta(valor: unknown, onde: string): RespostaDaPeca {
  const peca = registro(valor, onde)
  soChaves(peca, ['nome', 'bate', 'dano', 'condicao', 'perfuracao', 'mover', 'custo', 'formula', 'naoValeCom'], onde)
  const lida: RespostaDaPeca = { nome: texto(peca.nome, NOME_CURTO_MAX, `${onde} (nome)`), dano: inteiro(peca.dano ?? 0, -200, 200, `${onde} (dano)`), perfuracao: inteiro(peca.perfuracao ?? 0, 0, 100, `${onde} (% que passa do Escudo)`) }
  if (peca.bate !== undefined) lida.bate = umDe(peca.bate, BATIDAS, `${onde} (como bate)`)
  if (peca.condicao !== undefined) lida.condicao = condicao(peca.condicao, onde)
  if (peca.mover !== undefined) {
    const mover = registro(peca.mover, `${onde} (move)`)
    soChaves(mover, ['rumo', 'casas'], `${onde} (move)`)
    lida.mover = { rumo: umDe(mover.rumo, ['longe', 'perto'] as const, `${onde} (puxa ou empurra)`), casas: inteiro(mover.casas, 1, CASAS_DO_MOVER_MAX, `${onde} (casas)`) }
  }
  // L10 (PCU): o preço da resposta.
  if (peca.custo !== undefined) {
    const custo = registro(peca.custo, `${onde} (custo)`)
    soChaves(custo, ['recurso', 'valor'], `${onde} (custo)`)
    lida.custo = { recurso: umDe(custo.recurso, RECURSOS_DA_RESPOSTA, `${onde} (custo em)`), valor: inteiro(custo.valor, 1, CUSTO_DA_RESPOSTA_MAX, `${onde} (quanto custa)`) }
  }
  // P1 (migração das habilidades): a fórmula que troca a da técnica e a forma que veta a resposta.
  if (peca.formula !== undefined) lida.formula = texto(peca.formula, FORMULA_DA_RESPOSTA_MAX, `${onde} (fórmula do dano)`)
  if (peca.naoValeCom !== undefined) lida.naoValeCom = texto(peca.naoValeCom, ID_DA_FORMA_QUE_VETA_MAX, `${onde} (não vale com a forma)`)
  return lida
}

/** P1: o teto da fórmula da resposta (o mesmo da fórmula do dano da técnica, `FORMULA_MAX` de modelo.ts). */
const FORMULA_DA_RESPOSTA_MAX = 200

function lerPergunta(peca: Cru, onde: string): PecaPergunta {
  soChaves(peca, ['tipo', 'perguntas', 'npc'], onde)
  const partida = PECA_DE_PARTIDA.pergunta
  const perguntas =
    peca.perguntas === undefined
      ? partida.perguntas
      : lista(peca.perguntas, 1, PERGUNTAS_MAX, `${onde} (perguntas)`).map((item, i): PerguntaDaPeca => {
          const ondeDela = `${onde} (pergunta ${i + 1})`
          const pergunta = registro(item, ondeDela)
          soChaves(pergunta, ['texto', 'respostas', 'escolha'], ondeDela)
          const respostas = lista(pergunta.respostas, RESPOSTAS_POR_PERGUNTA_MIN, RESPOSTAS_POR_PERGUNTA_MAX, `${ondeDela} (respostas)`).map((r, j) => resposta(r, `${ondeDela} (resposta ${j + 1})`))
          if (new Set(respostas.map((r) => r.nome.trim().toLocaleLowerCase('pt-BR'))).size !== respostas.length) torta(`${ondeDela}: duas respostas com o mesmo nome`)
          const lida: PerguntaDaPeca = { texto: texto(pergunta.texto, TEXTO_DA_PERGUNTA_MAX, `${ondeDela} (texto)`), respostas }
          // P1: "a resposta é escolha de quem usa" (sim ou ausente).
          if (pergunta.escolha !== undefined) {
            if (pergunta.escolha !== true) torta(`${ondeDela}: "escolha de quem usa" é sim ou ausente`)
            lida.escolha = true
          }
          return lida
        })
  // P1: a linha da batalha guarda um veto só por técnica.
  if (respostasVetadas(perguntas) > 1) torta(`${onde}: só uma resposta por técnica deixa de valer com uma forma ligada`)
  return { tipo: 'pergunta', perguntas, npc: umDe(peca.npc ?? partida.npc, ['primeira', 'mestre'] as const, `${onde} (NPC)`) }
}

function elemento(valor: unknown, onde: string): ElementoDaPeca {
  const peca = registro(valor, onde)
  soChaves(peca, ['id', 'nome', 'dano', 'condicao', 'sp', 'desvantagem'], onde)
  const id = umDe(peca.id, [...IDS_DOS_ELEMENTOS, 'proprio'] as const, `${onde} (qual elemento)`)
  // O de fábrica completa pela tabela; o próprio nasce neutro (o nome é obrigatório).
  const base: ElementoDaPeca = id === 'proprio' ? { id, nome: '', dano: 0, sp: 0, desvantagem: false } : elementoDeFabrica(id)
  const lido: ElementoDaPeca = {
    id,
    nome: texto(peca.nome ?? base.nome, NOME_CURTO_MAX, `${onde} (nome)`),
    dano: inteiro(peca.dano ?? base.dano, -200, 200, `${onde} (dano)`),
    sp: inteiro(peca.sp ?? base.sp, 0, 200, `${onde} (SP)`),
    desvantagem: simOuNao(peca.desvantagem ?? base.desvantagem, `${onde} (desvantagem)`),
  }
  // `condicao: null` tira a condição de fábrica (o Fogo sem queimar).
  if (peca.condicao === undefined && base.condicao !== undefined) lido.condicao = base.condicao
  else if (peca.condicao !== undefined && peca.condicao !== null) lido.condicao = condicao(peca.condicao, onde)
  return lido
}

function lerImbuir(peca: Cru, onde: string): PecaImbuir {
  soChaves(peca, ['tipo', 'elementos', 'valeEm', 'sempre'], onde)
  // Kit magnético: o "Vale em" do Imbuir (aditivo; "todo golpe" sem etiqueta é o mesmo que sem o campo).
  const vale = peca.valeEm === undefined ? undefined : valeEm(peca.valeEm, onde)
  const comVale = vale === undefined || (vale.em === 'todo' && vale.etiqueta === undefined) ? {} : { valeEm: vale }
  const lida: PecaImbuir = peca.elementos === undefined ? { ...PECA_DE_PARTIDA.imbuir, ...comVale } : { tipo: 'imbuir', elementos: elementosDoImbuir(peca.elementos, onde), ...comVale }
  if (peca.sempre === undefined) return lida
  // P6 (migração das habilidades): o Imbuir sem ligar vira a pergunta de todo golpe do dono, "Sim ou Não" com um número só.
  if (peca.sempre !== true) torta(`${onde}: "vale sem ligar" é sim ou ausente`)
  if (lida.elementos.length !== ELEMENTOS_DO_IMBUIR_SEMPRE) torta(`${onde}: sem ligar, o Imbuir tem um elemento só`)
  if (lida.elementos.some((item) => item.condicao !== undefined)) torta(`${onde}: sem ligar, o elemento não põe condição (tire a condição dele)`)
  if (lida.valeEm !== undefined) torta(`${onde}: sem ligar, o Imbuir vale em todo golpe do dono (tire o "Vale em")`)
  return { ...lida, sempre: true }
}

function elementosDoImbuir(valor: unknown, onde: string): ElementoDaPeca[] {
  const elementos = lista(valor, 0, ELEMENTOS_MAX, `${onde} (elementos)`).map((item, i) => elemento(item, `${onde} (elemento ${i + 1})`))
  const deFabrica = elementos.filter((item) => item.id !== 'proprio').map((item) => item.id)
  if (new Set(deFabrica).size !== deFabrica.length) torta(`${onde}: o mesmo elemento duas vezes`)
  if (new Set(elementos.map((item) => item.nome.trim().toLocaleLowerCase('pt-BR'))).size !== elementos.length) torta(`${onde}: dois elementos com o mesmo nome`)
  return elementos
}

/** P5 (migração das habilidades): o Selo pelas respostas. */
function lerSeloPelasRespostas(peca: Cru, onde: string): PecaSeloPelasRespostas {
  soChaves(peca, ['tipo', 'nome', 'natureza', 'turnos', 'atributo', 'soNosAliados', 'reforcaOAtacar'], onde)
  // O disco guarda só o que difere da peça de partida (`pecaParaGuardar`): o que falta é o dela.
  const partida = PECA_DE_PARTIDA.seloPelasRespostas
  const turnos = registro(peca.turnos ?? partida.turnos, `${onde} (turnos perguntados)`)
  soChaves(turnos, ['minimo', 'maximo'], `${onde} (turnos perguntados)`)
  const minimo = inteiro(turnos.minimo, 1, TURNOS_DO_SELO_PERGUNTADO_MAX, `${onde} (o mínimo de turnos)`)
  const lida: PecaSeloPelasRespostas = {
    tipo: 'seloPelasRespostas',
    nome: texto(peca.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome do selo)`),
    natureza: umDe(peca.natureza ?? partida.natureza, ['buff', 'debuff'] as const, `${onde} (positivo ou negativo)`),
    turnos: { minimo, maximo: inteiro(turnos.maximo, minimo, TURNOS_DO_SELO_PERGUNTADO_MAX, `${onde} (o máximo de turnos)`) },
  }
  if (peca.atributo !== undefined) {
    const atributo = registro(peca.atributo, `${onde} (atributo perguntado)`)
    soChaves(atributo, ['opcoes', 'formula'], `${onde} (atributo perguntado)`)
    const opcoes = lista(atributo.opcoes, 1, ATRIBUTOS_DO_SELO_MAX, `${onde} (os atributos que entram)`).map((item, i) => texto(item, ATRIBUTO_DA_PECA_MAX, `${onde} (atributo ${i + 1})`))
    // A Velocidade é a Agilidade no motor: as duas na lista dariam a mesma resposta.
    if (new Set(opcoes.map(atributoNoMotor)).size !== opcoes.length) torta(`${onde}: o mesmo atributo duas vezes`)
    lida.atributo = { opcoes, formula: texto(atributo.formula, FORMULA_DA_PECA_MAX, `${onde} (o quanto o atributo ganha)`) }
  }
  if (peca.soNosAliados !== undefined) {
    if (peca.soNosAliados !== true) torta(`${onde}: "só nos aliados" é sim ou ausente`)
    lida.soNosAliados = true
  }
  if (peca.reforcaOAtacar !== undefined) {
    const reforco = registro(peca.reforcaOAtacar, `${onde} (Atacar reforçado)`)
    soChaves(reforco, ['golpes', 'formula', 'condicao'], `${onde} (Atacar reforçado)`)
    lida.reforcaOAtacar = {
      golpes: inteiro(reforco.golpes, 1, GOLPES_DO_ATACAR_REFORCADO_MAX, `${onde} (golpes do Atacar)`),
      formula: texto(reforco.formula, FORMULA_DA_PECA_MAX, `${onde} (o dano a mais de cada golpe)`),
      condicao: condicao(reforco.condicao, `${onde} (Atacar reforçado)`),
    }
  }
  return lida
}

const QUANDOS: readonly QuandoOGatilhoDispara[] = ['inicio', 'comeco', 'rodada', 'vidaAbaixo', 'aoReceber', 'aoAcertar', 'aoCair', 'aoSerAtingido', 'aoDerrubar', 'aoEsquivar', 'inimigoEntra', 'inimigoSai']

function excecaoDoAnula(valor: unknown, onde: string): ExcecaoDoAnula {
  return excecaoLida(valor) ?? torta(`${onde}: a exceção é um tipo de dano ou um nome (até ${NOME_DA_EXCECAO_MAX} letras)`)
}

/** O "Anula o dano": os campos que faltam vêm do de partida (`ANULA_DE_PARTIDA`). */
function lerAnula(peca: Cru, onde: string): EfeitoDoGatilho {
  soChaves(peca, ['tipo', 'por', 'vezes', 'paga', 'teste', 'cd', 'como', 'exceto', 'corte'], onde)
  const partida = ANULA_DE_PARTIDA
  const lido: Extract<EfeitoDoGatilho, { tipo: 'anula' }> = {
    tipo: 'anula',
    por: umDe(peca.por ?? partida.por, ['sempre', 'rodada', 'batalha'] as const, `${onde} (limite)`),
    vezes: inteiro(peca.vezes ?? partida.vezes, 1, VEZES_DO_ANULA_MAX, `${onde} (vezes)`),
    paga: inteiro(peca.paga ?? partida.paga, 0, SP_DO_ANULA_MAX, `${onde} (SP para anular)`),
    teste: texto(peca.teste ?? partida.teste, ATRIBUTO_DA_PECA_MAX, `${onde} (teste)`, true),
    cd: inteiro(peca.cd ?? partida.cd, CD_DO_ANULA_MIN, CD_DO_ANULA_MAX, `${onde} (CD)`),
  }
  if (peca.como !== undefined) lido.como = umDe(peca.como, ['e', 'ou'] as const, `${onde} (paga e/ou testa)`)
  if (peca.exceto !== undefined) lido.exceto = excecaoDoAnula(peca.exceto, `${onde} (a não ser que)`)
  // Pedido de 28/11/2026: anular só uma parte (−N de dano ou −X%); sem o campo = tudo, como a peça de antes.
  if (peca.corte !== undefined) lido.corte = corteLido(peca.corte) ?? torta(`${onde} (quanto anula): −N de dano (1 a ${MENOS_DO_ANULA_MAX}) ou −X% (1 a 100)`)
  return lido
}

function efeitoDoGatilho(valor: unknown, onde: string): EfeitoDoGatilho {
  const peca = registro(valor, onde)
  const tipo = umDe(peca.tipo, ['atributo', 'recuperar', 'escudo', 'condSi', 'condAlvo', 'aviso', 'anula', 'foraDaVez'] as const, `${onde} (tipo)`)
  switch (tipo) {
    case 'atributo': {
      soChaves(peca, ['tipo', 'atributo', 'valor', 'turnos'], onde)
      const valorLido = inteiro(peca.valor, -200, 200, `${onde} (quanto sobe)`)
      if (valorLido === 0) torta(`${onde}: o quanto sobe não pode ser 0`)
      return { tipo, atributo: atributo(peca.atributo, onde), valor: valorLido, turnos: inteiro(peca.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`) }
    }
    case 'recuperar':
      soChaves(peca, ['tipo', 'recurso', 'valor', 'turnos'], onde)
      return { tipo, recurso: umDe(peca.recurso, ['hp', 'sp'] as const, `${onde} (vida ou SP)`), valor: inteiro(peca.valor, 1, 500, `${onde} (quanto recupera)`), turnos: inteiro(peca.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`) }
    case 'escudo':
      soChaves(peca, ['tipo', 'valor'], onde)
      return { tipo, valor: inteiro(peca.valor, 1, 500, `${onde} (Escudo)`) }
    case 'condSi':
    case 'condAlvo':
      soChaves(peca, ['tipo', 'condicao', 'ateTirar'], onde)
      if (peca.ateTirar !== undefined && peca.ateTirar !== true) torta(`${onde}: "até tirarem" é ligado ou ausente`)
      return { tipo, condicao: condicao(peca.condicao, onde), ...(peca.ateTirar === true ? { ateTirar: true } : {}) }
    case 'aviso':
      soChaves(peca, ['tipo', 'texto'], onde)
      return { tipo, texto: texto(peca.texto, AVISO_DO_GATILHO_MAX, `${onde} (texto do aviso)`) }
    case 'anula':
      return lerAnula(peca, onde)
    case 'foraDaVez':
      soChaves(peca, ['tipo', 'acao', 'deGraca'], onde)
      return { tipo, acao: acaoDoGatilho(peca.acao, onde), deGraca: simOuNao(peca.deGraca, `${onde} (de graça)`) }
  }
}

/** L5 (GAT): o que o "Age fora da vez" do gatilho deixa: qualquer ação, só o Atacar ou só a técnica X (pelo nome). */
function acaoDoGatilho(valor: unknown, onde: string): 'qualquer' | SoForaDaVez {
  if (typeof valor !== 'object' || valor === null) return umDe(valor, ['qualquer', 'atacar'] as const, `${onde} (o que pode)`)
  const peca = registro(valor, `${onde} (só a técnica)`)
  soChaves(peca, ['tecnica'], `${onde} (só a técnica)`)
  return { tecnica: texto(peca.tecnica, NOME_DO_GOLPE_MAX, `${onde} (o nome da técnica)`) }
}

/** L4 (SOS 1): as peças que levam o "Enquanto" na passiva. */
export type PecaComEnquanto = PecaGatilho | PecaRaca | PecaStatus | PecaResiste

export function levaEnquanto(peca: PecaDaMecanica): peca is PecaComEnquanto {
  return peca.tipo === 'gatilho' || peca.tipo === 'raca' || peca.tipo === 'status' || peca.tipo === 'resiste'
}

/** L4 (SOS 1): a peça com o "Enquanto" novo; `undefined` tira (vale sempre, como a peça de antes). */
export function comOEnquanto(peca: PecaComEnquanto, soSe: SoSe | undefined): PecaComEnquanto {
  if (soSe !== undefined) return { ...peca, soSe }
  switch (peca.tipo) {
    case 'gatilho': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
    case 'raca': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
    case 'status': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
    case 'resiste': {
      const { soSe: _fora, ...sem } = peca
      return sem
    }
  }
}

/** L4 (SOS 1): o "Enquanto" das peças da passiva (Raça, Muda atributo, Dispara sozinha e Resiste), lido pelo componente do "Só se". */
function enquantoDaPeca(valor: unknown, onde: string): SoSe {
  const lido = lerSoSe(valor, 'passiva')
  if (!lido.ok) torta(`${onde}: ${lido.motivo}`)
  return lido.soSe
}

function lerGatilho(peca: Cru, onde: string): PecaGatilho {
  soChaves(peca, ['tipo', 'quando', 'n', 'vezes', 'pergunta', 'ficaCom', 'efeitos', 'se', 'soSe', 'deQuem', 'daForma'], onde)
  const partida = PECA_DE_PARTIDA.gatilho
  const quando = umDe(peca.quando ?? partida.quando, QUANDOS, `${onde} (quando)`)
  const efeitos = peca.efeitos === undefined ? partida.efeitos : lista(peca.efeitos, 1, EFEITOS_DO_GATILHO_MAX, `${onde} (efeitos)`).map((item, i) => efeitoDoGatilho(item, `${onde} (efeito ${i + 1})`))
  const lido: PecaGatilho = {
    tipo: 'gatilho',
    quando,
    n: GATILHOS_DE_PERTO.includes(quando) ? inteiro(peca.n ?? partida.n, 1, CASAS_DO_PERTO_MAX, `${onde} (casas)`) : inteiro(peca.n ?? partida.n, 1, 99, `${onde} (rodada ou %)`),
    vezes: umDe(peca.vezes ?? partida.vezes, ['sempre', 'umaPorBatalha', 'umaPorRodada'] as const, `${onde} (quantas vezes)`),
    pergunta: simOuNao(peca.pergunta ?? partida.pergunta, `${onde} (pergunta antes)`),
    efeitos,
  }
  if (peca.ficaCom !== undefined) {
    if (quando !== 'aoCair') torta(`${onde}: o "fica com N de vida" só vale no "Ao cair"`)
    lido.ficaCom = inteiro(peca.ficaCom, 1, 9999, `${onde} (vida que fica)`)
  }
  // Kit magnético (E2): o "só em" só nos gatilhos de golpe; "todo golpe" sem etiqueta não filtra (fica sem o campo).
  if (peca.se !== undefined) {
    const se = valeEm(peca.se, `${onde} (só em)`)
    if (!GATILHOS_DE_GOLPE.includes(quando)) torta(`${onde}: o "só em" só vale nos gatilhos de golpe ("Ao acertar", "Ao receber dano", "Ao derrubar", "Ao esquivar")`)
    if (se.em !== 'todo' || se.etiqueta !== undefined) lido.se = se
  }
  // Pedido de 27/11/2026: o "Anula o dano" só existe antes do dano, e o "Ao ser atingido" dispara sozinho, só com ele.
  // L5c do laboratório (a Pele de Pedra): ou o "Age fora da vez" com "só a técnica X", que liga a forma X antes do dano.
  const anula = efeitos.filter((efeito) => efeito.tipo === 'anula').length
  if (quando === GATILHO_ANTES_DO_DANO) {
    if (efeitos.length !== 1 || (anula !== 1 && !ligaAFormaAntesDoDano(efeitos[0]))) torta(`${onde}: o "Ao ser atingido (antes do dano)" leva só o "Anula o dano" ou o "Liga a forma"`)
    if (lido.pergunta) torta(`${onde}: o "Ao ser atingido (antes do dano)" dispara sozinho (sem pergunta)`)
    // O limite dele é o do "Anula o dano" (por rodada, por batalha): o "uma vez por batalha" do gatilho não vale aqui.
    if (lido.vezes !== 'sempre') torta(`${onde}: o limite do "Ao ser atingido (antes do dano)" é o do "Anula o dano"`)
  } else if (anula > 0) torta(`${onde}: o "Anula o dano" só vale no "Ao ser atingido (antes do dano)"`)
  if (peca.soSe !== undefined) lido.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  // M3 (D6): a forma dona desta Passiva (o id manda; o nome é só para a tela).
  if (peca.daForma !== undefined) {
    const daForma = registro(peca.daForma, `${onde} (da forma)`)
    soChaves(daForma, ['id', 'nome'], `${onde} (da forma)`)
    lido.daForma = { id: texto(daForma.id, ID_DA_FORMA_MAX, `${onde} (id da forma)`), nome: texto(daForma.nome, NOME_CURTO_MAX, `${onde} (nome da forma)`) }
  }
  // L5 (GAT): o "de quem" só nos gatilhos de um acontecimento com alguém.
  if (peca.deQuem !== undefined) {
    if (!GATILHOS_COM_DE_QUEM.includes(quando)) torta(`${onde}: o "de quem" só vale nos gatilhos de um acontecimento (receber dano, acertar, cair, derrubar, esquivar, vida abaixo)`)
    lido.deQuem = deQuemDoGatilho(peca.deQuem, `${onde} (de quem)`)
  }
  return lido
}

/** L5 (GAT): o "de quem" do gatilho: das minhas criaturas, ou de um aliado a até N casas. */
function deQuemDoGatilho(valor: unknown, onde: string): DeQuemDoGatilho {
  const peca = registro(valor, onde)
  const tipo = umDe(peca.tipo, ['criaturas', 'aliado'] as const, `${onde} (tipo)`)
  if (tipo === 'criaturas') {
    soChaves(peca, ['tipo'], onde)
    return { tipo }
  }
  soChaves(peca, ['tipo', 'casas'], onde)
  return { tipo, casas: inteiro(peca.casas, 1, CASAS_DO_DE_QUEM_MAX, `${onde} (casas)`) }
}

function lerRaca(peca: Cru, onde: string): PecaRaca {
  soChaves(peca, ['tipo', 'corta', 'cortaPorcento', 'soma', 'somaValor', 'somaEm', 'naoDesvia', 'naoDesviaQuem', 'soSe'], onde)
  const partida = PECA_DE_PARTIDA.raca
  const lida: PecaRaca = {
    tipo: 'raca',
    corta: simOuNao(peca.corta ?? partida.corta, `${onde} (corta)`),
    // Pedido de 27/11/2026: até 100% (o dono não toma dano: o motor registra "Intangível", `anulaODano.ts`).
    cortaPorcento: inteiro(peca.cortaPorcento ?? partida.cortaPorcento, 1, CORTE_DA_RACA_MAX, `${onde} (% cortada)`),
    soma: simOuNao(peca.soma ?? partida.soma, `${onde} (soma)`),
    somaValor: inteiro(peca.somaValor ?? partida.somaValor, 1, 200, `${onde} (dano somado)`),
    somaEm: umDe(peca.somaEm ?? partida.somaEm, ['fisico', 'corpo'] as const, `${onde} (em que golpes)`),
    naoDesvia: simOuNao(peca.naoDesvia ?? partida.naoDesvia, `${onde} (não desvia)`),
    naoDesviaQuem: umDe(peca.naoDesviaQuem ?? partida.naoDesviaQuem, ['dono', 'alvo'] as const, `${onde} (quem não desvia)`),
  }
  if (peca.soSe !== undefined) lida.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  return lida
}

function modsDaForma(valor: unknown, minimo: number, onde: string, comMultiplica = false): ModDaForma[] {
  const mods = lista(valor, minimo, MODS_DA_FORMA_MAX, onde).map((item, i): ModDaForma => {
    const ondeDele = `${onde} (atributo ${i + 1})`
    const peca = registro(item, ondeDele)
    soChaves(peca, comMultiplica ? ['atributo', 'valor', 'modo'] : ['atributo', 'valor'], ondeDele)
    // M1 (D2): o "multiplica" (só nos atributos da forma), em % de 101 a 300; sem a chave, a soma de antes.
    if (peca.modo !== undefined) {
      umDe(peca.modo, ['multiplica'] as const, `${ondeDele} (como muda)`)
      return { atributo: atributo(peca.atributo, ondeDele), valor: inteiro(peca.valor, MULTIPLICA_DA_FORMA_MIN, MULTIPLICA_DA_FORMA_MAX, `${ondeDele} (quantos %)`), modo: 'multiplica' }
    }
    const valorLido = inteiro(peca.valor, -200, 200, `${ondeDele} (quanto)`)
    if (valorLido === 0) torta(`${ondeDele}: o quanto não pode ser 0`)
    return { atributo: atributo(peca.atributo, ondeDele), valor: valorLido }
  })
  if (new Set(mods.map((mod) => mod.atributo)).size !== mods.length) torta(`${onde}: o mesmo atributo duas vezes`)
  return mods
}

/** Condições personalizáveis (mecânica 7): a marca da forma, com as opções da Marca; inteira (o nome, as vezes, quem, se some e os turnos). */
function marcaDaForma(valor: unknown, onde: string): MarcaDaForma {
  const ondeDela = `${onde} (como marca)`
  const peca = registro(valor, ondeDela)
  soChaves(peca, ['nome', 'vezes', 'quem', 'some', 'turnos', 'vantagem', 'so', 'desvDesv'], ondeDela)
  return {
    ...vantagemESo(peca, ondeDela),
    nome: texto(peca.nome, NOME_DO_SELO_MAX, `${ondeDela} (nome)`),
    vezes: inteiro(peca.vezes, 1, 5, `${ondeDela} (vezes o dano)`),
    quem: umDe(peca.quem, ['dono', 'todos'] as const, `${ondeDela} (quem aproveita)`),
    some: simOuNao(peca.some, `${ondeDela} (some)`),
    turnos: inteiro(peca.turnos, 1, 10, `${ondeDela} (turnos)`),
    ...desviaDaMarca(peca, ondeDela),
  }
}

function lerTransformacao(peca: Cru, onde: string): PecaTransformacao {
  soChaves(peca, ['tipo', 'dura', 'acoes', 'mods', 'danoRecebido', 'deslocamento', 'deslocamentoMax', 'grupo', 'naoErra', 'marca', 'fadiga', 'fadigaTurnos', 'fadigaMods', 'marcaComo', 'fadigaCond', 'aoLigar', 'escudo', 'acabaQuando', 'aoAcabar', 'fadigaPorcento', 'fadigaMaximos', 'travada', 'semRecurso', 'escudoDe', 'ligaSozinha', 'aura', 'controle', 'atacaAliados'], onde)
  const partida = PECA_DE_PARTIDA.transformacao
  const lida = lerTransformacaoDeAntes(peca, onde, partida)
  // Transformações (M1, mecânica 15): cada chave nova só quando gravada (a forma de antes lê e regrava igual).
  if (peca.fadigaPorcento !== undefined) {
    if (!lida.fadiga) torta(`${onde}: o "perde X% de todos os atributos" só vale com a Fadiga ligada`)
    lida.fadigaPorcento = inteiro(peca.fadigaPorcento, FADIGA_PORCENTO_MIN, FADIGA_PORCENTO_MAX, `${onde} (quanto a Fadiga tira, em %)`)
  }
  if (peca.fadigaMaximos !== undefined) {
    if (peca.fadigaMaximos !== true) torta(`${onde}: o "também o máximo de HP e SP" é ligado ou fica de fora`)
    if (lida.fadigaPorcento === undefined) torta(`${onde}: o "também o máximo de HP e SP" só vale com o "perde X% de todos os atributos"`)
    lida.fadigaMaximos = true
  }
  if (peca.travada !== undefined) {
    if (peca.travada !== true) torta(`${onde}: o "não deixa desligar" é ligado ou fica de fora`)
    lida.travada = true
  }
  // M2 (D5): vale também sem grupo (sem Parte de baixo, sai da forma, como antes); o editor só oferece com grupo.
  if (peca.semRecurso !== undefined) lida.semRecurso = umDe(peca.semRecurso, ['desceECobra'] as const, `${onde} (sem recurso para pagar a vez)`)
  // L10b (FRM, versão 13): cada parte nova só quando gravada; a forma de antes lê igual (nenhuma chave nova).
  if (peca.aoLigar !== undefined) lida.aoLigar = efeitoDaForma(peca.aoLigar, `${onde} (ao ligar)`)
  if (peca.escudo !== undefined) lida.escudo = inteiro(peca.escudo, 1, ESCUDO_DA_FORMA_MAX, `${onde} (Escudo da forma)`)
  if (peca.ligaSozinha !== undefined) lida.ligaSozinha = ligaSozinha(peca.ligaSozinha, `${onde} (liga sozinha)`)
  // M3 (D3): o Escudo pelo atributo, nunca junto do número fixo (qual dos dois valeria?).
  if (peca.escudoDe !== undefined) {
    if (lida.escudo !== undefined) torta(`${onde}: o Escudo da forma é um número ou o valor de um atributo, não os dois`)
    lida.escudoDe = texto(peca.escudoDe, ATRIBUTO_DA_PECA_MAX, `${onde} (Escudo da forma pelo atributo)`)
  }
  // M4 (D8, D7): a aura da forma e quem controla, cada um só quando gravado (a forma de antes regrava igual).
  if (peca.aura !== undefined) {
    if (!ehTipoDeAura(peca.aura)) torta(`${onde} (aura da forma) fora da lista`)
    lida.aura = peca.aura
  }
  if (peca.controle !== undefined) lida.controle = umDe(peca.controle, CONTROLES_DA_FORMA, `${onde} (quem controla)`)
  if (peca.atacaAliados !== undefined) {
    if (peca.atacaAliados !== true) torta(`${onde}: o "pode atacar aliados" é ligado ou fica de fora`)
    if (lida.controle === undefined) torta(`${onde}: o "pode atacar aliados" só vale com a forma no controle do mestre ou do robô`)
    lida.atacaAliados = true
  }
  if (peca.acabaQuando !== undefined) lida.acabaQuando = fimDaForma(peca.acabaQuando, lida.escudo !== undefined || lida.escudoDe !== undefined, `${onde} (acaba quando)`)
  if (peca.aoAcabar !== undefined) lida.aoAcabar = efeitoDaForma(peca.aoAcabar, `${onde} (ao acabar)`)
  // Condições personalizáveis (mecânica 7): o jeito da marca e a condição do fim, cada um só junto do que ele muda.
  if (peca.marcaComo !== undefined) {
    if (!lida.marca) torta(`${onde}: o jeito da marca só vale com a marca ligada`)
    lida.marcaComo = marcaDaForma(peca.marcaComo, onde)
  }
  if (peca.fadigaCond !== undefined) {
    if (!lida.fadiga) torta(`${onde}: a condição do fim só vale com a Fadiga ligada`)
    const nome = texto(peca.fadigaCond, NOME_DO_SELO_MAX, `${onde} (a condição do fim)`)
    // A Fadiga é a de hoje: o mesmo que sem o campo.
    if (nome !== NOME_DA_FADIGA) lida.fadigaCond = nome
  }
  return lida
}

/** M3 (D6): o gatilho da forma, com as regras da peça Gatilho (o "Ao ser atingido" dispara sozinho e sempre). */
function ligaSozinha(valor: unknown, onde: string): LigaSozinha {
  const cru = registro(valor, onde)
  soChaves(cru, ['quando', 'n', 'vezes', 'pergunta'], onde)
  const quando = umDe(cru.quando, QUANDOS, `${onde} (quando)`)
  const lida: LigaSozinha = {
    quando,
    n: GATILHOS_DE_PERTO.includes(quando) ? inteiro(cru.n, 1, CASAS_DO_PERTO_MAX, `${onde} (casas)`) : inteiro(cru.n, 1, 99, `${onde} (rodada ou %)`),
    vezes: umDe(cru.vezes, ['sempre', 'umaPorBatalha', 'umaPorRodada'] as const, `${onde} (quantas vezes)`),
    pergunta: simOuNao(cru.pergunta, `${onde} (pergunta antes)`),
  }
  if (quando === GATILHO_ANTES_DO_DANO && (lida.pergunta || lida.vezes !== 'sempre')) torta(`${onde}: o "Ao ser atingido (antes do dano)" dispara sozinho, sempre`)
  return lida
}

/** L10b (FRM): o "ao ligar" ou o "ao acabar": a área, de quem, e a condição e o dano (ao menos um). */
function efeitoDaForma(valor: unknown, onde: string): EfeitoDaForma {
  const cru = registro(valor, onde)
  soChaves(cru, ['casas', 'quem', 'condicao', 'dano'], onde)
  const efeito: EfeitoDaForma = { casas: inteiro(cru.casas, 1, CASAS_DA_FORMA_MAX, `${onde} (casas)`), quem: umDe(cru.quem, QUEM_NA_AREA_DA_FORMA, `${onde} (em quem)`) }
  if (cru.condicao !== undefined) {
    const condicao = registro(cru.condicao, `${onde} (condição)`)
    soChaves(condicao, ['nome', 'turnos'], `${onde} (condição)`)
    efeito.condicao = { nome: texto(condicao.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`), turnos: inteiro(condicao.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos da condição)`) }
  }
  if (cru.dano !== undefined) efeito.dano = inteiro(cru.dano, 1, DANO_DA_FORMA_MAX, `${onde} (dano)`)
  if (efeito.condicao === undefined && efeito.dano === undefined) torta(`${onde}: sem condição nem dano, a área não faz nada`)
  return efeito
}

/** L10b (FRM): o "acaba quando". O "Escudo zerou" só com o Escudo da forma; cada saída uma vez. */
function fimDaForma(valor: unknown, comEscudo: boolean, onde: string): FimDaForma {
  const cru = registro(valor, onde)
  soChaves(cru, ['escudoZerou', 'saidas', 'enquanto'], onde)
  const fim: FimDaForma = {}
  if (cru.escudoZerou !== undefined) {
    if (cru.escudoZerou !== true) torta(`${onde}: o "Escudo zerou" é ligado ou fica de fora`)
    if (!comEscudo) torta(`${onde}: o "Escudo zerou" só vale com o Escudo da forma`)
    fim.escudoZerou = true
  }
  if (cru.saidas !== undefined) {
    const saidas = lista(cru.saidas, 1, SAIDAS_DA_FORMA_MAX, `${onde} (saídas)`).map((saida, i) => saidaDaForma(saida, `${onde} (saída ${i + 1})`))
    if (new Set(saidas.map((saida) => saida.tipo)).size !== saidas.length) torta(`${onde}: a mesma saída duas vezes`)
    fim.saidas = saidas
  }
  if (cru.enquanto !== undefined) fim.enquanto = enquantoDaPeca(cru.enquanto, `${onde} (enquanto)`)
  if (fim.escudoZerou === undefined && fim.saidas === undefined && fim.enquanto === undefined) torta(`${onde}: sem nada ligado`)
  return fim
}

function saidaDaForma(valor: unknown, onde: string): SaidaDaForma {
  const cru = registro(valor, onde)
  const tipo = umDe(cru.tipo, ['dano', 'cura', 'agir'] as const, onde)
  if (tipo !== 'dano') {
    soChaves(cru, ['tipo'], onde)
    return { tipo }
  }
  soChaves(cru, ['tipo', 'dano'], onde)
  return { tipo, dano: umDe(cru.dano, TIPOS_DE_DANO, `${onde} (tipo do dano)`) }
}

/** Os campos da forma que já existiam na 6, na mesma ordem (a peça de antes regrava igual). */
function lerTransformacaoDeAntes(peca: Cru, onde: string, partida: PecaTransformacao): PecaTransformacao {
  return {
    tipo: 'transformacao',
    dura: inteiro(peca.dura ?? partida.dura, 0, 20, `${onde} (quanto dura)`),
    acoes: inteiro(peca.acoes ?? partida.acoes, 0, 3, `${onde} (ações a mais)`),
    mods: peca.mods === undefined ? partida.mods : modsDaForma(peca.mods, 0, `${onde} (atributos)`, true),
    danoRecebido: inteiro(peca.danoRecebido ?? partida.danoRecebido, -90, 200, `${onde} (dano recebido)`),
    deslocamento: inteiro(peca.deslocamento ?? partida.deslocamento, -6, 6, `${onde} (deslocamento)`),
    deslocamentoMax: inteiro(peca.deslocamentoMax ?? partida.deslocamentoMax, 0, 12, `${onde} (deslocamento máximo)`),
    grupo: texto(peca.grupo ?? partida.grupo, NOME_CURTO_MAX, `${onde} (grupo)`, true),
    naoErra: simOuNao(peca.naoErra ?? partida.naoErra, `${onde} (não erra)`),
    marca: simOuNao(peca.marca ?? partida.marca, `${onde} (marca)`),
    fadiga: simOuNao(peca.fadiga ?? partida.fadiga, `${onde} (fadiga)`),
    fadigaTurnos: inteiro(peca.fadigaTurnos ?? partida.fadigaTurnos, 1, 10, `${onde} (turnos da Fadiga)`),
    fadigaMods: peca.fadigaMods === undefined ? partida.fadigaMods : modsDaForma(peca.fadigaMods, 0, `${onde} (o que a Fadiga tira)`),
  }
}

function itemDoStatus(valor: unknown, onde: string): ItemDoStatus {
  const peca = registro(valor, onde)
  soChaves(peca, ['atributo', 'modo', 'valor', 'porcento', 'de', 'dura', 'turnos'], onde)
  const base = PECA_DE_PARTIDA.status.itens[0]
  // O padrão de cada linha é o da primeira linha de partida (o que o "+ Atributo" põe).
  if (base === undefined) torta(`${onde}: a peça de partida não tem linha`)
  const modo = umDe(peca.modo ?? base.modo, ['fixo', 'formula'] as const, `${onde} (fixo ou fórmula)`)
  const lido: ItemDoStatus = {
    atributo: atributo(peca.atributo ?? base.atributo, onde),
    modo,
    valor: inteiro(peca.valor ?? base.valor, -200, 200, `${onde} (quanto)`),
    porcento: inteiro(peca.porcento ?? base.porcento, -200, 200, `${onde} (%)`),
    de: atributo(peca.de ?? base.de, `${onde} (de qual atributo)`),
    dura: umDe(peca.dura ?? base.dura, ['turnos', 'batalha', 'permanente'] as const, `${onde} (quanto tempo)`),
    turnos: inteiro(peca.turnos ?? base.turnos, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`),
  }
  if ((modo === 'fixo' ? lido.valor : lido.porcento) === 0) torta(`${onde}: o quanto não pode ser 0`)
  return lido
}

function lerStatus(peca: Cru, onde: string): PecaStatus {
  soChaves(peca, ['tipo', 'quem', 'itens', 'soSe'], onde)
  const partida = PECA_DE_PARTIDA.status
  const itens = peca.itens === undefined ? partida.itens : lista(peca.itens, 1, ITENS_DO_STATUS_MAX, `${onde} (atributos)`).map((item, i) => itemDoStatus(item, `${onde} (linha ${i + 1})`))
  const lida: PecaStatus = { tipo: 'status', quem: umDe(peca.quem ?? partida.quem, ['si', 'aliado', 'todos'] as const, `${onde} (em quem)`), itens }
  if (peca.soSe !== undefined) lida.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  return lida
}

function lerDiminui(peca: Cru, onde: string): PecaDiminui {
  soChaves(peca, ['tipo', 'atributo', 'modo', 'valor', 'ritmo', 'dura', 'depoisDe', 'depoisVezes', 'teto', 'tetoValor', 'volta', 'voltaEm', 'nome', 'semRegra'], onde)
  const lida = lerDiminuiDeAntes(peca, onde)
  // Condições personalizáveis (mecânica 7): "só o nome", sem a regra de Lento; o "não" é o de hoje (fica sem o campo).
  if (peca.semRegra !== undefined && simOuNao(peca.semRegra, `${onde} (com a regra de ${lida.nome})`)) lida.semRegra = true
  return lida
}

/** Os campos do Diminui que já existiam na 6, na mesma ordem (a peça de antes regrava igual). */
function lerDiminuiDeAntes(peca: Cru, onde: string): PecaDiminui {
  const partida = PECA_DE_PARTIDA.diminui
  return {
    tipo: 'diminui',
    atributo: atributo(peca.atributo ?? partida.atributo, onde),
    modo: umDe(peca.modo ?? partida.modo, ['fixo', 'porcento'] as const, `${onde} (pontos ou %)`),
    valor: inteiro(peca.valor ?? partida.valor, 1, 500, `${onde} (quanto perde)`),
    ritmo: umDe(peca.ritmo ?? partida.ritmo, ['umaVez', 'cadaTurno', 'depois'] as const, `${onde} (ritmo)`),
    dura: inteiro(peca.dura ?? partida.dura, 1, TURNOS_DA_PECA_MAX, `${onde} (turnos)`),
    depoisDe: inteiro(peca.depoisDe ?? partida.depoisDe, 1, TURNOS_DA_PECA_MAX, `${onde} (depois de quantos turnos)`),
    depoisVezes: umDe(peca.depoisVezes ?? partida.depoisVezes, ['uma', 'cada'] as const, `${onde} (quantas vezes)`),
    teto: simOuNao(peca.teto ?? partida.teto, `${onde} (teto)`),
    tetoValor: inteiro(peca.tetoValor ?? partida.tetoValor, 1, 500, `${onde} (teto da perda)`),
    volta: umDe(peca.volta ?? partida.volta, ['turnos', 'batalha', 'curar'] as const, `${onde} (quando volta)`),
    voltaEm: inteiro(peca.voltaEm ?? partida.voltaEm, 1, TURNOS_DA_PECA_MAX, `${onde} (volta depois de)`),
    nome: texto(peca.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`),
  }
}

/** Kit magnético (lacuna 6): a vantagem e o "só em" da marca, aditivos ("todo golpe" sem etiqueta = sem o campo). */
function vantagemESo(peca: Cru, onde: string): Pick<PecaMarca, 'vantagem' | 'so'> {
  const vantagem = peca.vantagem === undefined ? false : simOuNao(peca.vantagem, `${onde} (com vantagem)`)
  const so = peca.so === undefined ? undefined : valeEm(peca.so, `${onde} (só em)`)
  return { ...(vantagem ? { vantagem: true as const } : {}), ...(so === undefined || (so.em === 'todo' && so.etiqueta === undefined) ? {} : { so }) }
}

/** Condições personalizáveis (D2): o "desvia com desvantagem" como veio; ausente fica ausente (o nome decide, como hoje). */
function desviaDaMarca(peca: Cru, onde: string): Pick<PecaMarca, 'desvDesv'> {
  return peca.desvDesv === undefined ? {} : { desvDesv: simOuNao(peca.desvDesv, `${onde} (desvia com desvantagem)`) }
}

function lerMarca(peca: Cru, onde: string): PecaMarca {
  soChaves(peca, ['tipo', 'quando', 'paga', 'teste', 'cd', 'como', 'nome', 'vezes', 'quem', 'some', 'turnos', 'ateUsada', 'vantagem', 'so', 'desvDesv'], onde)
  const partida = PECA_DE_PARTIDA.marca
  // Condições personalizáveis (§1 linha 4): o x1 vale sozinho, e a versão o confere (`precisaDaVersao7`: na 6, só com a vantagem).
  const vezes = inteiro(peca.vezes ?? partida.vezes, 1, 5, `${onde} (vezes o dano)`)
  const teste = texto(peca.teste ?? partida.teste, ATRIBUTO_DA_PECA_MAX, `${onde} (teste)`, true)
  // Migração das habilidades (M1): a CD só com um teste (a passiva confere o uso, `motivoDasPecasComOUso`).
  if (peca.cd !== undefined && teste === '') torta(`${onde} (CD do teste) precisa de um teste`)
  const some = simOuNao(peca.some ?? partida.some, `${onde} (some)`)
  // Rodada 3: "até ser usada" sem o "some" seria a marca para sempre (nunca vence e nunca sai).
  const ateUsada = peca.ateUsada === undefined ? false : simOuNao(peca.ateUsada, `${onde} (até ser usada)`)
  if (ateUsada && !some) torta(`${onde} (até ser usada) precisa que a marca suma quando é atingida`)
  return {
    ...vantagemESo(peca, onde),
    tipo: 'marca',
    quando: umDe(peca.quando ?? partida.quando, ['aoAcertar', 'pergunta', 'tiro'] as const, `${onde} (quando marca)`),
    paga: inteiro(peca.paga ?? partida.paga, 0, 200, `${onde} (SP para marcar)`),
    teste,
    ...(peca.cd === undefined ? {} : { cd: inteiro(peca.cd, 1, CD_DA_MARCA_MAX, `${onde} (CD do teste)`) }),
    // Aditivo: a peça de antes, sem o campo, continua 'e' (lida sem ele, gravada sem ele).
    ...(peca.como === undefined ? {} : { como: umDe(peca.como, ['e', 'ou'] as const, `${onde} (paga e/ou testa)`) }),
    nome: texto(peca.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome)`),
    vezes,
    quem: umDe(peca.quem ?? partida.quem, ['dono', 'todos'] as const, `${onde} (quem aproveita)`),
    some,
    turnos: inteiro(peca.turnos ?? partida.turnos, 1, 10, `${onde} (turnos)`),
    ...(ateUsada ? { ateUsada: true as const } : {}),
    ...desviaDaMarca(peca, onde),
  }
}

/** L2: um número simples da invocação (fixo ou fórmula), como o `numeroSimples` de modelo.ts. */
function numeroSimplesDaInvocacao(valor: unknown, minimo: number, maximo: number, onde: string): NumeroSimples {
  const peca = registro(valor, onde)
  if ('fixo' in peca) {
    soChaves(peca, ['fixo'], onde)
    return { fixo: inteiro(peca.fixo, minimo, maximo, onde) }
  }
  soChaves(peca, ['formula'], onde)
  // A fórmula vazia vale (o editor acabou de trocar para fórmula): sem número, o mestre digita ao colocar.
  return { formula: texto(peca.formula, FORMULA_DA_INVOCACAO_MAX, `${onde} (fórmula)`, true) }
}

/** L2: o número da invocação: o puro da v7 ou o Número da v8 (o `{ fixo }` sozinho volta número puro). */
function numeroDaInvocacao(valor: unknown, minimo: number, maximo: number, onde: string): NumeroDaInvocacao {
  if (typeof valor === 'number') return inteiro(valor, minimo, maximo, onde)
  const peca = registro(valor, onde)
  if (!('porCarga' in peca)) {
    const simples = numeroSimplesDaInvocacao(peca, minimo, maximo, onde)
    return 'fixo' in simples ? simples.fixo : simples
  }
  soChaves(peca, ['porCarga'], onde)
  const [zero, um, dois, tres, ...sobra] = lista(peca.porCarga, 4, 4, `${onde} por carga`).map((item, carga) => numeroSimplesDaInvocacao(item, minimo, maximo, `${onde} na carga ${carga}`))
  if (zero === undefined || um === undefined || dois === undefined || tres === undefined || sobra.length > 0) torta(`${onde} por carga precisa de 4 números (carga 0 a 3)`)
  return { porCarga: [zero, um, dois, tres] }
}

/** L2: a imagem própria do token (`data:image/...`, no teto da foto que sai na rede). */
function imagemDaPeca(valor: unknown, onde: string): string {
  if (typeof valor !== 'string' || valor.length > IMAGEM_DA_PECA_MAX || !IMAGEM_DA_PECA.test(valor)) torta(`${onde} não é uma imagem pequena (data:image, até ${IMAGEM_DA_PECA_MAX} caracteres)`)
  return valor
}

/** L2: o tamanho 1, 2 ou 3 (casas por lado). */
function tamanhoDoInvocado(valor: unknown, onde: string): TamanhoDoInvocado {
  const lado = inteiro(valor, 1, 3, onde)
  return lado === 3 ? 3 : lado === 2 ? 2 : 1
}

/** L2: a força do Ultra (N vezes o comum, ou os números próprios). */
function forcaDoUltra(valor: unknown, onde: string): ForcaDoUltra {
  const peca = registro(valor, onde)
  if ('vezes' in peca) {
    soChaves(peca, ['vezes'], onde)
    return { vezes: inteiro(peca.vezes, 2, VEZES_DO_ULTRA_MAX, `${onde} (vezes o comum)`) }
  }
  soChaves(peca, ['vida', 'dano', 'casas'], onde)
  return {
    vida: numeroDaInvocacao(peca.vida, 1, 999, `${onde} (vida do Ultra)`),
    dano: numeroDaInvocacao(peca.dano, 0, 300, `${onde} (dano do Ultra)`),
    casas: inteiro(peca.casas, 0, CASAS_DO_INVOCADO_MAX, `${onde} (quanto o Ultra anda)`),
  }
}

/** L2: as chaves da versão 8 (opcionais; ausente = o de antes). */
function opcoesDaInvocacaoV8(peca: Cru, onde: string): Partial<PecaInvocacao> {
  const lidas: Partial<PecaInvocacao> = {}
  if (peca.imagem !== undefined) lidas.imagem = imagemDaPeca(peca.imagem, `${onde} (imagem)`)
  if (peca.tamanho !== undefined) {
    const lado = tamanhoDoInvocado(peca.tamanho, `${onde} (tamanho)`)
    if (lado === 1) torta(`${onde} (tamanho): o 1x1 é o de sempre, sem a chave`)
    lidas.tamanho = lado
  }
  if (peca.porUso !== undefined) lidas.porUso = inteiro(peca.porUso, 2, POR_USO_MAX, `${onde} (quantas nascem por uso)`)
  if (peca.gastaCarga !== undefined) {
    if (peca.gastaCarga !== false) torta(`${onde} (gasta a carga): só "false" (gastar toda é o de sempre)`)
    lidas.gastaCarga = false
  }
  if (peca.reage !== undefined) {
    const reage = registro(peca.reage, `${onde} (desvia)`)
    soChaves(reage, ['mod', 'atributo'], `${onde} (desvia)`)
    const desvio: DesvioDoInvocado = { mod: inteiro(reage.mod, -MOD_DO_DESVIO_MAX, MOD_DO_DESVIO_MAX, `${onde} (o N do d20 + N)`) }
    if (reage.atributo !== undefined) desvio.atributo = texto(reage.atributo, ATRIBUTO_DO_DESVIO_MAX, `${onde} (o atributo do desvio)`)
    lidas.reage = desvio
  }
  if (peca.aoNascer !== undefined) lidas.aoNascer = lista(peca.aoNascer, 1, CONDICOES_AO_NASCER_MAX, `${onde} (condições ao nascer)`).map((item) => condicao(item, `${onde} (ao nascer)`))
  if (peca.someComODono !== undefined) {
    if (peca.someComODono !== true) torta(`${onde} (some quando o dono cai): só "true"`)
    lidas.someComODono = true
  }
  if (peca.ultraForca !== undefined) lidas.ultraForca = forcaDoUltra(peca.ultraForca, `${onde} (força do Ultra)`)
  if (peca.ultraNome !== undefined) lidas.ultraNome = texto(peca.ultraNome, NOME_CURTO_MAX, `${onde} (nome do Ultra)`)
  if (peca.ultraImagem !== undefined) lidas.ultraImagem = imagemDaPeca(peca.ultraImagem, `${onde} (imagem do Ultra)`)
  if (peca.ultraTamanho !== undefined) lidas.ultraTamanho = tamanhoDoInvocado(peca.ultraTamanho, `${onde} (tamanho do Ultra)`)
  if (peca.ultraTiraComuns !== undefined) {
    if (peca.ultraTiraComuns !== false) torta(`${onde} (o Ultra tira os comuns): só "false" (tirar é o de sempre)`)
    lidas.ultraTiraComuns = false
  }
  if (peca.ultraGastaCarga !== undefined) {
    if (peca.ultraGastaCarga !== false) torta(`${onde} (o Ultra gasta a carga): só "false" (gastar toda é o de sempre)`)
    lidas.ultraGastaCarga = false
  }
  return { ...lidas, ...comoAgeEQuantoDura(peca, onde) }
}

/** L2: o molde e as técnicas dele (só com molde: sem ficha, não há técnicas para escolher). */
function moldeDaPeca(peca: Cru, onde: string): Pick<PecaInvocacao, 'molde' | 'tecnicas'> {
  if (peca.molde === undefined) {
    if (peca.tecnicas !== undefined) torta(`${onde} (técnicas do molde): só com molde`)
    return {}
  }
  const molde = registro(peca.molde, `${onde} (molde)`)
  let lido: MoldeDoInvocado
  if ('copia' in molde) {
    soChaves(molde, ['copia'], `${onde} (molde)`)
    if (molde.copia !== true) torta(`${onde} (molde): a cópia é só "true"`)
    lido = { copia: true }
  } else {
    soChaves(molde, ['bestiario'], `${onde} (molde)`)
    lido = { bestiario: texto(molde.bestiario, ID_DO_MOLDE_MAX, `${onde} (NPC do molde)`) }
  }
  if (peca.tecnicas === undefined) return { molde: lido }
  const tecnicas = lista(peca.tecnicas, 0, TECNICAS_DO_MOLDE_MAX, `${onde} (técnicas do molde)`).map((id) => texto(id, ID_DO_MOLDE_MAX, `${onde} (técnica do molde)`))
  if (new Set(tecnicas).size !== tecnicas.length) torta(`${onde} (técnicas do molde): a mesma técnica duas vezes`)
  return { molde: lido, tecnicas }
}

/** L2 (§3.1, frases 4 e 5): quem comanda, onde nasce e quanto dura. */
function comoAgeEQuantoDura(peca: Cru, onde: string): Partial<PecaInvocacao> {
  const lidas: Partial<PecaInvocacao> = moldeDaPeca(peca, onde)
  if (peca.comanda !== undefined) {
    if (peca.comanda !== 'dono') torta(`${onde} (quem comanda): só "dono" (o mestre é o de sempre)`)
    lidas.comanda = 'dono'
  }
  if (peca.nasce !== undefined) {
    if (peca.nasce !== 'colado') torta(`${onde} (onde nasce): só "colado" (onde o mestre clicar é o de sempre)`)
    lidas.nasce = 'colado'
  }
  if (peca.dura !== undefined) {
    if (peca.dura === 'ligada') lidas.dura = 'ligada'
    // M3 (D4): enquanto a forma estiver ligada (o portão do uso confere a peça Transformação na mesma mecânica).
    else if (peca.dura === 'forma') lidas.dura = 'forma'
    else {
      const dura = registro(peca.dura, `${onde} (quanto dura)`)
      soChaves(dura, ['vezes'], `${onde} (quanto dura)`)
      lidas.dura = { vezes: inteiro(dura.vezes, 1, VEZES_DO_INVOCADO_MAX, `${onde} (quantas vezes do dono)`) }
    }
  }
  // M3 (D4): a cada ataque do dono com a forma ligada.
  if (peca.porAtaque !== undefined) {
    if (peca.porAtaque !== true) torta(`${onde} (a cada ataque) só aceita "sim"`)
    lidas.porAtaque = true
  }
  // M3b (D4): o dano do 1º golpe (o mesmo teto do dano).
  if (peca.primeiroDano !== undefined) lidas.primeiroDano = numeroDaInvocacao(peca.primeiroDano, 0, 300, `${onde} (dano do 1º golpe)`)
  return lidas
}

/** L2: as chaves que só a versão 8 diz (todas opcionais). */
const CHAVES_DA_INVOCACAO_V8 = [
  'imagem',
  'tamanho',
  'porUso',
  'gastaCarga',
  'reage',
  'aoNascer',
  'someComODono',
  'ultraForca',
  'ultraNome',
  'ultraImagem',
  'ultraTamanho',
  'ultraTiraComuns',
  'ultraGastaCarga',
  'molde',
  'tecnicas',
  'comanda',
  'nasce',
  'dura',
  'porAtaque',
  'primeiroDano',
] as const satisfies readonly (keyof PecaInvocacao)[]
/** As chaves que a peça Invocação aceita. */
export const CHAVES_DA_INVOCACAO: readonly string[] = ['tipo', 'nome', 'vida', 'dano', 'casas', 'max', 'concentracao', 'ultra', 'carga', ...CHAVES_DA_INVOCACAO_V8]

function lerInvocacao(peca: Cru, onde: string): PecaInvocacao {
  soChaves(peca, CHAVES_DA_INVOCACAO, onde)
  const partida = PECA_DE_PARTIDA.invocacao
  return {
    tipo: 'invocacao',
    nome: texto(peca.nome ?? partida.nome, NOME_CURTO_MAX, `${onde} (nome)`),
    vida: numeroDaInvocacao(peca.vida ?? partida.vida, 1, 999, `${onde} (vida)`),
    dano: numeroDaInvocacao(peca.dano ?? partida.dano, 0, 300, `${onde} (dano)`),
    // L2: "casas" é o movimento (0 a 99); a v7 só aceitava 1 a 4 (`precisaDaVersao8` sobe a versão fora disso).
    casas: inteiro(peca.casas ?? partida.casas, 0, CASAS_DO_INVOCADO_MAX, `${onde} (quanto anda)`),
    max: inteiro(peca.max ?? partida.max, 1, 6, `${onde} (quantas ao mesmo tempo)`),
    concentracao: inteiro(peca.concentracao ?? partida.concentracao, 0, 5, `${onde} (Concentração)`),
    ultra: simOuNao(peca.ultra ?? partida.ultra, `${onde} (Ultra)`),
    carga: inteiro(peca.carga ?? partida.carga, 1, 10, `${onde} (carga da Ultra)`),
    ...opcoesDaInvocacaoV8(peca, onde),
  }
}

/**
 * L2: a peça Invocação usa o que só a versão 8 diz: o Número com fórmula ou por carga, anda 0 ou mais de 4 casas, ou
 * qualquer chave nova. Sem nada disso, a peça é a da v7 e grava igual (§3.4).
 */
export function invocacaoDaVersao8(peca: PecaInvocacao): boolean {
  if (typeof peca.vida !== 'number' || typeof peca.dano !== 'number' || peca.casas < 1 || peca.casas > 4) return true
  return CHAVES_DA_INVOCACAO_V8.some((chave) => peca[chave] !== undefined)
}

function lerDevolve(peca: Cru, onde: string): PecaDevolve {
  soChaves(peca, ['tipo', 'escolha', 'divide', 'soma', 'porcento', 'de', 'quando', 'revida', 'comReacao', 'doQueChega'], onde)
  const partida = PECA_DE_PARTIDA.devolve
  const lida: PecaDevolve = {
    tipo: 'devolve',
    escolha: simOuNao(peca.escolha ?? partida.escolha, `${onde} (duas saídas)`),
    divide: inteiro(peca.divide ?? partida.divide, 1, 20, `${onde} (divide por)`),
    soma: texto(peca.soma ?? partida.soma, ATRIBUTO_DA_PECA_MAX, `${onde} (atributo somado)`, true),
  }
  // L3: as opções da versão 10; ausentes, a peça é a de antes.
  if (peca.porcento !== undefined) lida.porcento = inteiro(peca.porcento, 1, PORCENTO_DO_DEVOLVE_MAX, `${onde} (quanto volta, %)`)
  if (peca.de !== undefined) lida.de = umDe(peca.de, DE_ONDE_VOLTA, `${onde} (de onde volta)`)
  if (peca.quando !== undefined) lida.quando = umDe(peca.quando, QUANDO_VOLTA, `${onde} (quando volta)`)
  if (peca.revida !== undefined) {
    if (peca.revida !== true) torta(`${onde} (revida) só aceita "sim"`)
    lida.revida = true
  }
  // L5f (DEV (a)): "com a reação de quem atacou" só na parte em %, e não junto do revide (que já é um golpe com reação).
  if (peca.comReacao !== undefined) {
    if (peca.comReacao !== true) torta(`${onde} (com a reação de quem atacou) só aceita "sim"`)
    if (lida.porcento === undefined || lida.revida === true) torta(`${onde} (com a reação de quem atacou) só vale na parte em %, sem o revide`)
    lida.comReacao = true
  }
  // P10 (migração das habilidades): o rebate é outra volta (o que chegou + a soma); não junta com as da L3.
  if (peca.doQueChega !== undefined) {
    if (devolveCombinavel(lida)) torta(`${onde}: o rebate (o que chegou volta) não junta com as outras voltas`)
    lida.doQueChega = rebateLido(peca.doQueChega, `${onde} (rebate)`)
  }
  return lida
}

/** P10: o rebate da peça Devolve, com o "perto" opcional (à frente de lado N, ou o raio de N casas). */
function rebateLido(valor: unknown, onde: string): RebateDaPeca {
  const cru = registro(valor, onde)
  soChaves(cru, ['perto'], onde)
  if (cru.perto === undefined) return {}
  const perto = registro(cru.perto, `${onde} (perto)`)
  const tipo = umDe(perto.tipo, ['frente', 'raio'] as const, `${onde} (perto)`)
  if (tipo === 'frente') {
    soChaves(perto, ['tipo', 'lado'], `${onde} (perto)`)
    return { perto: { tipo, lado: inteiro(perto.lado, 1, PERTO_DO_REBATE_MAX, `${onde} (lado do perto)`) } }
  }
  soChaves(perto, ['tipo', 'casas'], `${onde} (perto)`)
  return { perto: { tipo, casas: inteiro(perto.casas, 1, PERTO_DO_REBATE_MAX, `${onde} (casas do perto)`) } }
}

/** Kit magnético (PLANO.md D8): os Valores da ficha, de 1 a 6, nome só de letras, sem repetir nem usar o que a fórmula já lê. */
function lerValor(peca: Cru, onde: string): PecaValor {
  soChaves(peca, ['tipo', 'valores'], onde)
  if (peca.valores === undefined) return PECA_DE_PARTIDA.valor
  const valores = lista(peca.valores, 1, VALORES_MAX, `${onde} (valores)`).map((item, i): ValorDaPeca => {
    const ondeDele = `${onde} (valor ${i + 1})`
    const valor = registro(item, ondeDele)
    soChaves(valor, ['nome', 'n'], ondeDele)
    const nome = texto(valor.nome, NOME_CURTO_MAX, `${ondeDele} (nome)`).trim()
    if (!/^[\p{L} ]+$/u.test(nome)) torta(`${ondeDele}: o nome leva só letras e espaços (a fórmula lê palavras)`)
    if (NOMES_QUE_NAO_SAO_VALOR.includes(chaveDoValor(nome))) torta(`${ondeDele}: "${nome}" a fórmula já lê`)
    return { nome, n: inteiro(valor.n, 0, VALOR_DA_FICHA_MAX, `${ondeDele} (número)`) }
  })
  if (new Set(valores.map((valor) => chaveDoValor(valor.nome))).size !== valores.length) torta(`${onde}: dois valores com o mesmo nome`)
  return { tipo: 'valor', valores }
}

/** Kit magnético (E3): o Resiste da passiva (as categorias sem repetir, o "enquanto" do acumulador e o "testa sempre"). */
function lerResiste(peca: Cru, onde: string): PecaResiste {
  soChaves(peca, ['tipo', 'contra', 'como', 'enquanto', 'testaSempre', 'soSe'], onde)
  const partida = PECA_DE_PARTIDA.resiste
  const contra = peca.contra === undefined ? partida.contra : lista(peca.contra, 1, CATEGORIAS_DO_TESTE.length, `${onde} (contra)`).map((item) => umDe(item, CATEGORIAS_DO_TESTE, `${onde} (contra)`))
  if (new Set(contra).size !== contra.length) torta(`${onde}: a mesma categoria duas vezes`)
  const lida: PecaResiste = { tipo: 'resiste', contra, como: umDe(peca.como ?? partida.como, ['vantagem', 'imune'] as const, `${onde} (vantagem ou imune)`) }
  if (peca.enquanto !== undefined) {
    const ondeDoEnquanto = `${onde} (enquanto)`
    const enquanto = registro(peca.enquanto, ondeDoEnquanto)
    soChaves(enquanto, ['acumulador', 'nivel'], ondeDoEnquanto)
    const ref = registro(enquanto.acumulador, `${ondeDoEnquanto} (acumulador)`)
    soChaves(ref, ['id', 'nome'], `${ondeDoEnquanto} (acumulador)`)
    const acumulador: AcumuladorDaPeca = { nome: texto(ref.nome, NOME_CURTO_MAX, `${ondeDoEnquanto} (nome do acumulador)`) }
    if (ref.id !== undefined) acumulador.id = texto(ref.id, ATRIBUTO_DA_PECA_MAX, `${ondeDoEnquanto} (id do acumulador)`)
    lida.enquanto = { acumulador, nivel: inteiro(enquanto.nivel, 1, 99, `${ondeDoEnquanto} (nível)`) }
  }
  if (peca.testaSempre !== undefined) {
    const ondeDoTeste = `${onde} (testa sempre)`
    const teste = registro(peca.testaSempre, ondeDoTeste)
    soChaves(teste, ['atributo', 'cd'], ondeDoTeste)
    lida.testaSempre = { atributo: atributo(teste.atributo, ondeDoTeste), cd: inteiro(teste.cd, 1, CD_DO_RESISTE_MAX, `${ondeDoTeste} (CD)`) }
  }
  if (peca.soSe !== undefined) lida.soSe = enquantoDaPeca(peca.soSe, `${onde} (enquanto)`)
  return lida
}

/** M2: o Liga à mão (o lembrete, o "a cada vez" que tem de fazer algo e as opções com nome e mods, sem nome repetido). */
function lerLigada(peca: Cru, onde: string): PecaLigada {
  soChaves(peca, ['tipo', 'lembra', 'aCadaVez', 'opcoes'], onde)
  const lida: PecaLigada = { tipo: 'ligada' }
  if (peca.lembra !== undefined) {
    const ondeDoLembrete = `${onde} (lembrete)`
    const lembra = registro(peca.lembra, ondeDoLembrete)
    soChaves(lembra, ['quando', 'n'], ondeDoLembrete)
    const quando = umDe(lembra.quando, ['rodada', 'vidaAbaixo'] as const, `${ondeDoLembrete} (quando)`)
    lida.lembra = { quando, n: quando === 'rodada' ? inteiro(lembra.n, 1, RODADA_DA_LIGADA_MAX, `${ondeDoLembrete} (rodada)`) : inteiro(lembra.n, 1, 99, `${ondeDoLembrete} (% da vida)`) }
  }
  if (peca.aCadaVez !== undefined) {
    const ondeDaVez = `${onde} (a cada vez)`
    const vez = registro(peca.aCadaVez, ondeDaVez)
    soChaves(vez, ['hp', 'sp', 'mods'], ondeDaVez)
    const aCadaVez: ACadaVezDaLigada = {
      hp: inteiro(vez.hp ?? 0, -RECURSO_A_CADA_VEZ_MAX, RECURSO_A_CADA_VEZ_MAX, `${ondeDaVez} (HP)`),
      sp: inteiro(vez.sp ?? 0, -RECURSO_A_CADA_VEZ_MAX, RECURSO_A_CADA_VEZ_MAX, `${ondeDaVez} (SP)`),
      mods: modsDaForma(vez.mods ?? [], 0, `${ondeDaVez} (atributos)`),
    }
    if (aCadaVez.hp === 0 && aCadaVez.sp === 0 && aCadaVez.mods.length === 0) torta(`${ondeDaVez}: não faz nada (ponha HP, SP ou um atributo)`)
    lida.aCadaVez = aCadaVez
  }
  if (peca.opcoes !== undefined) {
    const opcoes = lista(peca.opcoes, 1, OPCOES_DA_LIGADA_MAX, `${onde} (opções)`).map((item, i): OpcaoDaLigada => {
      const ondeDela = `${onde} (opção ${i + 1})`
      const opcao = registro(item, ondeDela)
      soChaves(opcao, ['nome', 'mods'], ondeDela)
      return { nome: texto(opcao.nome, NOME_DO_GOLPE_MAX, `${ondeDela} (nome)`).trim(), mods: modsDaForma(opcao.mods, 1, `${ondeDela} (atributos)`) }
    })
    if (new Set(opcoes.map((opcao) => opcao.nome)).size !== opcoes.length) torta(`${onde}: duas opções com o mesmo nome`)
    lida.opcoes = opcoes
  }
  return lida
}

/** M3: o Reage como sempre (só a saída marcada, uma das saídas de toda técnica de reação). */
function lerReageComoSempre(peca: Cru, onde: string): PecaReageComoSempre {
  soChaves(peca, ['tipo', 'sugerida'], onde)
  const lida: PecaReageComoSempre = { tipo: 'reageComoSempre' }
  if (peca.sugerida !== undefined) lida.sugerida = umDe(peca.sugerida, SAIDAS_DA_TECNICA, `${onde} (a saída marcada)`)
  return lida
}

/** O nome do valor sem acento, sem caixa e com um espaço entre as palavras (a comparação de nomes). */
export function chaveDoValor(nome: string): string {
  return nome.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim()
}

const LEITORES: { readonly [F in FamiliaDaPeca]: (peca: Cru, onde: string) => PecaDa<F> } = {
  pergunta: lerPergunta,
  imbuir: lerImbuir,
  gatilho: lerGatilho,
  raca: lerRaca,
  transformacao: lerTransformacao,
  status: lerStatus,
  diminui: lerDiminui,
  marca: lerMarca,
  invocacao: lerInvocacao,
  devolve: lerDevolve,
  valor: lerValor,
  resiste: lerResiste,
  seloPelasRespostas: lerSeloPelasRespostas,
  ligada: lerLigada,
  reageComoSempre: lerReageComoSempre,
}

function pecaLida(valor: unknown, indice: number): PecaDaMecanica {
  const peca = registro(valor, `peça ${indice + 1}`)
  const familia = umDe(peca.tipo, FAMILIAS_DAS_PECAS, `peça ${indice + 1} (família)`)
  return LEITORES[familia](peca, `${ONDE[familia]} (peça ${indice + 1})`)
}

/**
 * Lê o campo `pecas` da mecânica. Nunca lança: família ou chave desconhecida, número fora da faixa ou
 * família repetida (só o gatilho repete, até `GATILHOS_MAX`) = `{ ok: false, motivo }`.
 */
export function lerPecas(valor: unknown): PecasLidas {
  try {
    const pecas = lista(valor, 0, PECAS_MAX, 'peças').map(pecaLida)
    for (const familia of FAMILIAS_DAS_PECAS) {
      const quantas = pecasDo(pecas, familia).length
      const teto = familia === 'gatilho' ? GATILHOS_MAX : 1
      if (quantas > teto) torta(`${ONDE[familia]} entra ${teto === 1 ? 'uma vez só' : `até ${teto} vezes`} na mesma técnica`)
    }
    return { ok: true, pecas }
  } catch (erro) {
    if (erro instanceof PecaTorta) return { ok: false, motivo: erro.message }
    throw erro
  }
}

/** O que a mecânica diz de como entra em jogo, para conferir as peças (o `uso` e a Overload). */
export interface UsoParaAsPecas {
  uso?: 'ativa' | 'reacao' | 'ativaOuReacao' | 'passiva' | 'manter'
  overload: boolean
}

/**
 * Por que as peças não combinam com o jeito de usar, ou `null` (combinam). A peça que não teria como
 * rodar vira o motivo (tudo ou nada): Imbuir só na "Ligar e manter" (pergunta com ela ligada, D7);
 * Dispara sozinha e Passiva de raça só na passiva; Transformação na "Ligar e manter" ou na Overload;
 * Devolve só no lugar da reação; as peças do golpe (Pergunta, Diminui) e as de uso (Muda atributo,
 * Invocação) nunca na passiva nem na técnica só de reação; a Marca vale na passiva (marca quem o dono
 * acerta, pela pergunta "Marcar?") e só fica de fora da técnica só de reação.
 */
export function motivoDasPecasComOUso(pecas: readonly PecaDaMecanica[], { uso, overload }: UsoParaAsPecas): string | null {
  const passiva = uso === 'passiva'
  const deReacao = uso === 'reacao' || uso === 'ativaOuReacao'
  for (const peca of pecas) {
    const nome = ONDE[peca.tipo]
    switch (peca.tipo) {
      case 'imbuir':
        // P6 (migração das habilidades): o Imbuir sem ligar vale com o cartão na ficha, em qualquer jeito de usar.
        if (uso !== 'manter' && peca.sempre !== true) return `${nome} só vale na técnica "Ligar e manter" (ou marque "vale sem ligar")`
        break
      case 'gatilho':
      case 'raca':
      case 'resiste':
        if (!passiva) return `${nome} só vale na passiva`
        break
      // M2 (migração das habilidades): o Liga à mão é o Ativar da passiva; o Dispara sozinha e a Marca têm o deles.
      case 'ligada':
        if (!passiva) return `${nome} só vale na passiva`
        if (pecas.some((outra) => outra.tipo === 'gatilho' || outra.tipo === 'marca')) return `${nome} não junta com o Dispara sozinha nem com a Marca (cada um tem o próprio Ativar)`
        break
      case 'transformacao':
        if (uso !== 'manter' && !overload) return `${nome} só vale na "Ligar e manter" ou na Overload`
        break
      case 'devolve':
        if (!deReacao) return `${nome} só vale no lugar da reação`
        break
      // M3 (migração das habilidades): a reação de partida é a da técnica que reage; o Devolve o golpe tem a defesa dele.
      case 'reageComoSempre':
        if (!deReacao) return `${nome} só vale no lugar da reação (ou na vez e no lugar da reação)`
        if (pecas.some((outra) => outra.tipo === 'devolve')) return `${nome} não junta com o Devolve o golpe (cada um diz o que a técnica faz com o golpe)`
        break
      case 'marca':
        // Pedido de 27/11/2026 (o Olhar Artístico): a passiva marca quem o dono ACERTA (a pergunta "Marcar?" sai depois
        // do acerto, como a passiva de marca de texto); só a técnica de reação pura não tem acerto do dono para marcar.
        if (uso === 'reacao') return `${nome} não vale na técnica só de reação`
        // Migração das habilidades (M1): só a passiva rola o teste da marca contra a CD (`marcaDaPassivaMontada`).
        if (peca.cd !== undefined && !passiva) return `${nome}: a CD do teste só vale na passiva`
        break
      case 'invocacao':
        if (passiva || uso === 'reacao') return `${nome} não vale na passiva nem na técnica só de reação`
        // L2 (§3.1, frase 5): "enquanto ligada" sai quando a técnica para; sem a "Ligar e manter", nada a parar.
        if (peca.dura === 'ligada' && uso !== 'manter') return `${nome}: "dura enquanto ligada" só vale na técnica "Ligar e manter"`
        // M3 (D4): "enquanto a forma estiver ligada" e "a cada ataque" só com a forma na mesma mecânica (a Overload também).
        if ((peca.dura === 'forma' || peca.porAtaque === true) && !pecas.some((outra) => outra.tipo === 'transformacao')) return `${nome}: "enquanto a forma" e "a cada ataque" só valem com a peça Transformação`
        break
      case 'status':
        // L4 (SOS 1): na passiva, o Muda atributo soma no dono enquanto a passiva valer (o "Enquanto" liga e desliga).
        if (passiva) {
          if (peca.quem !== 'si' || peca.itens.some((item) => item.modo !== 'fixo')) return `${nome} na passiva só vale no dono, com número fixo`
          break
        }
        if (uso === 'reacao') return `${nome} não vale na passiva nem na técnica só de reação`
        if (peca.soSe !== undefined) return `${nome}: o "Enquanto" só vale na passiva`
        break
      case 'pergunta':
      case 'diminui':
      // P5: as perguntas do selo saem ao usar, como as da Pergunta na hora.
      case 'seloPelasRespostas':
        if (passiva || uso === 'reacao') return `${nome} não vale na passiva nem na técnica só de reação`
        break
    }
  }
  return null
}

// ─── Gravar: só o que difere do padrão ─────────────────────────────────────

/** Igualdade de valor (JSON: número, texto, sim/não, lista, objeto). */
function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    const listaB: readonly unknown[] = b
    return a.every((item: unknown, i) => iguais(item, listaB[i]))
  }
  const chaves = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const chave of chaves) {
    const deA: unknown = Reflect.get(a, chave)
    const deB: unknown = Reflect.get(b, chave)
    if (!iguais(deA, deB)) return false
  }
  return true
}

/** Os campos de `valor` diferentes dos de `padrao` (o que vale guardar). */
function soOQueMuda(valor: object, padrao: object, fora: readonly string[]): Record<string, unknown> {
  const guardado: Record<string, unknown> = {}
  for (const chave of Object.keys(valor)) {
    const deValor: unknown = Reflect.get(valor, chave)
    if (fora.includes(chave) || deValor === undefined || iguais(deValor, Reflect.get(padrao, chave))) continue
    guardado[chave] = deValor
  }
  return guardado
}

/** O elemento do Imbuir como o disco o guarda: o de fábrica só com o que mudou (`condicao: null` = tirou a condição de fábrica). */
function elementoParaGuardar(elemento: ElementoDaPeca): Record<string, unknown> {
  if (elemento.id === 'proprio') return { ...elemento }
  const fabrica = elementoDeFabrica(elemento.id)
  const guardado: Record<string, unknown> = { id: elemento.id, ...soOQueMuda(elemento, fabrica, ['id']) }
  if (elemento.condicao === undefined && fabrica.condicao !== undefined) guardado.condicao = null
  return guardado
}

/**
 * A peça como o disco a guarda: a família e só os campos diferentes do padrão (`PECA_DE_PARTIDA`). As
 * listas vão inteiras quando diferem (os elementos do Imbuir, cada um só com o que mudou da fábrica).
 * O leitor devolve a MESMA peça (ida e volta sem perda).
 */
export function pecaParaGuardar(peca: PecaDaMecanica): Record<string, unknown> {
  const guardada: Record<string, unknown> = { tipo: peca.tipo, ...soOQueMuda(peca, PECA_DE_PARTIDA[peca.tipo], ['tipo']) }
  if (peca.tipo === 'imbuir' && guardada.elementos !== undefined) guardada.elementos = peca.elementos.map(elementoParaGuardar)
  return guardada
}

/** As peças como o disco as guarda (`pecaParaGuardar` em cada uma). */
export function pecasParaGuardar(pecas: readonly PecaDaMecanica[]): Record<string, unknown>[] {
  return pecas.map(pecaParaGuardar)
}
