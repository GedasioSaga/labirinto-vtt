/**
 * OS GESTOS NUMA ILHA SÓ (P58): arrastar e girar levam tudo o que há nela como está; mudar o tamanho, a forma ou o que há nela refaz só
 * ela, no mesmo lugar e com as mesmas ligações; apagar tira o que a cidade pôs ali. As outras ilhas nunca se mexem. Porte de
 * `docs/design/cidades/fonte/ilhas/gestosDasIlhas.js`. Pura.
 */
import type { CasaLeve, EscolhasDaCidade } from '../../../../types/mapa/cidade'
import type { ConteudoDaIlha, FormaDaIlha, TerraDoMar } from '../../../../types/mapa/cidadeDoMar'
import type { MoinhoDaCidade } from '../../../../types/mapa/estiloDaCidade'
import { indiceDosAneis } from '../../../../lib/agua/aneis'
import { caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaDaLinha, entre, enxugar, milesimo, sorte, type Caixa, type Ponto } from '../../contas'
import { casasNoCaminho } from '../../gestosDaRua'
import { abrirMoinho, fecharMoinho } from '../../moinho'
import { escolhasDosMoinhosDaqui, moinhoNoMeio, porMais } from '../../gestosDosMoinhos'
import { BAIRRO, MARCAS, MARCA_ABERTA, N, X, Y, naPonte } from '../../modelos'
import { comecarAObra } from '../../pronta/obra'
import { pedrasDoPenhasco } from '../../pronta/marDaObra'
import type { MarcoDaPlanta } from '../../pronta/plano'
import { semMudar, type ResultadoDoGesto } from '../../resultado'
import { MATERIAL_DA_RUA, pecaDaRua, ruaDoMestre } from '../../ruas'
import type { CenaDaCidade, MarDaCena, RuaDaCena } from '../../terreno'
import { campoDosAneis, fechado, pares } from '../aneisDoMar'
import { FALESIA, PRAIA, aguaEm, molhaACasa, type FormaDoMar } from '../campo'
import { campoDaCena } from '../campoDaCena'
import { comecarODesenho } from '../desenho'
import { RAIO_DA_ILHA, enfeitesDoMar } from '../escolhas'
import { comAsObras } from '../travessias'
import { VOLTA, ilhaDaForma, type Ilha } from './formas'
import { levarPonto, type IlhaMexida, type PassoDaIlha } from './mexida'
import { cidadeNaIlha, cidadeNoAnel, marcoNaIlha, vilaNaIlha } from './povoar'
import { anotacaoDaIlha, beiraDaTerra, ilhaNoPonto, medidaDaIlha, pontoNaTerra, terrasDoMar, type Terra, type TerrasDoMar } from './terras'
import { aneisNovos, comOsAneis, trocarTerra, type AneisTrocados } from './trocarTerra'

const NAO_CABE = 'Ali ela não cabe: precisa de 4 quadrados de mar até a outra ilha e até a beira do mapa.'
const NAO_CABE_ASSIM = 'Assim ela não cabe: encosta em outra ilha ou na beira do mapa. Arraste a ilha para longe ou escolha um tamanho menor.'
const NAO_GIRA = 'Nesta ilha há paredes, salas ou desenhos seus, e eles não giram. Dá para levá-la de lugar.'
const HA_CASA_ABERTA = 'Há uma casa aberta nesta ilha. Feche o telhado dela antes: a sala e o que há nela sairiam junto.'
const SAIU_DAQUI = 'Esta ilha não está mais aqui.'
/** A partir deste raio a margem redonda precisa de mais pontos. */
const [ILHA_GRANDE, PONTOS_DA_GRANDE, PONTOS_DA_PEQUENA] = [40, 30, 20]
/** Entre a rua e a parede da casa, em casas. */
const FOLGA_DA_LIGACAO = 0.15
/** Com menos casas que isto, quem pediu uma vila quer saber por que ela não veio. */
const POUCAS_CASAS = 3
/** Quem troca o que há na ilha por um destes não quer mais os moinhos dela. */
const SO_ISTO: readonly ConteudoDaIlha[] = ['farol', 'ruina', 'mata', 'nada']

export interface MoverIlha {
  readonly tipo: 'moverIlha'
  /** Um ponto de terra dela, em casas da grade da cidade. */
  readonly em: Ponto
  readonly dx?: number
  readonly dy?: number
  readonly giro?: number
  /** O giro em que ela termina, contado de como nasceu: a régua do cartão pede assim. */
  readonly giroAte?: number
}

export interface RefazerIlha {
  readonly tipo: 'refazerIlha'
  readonly em: Ponto
  readonly muda: { readonly r?: number; readonly forma?: FormaDaIlha; readonly tem?: ConteudoDaIlha }
}

export interface ApagarIlha {
  readonly tipo: 'apagarIlha'
  readonly em: Ponto
}

/** O que só o mapa sabe, na hora da conta. */
export interface OQueOMapaDiz {
  readonly semente: number
  readonly escolhas: EscolhasDaCidade
  /** Os faróis e as ruínas que a cidade pôs. */
  readonly marcos: readonly MarcoDaPlanta[]
}

export type PedidoNaIlha = MoverIlha | RefazerIlha | ApagarIlha
export type GestoNaIlha = (MoverIlha & { readonly naoGira?: true }) | (RefazerIlha & OQueOMapaDiz) | (ApagarIlha & Pick<OQueOMapaDiz, 'marcos'>)

