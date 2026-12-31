/**
 * O QUE SE VÊ DE CADA PARTE POR CIMA (P57): a plataforma sem o prédio que está em cima dela, o prédio sem a coluna encostada nele. Os
 * pedaços de duas partes nunca se cobrem: o véu da lembrança multiplica, e um por cima do outro ficaria preto. Pura.
 */
import type { ObraDaCapital } from '../../../types/mapa/cidade'
import { Blocos, areaDoContorno, caixaDosPontos, caixasSeTocam, dentroDoContorno, type Caixa, type Ponto } from '../contas'
import { doNumeros } from './corpos'
import { contornoDoCorpo } from './obrasDePe'
import type { TopoDoCorpo } from './tiposDasObras'

/** A arena, a pista e a escadaria se pintam no chão, por baixo de quem anda: não são telhado. */
export const TOPOS_NO_CHAO: ReadonlySet<TopoDoCorpo> = new Set<TopoDoCorpo>(['oval', 'pista', 'escada'])

const COM_ARENA: ReadonlySet<TopoDoCorpo> = new Set<TopoDoCorpo>(['oval', 'pista'])
/**
 * O que se pinta no chão, sob a máscara do que a jogadora conhece. O que está de pé na arena e na pista (a bandeira, a espinha) vai junto: a
 * arena chega inteira quando ela vê um pedaço, e no andar dos telhados, por cima da névoa, a bandeira do outro lado aparecia no escuro.
 */
export const ficaNoChao = (base: TopoDoCorpo, topo: TopoDoCorpo): boolean => TOPOS_NO_CHAO.has(topo) || COM_ARENA.has(base)

/** Menos que isto, em casas ao quadrado, é erro de conta. */
const NADA = 1e-4

/** Contornos convexos, em casas. */
export type Pedacos = readonly (readonly Ponto[])[]

interface TampaDaObra {
  readonly pilha: ObraDaCapital
  readonly contorno: readonly Ponto[]
  readonly caixa: Caixa
  readonly area: number
}
interface Pedaco {
  readonly p: readonly Ponto[]
  readonly caixa: Caixa
}

/** O pedaço do contorno convexo de um lado da reta `a`–`b`. Os dois lados saem com os MESMOS pontos na emenda: não sobra fresta. */
function ladoDaReta(P: readonly Ponto[], a: Ponto, b: Ponto, lado: 1 | -1): Ponto[] {
  const longe = ([x, y]: Ponto): number => ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) * lado
  return P.flatMap((p, i): Ponto[] => {
    const q = P[(i + 1) % P.length]
    const [dp, dq] = [longe(p), longe(q)]
    const t = dp / (dp - dq)
    return [...(dp >= 0 ? [p] : []), ...(dp * dq < 0 ? [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as const] : [])] // as const: o ponto da emenda
  })
}

/** O pedaço sem o que `C` cobre, em pedaços convexos. Os dois são convexos, com o lado de dentro à esquerda de cada trecho de `C`. */
function semATampa(inteiro: Pedaco, { contorno: C, caixa }: TampaDaObra): readonly Pedaco[] {
  if (!caixasSeTocam(inteiro.caixa, caixa)) return [inteiro]
  const pedacos: Pedaco[] = []
  let resto = inteiro.p
  for (let i = 0; i < C.length; i += 1) {
    const [a, b] = [C[i], C[(i + 1) % C.length]]
    const deFora = ladoDaReta(resto, a, b, -1)
    if (areaDoContorno(deFora) > NADA) pedacos.push({ p: deFora, caixa: caixaDosPontos(deFora) })
    resto = ladoDaReta(resto, a, b, 1)
    // Não se cobrem: o contorno segue inteiro, sem emenda à toa.
    if (areaDoContorno(resto) <= NADA) return [inteiro]
  }
  return pedacos
}

const tampas = new WeakMap<ObraDaCapital, readonly TampaDaObra[]>()
/** Os corpos altos de uma parte, menos os que cabem inteiros em cima de outro dela. */
function tampasDaPilha(pilha: ObraDaCapital): readonly TampaDaObra[] {
  const antes = tampas.get(pilha)
  if (antes !== undefined) return antes
  const novas: TampaDaObra[] = []
  const { topo: base } = doNumeros(pilha[0])
  const altos = pilha.map(doNumeros).filter((c) => !ficaNoChao(base, c.topo)).sort((a, b) => b.w * b.d - a.w * a.d)
  for (const c of altos) {
    const contorno = contornoDoCorpo(c)
    if (novas.some((t) => contorno.every(([x, y]) => dentroDoContorno(t.contorno, x, y)))) continue
    novas.push({ pilha, contorno, caixa: caixaDosPontos(contorno), area: areaDoContorno(contorno) })
  }
  tampas.set(pilha, novas)
  return novas
}

const cortadas = new WeakMap<TampaDaObra, { readonly acima: readonly TampaDaObra[]; readonly pedacos: Pedacos }>()
/** A jogadora descobre uma parte por vez: a tampa que segue com as mesmas em cima não se corta de novo. */
function pedacosDaTampa(tampa: TampaDaObra, acima: readonly TampaDaObra[]): Pedacos {
  const antes = cortadas.get(tampa)
  if (antes !== undefined && antes.acima.length === acima.length && acima.every((a, i) => a === antes.acima[i])) return antes.pedacos
  // A maior corta primeiro: a coluna que está em cima dela já não encontra nada para cortar.
  const cortes = [...acima].sort((a, b) => b.area - a.area)
  const pedacos = cortes.reduce<readonly Pedaco[]>((restam, corte) => restam.flatMap((p) => semATampa(p, corte)), [{ p: tampa.contorno, caixa: tampa.caixa }]).map(({ p }) => p)
  cortadas.set(tampa, { acima, pedacos })
  return pedacos
}

export type VistoDeCima = ReadonlyMap<ObraDaCapital, Pedacos>

const prontos = new WeakMap<readonly ObraDaCapital[], VistoDeCima>()

/** Os pedaços de cada parte, em casas: onde duas se cruzam, vale a menor, que é a de cima. A mesma lista devolve o MESMO mapa. */
export function vistoDeCima(obras: readonly ObraDaCapital[]): VistoDeCima {
  const antes = prontos.get(obras)
  if (antes !== undefined) return antes
  const visto = new Map<ObraDaCapital, Pedacos>()
  const deCima = new Blocos<TampaDaObra>(16)
  // Da menor para a maior: cada uma só pergunta pelas que já entraram, que são as de cima dela.
  for (const tampa of obras.flatMap(tampasDaPilha).sort((a, b) => a.area - b.area)) {
    const acima = deCima.perto(tampa.caixa).filter((outra) => caixasSeTocam(outra.caixa, tampa.caixa))
    deCima.por(tampa.caixa, tampa)
    visto.set(tampa.pilha, [...(visto.get(tampa.pilha) ?? []), ...pedacosDaTampa(tampa, acima)])
  }
  prontos.set(obras, visto)
  return visto
}
