/**
 * A CARA DE CADA CASA: telhado, cor e andares, sorteados pela semente dela e pelo jeito do bairro. Vai gravada na casa, por
 * isso mover não troca o telhado, e o que ele escolheu à mão fica.
 */
import { sorte } from '../cidade/contas'
import { ESTILOS, LOJAS, LOJAS_DO_USO, ZONAS, type EstiloDoCatalogo, type LojaDaCidade } from './catalogo'
import type { Casa, CorDaParede, FormaDoTelhado, MaterialDoTelhado, Telhado, TipoDeZona, Zona } from './tipos'

/** O sorteio de uma casa: `k` diz para quê, e cada coisa tem o seu. */
type Sorteio = (k: number) => number

/** O que se veste: o jeito do bairro. */
export type JeitoDeVestir = Pick<Zona, 'tipo' | 'estilo' | 'cores' | 'andares' | 'verde'>
export interface MedidaDaCasa {
  readonly w: number
  readonly d: number
  readonly semente: number
  /** Ausente = o bairro decide. */
  readonly andares?: number
  readonly telhado?: FormaDoTelhado
}
export type RoupaDaCasa = Pick<Casa, 'andares' | 'telhado' | 'verde'>

const MAIS_ANDARES = 12

export function vestirCasa(zona: JeitoDeVestir, { w, d, semente, andares, telhado }: MedidaDaCasa): RoupaDaCasa {
  const q: Sorteio = (k) => sorte(semente, 31, k)
  const estilo = ESTILOS[zona.estilo]
  const paleta = estilo.cores[zona.cores] ?? estilo.cores[estilo.padrao]
  if (paleta === undefined) throw new Error(`O estilo ${zona.estilo} está sem a paleta ${estilo.padrao}.`)
  const [material, cor] = paleta.tons[Math.floor(q(1) * paleta.tons.length)]
  const [menos, mais] = zona.andares ?? ZONAS[zona.tipo].andares
  const altos = andares ?? Math.round(menos + q(2) * (mais - menos))
  return {
    ...(zona.verde === undefined ? {} : { verde: zona.verde }),
    andares: zona.estilo === 'moderno' && andares === undefined ? Math.min(MAIS_ANDARES, 1 + Math.round(altos * (1 + q(6) * 2.4))) : altos,
    telhado: telhadoDe(telhado ?? formaDoUso(zona, estilo, w, q), { material, cor, w, d, q, uso: zona.tipo, parede: paleta.parede }),
  }
}

function formaDoUso({ tipo, estilo, cores }: JeitoDeVestir, { formas }: EstiloDoCatalogo, w: number, q: Sorteio): FormaDoTelhado {
  if (tipo === 'nobre' && w >= 12 && (estilo === 'medieval' || estilo === 'imperio') && q(3) < 0.75) return 'patio'
  if (tipo === 'porto' && estilo === 'costeiro') return 'abobada'
  if (tipo === 'porto' || tipo === 'oficina') return estilo === 'moderno' ? 'laje' : estilo === 'costeiro' ? 'cubo' : 'duas'
  if (tipo === 'templo') return estilo === 'costeiro' ? 'cupula' : estilo === 'moderno' ? 'laje' : 'quatro'
  if (estilo === 'imperio' && cores === 'oriental') return 'curvo'
  if (estilo === 'imperio' && cores === 'deserto') return 'terraco'
  return daRoleta(formas, q(4))
}

function daRoleta(pesos: EstiloDoCatalogo['formas'], h: number): FormaDoTelhado {
  let resta = h * pesos.reduce((soma, [, p]) => soma + p, 0)
  for (const [forma, p] of pesos) {
    resta -= p
    if (resta <= 0) return forma
  }
  return pesos[0][0]
}

/** Quem é o dono de cada forma: a telha de barro não veste uma cúpula. */
const MATERIAL_DA_FORMA: Readonly<Partial<Record<FormaDoTelhado, MaterialDoTelhado>>> = { curvo: 'curva', terraco: 'terraco', cubo: 'cal', cupula: 'cal', cone: 'cal', abobada: 'cal', laje: 'laje' }
const DE_TELHA: ReadonlySet<MaterialDoTelhado> = new Set<MaterialDoTelhado>(['telhas', 'ardosia', 'tabuinhas', 'palha'])

