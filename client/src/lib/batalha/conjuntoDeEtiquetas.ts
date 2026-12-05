import { chaveDaCondicao } from '../condicoes/modelo'
import { ETIQUETA_DO_METAL, etiquetaLida } from './etiquetas'

/**
 * O CONJUNTO DE ETIQUETAS PARA ESCOLHER (pedido de 04/12/2026, docs/design/kit-magnetico/PLANO.md "Etiquetas para
 * escolher"): o que o seletor de etiquetas mostra, cada uma com quem a lê. Junta, sem repetir (sem acento nem caixa,
 * a chave de `temEtiqueta`):
 *  (a) as que as técnicas e as condições leem (o "só em quem é X" do alvo, o "Vale em … com X", o Deslocamento e o
 *      Anula "só se tiver X"), achadas por `etiquetasLidasEm`;
 *  (b) as embutidas, que o próprio motor lê (`ETIQUETAS_EMBUTIDAS`);
 *  (c) as já usadas em fichas e itens;
 *  (d) as criadas pelo mestre (o catálogo de etiquetas, `stores/etiquetasCriadasStore.ts`);
 * e as postas no campo aberto. Em ordem alfabética.
 *
 * Também o catálogo do mestre em si (ler, pôr, tirar), puro. Polarizado NÃO é etiqueta: é o selo (a condição) que o
 * "Há metal ali?" aceita no lugar da etiqueta Metálico; pôr "Polarizado" como etiqueta não o faria valer.
 */

/** Uma técnica, condição ou item e as etiquetas que as regras dele leem. */
export interface LeitorDeEtiqueta {
  nome: string
  etiquetas: readonly string[]
}

export interface EtiquetaNoConjunto {
  nome: string
  /** Quem lê (a técnica, a condição, a regra embutida), sem repetir; vazio = nenhuma regra lê ainda. */
  lidaPor: readonly string[]
  /** Está no catálogo do mestre. */
  criada: boolean
  /** Alguma ficha, item, técnica ou condição a usa (ou está posta no campo): o catálogo não a apaga. */
  emUso: boolean
}

export interface FontesDoConjunto {
  leitores: readonly LeitorDeEtiqueta[]
  /** As postas em fichas e itens (as de todo o app; no Lobby, nenhuma). */
  usadas: readonly string[]
  /** O catálogo do mestre. */
  criadas: readonly string[]
  /** As postas no campo aberto. */
  postas: readonly string[]
}

/** O que o motor lê sem técnica nenhuma: o "Há metal ali?" do Mover (o Passo de Tração) pede a Metálico. */
export const ETIQUETAS_EMBUTIDAS: readonly LeitorDeEtiqueta[] = [{ nome: 'o «Há metal ali?» do Mover', etiquetas: [ETIQUETA_DO_METAL] }]

/** As chaves em que uma regra LÊ uma etiqueta (as `etiquetas`, no plural, são as que a coisa TEM, não as que lê). */
const CHAVES_QUE_LEEM: ReadonlySet<string> = new Set(['etiqueta', 'exigeEtiqueta'])
/** Teto de nós visitados num leitor: dado torto ou circular não trava a tela. */
const NOS_MAX = 5000

/**
 * As etiquetas que uma técnica, condição ou item lê, em qualquer peça: todo `etiqueta` e `exigeEtiqueta` de texto, a
 * qualquer profundidade (a peça nova que ler etiqueta pelo mesmo nome entra sozinha). Sem repetir, na ordem achada.
 */
export function etiquetasLidasEm(dados: unknown): string[] {
  const achadas = new Map<string, string>()
  const pilha: unknown[] = [dados]
  let vistos = 0
  while (pilha.length > 0 && vistos < NOS_MAX) {
    const atual = pilha.pop()
    vistos += 1
    if (typeof atual !== 'object' || atual === null) continue
    if (Array.isArray(atual)) {
      for (let i = atual.length - 1; i >= 0; i -= 1) pilha.push(atual[i])
      continue
    }
    for (const [chave, valor] of Object.entries(atual)) {
      if (CHAVES_QUE_LEEM.has(chave)) {
        const etiqueta = etiquetaLida(valor)
        if (etiqueta !== null && !achadas.has(chaveDaCondicao(etiqueta))) achadas.set(chaveDaCondicao(etiqueta), etiqueta)
      } else if (typeof valor === 'object' && valor !== null) pilha.push(valor)
    }
  }
  return [...achadas.values()]
}

