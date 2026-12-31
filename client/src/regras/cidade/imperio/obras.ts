/**
 * O MONUMENTO POR PARTES: corpos (o que tem altura), pisos, peças e árvores, já no lugar do mapa. Nada disto se grava:
 * sai do tipo, do lugar e do estilo a cada cena. O desenho é escrito no tamanho de catálogo e encolhe junto com a obra.
 *
 * Corpo: `{ f, x, y, giro, w, d, z0, z1, topo, tom, ... }`; `f`: 0 retângulo, 1 oval, 2 oito lados, 3 pista. `z` é a altura.
 */
import type { EstiloDoImperio, MonumentoDoMapa, TipoDoMonumento } from '../../../types/mapa/imperio'
import { curto, entre, mistura, sorte } from '../contas'
import { castelo } from '../formatos/castelo'
import { TINTAS_DO_IMPERIO, corDaBandeira, type EscolhasCompletas, type NomeDaTinta, type TintasDoEstilo } from './estilos'
import { MONUMENTOS } from './monumentos'
import { feitioDoCorpo } from './obrasDePe'
import { obrasClassicas } from './obrasClassicas'
import { obrasDoDeserto } from './obrasDoDeserto'
import { obrasOrientais } from './obrasOrientais'
import type { Bolha, Canteiro, Cor, CorpoDoMonumento, NomeDaPecaDaObra, ObrasDoEstilo, PartesDoMonumento, PecaDoMonumento, PisoDoMonumento, TipoDePiso, TomPedido } from './tiposDasObras'

const OBRAS: Readonly<Record<EstiloDoImperio, ObrasDoEstilo>> = { classico: obrasClassicas, oriental: obrasOrientais, deserto: obrasDoDeserto }
/** O pedaço de piso não passa disto: a jogadora recebe só os que viu, e nenhum conta o tamanho da praça. */
const PEDACO = 10
/** O desenho de cada piso se repete a cada tanto: é só o resto disso que o pedaço leva, e não onde fica o meio da praça. */
const PERIODO: Partial<Record<TipoDePiso, number>> = { lajota: 1.5, marmore: 10, mosaico: 2.4, canteiro: 1.5 }
/** Abaixo desta riqueza as partes que podem cair começam a cair. */
const COMECA_A_RUIR = 0.45
const ARVORE_DO_ESTILO: Readonly<Record<EstiloDoImperio, NomeDaPecaDaObra>> = { classico: 'pinheiro1', oriental: 'pinheiro2', deserto: 'palmeira0' }

export const corDoTexto = (cor: string): Cor => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16))
/** A tinta desbota com o abandono: menos cor, um pouco mais escura. */
export function desbotada(tom: Cor, riqueza: number): Cor {
  const falta = entre((0.8 - riqueza) / 0.8, 0, 1)
  const brilha = entre((riqueza - 0.8) / 0.2, 0, 1)
  const cinza = tom[0] * 0.3 + tom[1] * 0.59 + tom[2] * 0.11
  return tom.map((v) => Math.round(mistura(v, cinza * 0.96, falta * 0.42) * (1 + brilha * 0.05)))
}

