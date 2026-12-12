import type { CategoriaDeNpcDBT, ColecaoDeNpcProntoDBT, IdAtributoDBT, IdPericiaDBT, RankDBT } from '../modelo'

// Saiu de lib/dbt/modelo.ts (Fase 3 da arrumação), que reexporta tudo daqui:
// o catálogo do livro, a forma do que lib/dbt/dados/ exporta.

/** Livro básico (Livro do Jogador) ou um suplemento de fã (raças, sagas, Enma Daioh). */
export type FonteDBT = 'basico' | 'suplemento'

export interface AtributoDBT {
  id: IdAtributoDBT
  /** "Força". */
  nome: string
  /** "FOR". */
  abreviacao: string
  /** CON (PV) e POD (PK) entram pelo VALOR; os outros pelo modificador floor((v − 10) / 2) (p. 6, pelos exemplos). */
  usa: 'valor' | 'modificador'
  descricao: string
  usos: string[]
  pagina: number
}

export interface PericiaDBT {
  id: IdPericiaDBT
  nome: string
  atributo: IdAtributoDBT
  descricao: string
  pagina: number
}

/** Traço racial, característica especial ou passiva: nome e o texto do livro. */
export interface TracoDBT {
  nome: string
  efeito: string
  /** Condição para valer ("PDL 30.000", "cauda intacta"); null = sempre. */
  requisito: string | null
}

export interface VarianteDeRacaDBT {
  /** Único dentro da raça ("saiyajin-puro"). */
  id: string
  nome: string
  descricao: string
  tracos: TracoDBT[]
}

/**
 * Transformação do catálogo (de raça ou de NPC pronto). O livro dá a regra
 * geral EP = estágio e Ki = 3 × estágio (p. 92-93), mas os exemplos impressos
 * fogem dela (Super Saiyajin: EP +2/+3/+4, Ki 6/9/12): aqui vale o impresso.
 */
export interface TransformacaoDBT {
  id: string
  nome: string
  /** 1, 2, 3...; null quando o livro não numera ("Estágio Especial", forma única). */
  estagio: number | null
  /** Como impresso ("Estágio 1", "Estágio Especial"). */
  estagioTexto: string
  /** EP bônus; null quando o livro não dá ("-"). */
  ep: number | null
  /** Ki para ativar; null quando não é número fixo. */
  custoKi: number | null
  /** Como impresso ("[KI: 06]", "Variável"). */
  custoTexto: string
  requisito: string
  duracao: string
  efeitos: string[]
  pagina: number | null
}

/** Três estágios de efeito da técnica: mínimo (¼), médio (½), completo (inteiro). */
export interface FaixaDeDanoDBT {
  minimo: number
  medio: number
  completo: number
}

/** O que a faixa de três números mede ("[Dano: …]", "[Mitigação: …]", "[Cura: …]", "[CA: +01]"). */
export type EfeitoDaFaixaDBT = 'dano' | 'mitigacao' | 'cura' | 'ca'

export type CategoriaDeTecnicaProntaDBT = 'ofensiva' | 'defensiva' | 'especial' | 'magia-negra'

/** Rótulos de uma técnica pronta como impressos: o orçamento entre parênteses e os nomes. */
export interface RotulosDaTecnicaProntaDBT {
  /** O número entre parênteses (nos suplementos é o teto do rank, não a soma). null = não impresso. */
  pontos: number | null
  /** Nomes como impressos; quem quiser o `RotuloDBT` procura pelo nome. */
  nomes: string[]
}

/** Técnica já montada no livro: dos pacotes de raça e das fichas de NPC pronto. */
export interface TecnicaProntaDBT {
  nome: string
  categoria: CategoriaDeTecnicaProntaDBT
  /** null quando o rank impresso não é E..Z ("Variável", "God", "Fusão Potara"). */
  rank: RankDBT | null
  rankTexto: string
  custoKi: number | null
  /** Como impresso ("08", "Variável", "12, +01 Acumulável por Nova Ação"). */
  custoTexto: string
  /** Os três números impressos (podem fugir de ¼/½: "14-22-44"); null = sem faixa. */
  faixa: FaixaDeDanoDBT | null
  efeitoDaFaixa: EfeitoDaFaixaDBT | null
  /** Como impresso ("08-17-34"). */
  faixaTexto: string
  alcance: string
  rotulosPositivos: RotulosDaTecnicaProntaDBT
  rotulosNegativos: RotulosDaTecnicaProntaDBT
  descricao: string
  /** Texto de regra além da descrição (as técnicas especiais). */
  efeito: string
  pagina: number | null
}