interface DaVez {
  readonly mar: MarDaCena
  readonly terras: TerrasDoMar
  readonly ilha: Terra
  readonly medida: TerraDoMar
}

function acharAIlha({ mar }: CenaDaCidade, em: Ponto): DaVez | null {
  if (mar === undefined) return null
  const terras = terrasDoMar(mar)
  const ilha = ilhaNoPonto(terras, em)
  return ilha === null ? null : { mar, terras, ilha, medida: medidaDaIlha(terras, ilha, mar.enfeites?.terras) }
}

interface Pertences {
  /** A rua inteira é da ilha. */
  readonly inteiras: ReadonlySet<string>
  /** A rua passa por ela e vai a outra terra. */
  readonly ligam: readonly RuaDaCena[]
  readonly bairros: ReadonlySet<number>
  readonly muralhas: ReadonlySet<number>
  readonly moinhos: ReadonlySet<number>
  /** Sem as que ficam em cima de ponte: elas são da ponte. */
  readonly casas: ReadonlySet<CasaLeve>
}

/** O que é desta ilha e o que só passa por ela. */
function pertences(cena: CenaDaCidade, { terras, ilha }: Pick<DaVez, 'terras' | 'ilha'>): Pertences {
  const daqui = ([x, y]: Ponto, alcance: number): boolean => terras.donoDe(x, y, alcance) === ilha
  const maioria = (p: readonly Ponto[], alcance: number): boolean => p.filter((v) => daqui(v, alcance)).length > p.length / 2
  const inteiras = new Set<string>()
  const ligam: RuaDaCena[] = []
  for (const r of cena.ruas) {
    const donos = new Set(r.linha.map(([x, y]) => terras.donoDe(x, y, 3)))
    donos.delete(null)
    if (donos.size > (donos.has(ilha) ? 1 : 0)) {
      if (donos.has(ilha)) ligam.push(r)
    } else if (donos.has(ilha) || daqui(r.linha[0], 9)) inteiras.add(r.id)
  }
  return {
    inteiras, ligam,
    bairros: new Set(cena.bairros.filter((b) => maioria(b.contorno, 5)).map((b) => b.id)),
    muralhas: new Set((cena.muralhas ?? []).filter((m) => maioria(m.p, 3)).map((m) => m.id)),
    moinhos: new Set((cena.moinhos?.lugares ?? []).filter(([, x, y]) => daqui([x, y], 3)).map(([id]) => id)),
    casas: new Set(cena.casas.filter((c) => !naPonte(c) && daqui([c[X], c[Y]], 1))),
  }
}

/** Só o que é da cidade: o Caminho que o mestre desenhou na ilha fica onde está quando ela se refaz ou sai. */
function semOsDoMestre(cena: CenaDaCidade, dela: Pertences): Pertences {
  const doMestre = new Set(cena.ruas.filter((r) => r.doMestre === true).map((r) => r.id))
  return { ...dela, inteiras: new Set([...dela.inteiras].filter((id) => !doMestre.has(id))), ligam: dela.ligam.filter((r) => !doMestre.has(r.id)) }
}

/** O Caminho do mestre que ficou por cima da água quando a terra saiu debaixo dele. */
export function caminhosNaAgua(antes: CenaDaCidade, agora: CenaDaCidade): string[] {
  const jaEstavam = new Set(antes.ruas.filter((r) => r.obra !== undefined).map((r) => r.id))
  const n = agora.ruas.filter((r) => r.doMestre === true && r.obra !== undefined && !jaEstavam.has(r.id)).length
  return n === 0 ? [] : [n === 1 ? 'Um caminho seu ficou por cima da água. Apague-o se não quiser mais.' : `${n} caminhos seus ficaram por cima da água. Apague-os se não quiser mais.`]
}

/** A rua com outro traçado, com a curva que o Caminho vai ter. */
function comOTracado(rua: RuaDaCena, pontos: readonly Ponto[], grade: number): RuaDaCena {
  const peca = pecaDaRua(rua.id, pontos, rua.largura, MATERIAL_DA_RUA, grade)
  const nova = peca === null ? null : ruaDoMestre(peca, grade)
  return nova === null ? rua : { ...rua, linha: nova.linha }
}

/**
 * A rua que liga: em terra ela fica com o desenho de antes, ponto a ponto, e só o trecho do mar se estica. Guardando só os pontos do
 * mestre, a curva mudava dentro da vila e levava as casas da frente dela.
 */
function esticar({ linha }: RuaDaCena, { terras, ilha }: DaVez, leva: (p: Ponto) => Ponto): Ponto[] {
  const donos = linha.map(([x, y]) => terras.donoDe(x, y))
  const pontos = linha.flatMap((v, k): Ponto[] => {
    const naPonta = k === 0 || k === linha.length - 1
    if (donos[k] === null && !naPonta) return []
    const naMargem = donos[k - 1] !== donos[k] || donos[k + 1] !== donos[k]
    if (!naPonta && !naMargem && k % 3 !== 0) return []
    const [x, y] = (donos[k] ?? terras.donoDe(v[0], v[1], 3)) === ilha ? leva(v) : v
    return [[curto(x), curto(y)]]
  })
  return pontos.filter((v, k) => k === 0 || comprimento(v[0] - pontos[k - 1][0], v[1] - pontos[k - 1][1]) > 0.6)
}

