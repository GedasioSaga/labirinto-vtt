/**
 * QUE PEÇA NASCE EM QUE CHÃO (22/12/2026, item 6). Só dado: o desenho de cada tipo (as peças vistas de cima, do item 16) e
 * as escolhas por chão. O que não está aqui não nasce: tábua, ladrilho, metal e a imagem que o mestre trouxe são chão
 * feito por gente, e capim em cima deles lê como defeito.
 */
import type { TipoDePeca } from './tipos'

interface DesenhoDaPeca {
  readonly carimbo: string
  /** Do centro até a ponta mais longe da tinta, em casas, na escala 1, no pior dos 8 giros (medido no desenho). */
  readonly raio: number
}

const desenho = (raio: number, ...carimbos: readonly string[]): readonly DesenhoDaPeca[] => carimbos.map((carimbo) => ({ carimbo, raio }))

/**
 * O desenho de cada `variante` de um tipo. A ORDEM é o número gravado no bloco: só acrescentar no fim, até 8. Tipo ausente
 * ainda não tem quem o plante.
 */
export const DESENHOS_DA_PECA: Partial<Record<TipoDePeca, readonly DesenhoDaPeca[]>> = {
  capim: [...desenho(0.35, 'tufo-de-capim', 'capim-em-estrela', 'leque-de-capim', 'tufo-de-capim-oliva', 'leque-de-capim-apagado', 'capim-em-estrela-nevado'), ...desenho(0.49, 'touceira-de-capim')],
  'capim-seco': [...desenho(0.34, 'capim-seco', 'capim-seco-leque', 'capim-seco-dobrado', 'capim-seco-queimado'), ...desenho(0.49, 'touceira-de-capim-palha')],
  flor: [...desenho(0.3, 'trevinho', 'trevinho-folha-redonda'), ...desenho(0.72, 'florzinhas-soltas', 'florzinhas-soltas-amarela', 'florzinhas-soltas-lilas')],
  junco: desenho(0.49, 'touceira-de-capim-espinhenta'),
  samambaia: [...desenho(0.45, 'ilha-de-mato-respingos'), ...desenho(0.35, 'moita-pontuda-raminho'), ...desenho(0.25, 'planta-de-folha-larga-broto'), ...desenho(0.29, 'trevinho-folha-franzida')],
  folha: [...desenho(0.4, 'folha-avulsa'), ...desenho(0.42, 'anel-de-folhas-cacho'), ...desenho(0.91, 'nuvem-de-folhinhas-rala'), ...desenho(1.05, 'folhico-miudo-apagado')],
  seixo: [...desenho(0.29, 'pedra-miuda', 'pedra-miuda-ardosia', 'pedra-miuda-terra', 'pedra-miuda-areia', 'pedra-miuda-capim'), ...desenho(0.6, 'pedrisco-ralo', 'pedrisco-ralo-terra', 'pedrisco-ralo-areia')],
  pedra: desenho(0.56, 'pedra-media', 'pedra-media-ardosia', 'pedra-media-terra', 'pedra-media-areia'),
  musgo: desenho(0.77, 'tapete-de-musgo-almofada'),
}

/** O carimbo que desenha a peça; `undefined` = tipo ou variante que este app ainda não desenha. */
export function carimboDaPeca(tipo: TipoDePeca, variante: number): string | undefined {
  return DESENHOS_DA_PECA[tipo]?.at(variante)?.carimbo
}

/** O raio da tinta da peça, em casas, na escala 1. 0 = não se desenha. */
export function raioDaPeca(tipo: TipoDePeca, variante: number): number {
  return DESENHOS_DA_PECA[tipo]?.at(variante)?.raio ?? 0
}

/** O que o mestre liga e desliga em separado (`BeiraViva`). */
export type FamiliaDaBeira = 'capim' | 'pedras' | 'folhas'

export interface OpcaoDePeca {
  readonly tipo: TipoDePeca
  readonly variante: number
  /** Quantas vezes sai, perto das outras da mesma lista. */
  readonly peso: number
  /** De que a que escala. */
  readonly escala: readonly [number, number]
  /** Só no miolo do trecho: a peça grande puxa as miúdas em volta dela. */
  readonly miolo?: true
}

