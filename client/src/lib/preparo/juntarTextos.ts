/**
 * O TEXTO QUE MUDOU EM DOIS LUGARES, bloco a bloco (parágrafo, título, lista).
 * O que só um lado mexeu fica como ele deixou. O mesmo bloco mudado nos dois
 * fica com as DUAS versões, a que já estava no disco primeiro: escolher uma
 * apagaria calado o que alguém escreveu.
 *
 * Os blocos se comparam pelo que está escrito neles, e não pelo objeto: o editor
 * completa os atributos de um texto importado, e isso não é mudança de ninguém.
 */

type Juntar = (base: unknown, minha: unknown, dela: unknown, aoBater?: () => void) => unknown

interface No {
  readonly type?: unknown
  readonly text?: unknown
  readonly attrs?: unknown
  readonly content?: unknown
}

/** O que guarda letras, e não outros blocos. */
const DE_LETRAS: ReadonlySet<unknown> = new Set(['paragraph', 'heading', 'codeBlock'])

/** Como `escrito` diz o parágrafo vazio: mudar para ele é apagar, e não escrever outra versão. */
const LINHA_EM_BRANCO = '<paragraph>'

const ehNo = (valor: unknown): valor is No => typeof valor === 'object' && valor !== null
const filhosDe = (no: unknown): readonly unknown[] => (ehNo(no) && Array.isArray(no.content) ? no.content : [])

/** O que está escrito no bloco: as letras e, das peças (menção, imagem, citação), os endereços. */
function escrito(no: unknown): string {
  if (!ehNo(no)) return String(no)
  if (typeof no.text === 'string') return no.text
  const filhos = filhosDe(no)
  if (filhos.length > 0) return `<${String(no.type)}>${filhos.map(escrito).join('')}`
  const attrs = Object.entries(no.attrs ?? {}).filter(([, valor]) => valor !== null && valor !== undefined && valor !== '' && valor !== false)
  return `<${String(no.type)}${attrs.length === 0 || DE_LETRAS.has(no.type) ? '' : JSON.stringify(attrs.sort(([a], [b]) => a.localeCompare(b)))}>`
}

/** Os pares de itens iguais das duas listas, na ordem (a maior subsequência comum). */
function paresIguais(a: readonly string[], b: readonly string[]): Map<number, number> {
  const tamanhos = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1))
  const em = (i: number, j: number) => tamanhos[i]?.[j] ?? 0
  for (let i = a.length - 1; i >= 0; i -= 1) {
    const linha = tamanhos[i]
    if (linha === undefined) continue
    for (let j = b.length - 1; j >= 0; j -= 1) linha[j] = a[i] === b[j] ? em(i + 1, j + 1) + 1 : Math.max(em(i + 1, j), em(i, j + 1))
  }
  const pares = new Map<number, number>()
  let [i, j] = [0, 0]
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) pares.set(i++, j++)
    else if (em(i + 1, j) >= em(i, j + 1)) i += 1
    else j += 1
  }
  return pares
}

const mesmoEscrito = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((texto, indice) => texto === b[indice])

export function juntarTextos(base: readonly unknown[], minha: readonly unknown[], dela: readonly unknown[], juntar: Juntar, aoBater?: () => void): unknown[] {
  const [daBase, meus, delas] = [base.map(escrito), minha.map(escrito), dela.map(escrito)]
  const [comigo, comEla] = [paresIguais(daBase, meus), paresIguais(daBase, delas)]
  const saida: unknown[] = []

  /** Os dois lados mudaram este mesmo bloco. */
  const osDois = (antes: unknown, meu: unknown, dele: unknown) => {
    const mesmoTipo = ehNo(meu) && ehNo(dele) && ehNo(antes) && meu.type === dele.type && meu.type === antes.type
    // Lista, citação e segredo guardam outros blocos: a conversa é dentro deles.
    if (mesmoTipo && !DE_LETRAS.has(meu.type) && [antes, meu, dele].every((no) => filhosDe(no).length > 0)) {
      saida.push({ ...dele, ...meu, content: juntarTextos(filhosDe(antes), filhosDe(meu), filhosDe(dele), juntar, aoBater) })
      return
    }
    // Linha em branco de um lado não é versão de nada.
    const comLetras = [dele, meu].filter((no) => !ehNo(no) || !DE_LETRAS.has(no.type) || filhosDe(no).length > 0)
    saida.push(...(comLetras.length === 0 ? [meu] : comLetras))
    if (comLetras.length === 2) aoBater?.()
  }

  /** Entre dois blocos que ninguém mexeu. */
  const trecho = (b: readonly [number, number], m: readonly [number, number], d: readonly [number, number]) => {
    const [eraB, meuB, delaB] = [daBase.slice(...b), meus.slice(...m), delas.slice(...d)]
    if (mesmoEscrito(eraB, meuB)) return void saida.push(...dela.slice(...d))
    if (mesmoEscrito(eraB, delaB) || mesmoEscrito(meuB, delaB)) return void saida.push(...minha.slice(...m))
    if (eraB.length === meuB.length && eraB.length === delaB.length) {
      eraB.forEach((era, indice) => {
        const [antes, meu, dele] = [base[b[0] + indice], minha[m[0] + indice], dela[d[0] + indice]]
        if (era === meuB[indice]) saida.push(dele)
        else if (era === delaB[indice] || meuB[indice] === delaB[indice]) saida.push(meu)
        else osDois(antes, meu, dele)
      })
      return
    }
    // Um pôs, tirou ou trocou blocos de lugar: entra o que cada um escreveu. O que um tirou e o outro não mexeu, sai. O que
    // continua nos dois lados fica, na ordem do disco: um lado pode tê-lo movido, e movido não é apagado.
    const deLetras = (texto: string | undefined) => texto !== undefined && (eraB.length === 0 || texto !== LINHA_EM_BRANCO)
    const novosDela = dela.slice(...d).filter((_no, indice) => deLetras(delaB[indice]) && !eraB.includes(delaB[indice] ?? ''))
    const doDisco = delaB.flatMap((texto, indice) => {
      const dele = dela[d[0] + indice]
      if (!eraB.includes(texto)) return deLetras(texto) ? [dele] : []
      const meu = meuB.indexOf(texto)
      return meu < 0 ? [] : [juntar(base[b[0] + eraB.indexOf(texto)], minha[m[0] + meu], dele, aoBater)]
    })
    const meusNovos = minha.slice(...m).filter((_no, indice) => deLetras(meuB[indice]) && !eraB.includes(meuB[indice] ?? '') && !delaB.includes(meuB[indice] ?? ''))
    saida.push(...doDisco, ...meusNovos)
    if (eraB.length > 0 && novosDela.length > 0 && meusNovos.length > 0) aoBater?.()
  }

  let [b, m, d] = [0, 0, 0]
  daBase.forEach((_texto, indice) => {
    const [meu, dele] = [comigo.get(indice), comEla.get(indice)]
    if (meu === undefined || dele === undefined) return
    trecho([b, indice], [m, meu], [d, dele])
    // O escrito é o mesmo nos três: o que pode ter mudado é o negrito, o alinhamento, o tamanho da imagem.
    saida.push(juntar(base[indice], minha[meu], dela[dele], aoBater))
    ;[b, m, d] = [indice + 1, meu + 1, dele + 1]
  })
  trecho([b, base.length], [m, minha.length], [d, dela.length])
  // Os dois apagaram tudo, cada um do seu jeito: texto sem bloco nenhum o editor não abre.
  return saida.length === 0 ? [...minha] : saida
}