/** Tira as casas do caminho novo das ruas que ligam. A que o mestre abriu ou mudou fica. */
function abrirLigacoes(cena: CenaDaCidade, ids: ReadonlySet<string>): { readonly cena: CenaDaCidade; readonly sairam: number } {
  const saem = new Set(cena.ruas.filter((r) => ids.has(r.id)).flatMap((r) => casasNoCaminho(() => cena.casas, { linha: r.linha, largura: r.largura, folga: FOLGA_DA_LIGACAO })).filter((c) => c[MARCAS] === 0))
  return saem.size === 0 ? { cena, sairam: 0 } : { cena: { ...cena, casas: cena.casas.filter((c) => !saem.has(c)) }, sairam: saem.size }
}

const semOuCom = <T extends object>(cena: T, campo: keyof T, lista: readonly unknown[] | undefined): T => {
  const { [campo]: _antes, ...resto } = cena
  return (lista === undefined || lista.length === 0 ? resto : { ...resto, [campo]: lista }) as T // as: só o campo opcional `campo` sai ou se troca por uma lista do mesmo tipo
}

/** As anotações do cartão, com a desta ilha trocada. */
const anotar = (antes: readonly TerraDoMar[] = [], sai: TerraDoMar | undefined, entra?: TerraDoMar): TerraDoMar[] => [...antes.filter((t) => t !== sai), ...(entra === undefined ? [] : [entra])]

export const comAsTerras = (mar: MarDaCena, terras: readonly TerraDoMar[]): MarDaCena => {
  const { terras: _antes, ...enfeites } = mar.enfeites ?? enfeitesDoMar({})
  return { ...mar, enfeites: { ...enfeites, terras } }
}

const dizerCasas = (n: number): string => (n === 1 ? '1 casa' : `${n} casas`)

/** Leva a ilha inteira: a terra, as ruas, o cais, as casas. Ponte e barco que chegam nela se esticam atrás. */
function moverIlha(cena: CenaDaCidade, { em, dx = 0, dy = 0, giro: pedido = 0, giroAte, naoGira }: MoverIlha & { readonly naoGira?: true }): ResultadoDoGesto {
  const daVez = acharAIlha(cena, em)
  if (daVez === null) return semMudar(cena, SAIU_DAQUI)
  const { mar, terras, ilha, medida } = daVez
  const giro = giroAte === undefined ? pedido : giroAte - medida.giro
  if (Math.abs(giro) > 0.001 && naoGira === true) return semMudar(cena, NAO_GIRA)
  const passo: PassoDaIlha = { x: medida.x, y: medida.y, dx: curto(dx), dy: curto(dy), giro: Math.abs(giro) > 0.001 ? giro : 0 }
  if (passo.dx === 0 && passo.dy === 0 && passo.giro === 0) return semMudar(cena)
  const crua = levarPonto(passo)
  const leva = (p: Ponto): Ponto => {
    const [x, y] = crua(p)
    return [curto(x), curto(y)]
  }
  if (!terras.cabeAli(ilha, beiraDaTerra(ilha).map(leva))) return semMudar(cena, NAO_CABE)

  const dela = pertences(cena, daVez)
  const [meusAneis, minhaAreia] = [new Set([ilha.qual, ...ilha.lagoas]), new Set(ilha.areias)]
  const levarAnel = (xy: readonly number[]): number[] => pares(xy).flatMap(leva)
  const aneis: AneisTrocados = { ilhas: mar.ilhas.map((xy, k) => (meusAneis.has(k) ? levarAnel(xy) : k)), bancos: mar.bancos.map((xy, k) => (minhaAreia.has(k) ? levarAnel(xy) : k)) }
  const guardada = anotacaoDaIlha(terras, ilha, mar.enfeites?.terras)
  const [nx, ny] = leva([medida.x, medida.y])
  // A ilha que só andou e nunca passou pelo cartão segue sem anotação: ela se mede de novo.
  const anotadas = guardada === undefined && passo.giro === 0 ? mar.enfeites?.terras ?? [] : anotar(mar.enfeites?.terras, guardada, { ...medida, x: nx, y: ny, giro: milesimo(medida.giro + passo.giro) })
  const ligam = dela.ligam.map((r): readonly [string, readonly Ponto[]] => [r.id, esticar(r, daVez, leva)])
  const porId = new Map(ligam)
  const giroNovo = (g: number): number => (passo.giro === 0 ? g : milesimo(Math.atan2(Math.sin(g + passo.giro), Math.cos(g + passo.giro))))

  let nova: CenaDaCidade = {
    ...cena,
    mar: comAsTerras(comOsAneis(mar, aneis), anotadas),
    ruas: cena.ruas.map((r) => {
      const pontos = porId.get(r.id)
      return pontos !== undefined ? comOTracado(r, pontos, cena.grade) : dela.inteiras.has(r.id) ? { ...r, linha: r.linha.map(crua) } : r
    }),
    bairros: cena.bairros.map((b) => (dela.bairros.has(b.id) ? { ...b, contorno: b.contorno.map(leva), vazios: b.vazios.map(([x, y, g, w, d]) => [...leva([x, y]), giroNovo(g), w, d] as const), ...(b.praca === undefined ? {} : { praca: { ...b.praca, x: leva([b.praca.x, b.praca.y])[0], y: leva([b.praca.x, b.praca.y])[1] } }) } : b)), // as const: o lote como tupla
    casas: cena.casas.map((c): CasaLeve => {
      if (!dela.casas.has(c)) return c
      const [x, y] = leva([c[X], c[Y]])
      return [c[0], x, y, giroNovo(c[3]), c[4], c[5], c[6], c[7], c[8]]
    }),
  }
  if (cena.muralhas !== undefined) nova = { ...nova, muralhas: cena.muralhas.map((m) => (dela.muralhas.has(m.id) ? { ...m, p: m.p.map(leva), portoes: m.portoes.map(([id, x, y, s, vao]) => [id, ...leva([x, y]), s, vao] as const) } : m)) } // as const: o portão como tupla
  const levarMoinho = (m: MoinhoDaCidade): MoinhoDaCidade => {
    const antes = abrirMoinho(m)
    const [x, y] = leva([antes.x, antes.y])
    // O que ele nunca virou continua olhando para baixo: só o lado que o mestre escolheu gira com a ilha.
    return fecharMoinho({ ...antes, x, y, rumo: m.length === 6 ? giroNovo(antes.rumo) : 0 })
  }
  if (cena.moinhos !== undefined) nova = { ...nova, moinhos: { ...cena.moinhos, lugares: cena.moinhos.lugares.map((m) => (dela.moinhos.has(m[0]) ? levarMoinho(m) : m)) } }
  const comPontes = comAsObras(nova, cena)
  const { cena: fim, sairam } = abrirLigacoes(comPontes.cena, new Set(porId.keys()))
  const mexida: IlhaMexida = { ...aneis, terras: anotadas, eram: [ilha.p, ...ilha.lagoas.map((k) => pares(mar.ilhas[k]))], pedras: [], anda: passo, ruas: [...dela.inteiras], ligam, saem: [], marcos: [], em: leva(em), nota: `${passo.giro === 0 ? 'A ilha mudou de lugar' : 'A ilha girou'} com tudo o que há nela.${sairam === 0 ? '' : ` ${dizerCasas(sairam)} ${sairam === 1 ? 'abriu' : 'abriram'} espaço.`}` }
  return { ...semMudar(fim), obras: comPontes.obras, sairam, ilha: mexida }
}