/** Um piso fica por cima do outro? A camada sai daí: com ela a lista pode ir em qualquer ordem. */
interface Espaco { readonly x: number; readonly y: number; readonly w: number; readonly d: number }
const seCobrem = (a: Espaco, b: Espaco): boolean => Math.hypot(a.x - b.x, a.y - b.y) < (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2

/** Que cores do estilo cada piso usa. */
export type NomeDaCorDoPiso = 'tom' | 'detalhe' | 'verde' | 'areia' | 'agua' | 'pedra' | 'chao' | 'flor' | 'flor2'
export const CORES_DO_PISO: Readonly<Record<TipoDePiso, readonly NomeDaCorDoPiso[]>> = {
  lajota: ['tom'], marmore: ['tom', 'detalhe'], mosaico: ['tom', 'detalhe'], grama: ['verde'], terra: [], areia: ['areia'], agua: ['agua', 'pedra'], lago: ['agua'],
  parterre: ['verde', 'chao', 'flor', 'flor2'], canteiro: ['verde', 'flor'], madeira: [],
}
const tintasDesbotadas = (t: TintasDoEstilo, riqueza: number): TintasDoEstilo => {
  const de = (nome: NomeDaTinta): Cor => desbotada(t[nome], riqueza)
  return { muro: de('muro'), parede: de('parede'), telhado: de('telhado'), cumeeira: de('cumeeira'), nobre: de('nobre'), chao: de('chao'), coluna: de('coluna'), ouro: de('ouro'), detalhe: de('detalhe'), cais: de('cais') }
}

/** O que o canteiro precisa saber da obra. Sem `tipo` = um enfeite solto da avenida. */
const CHAO_DA_SALA: Readonly<Record<EstiloDoImperio, TipoDePiso>> = { classico: 'marmore', oriental: 'madeira', deserto: 'lajota' }

export type ObraDoCanteiro = Pick<MonumentoDoMapa, 'x' | 'y' | 'giro' | 'w' | 'd'> & { readonly tipo: TipoDoMonumento | null }

const guardadas = new WeakMap<MonumentoDoMapa, { readonly chave: string; readonly partes: PartesDoMonumento }>()
export function partesDoMonumento(m: MonumentoDoMapa, E: EscolhasCompletas): PartesDoMonumento {
  const chave = [E.estilo, E.riqueza, E.bandeiras, E.bandeira, E.mata].join('|')
  const antes = guardadas.get(m)
  if (antes && antes.chave === chave) return antes.partes
  const k = criarCanteiro(m, E)
  if (m.tipo === 'castelo') castelo(k)
  else OBRAS[E.estilo][m.tipo](k)
  const partes = { corpos: k.corpos, pisos: k.pisos, pecas: k.pecas }
  guardadas.set(m, { chave, partes })
  return partes
}

export function criarCanteiro(m: ObraDoCanteiro, E: EscolhasCompletas): Canteiro {
  const tintas = tintasDesbotadas(TINTAS_DO_IMPERIO[E.estilo], E.riqueza)
  const nominal = m.tipo === null ? null : MONUMENTOS[m.tipo]
  const escala = nominal ? m.w / nominal.w : 1
  const [co, si] = [Math.cos(m.giro), Math.sin(m.giro)]
  const corpos: CorpoDoMonumento[] = []
  const pisos: PisoDoMonumento[] = []
  const pecas: PecaDoMonumento[] = []
  const em = (u: number, v: number): [number, number] => [curto(m.x + (u * co - v * si) * escala), curto(m.y + (u * si + v * co) * escala)]
  const giroDe = (g: number): number => Math.round((m.giro + g) * 1000) / 1000
  const salas: { readonly u: number; readonly v: number; readonly w: number; readonly d: number }[] = []
  let vez = 0
  const q = (n: number): number => sorte(Math.round(m.x * 4), Math.round(m.y * 4), 451, n)
  const tomDe = (t: TomPedido): Cor => (typeof t === 'string' ? tintas[t] : desbotada(t, E.riqueza))
  const verde = desbotada([132, 156, 94], entre(E.riqueza + 0.2, 0, 1)).map((v, i) => Math.round(v + (E.estilo === 'deserto' ? [8, 2, -4][i] : 0)))
  const suja = entre((0.5 - E.riqueza) / 0.5, 0, 1)
  const agua = { classico: [102, 158, 164], oriental: [96, 146, 142], deserto: [84, 158, 166] }[E.estilo].map((v, i) => Math.round(mistura(v, [112, 128, 86][i], suja * 0.85)))
  const flor = { classico: [186, 104, 98], oriental: [204, 134, 142], deserto: [196, 112, 92] }[E.estilo]
  const k: Canteiro = {
    tintas, corpos, pisos, pecas, E, q, tipo: m.tipo,
    /** `z` em alturas de parede: 3 é uma casa, 8 um salão. */
    corpo(topo, u, v, w, d, z, resto = {}) {
      vez += 1
      const { giro = 0, f = 0, z0 = 0, tom = 'telhado', fragil = false, ...outros } = resto
      // O palácio envelhece, mas nunca perde parte.
      if (fragil && m.tipo !== 'palacio' && E.riqueza < COMECA_A_RUIR && q(1000 + vez) < (COMECA_A_RUIR - E.riqueza) * 1.7) {
        k.entulho(u, v, w, d)
        return
      }
      const [x, y] = em(u, v)
      const novo: CorpoDoMonumento = { f, x, y, giro: giroDe(giro), w: curto(w * escala), d: curto(d * escala), z0: curto(z0 * escala), z1: curto(z * escala), topo, tom: tomDe(tom), ...outros }
      corpos.push(novo)
      // O chão da sala, que se vê com o telhado aberto. O telhado de cima e o tambor da cúpula pousam no mesmo.
      if (feitioDoCorpo(novo) !== 'predio' || salas.some((s) => Math.abs(s.u - u) + w / 2 <= s.w / 2 + 0.5 && Math.abs(s.v - v) + d / 2 <= s.d / 2 + 0.5)) return
      salas.push({ u, v, w, d })
      k.piso(CHAO_DA_SALA[E.estilo], u, v, w, d, { giro, f })
    },
    /** O que sobra de uma parte que caiu: a base no chão, pedra solta e moita. */
    entulho(u, v, w, d) {
      k.piso('terra', u, v, w, d)
      const quantas = Math.max(1, Math.round((w * d) / 22))
      for (let i = 0; i < quantas; i += 1) {
        const [pu, pv] = [u + (q(2000 + vez * 9 + i) - 0.5) * w * 0.8, v + (q(3000 + vez * 9 + i) - 0.5) * d * 0.8]
        k.peca(i % 3 === 2 ? 'moita0' : i % 2 ? 'muroEmRuina0' : 'muroEmRuina1', pu, pv, (q(4000 + vez + i) - 0.5) * 1.2, 0.8)
      }
    },
    piso(tipo, u, v, w, d, resto = {}) {
      const { giro = 0, f = 0, tom = 'chao', bolhas, inteiro = false } = resto
      const cor: Record<NomeDaCorDoPiso, Cor> = { tom: tomDe(tom), verde, agua, flor, flor2: E.estilo === 'deserto' ? [212, 176, 104] : [206, 184, 120], chao: tintas.chao, detalhe: tintas.detalhe, pedra: tintas.cais, areia: [214, 190, 146] }
      const cores: Partial<Record<NomeDaCorDoPiso, Cor>> = Object.fromEntries(CORES_DO_PISO[tipo].map((c) => [c, cor[c]]))
      const periodo = PERIODO[tipo]
      const [nw, nd] = inteiro || f ? [1, 1] : [Math.ceil(w / PEDACO), Math.ceil(d / PEDACO)]
      const [cg, sg] = [Math.cos(giro), Math.sin(giro)]
      const deBaixo = pisos.length
      const naTrama = (n: number, volta: number): number => curto((((n * escala) % volta) + volta) % volta)
      for (let i = 0; i < nw; i += 1) {
        for (let j = 0; j < nd; j += 1) {
          const [pu, pv] = [((i + 0.5) / nw - 0.5) * w, ((j + 0.5) / nd - 0.5) * d]
          const [x, y] = em(u + pu * cg - pv * sg, v + pu * sg + pv * cg)
          const lados = (j === 0 ? 1 : 0) + (i === nw - 1 ? 2 : 0) + (j === nd - 1 ? 4 : 0) + (i === 0 ? 8 : 0)
          const daqui = bolhas?.filter(([bu, bv, ru, rv]) => Math.abs(bu - pu) < ru + w / nw / 2 + 1 && Math.abs(bv - pv) < rv + d / nd / 2 + 1).map(([bu, bv, ru, rv]): Bolha => [curto((bu - pu) * escala), curto((bv - pv) * escala), curto(ru * escala), curto(rv * escala)])
          if (daqui?.length === 0) continue
          const pedaco = { f, x, y, giro: giroDe(giro), w: curto((w / nw) * escala), d: curto((d / nd) * escala), piso: tipo, ...(periodo === undefined ? {} : { trama: [naTrama(pu, periodo), naTrama(pv, periodo)] as const /* o par, e não uma lista */ }), lados, ...cores, ...(daqui === undefined ? {} : { bolhas: daqui }) }
          pisos.push({ ...pedaco, camada: 1 + pisos.slice(0, deBaixo).reduce((n, p) => (p.camada > n && seCobrem(p, pedaco) ? p.camada : n), 0) })
        }
      }
    },
    peca(peca, u, v, giro = 0, tam = 1) {
      const [x, y] = em(u, v)
      pecas.push({ peca, x, y, giro: giroDe(giro), tam: curto(tam * Math.max(0.8, escala)) })
    },
    /** A árvore não gira com a obra: a luz dela é a do mapa. */
    arvore(u, v, raio = 1.2, qual = null) {
      vez += 1
      if (q(5000 + vez) > 0.35 + E.mata * 1.3) return
      const nome: NomeDaPecaDaObra = qual ?? ARVORE_DO_ESTILO[E.estilo]
      const [x, y] = em(u, v)
      pecas.push({ peca: nome, x, y, giro: 0, tam: curto((raio * escala) / (nome.startsWith('copa') ? 1.6 : 1.5)) })
    },
    fila(quantas, de, ate, f) {
      for (let i = 0; i < quantas; i += 1) f(quantas === 1 ? (de + ate) / 2 : mistura(de, ate, i / (quantas - 1)), i)
    },
    dosLados: (f) => [1, -1].forEach(f),
    estandarte(u, v, z = 9) {
      vez += 1
      if (q(6000 + vez) < E.bandeiras * 1.6) k.corpo('bandeira', u, v, 2.6, 1.3, z, { giro: 0.35 - m.giro, tom: corDoTexto(corDaBandeira(E.bandeira)), z0: z - 1.5, sombra: 1.8 })
    },
    /** Fila de colunas soltas. */
    colunas(u0, v0, u1, v1, z = 6, cada = 2.4, raio = 0.5) {
      const l = Math.hypot(u1 - u0, v1 - v0)
      const n = Math.max(1, Math.round(l / cada))
      for (let i = 0; i <= n; i += 1) k.corpo('coluna', mistura(u0, u1, i / n), mistura(v0, v1, i / n), raio * 2, raio * 2, z, { f: 1, tom: 'coluna', fragil: true })
    },
  }
  return k
}
