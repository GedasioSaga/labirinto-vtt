/**
 * O PUZZLE DO BARCO no contrato dos puzzles (25/12/2026): só os tipos e as constantes.
 * O `tipos.ts` os reexporta. Só `import type` do app.
 */
import type { PecaPosta, QuemMexe } from '../tipos'

/**
 * O BARCO NO ESTALEIRO (`docs/planos/puzzle-do-barco-2026-12-25.md`). Dois jeitos:
 *
 *   reparar   o barco está avariado: cada avaria pede materiais e um gesto curto (pregar, costurar, dar o nó)
 *   melhorar  uma lista de melhorias, e o grupo escolhe qual fazer; pronta, ela aparece no desenho e no barco do mapa
 *
 * Mora no `futuro`, como a Balança: o app mais antigo guarda e não apaga. As duas listas ficam guardadas, para trocar
 * de jeito não apagar a outra.
 */
export interface BarcoDoPuzzle {
  tipo: 'barco'
  modo: ModoDoBarco
  barco: DesenhoDoBarco
  /** As duas tintas do casco, em `#rrggbb` (as mesmas dos objetos da Marinha). */
  corpo: string
  faixa: string
  /** Reparar: de 1 a 6, uma por lugar do barco. */
  avarias: AvariaDoPuzzle[]
  /** Melhorar: de 1 a 8, uma de cada. */
  melhorias: MelhoriaDoPuzzle[]
  /** A lista diz o que cada obra pede. Desligado: vem "?", e o material errado castiga. */
  mostraMateriais: boolean
  /** Melhorar: quantas o grupo faz neste barco; 0 = todas. */
  quantas: number
}

export type ModoDoBarco = 'reparar' | 'melhorar'
export const MODOS_DO_BARCO: readonly ModoDoBarco[] = ['reparar', 'melhorar']

export type DesenhoDoBarco = 'bote' | 'pesca' | 'navio'
export const DESENHOS_DO_BARCO: readonly DesenhoDoBarco[] = ['bote', 'pesca', 'navio']

/** Uma avaria é também um lugar do barco: é nele que se procura a que ninguém achou. */
export type AvariaDoBarco = 'casco' | 'conves' | 'vela' | 'mastro' | 'leme' | 'amarras'
export const AVARIAS_DO_BARCO: readonly AvariaDoBarco[] = ['casco', 'conves', 'vela', 'mastro', 'leme', 'amarras']

export type MelhoriaDoBarco = 'reforco' | 'velaMaior' | 'remos' | 'porao' | 'cabine' | 'canhao' | 'lanterna' | 'figura'
export const MELHORIAS_DO_BARCO: readonly MelhoriaDoBarco[] = ['reforco', 'velaMaior', 'remos', 'porao', 'cabine', 'canhao', 'lanterna', 'figura']

export type ObraDoBarco = AvariaDoBarco | MelhoriaDoBarco
export const OBRAS_DO_BARCO: readonly ObraDoBarco[] = [...AVARIAS_DO_BARCO, ...MELHORIAS_DO_BARCO]

/** Os materiais desenhados do estaleiro: viram item do acervo quando o mestre salva o puzzle. */
export type MaterialDoBarco = 'tabua' | 'prego' | 'corda' | 'lona' | 'piche' | 'ferro' | 'vidro'
export const MATERIAIS_DO_BARCO: readonly MaterialDoBarco[] = ['tabua', 'prego', 'corda', 'lona', 'piche', 'ferro', 'vidro']

/** O que uma obra pede: um item do acervo e quantos. */
export interface MaterialDaObra {
  itemId: string
  nome: string
  quantidade: number
  /** A imagem do item do mestre (`midia:<id>`), a mesma da mochila. Ausente = o desenho do estaleiro ou a letra. */
  imagem?: string
}

export interface AvariaDoPuzzle {
  id: AvariaDoBarco
  materiais: MaterialDaObra[]
  /** Ninguém a vê até alguém examinar aquele lugar do barco. */
  escondida: boolean
}