export type ClasseDoChao = 'grama' | 'mata' | 'seca' | 'terra' | 'areia' | 'neve' | 'pantano' | 'rocha' | 'cinzas' | 'nu'

const MIUDA = [0.75, 1.2] as const
const CHEIA = [0.95, 1.4] as const
const PEQUENA = [0.6, 0.8] as const
const GRANDE = [0.55, 1.15] as const
const PEDRA_GRANDE = [0.55, 0.95] as const

const op = (tipo: TipoDePeca, variante: number, peso: number, escala: readonly [number, number] = MIUDA, miolo?: true): OpcaoDePeca => ({ tipo, variante, peso, escala, ...(miolo === undefined ? {} : { miolo }) })

/** Quanto de cada família aquele chão dá (0 = nada) e com quais peças. */
export interface PlantioDoChao {
  readonly quanto: Readonly<Record<FamiliaDaBeira, number>>
  readonly capim: readonly OpcaoDePeca[]
  readonly pedras: readonly OpcaoDePeca[]
  readonly folhas: readonly OpcaoDePeca[]
}

const PEDRAS_CLARAS: readonly OpcaoDePeca[] = [op('seixo', 0, 5), op('seixo', 4, 3), op('seixo', 5, 2, PEQUENA), op('pedra', 0, 1.5, PEDRA_GRANDE, true)]
const PEDRAS_DE_TERRA: readonly OpcaoDePeca[] = [op('seixo', 2, 5), op('seixo', 0, 2), op('seixo', 6, 2.5, PEQUENA), op('pedra', 2, 1.5, PEDRA_GRANDE, true)]
const PEDRAS_FRIAS: readonly OpcaoDePeca[] = [op('seixo', 1, 5), op('seixo', 0, 2), op('seixo', 5, 2, PEQUENA), op('pedra', 1, 1.5, PEDRA_GRANDE, true)]

