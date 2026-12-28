/**
 * O PRÉDIO (Cidade viva, parte 1, A0: `docs/planos/cidade-viva/PARTE-1-PREDIO-E-ASSENTO.md`). Só o dado e os padrões;
 * a regra da fachada é da A1 (`regras/predio.ts`) e o desenho é da A2.
 *
 * - `RoomMeta.predio` (`types/mapa/salas.ts`): o prédio de UMA sala. Só vale com `roof` ligado: o setter
 *   (`lib/fabricaDoMapa/predios.ts`) liga o teto junto, e quem desenha confere o `roof`. Os andares são desenho e não
 *   criam andar de mapa (o andar de cima por dentro são os pisos da cena, `lib/pisos.ts`).
 * - `MapData.predios`: os efeitos da cena (página Cena). Cada um liga e desliga e tem valor; ausente = os padrões de
 *   `EFEITOS_DOS_PREDIOS_PADRAO`, e só para a sala que tem `predio`.
 *
 * Mapa antigo não tem nenhum dos dois e abre e grava igual. O leitor tolerante é `lib/doMapFile/predioDoArquivo.ts`.
 * Na rede (A5): os dois só vão com um prédio à vista, sem a placa do mestre nem `figuranteAbre` (`lib/nevoa/faseDoPacote.ts` e
 * `pacoteDoRecorte.ts`).
 */

/** Os jeitos do prédio. Cada jeito traz os andares dele (`ANDARES_DO_JEITO`) e, na A1, as janelas. */
export const JEITOS_DO_PREDIO = ['casa', 'sobrado', 'apartamento', 'torre', 'templo'] as const
export type JeitoDoPredio = (typeof JEITOS_DO_PREDIO)[number]

/**
 * Os andares que cada jeito traz ao ser escolhido: os do protótipo aprovado (`docs/design/imersao/populacao/cidade.js`,
 * `VARIACOES`; o "prédio" de lá é o apartamento daqui).
 */
export const ANDARES_DO_JEITO: Readonly<Record<JeitoDoPredio, number>> = { casa: 1, sobrado: 2, apartamento: 5, torre: 6, templo: 2 }

/** O menor número de andares do dado. */
export const ANDARES_MINIMOS_DO_PREDIO = 1

/**
 * O teto de andares do DADO (o que o arquivo guarda). O teto do desenho (`MAX_ANDARES_DO_RETRATO`, decisão 9 do
 * `PLANO.md`) é da A1 e mora em `regras/predio.ts`, não aqui.
 */
export const TETO_DE_ANDARES_DO_PREDIO = 20

/** Os materiais da fachada, na ordem da tela: os quatro da A2 e os três de hoje (28/12/2026). Nenhum é proibido em época nenhuma. */
export const MATERIAIS_DO_PREDIO = ['reboco', 'pedra', 'enxaimel', 'madeira', 'tijolo', 'concreto', 'vidro'] as const
export type MaterialDoPredio = (typeof MATERIAIS_DO_PREDIO)[number]

/** As paredes de hoje: pedem janela e porta de hoje em qualquer cena, e o app de antes não as conhece (`doMapFile/formato25.ts`). */
export const MATERIAIS_MODERNOS: ReadonlySet<MaterialDoPredio> = new Set(['tijolo', 'concreto', 'vidro'])

/** A altura de um andar: Baixa, Média ou Alta. */
export const ALTURAS_DO_ANDAR = ['baixa', 'media', 'alta'] as const
export type AlturaDoAndar = (typeof ALTURAS_DO_ANDAR)[number]

/** O prédio de uma sala (`RoomMeta.predio`). Os opcionais ausentes seguem o jeito e os efeitos da cena. */
export interface PredioDaSala {
  /** De `ANDARES_MINIMOS_DO_PREDIO` a `TETO_DE_ANDARES_DO_PREDIO`, inteiro. */
  andares: number
  jeito: JeitoDoPredio
  /** Ausente = a parede do jeito na época da cena (`materialDoPredio`). */
  material?: MaterialDoPredio
  /** A cor da parede, `#rrggbb`. Ausente = a cor do material. */
  corDaParede?: string
  /** Ausente = a altura do andar da cena (`EfeitosDosPredios.altura`). */
  alturaDoAndar?: AlturaDoAndar
  /** A tábua com o nome da própria sala, na fachada. Ausente = sem placa. Nunca vai à jogadora: ela recebe `nomeDaPlaca`. */
  placa?: true
  /** SÓ no recorte da jogadora: o nome já lido por ela da frente do prédio. Nunca no arquivo (o leitor o joga fora). */
  nomeDaPlaca?: string
}

/** Um efeito que liga e desliga e tem um número como valor. */
export interface EfeitoDoPredio {
  ligado: boolean
  valor: number
}

/** Os efeitos dos prédios da cena (`MapData.predios`), a tabela "Os efeitos" da PARTE-1. */
export interface EfeitosDosPredios {
  /** Altura por andar. */
  altura?: { ligado: boolean; valor: AlturaDoAndar }
  /** Sombra que cresce com a altura, em % (a direção é a de `lib/sombra.ts`). */
  sombra?: EfeitoDoPredio
  /** Janelas acesas à noite, em % (sorteio fixo pela forma da sala, nunca pela lotação). */
  janelas?: EfeitoDoPredio
  /** Corte ao entrar, em ms (ease-out, interrompível; "Menos movimento" só desbota). */
  corte?: EfeitoDoPredio
  /** Véu da ficha tapada, em % de opacidade do prédio. */
  veu?: EfeitoDoPredio
  /** Figurante que entra abre o prédio, de `minS` a `maxS` segundos. Só do mestre. */
  figuranteAbre?: { ligado: boolean; minS: number; maxS: number }
}

/** Os valores da tabela da PARTE-1: o que vale com `MapData.predios` ausente. */
export const EFEITOS_DOS_PREDIOS_PADRAO: Readonly<Required<EfeitosDosPredios>> = {
  altura: { ligado: true, valor: 'media' },
  sombra: { ligado: true, valor: 100 },
  janelas: { ligado: true, valor: 60 },
  corte: { ligado: true, valor: 280 },
  veu: { ligado: true, valor: 36 },
  figuranteAbre: { ligado: false, minS: 1, maxS: 10 },
}

/** Os limites de cada valor lido do arquivo (fora deles, o leitor prende no limite mais perto). */
export const LIMITES_DOS_EFEITOS_DOS_PREDIOS = {
  sombra: { min: 0, max: 200 },
  janelas: { min: 0, max: 100 },
  corte: { min: 0, max: 2000 },
  veu: { min: 0, max: 100 },
  figuranteAbre: { min: 1, max: 10 },
} as const