/** A ilha que já existe, com a boca das que o plano desenha: serve para povoá-la de novo do jeito que ela é. */
function ilhaDoContorno(p: readonly Ponto[], { x, y, k }: Pick<TerraDoMar, 'x' | 'y' | 'k'>): Ilha {
  const volta = fechado(p)
  const largo = (a: number): number => {
    const [c, s] = [Math.cos(a), Math.sin(a)]
    let longe = 4
    for (let i = 1; i < volta.length; i += 1) {
      const [o, b] = [volta[i - 1], volta[i]]
      const [ux, uy] = [b[0] - o[0], b[1] - o[1]]
      const det = c * uy - s * ux
      if (Math.abs(det) < 1e-9) continue
      const [wx, wy] = [o[0] - x, o[1] - y]
      const t = (wx * uy - wy * ux) / det
      const v = (wx * s - wy * c) / det
      if (t > longe && v >= 0 && v <= 1) longe = t
    }
    return longe
  }
  const beira = (a: number, f = 1, folga = 0): Ponto => {
    const d = largo(a) * f + folga
    return [x + Math.cos(a) * d, y + Math.sin(a) * d]
  }
  const r = Array.from({ length: 24 }, (_, i) => largo((i / 24) * VOLTA)).reduce((s, v) => s + v, 0) / 24
  return { k, x, y, r, forma: 'natural', giro: 0, tamanho: r, beira, largo, contorno: (_n, f, folga) => Array.from({ length: 26 }, (_, i) => beira((i / 26) * VOLTA, f, folga)), porta: (a) => a, meio: () => [x, y], aguas: [], espinha: null, miolo: [x, y], anel: null }
}

/** Os pontos da rua que estavam na ilha passam a entrar pela beira nova até o meio dela (ou até a praça). */
function religar(p: readonly Ponto[], naIlha: readonly boolean[], ilha: Ilha, murada: boolean): { readonly p: Ponto[]; readonly rumos: number[] } {
  const novos: Ponto[] = []
  const rumos: number[] = []
  const entrar = (de: Ponto): Ponto[] => {
    const rumo = ilha.porta(Math.atan2(de[1] - ilha.y, de[0] - ilha.x))
    rumos.push(rumo)
    const perto = Math.min(9, ilha.r * 0.2)
    return [ilha.beira(rumo, 0.92), murada && ilha.anel === null ? [ilha.x + Math.cos(rumo) * perto, ilha.y + Math.sin(rumo) * perto] : ilha.meio(rumo)]
  }
  for (let k = 0; k < p.length; k += 1) {
    if (!naIlha[k]) {
      novos.push(p[k])
      continue
    }
    let fim = k
    while (fim + 1 < p.length && naIlha[fim + 1]) fim += 1
    if (k > 0) novos.push(...entrar(p[k - 1]))
    if (fim < p.length - 1) {
      const sai = entrar(p[fim + 1]).reverse()
      novos.push(...(k > 0 ? sai.slice(1) : sai))
    }
    k = fim
  }
  return { p: novos.map(([x, y]): Ponto => [curto(x), curto(y)]), rumos }
}