interface Pano {
  readonly material: MaterialDoTelhado
  readonly cor: string
  readonly w: number
  readonly d: number
  readonly q?: Sorteio
  readonly uso?: TipoDeZona
  readonly parede?: CorDaParede
}
const NO_MEIO: Sorteio = () => 0.5

export function telhadoDe(forma: FormaDoTelhado, { material, cor, w, d, q = NO_MEIO, uso, parede }: Pano): Telhado {
  const comprido = d > w
  const quaseQuadrada = Math.abs(w - d) <= 1
  const cabe = DE_TELHA.has(material) || (forma === 'patio' && material !== 'cal' && material !== 'laje')
  return {
    forma, cor, material: MATERIAL_DA_FORMA[forma] ?? (cabe ? material : 'telhas'),
    atraves: forma === 'patio' ? false : q(5) < (quaseQuadrada ? 0.5 : 0.1) ? !comprido : comprido,
    chamine: uso !== 'porto' && uso !== 'templo' && q(7) < (uso === 'oficina' ? 0.95 : 0.42),
    mansarda: w * d >= 40 && uso !== 'porto' && q(8) < 0.4,
    ...(parede === undefined ? {} : { parede }), h: Math.floor(q(9) * 1e6),
  }
}

const PAREDE_DE_CAL: CorDaParede = [237, 232, 221]
/** Trocar a forma ou a cor à mão, sem mexer no resto. */
export function trocarTelhado(antes: Telhado, partes: Partial<Telhado>): Telhado {
  const novo = { ...antes, ...partes }
  const daForma = MATERIAL_DA_FORMA[novo.forma]
  const parede = novo.parede ?? (daForma === 'cal' ? PAREDE_DE_CAL : undefined)
  return { ...novo, material: daForma ?? (DE_TELHA.has(novo.material) ? novo.material : 'telhas'), ...(parede === undefined ? {} : { parede }) }
}

const NOMES: Readonly<Record<TipoDeZona, string>> = { simples: 'a casa', densas: 'o sobrado', nobre: 'o casarão', comercio: 'a loja', oficina: 'a oficina', porto: 'o armazém', templo: 'o templo', vazio: 'a casa' }
const comMaiuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1)

/** De que número saem quem mora na casa e o que funciona nela: trocar a aparência muda o número da casa, e não a gente. */
export const sementeDaGente = ({ semente, pessoas }: Pick<Casa, 'semente' | 'pessoas'>): number => pessoas?.semente ?? semente

/** O que funciona na casa: o que ele escolheu (`''` é nada) ou o sorteio dela. */
export function lojaDaCasa(casa: Pick<Casa, 'loja' | 'uso' | 'semente' | 'pessoas'>): string | null {
  if (casa.loja !== undefined) return casa.loja === '' ? null : casa.loja
  const lista = LOJAS_DO_USO[casa.uso]
  return lista === undefined ? null : lista[Math.floor(sorte(sementeDaGente(casa), 47) * lista.length)]
}
const fichaDaLoja = (casa: Casa): LojaDaCidade | undefined => LOJAS[lojaDaCasa(casa) ?? '']

/** Como a tela chama uma casa no meio de uma frase: o nome que ele deu, ou o que ela é. */
export function nomeDaCasa(casa: Casa): string {
  if (casa.nome !== undefined && casa.nome !== '') return casa.nome
  const loja = fichaDaLoja(casa)
  return comMaiuscula(loja === undefined ? NOMES[casa.uso] : `${loja.artigo} ${loja.nome.toLowerCase()}`)
}
/** O mesmo, no alto da ficha. */
export function tituloDaCasa(casa: Casa): string {
  if (casa.nome !== undefined && casa.nome !== '') return casa.nome
  return fichaDaLoja(casa)?.nome ?? comMaiuscula(NOMES[casa.uso].slice(2))
}