export const PLANTIO: Readonly<Record<ClasseDoChao, PlantioDoChao>> = {
  grama: {
    quanto: { capim: 1, pedras: 0.5, folhas: 0.22 },
    capim: [op('capim', 0, 5, CHEIA), op('capim', 2, 4, CHEIA), op('capim', 1, 2), op('flor', 0, 1.4), op('flor', 3, 0.9, PEQUENA), op('flor', 2, 0.6, PEQUENA), op('capim', 6, 3.2, GRANDE, true), op('samambaia', 0, 1.9, GRANDE, true)],
    pedras: PEDRAS_CLARAS,
    folhas: [op('folha', 2, 3, PEQUENA), op('folha', 0, 2)],
  },
  mata: {
    quanto: { capim: 1, pedras: 0.45, folhas: 0.55 },
    capim: [op('capim', 3, 5, CHEIA), op('capim', 0, 3, CHEIA), op('capim', 2, 2, CHEIA), op('samambaia', 1, 2), op('samambaia', 2, 1.5, CHEIA), op('samambaia', 0, 2.6, GRANDE, true), op('capim', 6, 2.6, GRANDE, true)],
    pedras: [op('seixo', 0, 3), op('seixo', 4, 4), op('seixo', 1, 1), op('pedra', 0, 1.5, PEDRA_GRANDE, true)],
    folhas: [op('folha', 0, 4, CHEIA), op('folha', 1, 3), op('folha', 3, 1.4, PEQUENA)],
  },
  seca: {
    quanto: { capim: 1, pedras: 0.5, folhas: 0.35 },
    capim: [op('capim-seco', 0, 5, CHEIA), op('capim-seco', 1, 5, CHEIA), op('capim-seco', 2, 2, CHEIA), op('capim', 4, 1.2)],
    pedras: PEDRAS_DE_TERRA,
    folhas: [op('folha', 0, 4), op('folha', 1, 2)],
  },
  terra: {
    quanto: { capim: 0.7, pedras: 0.8, folhas: 0.2 },
    capim: [op('capim-seco', 0, 4, CHEIA), op('capim-seco', 1, 3, CHEIA), op('capim', 3, 1.5)],
    pedras: PEDRAS_DE_TERRA,
    folhas: [op('folha', 0, 3)],
  },
  areia: {
    quanto: { capim: 0.5, pedras: 0.6, folhas: 0 },
    capim: [op('capim-seco', 1, 4, CHEIA), op('capim-seco', 0, 2), op('capim-seco', 4, 3.8, GRANDE, true)],
    pedras: [op('seixo', 3, 5), op('seixo', 0, 2), op('seixo', 7, 3, PEQUENA), op('pedra', 3, 1.5, PEDRA_GRANDE, true)],
    folhas: [],
  },
  neve: {
    quanto: { capim: 0.6, pedras: 0.7, folhas: 0 },
    capim: [op('capim', 5, 4, CHEIA)],
    pedras: PEDRAS_FRIAS,
    folhas: [],
  },
  pantano: {
    quanto: { capim: 1, pedras: 0.3, folhas: 0.2 },
    capim: [op('capim', 3, 4, CHEIA), op('capim', 4, 2, CHEIA), op('junco', 0, 3.8, GRANDE, true), op('samambaia', 3, 1.5), op('musgo', 0, 1.6, GRANDE, true)],
    pedras: [op('seixo', 1, 4), op('seixo', 4, 3)],
    folhas: [op('folha', 3, 2, PEQUENA)],
  },
  rocha: {
    quanto: { capim: 0.18, pedras: 1, folhas: 0 },
    capim: [op('musgo', 0, 1, PEQUENA), op('capim', 3, 1.4)],
    pedras: PEDRAS_FRIAS,
    folhas: [],
  },
  cinzas: {
    quanto: { capim: 0.35, pedras: 0.8, folhas: 0 },
    capim: [op('capim-seco', 3, 1, CHEIA)],
    pedras: PEDRAS_FRIAS,
    folhas: [],
  },
  // Nada pintado: a folha em branco do mapa. Só o que não muda a cara dela.
  nu: {
    quanto: { capim: 0.35, pedras: 0.6, folhas: 0 },
    capim: [op('capim-seco', 0, 3), op('capim', 3, 2)],
    pedras: [op('seixo', 0, 5), op('seixo', 5, 2, PEQUENA)],
    folhas: [],
  },
}

/** Beira de água pede mais pedra e menos folha seca do que a de trilha. */
export const PESO_NA_AGUA: Readonly<Record<FamiliaDaBeira, number>> = { capim: 1, pedras: 1.35, folhas: 0.5 }