export type TipoDeTalentoDBT = 'passiva' | 'ativa' | 'passiva-ativa'

export interface TalentoDBT {
  /** "tl01" no livro básico; slug nos suplementos. */
  id: string
  nome: string
  /** null quando o livro não diz. "Ativa/Passiva" e "Passiva/Ativa" viram 'passiva-ativa'. */
  tipo: TipoDeTalentoDBT | null
  tipoTexto: string
  requisito: string | null
  efeito: string
  pagina: number | null
  fonte: FonteDBT
}

export interface MovimentoMarcialDBT {
  /** "mm01". */
  id: string
  nome: string
  /** Com * pode ir junto de técnica ofensiva física (vermelho) ou de Ki (azul); null = ação separada. */
  combinaCom: 'fisico' | 'ki' | null
  /** null = "Variável" ou sem custo impresso (Nódulo de Supressão). */
  custoKi: number | null
  custoTexto: string
  requisito: string | null
  /** Testes citados ("Sabedoria vs Acerto do Usuário"). */
  testes: string[]
  efeito: string
  pagina: number | null
}

export type TipoDeRacaDBT = 'raca' | 'variante' | 'subraca' | 'clan' | 'pacote-de-tecnicas'

/**
 * Raça do livro básico ou de suplemento. Um "pacote de técnicas" (Androide do
 * Furto de Ki, Terráqueo Vital...) também é uma entrada daqui, com
 * `tipo: 'pacote-de-tecnicas'` e `racaBase`: não é escolhível como raça, só
 * oferece técnicas prontas para quem já é da raça base.
 */
export interface RacaDBT {
  /** "saiyajin", "saiyajin-potencial". */
  id: string
  nome: string
  fonte: FonteDBT
  /** Arquivo de origem (PDF do livro ou do suplemento). */
  arquivo: string
  tipo: TipoDeRacaDBT
  /** Id da raça do livro básico de que esta deriva (variante, sub-raça, pacote). */
  racaBase?: string
  /** PV extras a cada 10.000 PDL (também somados no PDL 0, p. 13); null = o texto não diz (Purrlian, pacote). */
  vidaPor10k: number | null
  descricao: string
  /** Vazia quando a raça tem uma variação só: aí os traços estão em `tracos`. */
  variantes: VarianteDeRacaDBT[]
  /** Traços que valem para toda variante. */
  tracos: TracoDBT[]
  caracteristicasEspeciais: TracoDBT[]
  transformacoes: TransformacaoDBT[]
  tecnicas: TecnicaProntaDBT[]
  /** Talentos e passivas raciais (Saiyajin do Potêncial). */
  talentos: TalentoDBT[]
  /** Regra que não cabe nos campos acima (recurso novo, tabela de sentimento, bônus por tamanho). */
  outros: { titulo: string; texto: string }[]
  pagina: number | null
}

export type CategoriaDeRotuloDBT = 'base' | 'tipo_dano' | 'ki' | 'generico' | 'negativo'

/**
 * Custo do rótulo em pontos (6.0.3, p. 60). Negativo devolve pontos (valor < 0).
 *  - fixo: "2", "-4";
 *  - faixa: "-1 a -2" (o jogador escolhe dentro; `minimo`/`maximo` como impressos);
 *  - variavel: "2 a Variável" (`minimo` 2) ou "Variável" (`minimo` null);
 *  - consome-tudo: "?" — custa todos os pontos positivos base do rank;
 *  - igual-ao-efeito-negativo: "-?" — devolve o valor da condição escolhida.
 */
