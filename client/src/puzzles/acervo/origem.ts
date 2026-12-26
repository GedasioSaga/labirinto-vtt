import { IDS_DAS_PECAS_DESENHADAS, tipoDaPecaDesenhada } from '../arte/pecas'
import { materialDoItem } from '../barco/barco'
import { NOME_DA_FIGURA_DAS_DESLIZANTES } from '../deslizantes/deslizantes'
import { NOME_DA_CENA, NOME_DO_METAL } from '../relevo/arte'
import {
  CENAS_DO_RELEVO,
  FIGURAS_DAS_DESLIZANTES,
  MARCAS_DAS_LAMINAS,
  METAIS_DO_RELEVO,
  type CenaDoRelevo,
  type FiguraDasDeslizantes,
  type IdDaPecaDesenhada,
  type MarcaDaLamina,
  type MaterialDasDeslizantes,
  type MaterialDoBarco,
  type MetalDoRelevo,
} from '../tipos'

/**
 * DE ONDE VEIO A PEÇA (aba Puzzles do Acervo, pedido do dono de 26/12/2026: "eu não sei qual puzzle é qual"). O id do
 * item já diz de que arte ele foi cortado (`idDoItemDaPlaca`, `idDoItemDaLamina`, `idDoItemDaPecaQueFalta`,
 * `idDoItemDaPeca`): por isso nada muda no arquivo de itens do mestre, e a peça renomeada, com outra categoria ou com a
 * imagem trocada continua no puzzle dela. Puro.
 */
export type OrigemDaPeca =
  | { tipo: 'desenhada'; peca: IdDaPecaDesenhada }
  /** `cena: null` = o painel com a imagem do mestre; o id guarda só um pedaço do nome dela. */
  | { tipo: 'placa'; conjunto: string; cena: CenaDoRelevo | null; metal: MetalDoRelevo | null; placa: number }
  | { tipo: 'lamina'; conjunto: string; quantas: number; marca: MarcaDaLamina }
  | { tipo: 'deslizante'; conjunto: string; figura: FiguraDasDeslizantes; material: MaterialDasDeslizantes; lado: number }
  | { tipo: 'reposicao' }
  | { tipo: 'material'; material: MaterialDoBarco }

const PREFIXO_DA_DESENHADA = 'item_peca_'
const DESENHADAS: ReadonlySet<string> = new Set(IDS_DAS_PECAS_DESENHADAS)

function eDesenhada(id: string): id is IdDaPecaDesenhada {
  return DESENHADAS.has(id)
}

function doConjunto<T extends string>(valor: string, validos: readonly T[]): T | null {
  return validos.find((valido) => valido === valor) ?? null
}

/** A origem que o id conta; `null` = item do mestre (subido por ele, ou de outra categoria). */
export function origemDaPeca(itemId: string): OrigemDaPeca | null {
  if (itemId.startsWith(PREFIXO_DA_DESENHADA)) {
    const peca = itemId.slice(PREFIXO_DA_DESENHADA.length)
    return eDesenhada(peca) ? { tipo: 'desenhada', peca } : null
  }
  const placa = /^(item_placa_([a-zA-Z]+)_([a-z]+))_(\d{1,2})$/.exec(itemId)
  if (placa !== null) {
    const cena = doConjunto(placa[2], CENAS_DO_RELEVO)
    const metal = doConjunto(placa[3], METAIS_DO_RELEVO)
    if (cena !== null && metal !== null) return { tipo: 'placa', conjunto: placa[1], cena, metal, placa: Number(placa[4]) }
  }
  const daImagem = /^(item_placa_img[0-9a-z]*)_(\d{1,2})$/.exec(itemId)
  if (daImagem !== null) return { tipo: 'placa', conjunto: daImagem[1], cena: null, metal: null, placa: Number(daImagem[2]) }
  const lamina = /^(item_lamina_[0-9a-z]+_(\d))_([a-z]+)$/.exec(itemId)
  if (lamina !== null) {
    const marca = doConjunto(lamina[3], MARCAS_DAS_LAMINAS)
    if (marca !== null) return { tipo: 'lamina', conjunto: lamina[1], quantas: Number(lamina[2]), marca }
  }
  const deslizante = /^item_deslizante_([a-z]+|img[0-9a-z]*)_(madeira|bronze)_(\d)$/.exec(itemId)
  if (deslizante !== null) {
    const figura = deslizante[1].startsWith('img') ? 'imagem' : doConjunto(deslizante[1], FIGURAS_DAS_DESLIZANTES)
    if (figura !== null) return { tipo: 'deslizante', conjunto: itemId, figura, material: deslizante[2] === 'bronze' ? 'bronze' : 'madeira', lado: Number(deslizante[3]) }
  }
  if (/^item_(espelho|fusivel)_/.test(itemId)) return { tipo: 'reposicao' }
  const material = materialDoItem(itemId)
  return material === null ? null : { tipo: 'material', material }
}

