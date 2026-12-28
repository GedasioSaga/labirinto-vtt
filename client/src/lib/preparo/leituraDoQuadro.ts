import { textoPlano } from './enciclopedia'
import { ehRegistro } from './molde'
import { registrosDaFoto, verbeteDoRegistro } from './quadros'
import type { TextoRico } from './tipos'

/**
 * O QUE ESTÁ ESCRITO E POSTO NUM QUADRO, lido da foto sem o tldraw (28/12/2026):
 * as molduras na ordem de leitura, em qual delas cada cartão está, e o texto das
 * notas, dos textos soltos e das setas. A aba Roteiro, a busca, o "Nos quadros"
 * do verbete e o "Citar o quadro" leem daqui: a ordem é uma só. Só lê, e tudo o
 * que sai daqui é do mestre.
 */

export interface MolduraLida {
  /** O id da forma no tldraw (`shape:…`). */
  readonly formaId: string
  /** Pode ser vazio. */
  readonly nome: string
  /** A moldura em que esta está; `null` = direto na página. */
  readonly dentroDe: string | null
}

export interface CartaoLido {
  readonly formaId: string
  /** O id escrito no cartão: o importado traz o do Grimório (`verbeteDoCartao` acha o de agora). */
  readonly verbeteId: string
  /** `null` = fora de qualquer moldura. */
  readonly molduraId: string | null
}

export interface EscritoLido {
  readonly formaId: string
  readonly tipo: 'nota' | 'texto' | 'seta'
  readonly texto: string
}

export interface LeituraDoQuadro {
  /** Em ordem de leitura, página por página; a de dentro vem logo depois da mãe. */
  readonly molduras: readonly MolduraLida[]
  /** Moldura por moldura, na mesma ordem; os soltos no fim. */
  readonly cartoes: readonly CartaoLido[]
  readonly escritos: readonly EscritoLido[]
}

type Registro = Record<string, unknown>

// ─── Onde cada forma está ────────────────────────────────────────────────────

export interface Caixa {
  readonly esquerda: number
  readonly topo: number
  readonly direita: number
  readonly base: number
}

const numeroOuZero = (valor: unknown): number => (typeof valor === 'number' && Number.isFinite(valor) ? valor : 0)

/** O texto do `parentId`; na foto de uma página só ele pode faltar, e todas ficam na mesma página. */
const paiDe = (registro: Registro): string => (typeof registro.parentId === 'string' ? registro.parentId : '')

interface Lugar {
  /** Os grupos e molduras em que a forma está, do mais perto ao mais longe. */
  readonly acima: readonly Registro[]
  readonly pagina: string
}

/** Sobe pelos pais até a página. Um laço de `parentId` (arquivo mexido à mão) deixa a forma solta, e não some com ela. */
function lugarDe(forma: Registro, formas: ReadonlyMap<string, Registro>): Lugar {
  const acima: Registro[] = []
  const vistos = new Set<Registro>([forma])
  let pagina = paiDe(forma)
  for (let pai = formas.get(pagina); pai !== undefined; pai = formas.get(pagina)) {
    if (vistos.has(pai)) return { acima: [], pagina: '' }
    vistos.add(pai)
    acima.push(pai)
    pagina = paiDe(pai)
  }
  return { acima, pagina }
}

/** O retângulo da forma na página: os 4 cantos, com o giro e o lugar dela e de cada pai. */
function caixaNaPagina(forma: Registro, acima: readonly Registro[]): Caixa {
  const props = ehRegistro(forma.props) ? forma.props : {}
  const largura = numeroOuZero(props.w)
  const altura = numeroOuZero(props.h)
  const xs: number[] = []
  const ys: number[] = []
  for (const [cantoX, cantoY] of [[0, 0], [largura, 0], [largura, altura], [0, altura]] as const) {
    let x = cantoX
    let y = cantoY
    for (const passo of [forma, ...acima]) {
      const giro = numeroOuZero(passo.rotation)
      const seno = Math.sin(giro)
      const cosseno = Math.cos(giro)
      const girado = { x: x * cosseno - y * seno, y: x * seno + y * cosseno }
      x = girado.x + numeroOuZero(passo.x)
      y = girado.y + numeroOuZero(passo.y)
    }
    xs.push(x)
    ys.push(y)
  }
  return { esquerda: Math.min(...xs), topo: Math.min(...ys), direita: Math.max(...xs), base: Math.max(...ys) }
}

const meioX = (caixa: Caixa) => (caixa.esquerda + caixa.direita) / 2
const meioY = (caixa: Caixa) => (caixa.topo + caixa.base) / 2
const area = (caixa: Caixa) => (caixa.direita - caixa.esquerda) * (caixa.base - caixa.topo)

