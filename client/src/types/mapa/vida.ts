import type { DiaDaFicha, JeitoDaFicha, MarcasDoJeito } from './diaDaFicha'
import { FURTIVIDADE_PADRAO, type FurtividadeDaCena } from './furtividade'
import type { FazerDaGente, GenteNaHora, PassagemDaGente, SentaDaGente, SustoDaGente } from './genteDeFundo'
import type { ManchaDeGente } from './manchaDeGente'

/**
 * VIDA (rotina de NPC e gente de fundo, R0.1 de `docs/planos/imersao/ROTINA-ARQUITETURA.md`):
 * o mínimo que o mestre monta e que vai ao arquivo. Os dois campos são opcionais, e
 * ausente continua ausente (o mapa de antes abre e grava igual). Nenhuma tela cria
 * vida antes do R1.4 e do R2.4: até lá o relógio da vida (`stores/vidaStore.ts`) não
 * acha nada e não roda.
 *
 * Nada daqui vai ao jogador: o `Token.vida` fica de fora do `tokenForPlayer` (lista
 * branca) e o `MapData.gente` é `fica` no recorte (`lib/nevoa/pacoteDoRecorte.ts`).
 */

/** A vida de uma ficha (`Token.vida`): ela é do relógio da vida, e a rotina e a patrulha antigas a pulam. */
export interface VidaDaFicha extends MarcasDoJeito {
  /** A sala (id da `Region` com `room`) onde ela passeia. Ausente: a sala onde ela está quando o relógio a acha. */
  sala?: string
  /** R2.2: quem ela é (Guarda, Trabalhador, Vendedor, Morador, Bicho). Ausente: passeia na sala, como no R0. */
  jeito?: JeitoDaFicha
  /** R2.3: o que ela faz e onde, de Dia, de Tarde e de Noite. Ausente: passeia na sala, como no R0. */
  dia?: DiaDaFicha
  /** R3.2: a Atenção do guarda (multiplica a suspeita: 0,6, 1 ou 1,5). Ausente: normal. */
  atencao?: AtencaoDoGuarda
  /** R4.1: o que o guarda faz quando flagra (Corre atrás, Me pergunta, Vai ao alarme, Só me avisa). Ausente: Corre atrás. */
  aoFlagrar?: AoFlagrar
  /** O que o guarda diz em balão quando estranha, corre e alcança (28/12/2026). Ausente: calado, como o mapa de antes. */
  falas?: FalasDoGuarda
}

/** As horas em que o guarda fala: estranhou alguém, correu atrás, alcançou. */
export const MOMENTOS_DA_FALA = ['estranha', 'corre', 'alcanca'] as const
export type MomentoDaFala = (typeof MOMENTOS_DA_FALA)[number]

/** As falas de um guarda. Frase ausente = a de fábrica (`lib/vida/falaDoGuarda.ts`); vazia = nessa hora ele não fala. */
export interface FalasDoGuarda extends Partial<Record<MomentoDaFala, string>> {
  ligada: boolean
}

/** O que fez o guarda falar: a ficha que ele viu, ou o barulho que ele vai ver e os jogadores (id da sessão) que o ouviram. */
export type CausaDaFala = { readonly tipo: 'ficha'; readonly tokenId: string } | { readonly tipo: 'barulho'; readonly ouviram: readonly string[] }

/**
 * "Ao flagrar" (R4.1, `DESENHO.md` §4). Com a Furtividade da cena desligada, toda escolha age como "Só me avisa". A
 * máquina mora em `lib/vida/guarda.ts`.
 */
export const AOS_FLAGRAR = ['corre', 'pergunta', 'alarme', 'avisa'] as const
export type AoFlagrar = (typeof AOS_FLAGRAR)[number]

/** A Atenção do guarda (R3.2, `DESENHO.md` §3): Distraído, Normal ou Esperto. Os números moram em `lib/vida/suspeita.ts`. */
export const ATENCOES_DO_GUARDA = ['distraido', 'normal', 'esperto'] as const
export type AtencaoDoGuarda = (typeof ATENCOES_DO_GUARDA)[number]

