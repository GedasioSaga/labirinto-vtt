import { nomeDoDesenho, type DesenhoDeCondicao, type DesenhoNovoDeCondicao, type SimboloDeCondicao } from '../condicoesProprias'
import { ehIconeDoCatalogo, ICONES_NOVOS_POR_CATEGORIA, palavrasDoIcone, type IdDoIcone } from './catalogo'

/**
 * AS CATEGORIAS DO SELETOR DE PASTILHA (pedido de 28/11/2026): os 24 de antes, cada um na categoria que é
 * dele, e o catálogo grande depois, na ordem dos arquivos de `lib/iconesDeCondicao/`. E a busca por nome e
 * por palavra, sem acento e sem caixa.
 */

export type IdDaCategoria = keyof typeof ICONES_NOVOS_POR_CATEGORIA

export interface CategoriaDeDesenhos {
  readonly id: IdDaCategoria
  readonly nome: string
  readonly desenhos: readonly DesenhoDeCondicao[]
}

/** Os desenhos de antes (os 14 e os 10 do rework): continuam com o mesmo id e o mesmo traço. */
type DesenhoDeAntes = SimboloDeCondicao | Exclude<DesenhoNovoDeCondicao, IdDoIcone>

/** O que a busca acha nos 24 de antes, além do nome. */
const PALAVRAS_DOS_DE_ANTES: Record<DesenhoDeAntes, readonly string[]> = {
  chama: ['fogo', 'queimar', 'queimando', 'calor', 'labareda', 'incendiado'],
  gota: ['água', 'sangue', 'líquido', 'molhado', 'veneno', 'envenenado'],
  raio: ['eletricidade', 'choque', 'trovão', 'eletrocutado', 'energia', 'relâmpago'],
  floco: ['gelo', 'frio', 'neve', 'congelar', 'congelado', 'inverno'],
  coracao: ['vida', 'amor', 'cura', 'saúde', 'encantado', 'pontos de vida'],
  escudo: ['defesa', 'proteção', 'proteger', 'bloqueio', 'guarda', 'protegido'],
  cruz: ['cura', 'mais', 'bônus', 'soma', 'curar', 'médico'],
  olho: ['visão', 'ver', 'vigiar', 'percepção', 'observar', 'vigiado'],
  alvo: ['marcado', 'mira', 'foco', 'na mira', 'alvejado', 'ponto'],
  rede: ['preso', 'grade', 'capturado', 'enredado', 'contido', 'armadilha'],
  sobe: ['aumento', 'subir', 'bônus', 'melhora', 'buff', 'para cima'],
  desce: ['diminuir', 'penalidade', 'enfraquecido', 'debuff', 'para baixo', 'redução'],
  estrela: ['brilho', 'especial', 'favorito', 'destaque', 'astro', 'estrelado'],
  xis: ['erro', 'negado', 'cancelado', 'marcado', 'anulado', 'falha'],
  caveira: ['morte', 'morto', 'perigo', 'maldição', 'mortal', 'condenado'],
  raiz: ['enraizado', 'preso', 'planta', 'imóvel', 'raízes', 'agarrado'],
  ampulheta: ['tempo', 'lento', 'turnos', 'espera', 'prazo', 'lentidão'],
  calado: ['mudo', 'silêncio', 'silenciado', 'boca', 'sem voz', 'calar'],
  espiral: ['confuso', 'tonto', 'hipnose', 'loucura', 'redemoinho', 'hipnotizado'],
  olhoRiscado: ['cego', 'cegueira', 'sem visão', 'escuro', 'cegado', 'não vê'],
  lua: ['noite', 'sono', 'lunar', 'sombra', 'crescente', 'noturno'],
  bomba: ['explosão', 'explosivo', 'detonar', 'estouro', 'pólvora', 'granada'],
  onda: ['água', 'mar', 'maré', 'afogando', 'correnteza', 'oceano'],
  fantasma: ['intangível', 'invisível', 'espírito', 'assombrado', 'etéreo', 'translúcido'],
}

const DE_ANTES_POR_CATEGORIA: Record<IdDaCategoria, readonly DesenhoDeAntes[]> = {
  elementos: ['chama', 'gota', 'raio', 'floco'],
  corpo: ['calado', 'espiral', 'olhoRiscado'],
  controle: ['rede', 'raiz'],
  protecao: ['escudo', 'coracao', 'cruz', 'fantasma'],
  marcas: ['olho', 'alvo', 'estrela', 'xis', 'caveira', 'lua', 'sobe', 'desce'],
  natureza: [],
  objetos: ['ampulheta', 'bomba'],
  mar: ['onda'],
}