interface Juntando {
  nome: string
  lidaPor: string[]
  criada: boolean
  emUso: boolean
}

export function conjuntoDeEtiquetas({ leitores, usadas, criadas, postas }: FontesDoConjunto): EtiquetaNoConjunto[] {
  const porChave = new Map<string, Juntando>()
  const pegar = (cru: string): Juntando | null => {
    const nome = etiquetaLida(cru)
    if (nome === null) return null
    const chave = chaveDaCondicao(nome)
    const ja = porChave.get(chave)
    if (ja !== undefined) return ja
    const nova: Juntando = { nome, lidaPor: [], criada: false, emUso: false }
    porChave.set(chave, nova)
    return nova
  }
  // A ordem dá o nome que aparece: a embutida, depois a criada, a lida, a usada e a posta.
  for (const embutida of ETIQUETAS_EMBUTIDAS) for (const etiqueta of embutida.etiquetas) pegar(etiqueta)
  for (const etiqueta of criadas) {
    const achada = pegar(etiqueta)
    if (achada !== null) achada.criada = true
  }
  for (const leitor of [...ETIQUETAS_EMBUTIDAS, ...leitores]) {
    for (const etiqueta of leitor.etiquetas) {
      const achada = pegar(etiqueta)
      if (achada === null) continue
      if (!achada.lidaPor.includes(leitor.nome)) achada.lidaPor.push(leitor.nome)
      // A embutida é o motor, não uma ficha ou técnica do mestre: sozinha, não segura a etiqueta no catálogo.
      if (!ETIQUETAS_EMBUTIDAS.includes(leitor)) achada.emUso = true
    }
  }
  for (const etiqueta of [...usadas, ...postas]) {
    const achada = pegar(etiqueta)
    if (achada !== null) achada.emUso = true
  }
  return [...porChave.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base' }))
}

/** Quantos nomes a linha mostra antes do "e mais N" (a lista inteira vai na dica do ponteiro). */
const NOMES_NA_LINHA = 2

/** A linha de baixo da etiqueta no seletor: "lida por: A, B e mais 2", ou "nenhuma regra lê ainda". */
export function textoDeQuemLe({ lidaPor }: Pick<EtiquetaNoConjunto, 'lidaPor'>): string {
  if (lidaPor.length === 0) return 'nenhuma regra lê ainda'
  const mostrados = lidaPor.slice(0, NOMES_NA_LINHA).join(', ')
  const resto = lidaPor.length - NOMES_NA_LINHA
  return `lida por: ${mostrados}${resto > 0 ? ` e mais ${resto}` : ''}`
}

/** Teto de etiquetas no catálogo do mestre. */
export const CATALOGO_DE_ETIQUETAS_MAX = 200

/** O catálogo lido: só as boas, sem repetir (pela chave), até o teto. Outra coisa = vazio. */
export function lerCatalogoDeEtiquetas(cru: unknown): string[] {
  if (!Array.isArray(cru)) return []
  const vistas = new Set<string>()
  const lidas: string[] = []
  for (const item of cru) {
    const etiqueta = etiquetaLida(item)
    if (etiqueta === null || vistas.has(chaveDaCondicao(etiqueta))) continue
    vistas.add(chaveDaCondicao(etiqueta))
    lidas.push(etiqueta)
    if (lidas.length === CATALOGO_DE_ETIQUETAS_MAX) break
  }
  return lidas
}

/** O catálogo com a etiqueta nova no fim; `null` = nome torto, repetida (sem acento nem caixa) ou catálogo cheio. */
export function catalogoComEtiqueta(catalogo: readonly string[], cru: string): string[] | null {
  const nome = etiquetaLida(cru)
  if (nome === null || catalogo.length >= CATALOGO_DE_ETIQUETAS_MAX) return null
  const chave = chaveDaCondicao(nome)
  if (catalogo.some((outra) => chaveDaCondicao(outra) === chave)) return null
  return [...catalogo, nome]
}

/** O catálogo sem a etiqueta (pela chave); sem ela, a mesma lista. */
export function catalogoSemEtiqueta(catalogo: readonly string[], nome: string): readonly string[] {
  const chave = chaveDaCondicao(nome)
  return catalogo.some((outra) => chaveDaCondicao(outra) === chave) ? catalogo.filter((outra) => chaveDaCondicao(outra) !== chave) : catalogo
}