/** Uma ÁREA DE GENTE (`MapData.gente`): figurantes que passeiam numa sala. Os figurantes em si nunca vão ao mapa. */
export interface AreaDeGente {
  id: string
  /** A sala (id da `Region` com `room`) onde a gente passeia. Na rua pintada (`mancha`), o id da própria área. */
  sala: string
  /** Quantos figurantes a área quer (a cena tem teto: `TETO_DE_GENTE_POR_CENA`, `lib/vida/tipos.ts`). */
  quantidade: number
  /** Liga e desliga a área sem apagar (regra do dono: todo efeito liga e desliga). Ausente = ligada. */
  ligada?: boolean
  /** ROUPA DO LUGAR (R1.3): a roupa da gente segue o lugar. Ausente = ligada e lida do mapa (`ROUPA_DO_LUGAR_PADRAO`). */
  roupaDoLugar?: RoupaDoLugar
  /** BALANÇO AO ANDAR (R1.3): o corpo balança no passo. Ausente = ligado, força 1 (`BALANCO_PADRAO`). */
  balanco?: BalancoDaGente
  /** R1.1: o que a gente faz. Ausente = passeia (`FAZER_DA_GENTE_PADRAO`, `types/mapa/genteDeFundo.ts`). */
  fazer?: FazerDaGente
  /** R1.1: quanto da quantidade fica em cada hora. Ausente = Dia 100%, Tarde 60%, Noite 10% (`GENTE_NA_HORA_PADRAO`). */
  porHora?: GenteNaHora
  /** R1.2: o susto e a volta. Ausente = ligado, volta em 60 s (`SUSTO_DA_GENTE_PADRAO`). */
  susto?: SustoDaGente
  /** Cidade viva, C3: a gente senta nas cadeiras e bancos da sala. Ausente = desligado (`SENTA_DA_GENTE_PADRAO`). */
  senta?: SentaDaGente
  /**
   * Cidade viva, contrato da V4: a ZONA da área (o id de uma `Zona` de `Adventure.populacao`, `types/populacao.ts`). A sala
   * aponta para a zona e nunca copia os campos dela. Ausente = "Só esta área", como hoje. Nunca vai ao jogador.
   */
  zona?: string
  /** Cidade viva, B5: as casas pintadas da RUA, onde a gente passeia sem Sala. Ausente = a área é de uma Sala. */
  mancha?: ManchaDeGente
  /**
   * SÓ NUM PEDAÇO DA SALA (30/12/2026): as casas pintadas dentro da Sala `sala`, onde a gente nasce, para e senta; o caminho até lá pode
   * cruzar a Sala. A mancha acima é outra coisa: a rua, que não tem Sala. Ausente = a Sala toda. Nunca vai ao jogador. Grava o formato 53.
   */
  pedaco?: ManchaDeGente
  /** Só na rua pintada: o nome que o mestre deu a ela, até `LETRAS_DO_NOME_DA_RUA`. Ausente = "Rua", com o andar. Nunca vai ao jogador. */
  nome?: string
  /** Vai e vem na rua: a chance de quem escolhe um destino só estar de passagem. Só na cópia do passo (`mapaComAsZonas`), nunca no arquivo. */
  passagem?: PassagemDaGente
}

/** O maior nome de rua que o arquivo guarda. */
export const LETRAS_DO_NOME_DA_RUA = 60

/** O padrão de `AreaDeGente.ligada`. */
export const AREA_DE_GENTE_LIGADA_PADRAO = true

/**
 * Os LUGARES da gente de fundo (R1.3): cada um tem a sua paleta de roupa e o seu chapéu. `cidade` é a gente do
 * protótipo aprovado (`docs/design/imersao/rotina/gente.js`), o padrão de toda sala que não diz outra coisa.
 */