const NOMES_DAS_CATEGORIAS: Record<IdDaCategoria, string> = {
  elementos: 'Elementos',
  corpo: 'Corpo e mente',
  controle: 'Controle',
  protecao: 'Proteção e reforço',
  marcas: 'Marcas e sinais',
  natureza: 'Natureza e criaturas',
  objetos: 'Objetos',
  mar: 'Mar e aventura',
}

const ORDEM_DAS_CATEGORIAS: readonly IdDaCategoria[] = ['elementos', 'corpo', 'controle', 'protecao', 'marcas', 'natureza', 'objetos', 'mar']

/** As oito categorias, na ordem das abas: primeiro os de antes de cada uma, depois os novos. */
export const CATEGORIAS_DE_DESENHOS: readonly CategoriaDeDesenhos[] = ORDEM_DAS_CATEGORIAS.map((id) => ({
  id,
  nome: NOMES_DAS_CATEGORIAS[id],
  desenhos: [...DE_ANTES_POR_CATEGORIA[id], ...ICONES_NOVOS_POR_CATEGORIA[id].map((icone) => icone.id)],
}))

/** Todos os desenhos que o mestre pode escolher, na ordem das abas. */
export const TODOS_OS_DESENHOS: readonly DesenhoDeCondicao[] = CATEGORIAS_DE_DESENHOS.flatMap((categoria) => categoria.desenhos)

/** A categoria de um desenho (a aba que abre com ele escolhido). */
export function categoriaDoDesenho(desenho: DesenhoDeCondicao): IdDaCategoria {
  return CATEGORIAS_DE_DESENHOS.find((categoria) => categoria.desenhos.includes(desenho))?.id ?? ORDEM_DAS_CATEGORIAS[0] ?? 'elementos'
}

/** Sem acento, sem caixa e sem espaço sobrando: "Coração " acha "coracao". */
export function normalizarBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function palavrasDe(desenho: DesenhoDeCondicao): readonly string[] {
  return ehIconeDoCatalogo(desenho) ? palavrasDoIcone(desenho) : PALAVRAS_DOS_DE_ANTES[desenho]
}

/** O que a busca lê de cada desenho, já normalizado: o nome primeiro. */
const INDICE: ReadonlyMap<DesenhoDeCondicao, readonly string[]> = new Map(
  TODOS_OS_DESENHOS.map((desenho) => [desenho, [nomeDoDesenho(desenho), ...palavrasDe(desenho)].map(normalizarBusca)]),
)

/**
 * Quão bem um termo casa com um desenho, menor é melhor: -1 = é o nome inteiro ("coração" acha o Coração antes
 * do Coração partido), 0 = o nome começa com ele … 3 = uma palavra o contém; null = não casa.
 */
function nota(textos: readonly string[], termo: string): number | null {
  const [nome = '', ...palavras] = textos
  if (nome === termo) return -1
  if (nome.startsWith(termo)) return 0
  if (nome.includes(termo)) return 1
  if (palavras.some((palavra) => palavra.startsWith(termo) || palavra.includes(` ${termo}`))) return 2
  if (palavras.some((palavra) => palavra.includes(termo))) return 3
  return null
}

/**
 * Os desenhos que casam com a busca, o melhor primeiro (o nome antes da palavra) e, no empate, na ordem das
 * abas. Cada pedaço do termo precisa casar ("olho fera" acha o Olho de fera). Termo vazio devolve nada.
 */
export function buscarDesenhos(termo: string): DesenhoDeCondicao[] {
  const pedacos = normalizarBusca(termo).split(' ').filter((pedaco) => pedaco !== '')
  if (pedacos.length === 0) return []
  const achados: { desenho: DesenhoDeCondicao; nota: number; ordem: number }[] = []
  TODOS_OS_DESENHOS.forEach((desenho, ordem) => {
    const textos = INDICE.get(desenho) ?? []
    let soma = 0
    for (const pedaco of pedacos) {
      const notaDoPedaco = nota(textos, pedaco)
      if (notaDoPedaco === null) return
      soma += notaDoPedaco
    }
    achados.push({ desenho, nota: soma, ordem })
  })
  return achados.sort((a, b) => a.nota - b.nota || a.ordem - b.ordem).map((achado) => achado.desenho)
}
