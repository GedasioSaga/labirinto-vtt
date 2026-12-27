import { fluxoDaSessao, comFluxo, semPontaSolta } from './fluxo'
import { juntarTextos } from './juntarTextos'
import type { Tempo, Verbete } from './tipos'

/**
 * DUAS JANELAS MUDARAM A MESMA COISA: a do Prelúdio e o Livro do mestre guardam
 * o verbete inteiro, cada uma na sua memória. Gravar a de uma por cima da outra
 * apagava o que a outra tinha acabado de escrever. Aqui as duas mudanças se
 * juntam, a partir do que as duas tinham em comum (`base`):
 *
 * - campo que só uma mudou fica com a mudança dela;
 * - lista de coisas com `id` (caixas, setas, eventos) ou de ids (o caminho) se
 *   junta item a item: o que cada uma pôs fica, o que cada uma tirou sai;
 * - o texto se junta parágrafo a parágrafo; o mesmo, mudado nas duas, fica com as
 *   duas versões, e quem chama avisa (`aoBater`): o que se escreveu nunca some calado;
 * - outra lista sem `id` se junta por trecho;
 * - só o mesmo campo, mudado nas duas, fica com uma: a de quem grava por último.
 *
 * Quem não mudou nada recebe de volta o mesmo objeto, e não uma cópia: o React
 * não redesenha e o desfazer continua valendo.
 */

type Objeto = Readonly<Record<string, unknown>>

const ehObjeto = (valor: unknown): valor is Objeto => typeof valor === 'object' && valor !== null && !Array.isArray(valor)

export function igual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((valor, indice) => igual(valor, b[indice]))
  if (!ehObjeto(a) || !ehObjeto(b)) return false
  // Campo ausente e campo `undefined` são o mesmo no arquivo.
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((campo) => igual(a[campo], b[campo]))
}

/** O nome de cada item da lista; `null` = eles não têm nome, ou dois têm o mesmo. */
function nomesDe(lista: readonly unknown[]): string[] | null {
  const nomes = lista.flatMap((item) => {
    const nome = ehObjeto(item) ? (item.id ?? item.verbeteId) : item
    return typeof nome === 'string' ? [nome] : []
  })
  return nomes.length === lista.length && new Set(nomes).size === nomes.length ? nomes : null
}

/** A ordem de quem a mudou (as duas mudaram: a minha), com o que só a outra tem logo depois do vizinho dela. */
function ordemJunta(base: readonly string[], minha: readonly string[], dela: readonly string[]): string[] {
  const doisLados = new Set(base.filter((nome) => minha.includes(nome)))
  const mudei = !igual(
    base.filter((nome) => doisLados.has(nome)),
    minha.filter((nome) => doisLados.has(nome)),
  )
  const [manda, outra] = mudei ? [minha, dela] : [dela, minha]
  const ordem = [...manda]
  outra.forEach((nome, indice) => {
    if (ordem.includes(nome)) return
    const vizinho = outra[indice - 1]
    ordem.splice(vizinho === undefined ? 0 : ordem.indexOf(vizinho) + 1, 0, nome)
  })
  return ordem
}

function juntarPorNome(base: readonly unknown[], minha: readonly unknown[], dela: readonly unknown[], nomes: readonly [string[], string[], string[]], aoBater?: AoBater): unknown[] {
  const [daBase, meus, delas] = nomes.map((lista, qual) => new Map(lista.map((nome, indice) => [nome, [base, minha, dela][qual]?.[indice]])))
  if (daBase === undefined || meus === undefined || delas === undefined) return [...minha]
  return ordemJunta(...nomes).flatMap((nome) => {
    const [antes, meu, dela] = [daBase.get(nome), meus.get(nome), delas.get(nome)]
    if (meu !== undefined && dela !== undefined) return [juntarMudancas(antes, meu, dela, aoBater)]
    const quemTem = meu ?? dela
    // Uma tirou, a outra ainda tem: sai, a não ser que a outra tenha acabado de mexer nele.
    return antes === undefined || !igual(antes, quemTem) ? [quemTem] : []
  })
}