/** A cena sem o que a cidade pôs na ilha. A casa mudada à mão fica, à espera de um bairro. */
function semOsPertences(cena: CenaDaCidade, dela: Pertences): { readonly cena: CenaDaCidade; readonly marcadas: readonly CasaLeve[] } {
  const saem = cena.casas.filter((c) => dela.casas.has(c) || dela.bairros.has(c[BAIRRO]))
  const fora = new Set(saem)
  const limpa = semOuCom(semOuCom({
    ...cena,
    ruas: cena.ruas.filter((r) => !dela.inteiras.has(r.id)),
    bairros: cena.bairros.filter((b) => !dela.bairros.has(b.id)),
    casas: cena.casas.filter((c) => !fora.has(c)),
  }, 'muralhas', cena.muralhas?.filter((m) => !dela.muralhas.has(m.id))), 'moinhos', undefined)
  const ficam = cena.moinhos?.lugares.filter(([id]) => !dela.moinhos.has(id)) ?? []
  return { cena: cena.moinhos === undefined || ficam.length === 0 ? limpa : { ...limpa, moinhos: { ...cena.moinhos, lugares: ficam } }, marcadas: saem.filter((c) => c[MARCAS] !== 0 && !naPonte(c)) }
}

/** As margens de antes desta ilha, para as pedras do penhasco dela. */
const margensDe = ({ mar, ilha }: DaVez): (readonly Ponto[])[] => [ilha.p, ...ilha.lagoas.map((k) => pares(mar.ilhas[k]))]

/** O anel e as lagoas de agora em outro tamanho, com a areia onde ela estava. */
function noOutroTamanho({ mar, ilha, medida: { x, y } }: DaVez, cresce: number): { readonly formas: FormaDoMar[]; readonly beira: (px: number, py: number) => number } {
  const escalar = ([u, v]: Ponto): Ponto => [x + (u - x) * cresce, y + (v - y) * cresce]
  const [areia, margens] = [indiceDosAneis(ilha.areias.map((k) => mar.bancos[k]), 1), margensDe({ mar, ilha } as DaVez)] // as: `margensDe` só lê o mar e a ilha
  const naMargem = (u: number, v: number): Ponto => {
    let melhor: { readonly p: Ponto; readonly d: number } | null = null
    for (const m of margens) for (const p of m) {
      const d = comprimento(p[0] - u, p[1] - v)
      if (melhor === null || d < melhor.d) melhor = { p, d }
    }
    return melhor?.p ?? [u, v]
  }
  return {
    formas: [ilha.qual, ...ilha.lagoas].map((k, i): FormaDoMar => ({ faz: i === 0 ? 'terra' : 'agua', reta: true, pronta: true, beira: 'praia', p: fechado(pares(mar.ilhas[k]).map(escalar)) })),
    beira: (px, py) => {
      const [u, v] = naMargem(x + (px - x) / cresce, y + (py - y) / cresce)
      return areia.dentro(u, v) ? PRAIA : FALESIA
    },
  }
}

/** A maior parte da margem dela é de areia? É a beira que a forma nova ganha. */
function beiraDela({ mar, ilha }: DaVez): FormaDoMar['beira'] {
  const areia = indiceDosAneis(ilha.areias.map((k) => mar.bancos[k]), 1)
  return ilha.p.filter(([x, y]) => areia.dentro(x, y)).length * 2 >= ilha.p.length ? 'praia' : 'falesia'
}

