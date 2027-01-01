/**
 * A POPULAÇÃO NA STORE DA AVENTURA (Cidade viva, parte 2, B2; plano
 * `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`). Só tipos:
 * o pedaço do `AdventureState` (`estado.ts`) que a fatia
 * `fatiaDaPopulacao.ts` preenche.
 *
 * O dado mora em `Adventure.populacao` (`types/populacao.ts`), que vai ao
 * `adventure.json` e nunca pela rede. A regra é de `regras/populacao/`
 * (`censo.ts`, `zonas.ts`): a fatia só a chama, passa a sessão da campanha
 * por parâmetro e guarda o resultado.
 *
 * O DESFAZER da população é próprio (a store da aventura não tem `past`):
 * cada ação que muda algo é um passo; a que devolve o mesmo objeto não gasta
 * passo. A sessão que sobe ao abrir a sala fica fora dele.
 */
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { FazerDaGente, GenteNaHora, PassagemDaGente, SentaDaGente, SustoDaGente } from '../../types/mapa/genteDeFundo'
import type { BalancoDaGente } from '../../types/mapa/vida'
import type { PopulacaoDaCampanha, UsoDaZona } from '../../types/populacao'
import type { EnderecoDaPessoa, ResultadoDaConsulta } from '../../regras/populacao/censo'
import type { ConsultaNaCena, ResultadoNaCena } from '../../regras/populacao/consultaDoMorador'
import type { EventoDeUmBotao, MudancaDoEvento } from '../../regras/populacao/eventos'
import type { ZonaLevada } from '../../regras/populacao/levar'
import type { MudancaDaPessoa } from '../../regras/populacao/mudadoNoCenso'

/** Uma foto da população num passo do desfazer; `null` = a aventura sem a chave `populacao`. */
export type FotoDaPopulacao = PopulacaoDaCampanha | null

/**
 * O desfazer da população. Vale só enquanto a população da aventura ainda é
 * `atual` (a mesma referência): abrir outra aventura, reabrir do disco ou a
 * sessão que sobe deixam o histórico para trás, e ele não devolve nada.
 */
export interface HistoricoDaPopulacao {
  /** A população logo depois do último passo (ou do último desfazer/refazer). */
  atual: FotoDaPopulacao
  /** As fotos de antes, a mais nova no fim (teto `HISTORY_CAP`). */
  passado: FotoDaPopulacao[]
  /** As fotos desfeitas, a mais nova no fim. */
  futuro: FotoDaPopulacao[]
  /** A chave do último passo: o mesmo campo digitado letra a letra (ou arrastado) junta num passo só. */
  chave?: string
}

/** A cidade que nasce. O total passa por `limitarMoradores` (10 a 50.000); semente vazia vira o id da cidade. */
export interface CidadeNova {
  nome: string
  semente: string
  epoca: Epoca
  moradores: number
}

/** O que muda numa cidade; ausente = fica. Mudar o total não mexe nos moradores das zonas (decisão 4). */
export interface MudancaDaCidade {
  nome?: string
  epoca?: Epoca
  moradores?: number
}

/** A zona que nasce: os moradores dela saem de `moradoresDasZonasNovas` e ficam fixos. */
export interface ZonaNova {
  nome: string
  uso: UsoDaZona
  padrao: PadraoDaZona
}

/**
 * O que muda numa zona; ausente = fica. `porHora: null` volta à % do uso. Os moradores nunca mudam aqui. A gente da
 * zona (parte 6, fatia b): `fazer: null` volta ao do uso; `lotacao`, `ligada`, `senta`, `susto`, `balanco` e `passagem` em `null`
 * voltam ao de cada sala. Os números passam pelos limites de `regras/populacao/genteDaZona.ts`.
 */
export interface MudancaDaZona {
  nome?: string
  uso?: UsoDaZona
  padrao?: PadraoDaZona
  porHora?: GenteNaHora | null
  fazer?: FazerDaGente | null
  lotacao?: number | null
  ligada?: boolean | null
  senta?: SentaDaGente | null
  susto?: SustoDaGente | null
  passagem?: PassagemDaGente | null
  balanco?: BalancoDaGente | null
}