/** Onde a lista difere da base: do primeiro ao último item mudado. */
function trechoMudado(base: readonly unknown[], lista: readonly unknown[]): { de: number; ate: number; novo: readonly unknown[] } {
  const menor = Math.min(base.length, lista.length)
  let de = 0
  while (de < menor && igual(base[de], lista[de])) de += 1
  let doFim = 0
  while (doFim < menor - de && igual(base[base.length - 1 - doFim], lista[lista.length - 1 - doFim])) doFim += 1
  return { de, ate: base.length - doFim, novo: lista.slice(de, lista.length - doFim) }
}

function juntarPorTrecho(base: readonly unknown[], minha: readonly unknown[], dela: readonly unknown[]): readonly unknown[] {
  const meu = trechoMudado(base, minha)
  const outro = trechoMudado(base, dela)
  const soPuseram = meu.de === meu.ate && outro.de === outro.ate && meu.de === outro.de
  if (soPuseram) return [...base.slice(0, meu.de), ...outro.novo, ...meu.novo.filter((item) => !outro.novo.some((ja) => igual(ja, item))), ...base.slice(meu.ate)]
  const [cedo, tarde] = meu.de <= outro.de ? [meu, outro] : [outro, meu]
  if (cedo.ate <= tarde.de) return [...base.slice(0, cedo.de), ...cedo.novo, ...base.slice(cedo.ate, tarde.de), ...tarde.novo, ...base.slice(tarde.ate)]
  // O mesmo tanto de itens nas três: junta cada par. Senão, o trecho é um só, e fica o de quem grava por último.
  if (base.length === minha.length && base.length === dela.length) return base.map((item, indice) => juntarMudancas(item, minha[indice], dela[indice]))
  return minha
}

const ehTexto = (valor: unknown): valor is Objeto & { readonly content: readonly unknown[] } => ehObjeto(valor) && valor.type === 'doc' && Array.isArray(valor.content)

/** Chamado quando o mesmo parágrafo mudou nas duas, e o texto ficou com as duas versões. */
export type AoBater = () => void

/** A mudança de uma e a da outra, a partir do que as duas tinham (`base`). */
export function juntarMudancas(base: unknown, minha: unknown, dela: unknown, aoBater?: AoBater): unknown {
  if (igual(minha, dela) || igual(base, dela)) return minha
  if (igual(base, minha)) return dela
  if (Array.isArray(minha) && Array.isArray(dela)) {
    const antes: readonly unknown[] = Array.isArray(base) ? base : []
    const [daBase, meus, delas] = [nomesDe(antes), nomesDe(minha), nomesDe(dela)]
    return daBase === null || meus === null || delas === null ? juntarPorTrecho(antes, minha, dela) : juntarPorNome(antes, minha, dela, [daBase, meus, delas], aoBater)
  }
  if (!ehObjeto(minha) || !ehObjeto(dela)) return minha
  if (ehTexto(minha) && ehTexto(dela)) return { ...dela, ...minha, content: juntarTextos(ehTexto(base) ? base.content : [], minha.content, dela.content, juntarMudancas, aoBater) }
  const antes: Objeto = ehObjeto(base) ? base : {}
  return Object.fromEntries(
    [...new Set([...Object.keys(dela), ...Object.keys(minha)])].flatMap((campo) => {
      const valor = juntarMudancas(antes[campo], minha[campo], dela[campo], aoBater)
      return valor === undefined ? [] : [[campo, valor]]
    }),
  )
}

// Os dois lados são do mesmo tipo e a junção só escolhe ou combina o que veio deles: a forma se mantém.

export function juntarVerbetes(base: Verbete, minha: Verbete, dela: Verbete, aoBater?: AoBater): Verbete {
  const junto = juntarMudancas(base, minha, dela, aoBater) as Verbete
  // Uma apagou a caixa a que a outra ligou uma seta: a seta não fica solta.
  return junto === minha || junto.sessao?.fluxo === undefined ? junto : comFluxo(junto, semPontaSolta(fluxoDaSessao(junto)))
}

export function juntarTempos(base: Tempo, minha: Tempo, dela: Tempo): Tempo {
  return juntarMudancas(base, minha, dela) as Tempo
}