/** Tamanho, forma ou o que há nela. O centro, a beira e as ligações ficam. */
function refazerIlha(cena: CenaDaCidade, { em, muda, semente: daCidade, escolhas, marcos }: RefazerIlha & OQueOMapaDiz): ResultadoDoGesto {
  const daVez = acharAIlha(cena, em)
  if (daVez === null) return semMudar(cena, SAIU_DAQUI)
  const { mar, terras, ilha: terra, medida } = daVez
  const dela = semOsDoMestre(cena, pertences(cena, daVez))
  if ([...dela.casas].some((c) => (c[MARCAS] & MARCA_ABERTA) !== 0)) return semMudar(cena, HA_CASA_ABERTA)
  const marcosDela = marcos.filter((m) => terras.donoDe(m.x, m.y, 3) === terra)
  const tem = muda.tem ?? medida.tem ?? oQueHa(dela.casas.size, dela.muralhas.size, marcosDela)
  const quer: TerraDoMar = { ...medida, r: curto(entre(muda.r ?? medida.r, ...RAIO_DA_ILHA)), forma: muda.forma ?? medida.forma, tem }
  const { x, y } = quer
  const cresce = quer.r / medida.r
  const mudaATerra = muda.forma !== undefined || muda.r !== undefined
  const natural = muda.forma === undefined && medida.forma === 'natural'
  const escalada = natural ? noOutroTamanho(daVez, cresce) : null
  const contornoNovo = escalada === null ? null : pares(mar.ilhas[terra.qual]).map(([u, v]): Ponto => [x + (u - x) * cresce, y + (v - y) * cresce])
  const ilha = contornoNovo !== null ? ilhaDoContorno(contornoNovo, quer) : ilhaDaForma({ forma: quer.forma, semente: daCidade, k: quer.k, x, y, rx: quer.r, ry: quer.r, giro: quer.giro, tamanho: quer.r })
  let aneis: AneisTrocados = { ilhas: mar.ilhas.map((_, k) => k), bancos: mar.bancos.map((_, k) => k) }
  if (mudaATerra) {
    if (!terras.cabeAli(terra, contornoNovo ?? ilha.contorno(26, 1))) return semMudar(cena, NAO_CABE_ASSIM)
    const beira = beiraDela(daVez)
    const formas: readonly FormaDoMar[] = escalada?.formas ?? [{ faz: 'terra', p: ilha.contorno(quer.r > ILHA_GRANDE ? PONTOS_DA_GRANDE : PONTOS_DA_PEQUENA, 1), beira }, ...ilha.aguas.map((f): FormaDoMar => ({ ...f, beira }))]
    aneis = trocarTerra(mar, new Set([terra]), formas, escalada?.beira)
  }
  const anotadas = anotar(mar.enfeites?.terras, anotacaoDaIlha(terras, terra, mar.enfeites?.terras), quer)
  const novoMar = comAsTerras(comOsAneis(mar, aneis), anotadas)
  const { cena: limpa, marcadas } = semOsPertences(cena, dela)
  const murada = tem === 'murada'
  const chega: number[] = []
  const ligam = dela.ligam.map((r): readonly [string, readonly Ponto[]] => {
    const pontos = enxugar(r.linha, 0.15)
    const { p, rumos } = religar(pontos, pontos.map(([u, v]) => terras.donoDe(u, v, 3) === terra), ilha, murada)
    chega.push(...rumos)
    return [r.id, p]
  })
  const porId = new Map(ligam)
  const comPontes = comAsObras({ ...limpa, mar: novoMar, ruas: limpa.ruas.map((r) => {
    const pontos = porId.get(r.id)
    return pontos === undefined ? r : comOTracado(r, pontos, cena.grade)
  }) }, cena)
  const aberta = abrirLigacoes(comPontes.cena, new Set(porId.keys())).cena

  const semente = daCidade + quer.k * 97
  const q = (k: number): number => sorte(semente, 36, k) - 0.5
  const desenho = comecarODesenho('agua', mar.largura, mar.altura, 0, (cais) => campoDosAneis(novoMar, mar.largura, mar.altura, cais))
  const doMeio = { ilha, semente, q, escolhas: { ...escolhas, muralhas: 1 as const }, ligar: () => undefined } // as const: uma das três quantidades de muralha
  if (murada && ilha.anel !== null) cidadeNoAnel(desenho, ilha.anel, doMeio)
  else if (murada) {
    const outras = terras.todas.filter((t) => t !== terra && t.ehIlha).map((t) => medidaDaIlha(terras, t, mar.enfeites?.terras))
    cidadeNaIlha(desenho, { ...doMeio, outras, daLiga: chega, deCostas: sorte(semente, 37) * VOLTA, mexido: true })
  } else if (tem === 'vila') vilaNaIlha(desenho, { ilha, k: quer.k % 5, chega, semente, q, escolhas, mexido: true, cheia: false })
  else if (tem === 'farol' || tem === 'ruina') marcoNaIlha(desenho, ilha, chega, tem)
  const { mar: doDesenho, ...planta } = desenho.planta()
  const obra = comecarAObra(aberta, planta, [0, 0], novoMar.enfeites, aberta.estilo === undefined ? {} : { estilo: aberta.estilo })
  while (obra.passo());
  const erguida = obra.feita()
  let fim = devolverMarcadas(erguida.cena, marcadas)

  const avisos: string[] = []
  const nasceram = fim.casas.length - aberta.casas.length - marcadas.filter((m) => fim.casas.some((c) => c[N] === m[N])).length
  if (nasceram < POUCAS_CASAS && (murada || tem === 'vila')) avisos.push('Pequena demais para casas: aumente o tamanho dela.')
  const zona: Caixa = caixaDosPontos(ilha.contorno(26, 1), 4)
  const moinhos = porOsMoinhos(fim, { tinha: dela.moinhos.size, tem, trocou: muda.tem !== undefined, pedido: escolhasDosMoinhosDaqui(cena), zona, miolo: ilha.miolo })
  fim = moinhos.cena
  avisos.push(...moinhos.avisos)
  const novas = terrasDoMar(novoMar)
  const ficam = muda.tem !== undefined ? [] : marcosDela.filter((m) => m.tipo !== tem).flatMap((m): MarcoDaPlanta[] => {
    const [u, v] = [curto(x + (m.x - x) * (mudaATerra ? cresce : 1)), curto(y + (m.y - y) * (mudaATerra ? cresce : 1))]
    if (novas.donoDe(u, v) !== null) return [{ ...m, x: u, y: v }]
    avisos.push(m.tipo === 'farol' ? 'O farol saiu: o lugar dele virou água.' : 'A ruína saiu: o lugar dela virou água.')
    return []
  })
  const todos = [...(doDesenho?.marcos ?? []), ...ficam]
  fim = semCasasNosMarcos(fim, todos)
  const campo = campoDaCena(fim)
  const daNova = novas.donoDe(...ilha.miolo, 9)
  const nascidas = Math.max(0, nasceram)
  const mexida: IlhaMexida = {
    ...aneis, terras: anotadas, eram: mudaATerra ? margensDe(daVez) : [], pedras: campo === null || !mudaATerra ? [] : pedrasDoPenhasco(campo, aneisNovos(aneis.ilhas), cena.grade, [0, 0], new Set(cena.ruas.map((r) => r.id))),
    ruas: [], ligam, saem: marcosDela, marcos: todos, ...(daNova === null ? {} : { em: pontoNaTerra(novas, daNova) }),
    nota: nascidas > 0 ? `A ilha foi refeita com ${dizerCasas(nascidas)}. As outras não mudaram.` : 'A ilha foi refeita. As outras não mudaram.',
  }
  const mudouAObra = new Map([...comPontes.obras, ...comAsObras(fim, cena).obras.filter(([id]) => cena.ruas.some((r) => r.id === id))])
  const inteira = comAsObras(fim).cena
  return { ...semMudar(inteira, ...avisos, ...caminhosNaAgua(cena, inteira)), obras: [...mudouAObra], ruasTrocadas: erguida.trocadas, ruasNovas: erguida.novas, ruasQueSaem: [...dela.inteiras], nasceram: nascidas, sairam: dela.casas.size, ilha: mexida }
}