function centroDentro(caixa: Caixa, de: Caixa): boolean {
  const x = meioX(caixa)
  const y = meioY(caixa)
  return x >= de.esquerda && x <= de.direita && y >= de.topo && y <= de.base
}

// ─── A ordem de leitura ──────────────────────────────────────────────────────

interface ComCaixa {
  readonly caixa: Caixa
}

/** Junta em faixas: quem tem o meio dentro da primeira é da faixa dela. Entram na ordem de `comeco`; o empate fica como veio. */
function emFaixas<T extends ComCaixa>(itens: readonly T[], comeco: (caixa: Caixa) => number, fim: (caixa: Caixa) => number, meio: (caixa: Caixa) => number): T[][] {
  const faixas: T[][] = []
  let restantes = [...itens].sort((a, b) => comeco(a.caixa) - comeco(b.caixa))
  while (restantes.length > 0) {
    const primeira = restantes[0]
    const naFaixa = (um: T) => um === primeira || meio(um.caixa) <= fim(primeira.caixa)
    faixas.push(restantes.filter(naFaixa))
    restantes = restantes.filter((um) => !naFaixa(um))
  }
  return faixas
}

/**
 * De cima para baixo e da esquerda para a direita, como se lê: caixas quase na
 * mesma altura são uma linha só (pousadas à mão, nunca ficam na mesma conta), e
 * as que ficam uma embaixo da outra ao lado de uma alta se leem em coluna.
 */
export function emOrdemDeLeitura<T extends ComCaixa>(itens: readonly T[]): T[] {
  return emFaixas(itens, (caixa) => caixa.topo, (caixa) => caixa.base, meioY).flatMap((linha) =>
    emFaixas(linha, (caixa) => caixa.esquerda, (caixa) => caixa.direita, meioX).flatMap((coluna) => coluna.sort((a, b) => a.caixa.topo - b.caixa.topo)),
  )
}

// ─── O texto ─────────────────────────────────────────────────────────────────

const TIPO_DO_ESCRITO: Readonly<Record<string, EscritoLido['tipo']>> = { note: 'nota', text: 'texto', geo: 'texto', arrow: 'seta' }

const ehTextoRico = (valor: unknown): valor is TextoRico => ehRegistro(valor) && valor.type === 'doc'

/** O texto de uma forma: `richText` no quadro de hoje, `text` no do Grimório que ainda não foi aberto e gravado aqui. */
function textoDaForma(props: Registro): string {
  if (ehTextoRico(props.richText)) return textoPlano(props.richText)
  return typeof props.text === 'string' ? props.text.trim() : ''
}

// ─── A leitura ───────────────────────────────────────────────────────────────

interface MolduraNaPagina extends MolduraLida, ComCaixa {
  readonly pagina: string
}

interface CartaoNaPagina extends CartaoLido, ComCaixa {
  readonly pagina: string
}

const compararTexto = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** As páginas na ordem das abas do quadro (o `index` do tldraw se compara como texto). A que falta na foto vai para o fim. */
function ordemDasPaginas(registros: readonly Registro[], usadas: Iterable<string>): string[] {
  const indices = new Map<string, string>()
  for (const { typeName, id, index } of registros) if (typeName === 'page' && typeof id === 'string') indices.set(id, typeof index === 'string' ? index : '')
  return [...new Set(usadas)].sort((a, b) => Number(!indices.has(a)) - Number(!indices.has(b)) || compararTexto(indices.get(a) ?? '', indices.get(b) ?? ''))
}

/** A moldura do cartão: a mais de dentro em que ele está; pousado só por cima, a menor debaixo dele (a mesma regra do "Fazer um mapa daqui"). */
function molduraDoCartao(caixa: Caixa, { acima, pagina }: Lugar, molduras: readonly MolduraNaPagina[]): string | null {
  const dela = acima.find((pai) => pai.type === 'frame')
  if (dela !== undefined) return typeof dela.id === 'string' ? dela.id : null
  if (acima.length > 0) return null
  let menor: MolduraNaPagina | null = null
  for (const moldura of molduras) {
    if (moldura.pagina === pagina && centroDentro(caixa, moldura.caixa) && (menor === null || area(moldura.caixa) < area(menor.caixa))) menor = moldura
  }
  return menor?.formaId ?? null
}