export interface MelhoriaDoPuzzle {
  id: MelhoriaDoBarco
  materiais: MaterialDaObra[]
  /** Pronta, vale no barco do mapa ligado a este puzzle. */
  efeito: boolean
  /** Quanto vale: casas, vida, lugares ou o raio da luz. */
  valor: number
}

export const MATERIAIS_POR_OBRA_MAX = 4
export const QUANTIDADE_DO_MATERIAL_MAX = 20
export const VALOR_DA_MELHORIA_MAX = 200

/** De uma pessoa, para um material: a vaga é uma unidade, e `quantos` diz quantas dela ele pôs. */
export type MaterialPosto = PecaPosta & { quantos: number }

export interface ObraNoProgresso {
  id: ObraDoBarco
  postos: MaterialPosto[]
  /** Quantos passos do gesto já foram (pregos batidos, pontos da costura). Quem cai, volta daqui. */
  passos: number
  /** Quem deu o último passo; `null` = ainda não está pronta. */
  pronta: QuemMexe | null
}

export type FeitoNoBarco = 'material' | 'tirou' | 'passo' | 'pronta' | 'achou' | 'nada'
export const FEITOS_NO_BARCO: readonly FeitoNoBarco[] = ['material', 'tirou', 'passo', 'pronta', 'achou', 'nada']

export interface BarcoNoProgresso {
  obras: ObraNoProgresso[]
  /** Os lugares que alguém já examinou à procura de avaria. */
  olhadas: AvariaDoBarco[]
  ultima: { fez: FeitoNoBarco; obra: ObraDoBarco; por: QuemMexe } | null
}

// ------------------------------------------------------------------ o que a jogadora recebe

export interface MaterialNaVista {
  /** `null` = o mestre escondeu a lista, e ninguém trouxe este ainda. */
  nome: string | null
  /** O desenho do estaleiro; `null` = item do mestre, ou escondido. */
  arte: MaterialDoBarco | null
  quantidade: number | null
  posto: number
  /** A imagem do item do mestre; só vai com o nome. */
  imagem?: string
}

export interface ObraNaVista {
  id: ObraDoBarco
  materiais: MaterialNaVista[]
  passos: number
  /** Quem a terminou; ausente = ainda não está pronta. */
  por?: string
  /** Melhorar: não muda nada no barco do mapa. Quem escolhe lê isso antes de gastar o material. */
  soNoDesenho?: true
}

/** Nunca vão: a avaria que ninguém achou (nem que ela existe em tal lugar), o material escondido, a vaga e o item de cada posto. */
export interface BarcoNaVista {
  modo: ModoDoBarco
  barco: DesenhoDoBarco
  corpo: string
  faixa: string
  /** Só as que o grupo conhece. */
  obras: ObraNaVista[]
  /** Os lugares que dá para examinar; ausente = neste puzzle nada se esconde. */
  porOlhar?: AvariaDoBarco[]
  /** Tudo o que se conhece está consertado, e o barco ainda não está inteiro. */
  aindaFalta?: true
  /** Melhorar: quantas o grupo faz. */
  quantas: number
  ultima: { fez: FeitoNoBarco; obra: ObraDoBarco; por: string } | null
}

// ------------------------------------------------------------------ as jogadas

export type AcaoNoBarco =
  /** Leva o material da vaga até a obra. Não olha o `rev`: vale sobre o que falta agora, e duas pessoas somam sem gastar em dobro. */
  | { tipo: 'material'; obra: ObraDoBarco; vagaId: string }
  /** Tocou na obra sem nada na mão: vai de uma vez tudo o que ela pede e a pessoa tem. */
  | { tipo: 'materiais'; obra: ObraDoBarco }
  /** Os materiais voltam a quem os pôs, enquanto ninguém começou o gesto. */
  | { tipo: 'pegarDeVolta'; obra: ObraDoBarco }
  /** O gesto chegou ao passo `ate` (valor absoluto: repetir não conta de novo). */
  | { tipo: 'trabalhar'; obra: ObraDoBarco; ate: number }
  /** Reparar: procura avaria num lugar do barco. */
  | { tipo: 'examinar'; obra: ObraDoBarco }