/** O que se vê na ilha que o cartão nunca mexeu. */
export function oQueHa(casas: number, muralhas: number, marcos: readonly MarcoDaPlanta[]): ConteudoDaIlha {
  if (casas > 0) return muralhas > 0 ? 'murada' : 'vila'
  return marcos.some((m) => m.tipo === 'farol') ? 'farol' : marcos.some((m) => m.tipo === 'ruina') ? 'ruina' : 'nada'
}

/** A casa mudada à mão volta ao lugar dela, no bairro que nasceu ali, se o chão segue seco. A que nasceu embaixo dela dá o lugar. */
function devolverMarcadas(cena: CenaDaCidade, marcadas: readonly CasaLeve[]): CenaDaCidade {
  const campo = campoDaCena(cena)
  if (marcadas.length === 0 || campo === null) return cena
  const doMaisNovo = [...cena.bairros].reverse()
  const voltam = marcadas.flatMap((c): CasaLeve[] => {
    const dono = doMaisNovo.find((b) => dentroDoContorno(b.contorno, c[X], c[Y]))
    return dono === undefined || molhaACasa(campo, c[X], c[Y]) ? [] : [[c[0], c[1], c[2], c[3], c[4], c[5], c[6], dono.id, c[8]]]
  })
  const perto = (c: CasaLeve): boolean => voltam.some((v) => comprimento(v[X] - c[X], v[Y] - c[Y]) < 5)
  return { ...cena, casas: [...cena.casas.filter((c) => c[MARCAS] !== 0 || !perto(c)), ...voltam] }
}

/** Os moinhos que estavam na ilha voltam para o melhor lugar dela; pedido um, ele vai no meio. */
function porOsMoinhos(cena: CenaDaCidade, { tinha, tem, trocou, pedido, zona, miolo }: { readonly tinha: number; readonly tem: ConteudoDaIlha; readonly trocou: boolean; readonly pedido: ReturnType<typeof escolhasDosMoinhosDaqui>; readonly zona: Caixa; readonly miolo: Ponto }): Pick<ResultadoDoGesto, 'cena' | 'avisos'> {
  const semMoinho = trocou && SO_ISTO.includes(tem)
  const doMeio = tem === 'moinho' ? moinhoNoMeio(cena, miolo, pedido, zona) : semMudar(cena)
  const querem = tinha - (tem === 'moinho' ? 1 : 0)
  if (querem <= 0) return doMeio
  const havia = doMeio.cena.moinhos?.lugares.length ?? 0
  const r = semMoinho ? doMeio : porMais(doMeio.cena, pedido, querem, zona)
  const perdidos = querem - ((r.cena.moinhos?.lugares.length ?? 0) - havia)
  if (perdidos <= 0) return { cena: r.cena, avisos: doMeio.avisos }
  const porque = semMoinho ? 'junto com o que havia na ilha' : 'por falta de lugar'
  return { cena: r.cena, avisos: [...doMeio.avisos, perdidos === 1 ? `1 moinho saiu ${porque}.` : `${perdidos} moinhos saíram ${porque}.`] }
}

/** Em volta do farol e da ruína fica aberto. */
const FOLGA_DO_MARCO = 2.8
function semCasasNosMarcos(cena: CenaDaCidade, marcos: readonly MarcoDaPlanta[]): CenaDaCidade {
  const saem = new Set(marcos.flatMap(({ x, y }) => casasNoCaminho(() => cena.casas, { linha: [[x, y], [x + 0.01, y]], largura: 0, folga: FOLGA_DO_MARCO })).filter((c) => c[MARCAS] === 0))
  return saem.size === 0 ? cena : { ...cena, casas: cena.casas.filter((c) => !saem.has(c)) }
}