export function lerRegistros(registros: readonly Registro[]): LeituraDoQuadro {
  const formas = new Map<string, Registro>()
  for (const registro of registros) if (registro.typeName === 'shape' && typeof registro.id === 'string') formas.set(registro.id, registro)

  const molduras: MolduraNaPagina[] = []
  const comVerbete: { readonly formaId: string; readonly verbeteId: string; readonly lugar: Lugar; readonly caixa: Caixa }[] = []
  const escritos: EscritoLido[] = []
  for (const [formaId, forma] of formas) {
    const props = ehRegistro(forma.props) ? forma.props : {}
    const verbeteId = verbeteDoRegistro(forma)
    if (forma.type === 'frame' || verbeteId !== null) {
      const lugar = lugarDe(forma, formas)
      const caixa = caixaNaPagina(forma, lugar.acima)
      if (verbeteId !== null) comVerbete.push({ formaId, verbeteId, lugar, caixa })
      else {
        const mae = lugar.acima.find((pai) => pai.type === 'frame')?.id
        molduras.push({ formaId, nome: typeof props.name === 'string' ? props.name.trim() : '', dentroDe: typeof mae === 'string' ? mae : null, pagina: lugar.pagina, caixa })
      }
      continue
    }
    const tipo = typeof forma.type === 'string' ? TIPO_DO_ESCRITO[forma.type] : undefined
    const texto = tipo === undefined ? '' : textoDaForma(props)
    if (tipo !== undefined && texto !== '') escritos.push({ formaId, tipo, texto })
  }

  const cartoes = comVerbete.map(({ formaId, verbeteId, lugar, caixa }): CartaoNaPagina => ({ formaId, verbeteId, molduraId: molduraDoCartao(caixa, lugar, molduras), pagina: lugar.pagina, caixa }))
  const paginas = ordemDasPaginas(registros, [...molduras, ...cartoes].map((um) => um.pagina))

  // A moldura de dentro vem logo depois da mãe, e não depois de todas as da página.
  const emOrdem: MolduraNaPagina[] = []
  const por = (irmas: readonly MolduraNaPagina[]): void => {
    for (const moldura of emOrdemDeLeitura(irmas)) {
      emOrdem.push(moldura)
      por(molduras.filter((outra) => outra.dentroDe === moldura.formaId))
    }
  }
  for (const pagina of paginas) por(molduras.filter((moldura) => moldura.pagina === pagina && moldura.dentroDe === null))

  const grupos = [...emOrdem.map(({ formaId }) => cartoes.filter((cartao) => cartao.molduraId === formaId)), ...paginas.map((pagina) => cartoes.filter((cartao) => cartao.molduraId === null && cartao.pagina === pagina))]
  return {
    molduras: emOrdem.map(({ formaId, nome, dentroDe }) => ({ formaId, nome, dentroDe })),
    cartoes: grupos.flatMap((grupo) => emOrdemDeLeitura(grupo)).map(({ formaId, verbeteId, molduraId }) => ({ formaId, verbeteId, molduraId })),
    escritos,
  }
}

/** A foto do arquivo (`Quadro.tldraw`), nova ou antiga. Vazia ou estranha = nada. */
export function lerFoto(tldraw: unknown): LeituraDoQuadro {
  return lerRegistros(registrosDaFoto(tldraw))
}

// ─── Quem usa ────────────────────────────────────────────────────────────────

/** Um ponto do quadro que o texto pode citar: uma moldura, pelo nome, ou um cartão, pelo verbete. */
export interface LugarNoQuadro {
  readonly formaId: string
  readonly tipo: 'moldura' | 'cartao'
  /** O nome da moldura (pode ser vazio) ou o id do verbete do cartão. */
  readonly nome: string
}

/** As molduras e depois os cartões, na ordem de leitura. */
export function lugaresDoQuadro(tldraw: unknown): LugarNoQuadro[] {
  const { molduras, cartoes } = lerFoto(tldraw)
  return [
    ...molduras.map(({ formaId, nome }): LugarNoQuadro => ({ formaId, tipo: 'moldura', nome })),
    ...cartoes.map(({ formaId, verbeteId }): LugarNoQuadro => ({ formaId, tipo: 'cartao', nome: verbeteId })),
  ]
}

/** Esta moldura e as de dentro dela na frente, o resto como estava. `daqui` = as que vieram para a frente; sem ela no quadro, nenhuma. */
export function comEstaPrimeiro(molduras: readonly MolduraLida[], molduraId: string | null): { readonly molduras: readonly MolduraLida[]; readonly daqui: ReadonlySet<string> } {
  const daqui = new Set<string>()
  // A mãe vem sempre antes das de dentro: uma passada só basta.
  for (const { formaId, dentroDe } of molduras) if (formaId === molduraId || (dentroDe !== null && daqui.has(dentroDe))) daqui.add(formaId)
  return { molduras: [...molduras.filter(({ formaId }) => daqui.has(formaId)), ...molduras.filter(({ formaId }) => !daqui.has(formaId))], daqui }
}