/** As texturas de chão da natureza (`texturas/embutidas.ts` e `texturas/chaos/`). Fora daqui = chão feito, nada nasce. */
const CHAOS_DE_CADA_CLASSE: ReadonlyArray<readonly [ClasseDoChao, readonly string[]]> = [
  ['grama', ['grama', 'grama-calma', 'grama-seca', 'grama-de-laminas', 'grama-de-laminas-curta', 'grama-de-laminas-alta', 'grama-com-folhagem', 'grama-com-folhagem-miuda', 'grama-gasta', 'grama-gasta-umida', 'laje-gasta-mato']],
  ['mata', ['grama-escura', 'floresta', 'bosque', 'pinheiros', 'chao-de-floresta', 'grama-de-laminas-mata', 'grama-de-laminas-noite', 'grama-com-folhagem-mata', 'grama-com-folhagem-noite', 'folhico-da-mata', 'folhico-da-mata-ralo', 'folhico-da-mata-molhado', 'folhico-da-mata-noite', 'mata-em-volta']],
  ['seca', ['grama-amarela', 'grama-morta', 'grama-gasta-cinza', 'grama-gasta-terra', 'capim-de-outono', 'capim-de-outono-ferrugem', 'capim-de-outono-seco']],
  ['terra', ['terra', 'terra-rachada', 'terra-arada', 'terra-batida', 'terra-batida-lisa', 'terra-batida-ocre', 'terra-batida-escura', 'terra-batida-fria', 'pedras-com-lama', 'laje-gasta-terra', 'terra-seca-em-volta']],
  ['areia', ['areia', 'duna', 'areia-com-ondas', 'areia-com-ondas-em-pe', 'areia-com-ondas-molhada', 'areia-com-ondas-deserto', 'areia-com-ondas-laranja', 'laje-gasta-areia', 'areia-do-deserto', 'areia-de-ferro']],
  ['neve', ['neve', 'neve-pisada', 'neve-de-cacos', 'neve-de-cacos-grandes', 'neve-de-cacos-manchas', 'neve-de-cacos-luar', 'neve-com-cisco', 'neve-com-cisco-rala', 'neve-com-cisco-cheia', 'neve-rala', 'neve-rala-cheia', 'neve-rala-terra', 'neve-de-rua', 'neve-de-rua-com-treno', 'neve-em-volta']],
  ['pantano', ['pantano', 'pantano-em-volta']],
  ['rocha', ['pedra', 'rocha-de-caverna', 'pedra-musgo', 'chao-de-mina', 'caverna-lisa', 'caverna-lisa-esverdeada', 'caverna-lisa-lilas', 'caverna-lisa-petroleo', 'caverna-lisa-quase-lisa', 'caverna-de-lascas', 'caverna-de-lascas-cinza', 'caverna-de-lascas-clara', 'caverna-de-lascas-laranja', 'caverna-de-lascas-terra', 'caverna-com-cristais', 'caverna-com-cristais-ambar', 'caverna-umida', 'caverna-umida-musgo', 'tunel-com-rodas', 'tunel-com-rodas-em-pe']],
  ['cinzas', ['cinzas', 'basalto-com-brasa', 'pedra-vulcanica', 'pedra-vulcanica-calma', 'pedra-vulcanica-chocolate', 'pedra-vulcanica-quente',
    'crosta-com-brasa', 'crosta-com-brasa-viva', 'cinza-funda', 'cinza-funda-com-pedras', 'obsidiana', 'obsidiana-com-brasa']],
]

const CLASSE_DO_CHAO: ReadonlyMap<string, ClasseDoChao> = new Map(CHAOS_DE_CADA_CLASSE.flatMap(([classe, ids]) => ids.map((id) => [id, classe] as const)))

/** A classe de um chão pintado; `null` = chão feito por gente (ou imagem do mestre). */
export function classeDoChao(textura: string): ClasseDoChao | null {
  return CLASSE_DO_CHAO.get(textura) ?? null
}

/**
 * As texturas que, PINTADAS, são caminho: a beira delas ganha mato. A areia e a grama pintadas são o próprio campo.
 */
const CAMINHOS_PINTADOS: ReadonlySet<string> = new Set([
  'terra', 'terra-batida', 'terra-batida-lisa', 'terra-batida-ocre', 'terra-batida-escura', 'terra-batida-fria', 'pedras-com-lama', 'rua-de-lama',
  'cascalho', 'calcamento', 'paralelepipedo', 'rua-de-tijolos', 'lajeado-poligonal', 'calcada-portuguesa', 'calcada-em-leque', 'laje-gasta-terra',
])

export function ehCaminhoPintado(textura: string): boolean {
  return CAMINHOS_PINTADOS.has(textura)
}

/** Luz e sombra de pintar por cima do chão pronto, fracas: quem se vê, com a trilha e tudo, é o chão de baixo. */
const TINTAS_DE_LUZ: ReadonlySet<string> = new Set(['sombra-lisa', 'claro-de-sol', 'claro-de-sol-dia', 'claro-de-sol-luar'])

export function ehTintaDeLuz(textura: string): boolean {
  return TINTAS_DE_LUZ.has(textura)
}

/** O que a peça de Chão com material é para a beira: caminho (atrai mato), campo (é chão de plantar) ou obra (nada nasce). */
export function papelDoMaterial(material: string): 'caminho' | 'campo' | 'obra' {
  if (material === 'areia' || CAMINHOS_PINTADOS.has(material)) return 'caminho'
  return classeDoChao(material) === null ? 'obra' : 'campo'
}