/** Tira a ilha com o que a cidade pôs nela. A rua que vinha de outra acaba na margem de lá. */
function apagarIlha(cena: CenaDaCidade, { em, marcos }: ApagarIlha & Pick<OQueOMapaDiz, 'marcos'>): ResultadoDoGesto {
  const daVez = acharAIlha(cena, em)
  if (daVez === null) return semMudar(cena, SAIU_DAQUI)
  const { mar, terras, ilha } = daVez
  const dela = semOsDoMestre(cena, pertences(cena, daVez))
  if ([...dela.casas].some((c) => (c[MARCAS] & MARCA_ABERTA) !== 0)) return semMudar(cena, HA_CASA_ABERTA)
  const aneis = trocarTerra(mar, new Set([ilha]), [])
  const anotadas = anotar(mar.enfeites?.terras, anotacaoDaIlha(terras, ilha, mar.enfeites?.terras))
  const vizinhas = new Set<Terra>()
  const acabam = new Set<string>()
  const ligam: (readonly [string, readonly Ponto[]])[] = []
  for (const r of dela.ligam) {
    const deOutra = r.linha.map(([x, y]) => terras.donoDe(x, y, 0.6)).map((t) => (t === ilha ? null : t))
    for (const t of deOutra) if (t !== null && t.ehIlha) vizinhas.add(t)
    // Só o trecho em terra da outra ilha continua: a ponte que não leva a lugar nenhum sai.
    const fica = r.linha.filter((_, k) => deOutra[k] !== null)
    const p = fica.filter((_, k) => k % 4 === 0 || k === fica.length - 1).map(([x, y]): Ponto => [curto(x), curto(y)])
    if (p.length < 2 || comprimento(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 4) acabam.add(r.id)
    else ligam.push([r.id, p])
  }
  const porId = new Map(ligam)
  const { cena: limpa } = semOsPertences(cena, dela)
  const r = comAsObras({ ...limpa, mar: comAsTerras(comOsAneis(mar, aneis), anotadas), ruas: limpa.ruas.filter((rua) => !acabam.has(rua.id)).map((rua) => {
    const pontos = porId.get(rua.id)
    if (pontos === undefined) return rua
    const { obra: _ponte, ...emTerra } = comOTracado(rua, pontos, cena.grade)
    return emTerra
  }) }, cena)
  const ligadas = (t: Terra): boolean => r.cena.ruas.some((rua) => {
    const donos = new Set(rua.linha.map(([x, y]) => terras.donoDe(x, y, 3)))
    donos.delete(null)
    return donos.has(t) && donos.size > 1
  })
  const soltas = terras.todas.filter((t) => t.ehIlha).length > 2 ? [...vizinhas].filter((t) => !ligadas(t)).length : 0
  const nota = `Ilha apagada.${soltas === 0 ? '' : soltas === 1 ? ' Uma ilha ficou sem ligação: puxe uma rua até ela.' : ` ${soltas} ilhas ficaram sem ligação: puxe uma rua até elas.`}`
  return { ...semMudar(r.cena, ...caminhosNaAgua(cena, r.cena)), obras: r.obras, ruasQueSaem: [...dela.inteiras, ...acabam], sairam: dela.casas.size, ilha: { ...aneis, terras: anotadas, eram: margensDe(daVez), sumiu: true, pedras: [], ruas: [], ligam, saem: marcos.filter((m) => terras.donoDe(m.x, m.y, 3) === ilha), marcos: [], nota } }
}

export function fazerGestoNaIlha(cena: CenaDaCidade, gesto: GestoNaIlha): ResultadoDoGesto {
  switch (gesto.tipo) {
    case 'moverIlha': return moverIlha(cena, gesto)
    case 'refazerIlha': return refazerIlha(cena, gesto)
    case 'apagarIlha': return apagarIlha(cena, gesto)
  }
}

/** Com esta parte do contorno na água, o bairro novo é uma ilha nova. */
const PARTE_DE_ILHA = 0.6
const FOLGA_DA_ILHA = 5.5

/** O contorno de um bairro novo está quase todo no mar? */
export function ehIlhaNova(cena: CenaDaCidade, contorno: readonly Ponto[]): boolean {
  const campo = campoDaCena(cena)
  if (campo === null || contorno.length < 3) return false
  const [x0, y0, x1, y1] = caixaDosPontos(contorno)
  const passo = Math.max(1, Math.max(x1 - x0, y1 - y0) / 24)
  let [todos, naAgua] = [0, 0]
  for (let v = y0 + passo / 2; v < y1; v += passo) {
    for (let u = x0 + passo / 2; u < x1; u += passo) {
      if (!dentroDoContorno(contorno, u, v)) continue
      todos += 1
      if (aguaEm(campo, u, v) > 0) naAgua += 1
    }
  }
  return todos > 0 && naAgua / todos >= PARTE_DE_ILHA
}

/** A cena com terra e praia em volta deste contorno, e o que isso muda no mapa. */
export function comTerraNova(cena: CenaDaCidade, contorno: readonly Ponto[]): { readonly cena: CenaDaCidade; readonly ilha: Omit<IlhaMexida, 'nota'> } | null {
  const { mar } = cena
  if (mar === undefined) return null
  const aneis = trocarTerra(mar, new Set(), [{ faz: 'terra', p: contorno, folga: FOLGA_DA_ILHA, beira: 'praia' }])
  const novas = new Set(aneis.ilhas.filter((a) => typeof a === 'number'))
  const eram = mar.ilhas.flatMap((xy, k) => (novas.has(k) ? [] : [pares(xy)]))
  const com: CenaDaCidade = { ...cena, mar: comOsAneis(mar, aneis) }
  const campo = campoDaCena(com)
  const pedras = campo === null ? [] : pedrasDoPenhasco(campo, aneisNovos(aneis.ilhas), cena.grade, [0, 0], new Set(cena.ruas.map((r) => r.id)))
  return { cena: com, ilha: { ...aneis, terras: mar.enfeites?.terras ?? [], eram, pedras, ruas: [], ligam: [], saem: [], marcos: [] } }
}

/** A distância de um ponto a uma margem, em casas: diz de qual delas é a pedra do penhasco. */
export const longeDaMargem = (margem: readonly Ponto[], x: number, y: number): number => distanciaDaLinha(fechado(margem), x, y)