export const LUGARES_DA_GENTE = ['cidade', 'porto', 'oficina', 'templo', 'militar', 'castelo', 'campo'] as const
export type LugarDaGente = (typeof LUGARES_DA_GENTE)[number]

/**
 * A roupa do lugar de uma área. Ligada sem `lugar`: o lugar sai do mapa (`lib/vida/gente/lugar.ts`: os objetos da
 * sala e, sem eles, o nome dela). Ligada com `lugar`: o mestre escolheu. Desligada: a roupa da cidade, a do protótipo.
 */
export interface RoupaDoLugar {
  ligada: boolean
  lugar?: LugarDaGente
}

export const ROUPA_DO_LUGAR_PADRAO: RoupaDoLugar = { ligada: true }

/** O balanço do corpo ao andar: `forca` multiplica o do protótipo (0,07 rad e 0,03 casa), de 0,5 a 1,5. */
export interface BalancoDaGente {
  ligado: boolean
  forca: number
}

export const BALANCO_PADRAO: BalancoDaGente = { ligado: true, forca: 1 }
export const FORCA_MINIMA_DO_BALANCO = 0.5
export const FORCA_MAXIMA_DO_BALANCO = 1.5

/** Teto de `AreaDeGente.quantidade` lido do arquivo (o teto da cena é menor; isto só barra número absurdo). */
export const QUANTIDADE_MAXIMA_DA_AREA = 200

/**
 * A linha de um barulho na Cena (R3.3, `DESENHO.md` §3): Não (os NPCs não reagem, a história conta), Me avisa (os NPCs
 * não reagem, um cartão conta) ou Ouvem (os NPCs reagem). Nos três, o som chega igual à tela dos jogadores.
 */
export const MODOS_DO_BARULHO = ['nao', 'avisa', 'ouvem'] as const
export type ModoDoBarulho = (typeof MODOS_DO_BARULHO)[number]

/** Quem o guarda estranha (R3.2): qualquer jogador, ou só quem está em área proibida. */
export const ESTRANHA_QUEM = ['todos', 'proibida'] as const
export type EstranhaQuem = (typeof ESTRANHA_QUEM)[number]

/**
 * A VIDA DA CENA (`MapData.vidaDaCena`, R3): os ajustes do barulho e dos olhos desta cena. Cada um liga e desliga e
 * tem valor (regra do dono); ausente = o padrão de `VIDA_DA_CENA_PADRAO`, sem linha de migração. Nunca vai ao jogador
 * (`fica` no recorte, `lib/nevoa/pacoteDoRecorte.ts`).
 */
export interface VidaDaCena {
  /** "NPCs reagem nesta cena", da ficha Ruído da página Mesa. */
  ruido?: ModoDoBarulho
  /** A sala secreta segura o som até o mestre clicar em "Deixar ouvirem". */
  secretaSegura?: boolean
  /** O que custa ao som cruzar porta fechada e parede, em casas. */
  som?: { porta: number; parede: number }
  /** Quem os guardas desta cena estranham. */
  estranha?: EstranhaQuem
  /** As salas proibidas (ids de `Region` com `room`): com "só em área proibida", só quem está nelas enche a suspeita. */
  proibidas?: string[]
  /** R5.1: a furtividade do jogador nesta cena (`types/mapa/furtividade.ts`). Ausente = desligada. */
  furtividade?: FurtividadeDaCena
}

export const VIDA_DA_CENA_PADRAO: Readonly<Required<VidaDaCena>> = { ruido: 'ouvem', secretaSegura: true, som: { porta: 4, parede: 8 }, estranha: 'todos', proibidas: [], furtividade: FURTIVIDADE_PADRAO }

/** Teto do custo do som lido do arquivo, em casas. */
export const CUSTO_MAXIMO_DO_SOM = 60

/** A vida da cena com os padrões no que falta. */
export function vidaDaCenaCompleta(v: VidaDaCena | undefined): Readonly<Required<VidaDaCena>> {
  return v === undefined ? VIDA_DA_CENA_PADRAO : { ...VIDA_DA_CENA_PADRAO, ...v }
}
