import type { AjusteDaCondicao, CondicaoNaHabilidade, SaidaDaCondicao } from '../../../condicoes/modelo'
import type { TipoQueBate } from '../modelo'
import type { ValeEmDoGolpe } from '../../requisitos/modelo'
import type { SoForaDaVez } from '../../combate'
import type { RegraDoAnula } from '../../anulaODano'
import type { SoSe } from '../../requisitos/soSe'
import type { TipoDeAura } from '../../../auras'
import type { ComoPagaAMarca } from '../../comoMarca'

/**
 * Os tetos e os tipos das peças, da Pergunta à Marca (parte de `pecas.ts`, que reexporta tudo).
 * Os tipos da Invocação ao Reage como sempre e a união `PecaDaMecanica` moram em `tiposDaInvocacaoEDoDevolve.ts`.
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
export const ID_DA_FORMA_MAX = 120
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
export type FamiliaDaPeca = 'pergunta' | 'imbuir' | 'gatilho' | 'raca' | 'transformacao' | 'status' | 'diminui' | 'marca' | 'invocacao' | 'devolve' | 'valor' | 'resiste' | 'seloPelasRespostas' | 'ligada' | 'reageComoSempre' | 'dePe'

/**
 * As famílias na ordem da tela (`ORDEM_DAS_PECAS` do protótipo, sem o Acumulador). Kit magnético: os Valores da ficha e o
 * Resiste no fim; a migração das habilidades (P5), o Selo pelas respostas depois deles.
 */
export const FAMILIAS_DAS_PECAS: readonly FamiliaDaPeca[] = ['pergunta', 'imbuir', 'gatilho', 'raca', 'transformacao', 'status', 'diminui', 'marca', 'invocacao', 'devolve', 'valor', 'resiste', 'seloPelasRespostas', 'ligada', 'reageComoSempre', 'dePe']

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
   * gravar no token (`tokensComAsAurasDasFormas`, lib/auras.ts). Ao acabar, a de antes volta sozinha. Ausente = a forma não mexe na aura.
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