export interface EstadoDaPopulacao {
  /** O desfazer da população; `null` = nada a desfazer nem refazer. Zera em toda abertura (`EMPTY` da store). */
  historicoDaPopulacao: HistoricoDaPopulacao | null
  /**
   * Cria a cidade (sem zona nem consultado) e devolve o id. A primeira cria
   * `Adventure.populacao` com a sessão 1; o mapa solto vira aventura, como os
   * "Meus jeitos". `null` = o teto de cidades.
   */
  criarCidade: (cidade: CidadeNova) => string | null
  /** Muda o nome, a época ou o total. `false` = cidade que não existe ou nada mudou (sem passo). */
  mudarCidade: (cidadeId: string, mudanca: MudancaDaCidade, chave?: string) => boolean
  /**
   * A Feira, a Festa ou o Toque de recolher da cidade (B8): liga, desliga ou muda a força, onde é a festa e as bancas por sala. Os números passam
   * pelos limites da regra (`comEventoMudado`). `false` = cidade que não existe ou nada mudou (sem passo).
   */
  mudarEvento: (cidadeId: string, evento: EventoDeUmBotao, mudanca: MudancaDoEvento, chave?: string) => boolean
  /** Põe a cena na lista da cidade e a tira das outras: uma cena é de no máximo uma cidade. `false` = cidade que não existe ou já era dela. */
  trazerACena: (cidadeId: string, sceneId: string) => boolean
  /** Tira a cidade (as zonas e o censo dela juntos). A chave `populacao` fica, com a sessão. */
  apagarCidade: (cidadeId: string) => boolean
  /** Cria a zona e devolve o id; `null` = cidade que não existe ou o teto de zonas. */
  criarZona: (cidadeId: string, zona: ZonaNova) => string | null
  /**
   * "Levar para a População" (parte 6, fatia d): cria a zona já com a gente da área de antes (`zonaDaAreaLevada` de
   * `regras/populacao/levar.ts`) e devolve o id. Um passo do desfazer da população, como `criarZona`; os números
   * passam pelos mesmos limites do `editarZona`. `null` = cidade que não existe ou o teto de zonas.
   */
  criarZonaLevada: (cidadeId: string, zona: ZonaLevada) => string | null
  /**
   * Muda o nome, o uso, o padrão, a % por hora ou a gente da zona (o fazer, a lotação, o liga, o senta, o susto e o
   * balanço, parte 6, fatia b). `false` = zona que não existe ou nada mudou (sem passo).
   */
  editarZona: (cidadeId: string, zonaId: string, mudanca: MudancaDaZona, chave?: string) => boolean
  /** Tira a zona e quem foi consultado nela (o leitor tiraria do mesmo jeito, com aviso). */
  apagarZona: (cidadeId: string, zonaId: string) => boolean
  /**
   * O nome, a idade, o ofício, o jeito, as horas ou a anotação de uma pessoa do censo, escritos à mão (Construtor de cidade, parte D): valem em
   * toda tela, porque `pessoaDoCenso` os lê. `null` num campo volta ao da conta. `false` = pessoa que não existe ou nada mudou (sem passo).
   */
  mudarPessoaDoCenso: (cidadeId: string, endereco: EnderecoDaPessoa, mudanca: MudancaDaPessoa, chave?: string) => boolean
  /**
   * "Falo com aquele ali" na sessão atual (`consultar` do censo). A 1ª
   * consulta é um passo; a repetida na mesma sessão devolve a mesma cidade e
   * não gasta passo. `null` = sem população ou cidade que não existe. O
   * `oficio` só vale na 1ª consulta (o lojista volta ao censo como lojista).
   */
  consultarPessoa: (cidadeId: string, endereco: EnderecoDaPessoa, oficio?: string) => ResultadoDaConsulta | null
  /**
   * "Falo com aquele ali" num morador ou na gente de fundo (População, fatia 3): a consulta que cria a zona das casas da cena, e a cidade se a
   * campanha não tem, num passo só. O mapa solto vira aventura, como no `criarCidade`.
   */
  consultarNaCena: (pedido: ConsultaNaCena) => ResultadoNaCena
  /** A lembrança da pessoa nesta sessão (`lembrar` do censo); vazio apaga. `false` = não consultada ou nada mudou. */
  lembrarPessoa: (cidadeId: string, endereco: EnderecoDaPessoa, texto: string, chave?: string) => boolean
  /** "Tirar do censo". `false` = a pessoa não estava no censo (sem passo). */
  esquecerPessoa: (cidadeId: string, endereco: EnderecoDaPessoa) => boolean
  /** O campo de número da sessão (corrigir a sala aberta só para testar): inteiro de 1 em diante, com passo. */
  definirSessao: (sessao: number) => boolean
  /**
   * A sessão nova (decisão 5): o "Abrir sala" sem retomar sobe 1. Fora do
   * desfazer (o histórico de antes fica para trás). Sem população, nada.
   */
  subirSessao: () => boolean
  desfazerPopulacao: () => boolean
  refazerPopulacao: () => boolean
}