/** O conjunto de uma peça cortada de uma arte só (placa, lâmina, peça que falta): as do mesmo conjunto são do mesmo puzzle. `null` = serve a vários. */
export function conjuntoDaOrigem(origem: OrigemDaPeca | null): string | null {
  return origem !== null && 'conjunto' in origem ? origem.conjunto : null
}

/** "Dragão, bronze": a cena primeiro (é ela que distingue um painel do outro). */
export function nomeDoPainel(cena: CenaDoRelevo, metal: MetalDoRelevo): string {
  return `${NOME_DA_CENA[cena]}, ${NOME_DO_METAL[metal].toLocaleLowerCase('pt-BR')}`
}

const NOME_DO_MATERIAL_DAS_DESLIZANTES: Readonly<Record<MaterialDasDeslizantes, string>> = { madeira: 'madeira', bronze: 'bronze' }

/** "Tabuleiro deslizante: Farol, madeira". */
export function nomeDoTabuleiro(figura: FiguraDasDeslizantes, material: MaterialDasDeslizantes): string {
  const nome = figura === 'imagem' ? 'imagem sua' : NOME_DA_FIGURA_DAS_DESLIZANTES[figura]
  return `Tabuleiro deslizante: ${nome}, ${NOME_DO_MATERIAL_DAS_DESLIZANTES[material]}`
}

/** O nome do puzzle de um conjunto que nenhum puzzle do mestre usa. */
export function nomeDoConjunto(origem: OrigemDaPeca): string | null {
  if (origem.tipo === 'placa') return origem.cena === null || origem.metal === null ? 'Painel com uma imagem sua' : nomeDoPainel(origem.cena, origem.metal)
  if (origem.tipo === 'lamina') return `Mesa de luz de ${origem.quantas} lâminas`
  if (origem.tipo === 'deslizante') return nomeDoTabuleiro(origem.figura, origem.material)
  return null
}

// ------------------------------------------------------------------ as peças que servem a vários puzzles

export const GRUPOS_DE_PECAS = ['suas', 'brasoes', 'medalhoes', 'joias', 'reliquias', 'chaves', 'metades', 'engrenagens', 'maquinas', 'reposicao', 'barco'] as const
export type IdDoGrupoDePecas = (typeof GRUPOS_DE_PECAS)[number]

export const NOME_DO_GRUPO_DE_PECAS: Readonly<Record<IdDoGrupoDePecas, string>> = {
  suas: 'Suas peças',
  brasoes: 'Brasões',
  medalhoes: 'Medalhões',
  joias: 'Joias, olhos e orbes',
  reliquias: 'Relíquias e estatuetas',
  chaves: 'Chaves',
  metades: 'Metades para juntar',
  engrenagens: 'Engrenagens e manivelas',
  maquinas: 'Peças de máquinas',
  reposicao: 'Espelhos e fusíveis',
  barco: 'Materiais do barco',
}

/** O começo do id da peça desenhada diz a família dela; a que não casa com nenhum é relíquia (peça nova no programa nunca fica sem grupo). */
const FAMILIAS: readonly (readonly [RegExp, IdDoGrupoDePecas])[] = [
  [/^bra-/, 'brasoes'],
  [/^med-/, 'medalhoes'],
  [/^(joia|olho|orbe)-/, 'joias'],
  [/^chave-/, 'chaves'],
  [/^mec-fusivel/, 'reposicao'],
  [/^(engr-|mec-|manivela)/, 'engrenagens'],
  [/^maq-/, 'maquinas'],
]

export function grupoDaDesenhada(peca: IdDaPecaDesenhada): IdDoGrupoDePecas {
  if (tipoDaPecaDesenhada(peca) === 'metade') return 'metades'
  return FAMILIAS.find(([comeco]) => comeco.test(peca))?.[1] ?? 'reliquias'
}

/** O grupo da peça que serve a vários puzzles; a cortada de uma arte só não tem (`null`): ela mora no puzzle dela. */
export function grupoDaPecaAvulsa(origem: OrigemDaPeca | null): IdDoGrupoDePecas | null {
  if (origem === null) return 'suas'
  if (origem.tipo === 'desenhada') return grupoDaDesenhada(origem.peca)
  if (origem.tipo === 'reposicao') return 'reposicao'
  if (origem.tipo === 'material') return 'barco'
  return null
}