export type CustoDoRotuloDBT =
  | { tipo: 'fixo'; pontos: number }
  | { tipo: 'faixa'; minimo: number; maximo: number }
  | { tipo: 'variavel'; minimo: number | null }
  | { tipo: 'consome-tudo' }
  | { tipo: 'igual-ao-efeito-negativo' }

/** Efeito do rótulo no Ki da técnica. Campo null = o rótulo não mexe nisso. */
export interface ModificadorDeKiDoRotuloDBT {
  /** Ki somado ao escolher o rótulo (Engolfante +3). */
  inicial: number | null
  /** Ki por ponto extra investido no rótulo variável. */
  porPontoExtra: number | null
  /** Ki por cópia do rótulo (Aumentar Precisão +4). */
  porRotulo: number | null
  /** Ki por ponto negativo (Dreno de Ki +3). */
  porPontoNegativo: number | null
  /** Multiplica o Ki no uso (Exaustiva ×2). */
  multiplicador: number | null
  /** O resto, pela chave do livro (carga com Ki, nova rolagem, raio extra, ativação...). */
  outros: Record<string, number | string>
  /** Divergência do livro anotada ("o exemplo 6.7 usa +4"). */
  nota: string | null
}

export interface AlcanceDoRotuloDBT {
  /** "cone_a_partir_do_usuario", "projetil_alvo_unico"... */
  forma: string
  inicialM: number | null
  porPontoExtraM: number | null
  /** Outras medidas em metros (raio_m, raio_externo_m, faixa_segura_m...). */
  medidasM: Record<string, number>
}

export interface RotuloDBT {
  /** Slug do nome ("alcance-engolfante"): o livro não tem id. */
  id: string
  nome: string
  categoria: CategoriaDeRotuloDBT
  custo: CustoDoRotuloDBT
  /** Como impresso ("2 a Variável", "?", "-1 a -2"). */
  custoTexto: string
  modificadorDeKi: ModificadorDeKiDoRotuloDBT | null
  /** Aceita pontos extras ou valor escolhido (custo variável/faixa). */
  variavel: boolean
  /** Pode entrar mais de uma vez na técnica; null = o texto não diz. */
  acumula: boolean | null
  alcance: AlcanceDoRotuloDBT | null
  restricoes: string[]
  efeito: string
  pagina: number
}

/** Uma linha da tabela de rank (6.0.2, p. 58; ST da p. 109; Ki mínimo da especial p. 88-89). */
export interface RankDeTecnica {
  rank: RankDBT
  /** "Técnica Básica". */
  nome: string
  /** PDL mínimo recomendado para aprender. */
  pdl: number
  danoMin: number
  danoMax: number
  kiMin: number
  kiMax: number
  /** Pontos de rótulo positivos grátis do rank. */
  pontosDeRotuloBase: number
  /** Teto com negativos (2 × base). */
  pontosDeRotuloMax: number
  /** Slots de Técnica para manter ativa. */
  slots: number
  kiMinimoDaEspecial: number
  pagina: number
}

export interface ItemDBT {
  id: string
  nome: string
  /** "Narrativo", "Especial", "Acessório", "Armadura"; null = o livro não diz. */
  tipo: string | null
  /** Slots de carga de uma unidade. */
  carga: number
  efeito: string
  /** Só armadura (8.3, p. 103); 0 nos outros. */
  bonusCA: number
  /** Só armadura: "-5 Ki por turno" = 5. */
  kiPorTurno: number
  observacoes: string
  pagina: number
}

/**
 * Quando a condição acaba (9.7, p. 120-123):
 *  - fim-da-rodada: Atordoado;
 *  - fim-do-proximo-turno: Silenciado, Paralisado, Cego, Alucinação, Desequilibrado, Quebra de Guarda;
 *  - inicio-do-proximo-turno: Exposto (se não foi atingido);
 *  - teste: sai passando no teste (Desnorteado, Intimidado, Enraizado, Envenenado...);
 *  - contagem: dura `turnos` turnos de ação (Lacuna Mental: 2);
 *  - evento: sai por algo que acontece (Sobrecarregado, Caído, Controle Mental);
 *  - fim-do-combate: Quebrado.
 */
export type ExpiracaoDaCondicaoDBT = 'fim-da-rodada' | 'fim-do-proximo-turno' | 'inicio-do-proximo-turno' | 'teste' | 'contagem' | 'evento' | 'fim-do-combate'

export interface CondicaoDBT {
  id: string
  nome: string
  /** O número entre parênteses ("Atordoado (5)"): custo da condição no rótulo Efeito Negativo. */
  valor: number | null
  efeito: string
  /** Como impresso. */
  duracao: string
  expira: ExpiracaoDaCondicaoDBT
  /** Atributos do teste para sair (Desnorteado: SAB ou CON); vazio = sem teste. */
  atributosDoTeste: IdAtributoDBT[]
  /** Só `expira: 'contagem'`. */
  turnos: number | null
  comoRemover: string | null
  pagina: number
}

/** Em que momento do turno a ação acontece (9.2-9.5). */
export type MomentoDaAcaoDBT = 'acao' | 'reacao' | 'livre' | 'situacao' | 'automatica'

export interface AcaoDeCombateDBT {
  id: string
  nome: string
  /** Como impresso ("Turno de Ação (livre)", "Reação (a Técnica de Ki ou física)"). */
  tipoDeAcao: string
  momento: MomentoDaAcaoDBT
  /** Como impresso ("1 Ki por 1,5m além do deslocamento"). */
  custo: string
  /** Só quando o custo é número fixo (Voo: 4). */
  custoKi: number | null
  efeito: string
  pagina: number
}

export const IDS_DOS_ESTAGIOS = ['erro', 'minimo', 'medio', 'completo'] as const
export type IdEstagioDeDanoDBT = (typeof IDS_DOS_ESTAGIOS)[number]

/** Estágio de dano pela margem acerto − CA, sem diferença de EP (8.4, p. 103-104). */
export interface EstagioDeDanoDBT {
  id: IdEstagioDeDanoDBT
  nome: string
  /** null = sem piso (erro). */
  margemMin: number | null
  /** null = sem teto (completo). */
  margemMax: number | null
  /** 0, 0,25, 0,5, 1. */
  fracao: number
  efeito: string
}

/** PV por golpe do NPC: PV = ND × tabela[categoria][rank] (Livro do Narrador 4.0.2, p. 17-18). */
export type TabelaVidaPorGolpe = Readonly<Record<CategoriaDeNpcDBT, Readonly<Record<RankDBT, number>>>>

/** "Passivas e Ativas Únicas" de um NPC pronto. */
export interface PassivaDBT {
  nome: string
  /** "Passiva", "Ativa/Passiva", "Ação/Reação". */
  tipo: string
  texto: string
  pagina: number | null
}

/**
 * Ficha de NPC pronto (sagas e Enma Daioh). PV não vem: o livro deixa em
 * branco de propósito (o mestre escolhe o ND). Os atributos guardam só o
 * valor; o modificador impresso às vezes foge da fórmula e é refeito pelas regras.
 */
export interface NpcProntoDBT {
  /** "<colecao>/<slug do nome>" ("saiyajins/son-goku"). */
  id: string
  nome: string
  colecao: ColecaoDeNpcProntoDBT
  /** "Saga Saiyajin"; null = sem saga (Enma Daioh, Broly). */
  saga: string | null
  /** Arquivo de origem. */
  fonte: string
  /** Autor da ficha no concurso (Enma Daioh). */
  criador: string | null
  categoria: CategoriaDeNpcDBT
  rank: RankDBT
  atributos: Record<IdAtributoDBT, number>
  pk: number
  ca: number
  /** Deslocamento em metros (9,0 em todas as fichas). */
  vel: number
  ep: number
  tecnicas: TecnicaProntaDBT[]
  transformacoes: TransformacaoDBT[]
  passivas: PassivaDBT[]
  /** Background / texto de abertura. */
  historia: string
  /** Notas do transcritor e texto fora de entrada. */
  notas: string[]
  pagina: number | null
}
