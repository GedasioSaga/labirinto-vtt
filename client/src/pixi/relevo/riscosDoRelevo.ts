/** OS RISCOS DO RELEVO por cima do mapa do mestre: a maquete da montanha que ele puxa, a beira do penhasco, a passagem, o pincel e a forma escolhida. */
import type { Graphics } from 'pixi.js'
import { computeDashSegments } from '../../lib/dashPattern'
import type { MedidaDaMalha } from '../../regras/caverna/malha'
import { voltasDasCelulas } from '../../regras/caverna/previa'
import { comprimento, type Ponto } from '../../regras/cidade/contas'
import { colunaDe, lerMancha, linhaDe } from '../../regras/relevo/celulas'
import { fioDoRio, type QuedaDoRio } from '../../regras/relevo/agua'
import type { PassagemPrevista } from '../../regras/relevo/gestos'
import { dizerAltura, dizerQueda, larguraDaFace } from '../../regras/relevo/medidas'
import { contornoDoPenhasco, degrausDaMontanha } from '../../regras/relevo/montanha'
import type { FormaDoRelevo, ManchaDeCelulas, MaterialDoRelevo, MontanhaDoRelevo, PenhascoDoRelevo } from '../../types/mapa/relevo'
import { BRASA, LATAO } from '../bairro/riscos'
import type { Placa } from './placasDoRelevo'

const TINTA = 0x0c0a08
/** O barro da maquete por material: o topo e a parede. */
const BARRO: Readonly<Record<MaterialDoRelevo, readonly [number, number]>> = {
  grama: [0x93a062, 0x6d645a],
  terra: [0xc9a47c, 0x7d5f49],
  pedra: [0xcdc5b6, 0x7b736a],
  areia: [0xe3cc98, 0x97784e],
  neve: [0xeaf1f5, 0x7f8b97],
  vulcanica: [0x9a8d92, 0x4f454c],
  gelo: [0xcfe9f4, 0x6f9db4],
  cinza: [0xb3aba7, 0x625b5a],
}

const LAVA = 0xd06a2e

export interface PenaDoRelevo {
  readonly g: Graphics
  /** Um px da tela, em px do mundo. */
  readonly z: number
  /** O lado de um quadrado do relevo, em px do mundo. */
  readonly grade: number
}

/** Risco claro com beira escura: aparece em cima de grama, pedra e neve. */
function riscar({ g, z }: PenaDoRelevo, por: () => void, cor: number, grossura: number): void {
  por()
  g.stroke({ width: (grossura + 2) * z, color: TINTA, alpha: 0.65, cap: 'round', join: 'round' })
  por()
  g.stroke({ width: grossura * z, color: cor, cap: 'round', join: 'round' })
}

const naTela = (pontos: readonly Ponto[], grade: number): { x: number; y: number }[] => pontos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

function linha({ g, grade }: PenaDoRelevo, pontos: readonly Ponto[]): void {
  pontos.forEach(([x, y], i) => (i === 0 ? g.moveTo(x * grade, y * grade) : g.lineTo(x * grade, y * grade)))
}

function tracejado({ g, z, grade }: PenaDoRelevo, pontos: readonly Ponto[], traco: number, periodo: number): void {
  for (const { from, to } of computeDashSegments(naTela(pontos, grade), { length: traco * z, period: periodo * z })) g.moveTo(from.x, from.y).lineTo(to.x, to.y)
}

// ---------------------------------------------------------------- a montanha

interface AndarDaMaquete {
  readonly altura: number
  readonly voltas: readonly (readonly Ponto[])[]
}
export interface Maquete {
  readonly andares: readonly AndarDaMaquete[]
  /** A boca do vulcão, cheia de lava. Vazia = montanha comum. */
  readonly boca: AndarDaMaquete['voltas']
}

/** A montanha que nasceria se ele soltasse agora, andar por andar. */
export function moldarMontanha(m: Omit<MontanhaDoRelevo, 'id'>): Maquete {
  const d = degrausDaMontanha({ ...m, id: '' })
  const [dx, dy] = [d.i0 / 2, d.j0 / 2]
  const { boca } = d
  const voltas = (dentro: (q: number) => boolean): Ponto[][] => voltasDasCelulas(d, dentro, [0, 0, d.L / 2, d.A / 2]).map((volta) => volta.map(([x, y]): Ponto => [x + dx, y + dy]))
  // A boca é mais baixa que o andar dela, e a maquete mostra o andar inteiro com a lava por cima.
  return { andares: d.meios.map(({ altura }) => ({ altura, voltas: voltas((q) => d.degrau[q] >= altura || boca?.[q] === 1) })), boca: boca === undefined ? [] : voltas((q) => boca[q] === 1) }
}

/** Visto de cima, a parede é um anel em volta do andar, com a sombra dele caindo para longe da luz. */
export function riscarMontanha(pena: PenaDoRelevo, { andares, boca }: Maquete, { x, y, material }: Pick<MontanhaDoRelevo, 'x' | 'y' | 'material'>): Placa[] {
  const { g, grade } = pena
  const [topo, parede] = BARRO[material ?? 'grama']
  let baixo = 0
  for (const [n, { altura, voltas }] of andares.entries()) {
    const longe = larguraDaFace(altura - baixo) * grade
    for (const volta of voltas) {
      const pontos = naTela(volta, grade)
      g.poly(pontos.map((p) => ({ x: p.x + longe * 0.9, y: p.y + longe * 1.4 })), true).fill({ color: TINTA, alpha: 0.3 })
      g.poly(pontos, true).fill(parede).stroke({ width: longe * 1.4, color: parede, join: 'round' })
      g.poly(pontos, true).fill(topo)
      // Cada andar de cima é um pouco mais claro que o de baixo.
      if (n > 0) g.poly(pontos, true).fill({ color: 0xfff8e4, alpha: Math.min(0.5, n * 0.16) })
    }
    baixo = altura
  }
  for (const volta of boca) g.poly(naTela(volta, grade), true).fill(LAVA).stroke({ width: 0.8 * grade, color: parede, join: 'round' })
  const texto = baixo === 0 ? 'pequena demais' : `${dizerAltura(baixo)}${andares.length > 1 ? `, ${andares.length} andares` : ''}`
  return [{ x: x * grade, y: y * grade, texto }]
}

// ---------------------------------------------------------------- o penhasco

/** O sinal de barranco dos mapas: a beira com dentes para o lado que desce. */
function hachura(pena: PenaDoRelevo, pontos: readonly Ponto[], lado: 1 | -1, cor: number): void {
  const { g, grade } = pena
  riscar(pena, () => {
    linha(pena, pontos)
    let resto = 0
    for (let k = 1; k < pontos.length; k += 1) {
      const [a, b] = [pontos[k - 1], pontos[k]]
      const l = comprimento(b[0] - a[0], b[1] - a[1])
      if (l === 0) continue
      for (let s = resto; s < l; s += 1.6) {
        const [x, y] = [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l]
        g.moveTo(x * grade, y * grade).lineTo((x - ((b[1] - a[1]) / l) * 0.8 * lado) * grade, (y + ((b[0] - a[0]) / l) * 0.8 * lado) * grade)
        resto = s + 1.6 - l
      }
    }
  }, cor, 2)
}

export function riscarPenhasco(pena: PenaDoRelevo, { linha: pontos, lado, altura, fundo }: Pick<PenhascoDoRelevo, 'linha' | 'lado' | 'altura' | 'fundo'>): Placa[] {
  if (pontos.length < 2) return []
  pena.g.poly(naTela(contornoDoPenhasco({ linha: pontos, lado, fundo }), pena.grade), true).fill({ color: LATAO, alpha: 0.24 })
  hachura(pena, pontos, lado, LATAO)
  const m = Math.floor(pontos.length / 2)
  const [a, b] = [pontos[Math.max(0, m - 1)], pontos[Math.min(pontos.length - 1, m + 1)]]
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const [x, y] = [pontos[m][0] + ((b[1] - a[1]) / l) * 3 * lado, pontos[m][1] - ((b[0] - a[0]) / l) * 3 * lado]
  return [{ x: x * pena.grade, y: y * pena.grade, texto: `${dizerAltura(altura)} deste lado (F vira)` }]
}

// ---------------------------------------------------------------- a passagem

type Faixa = { readonly a: Ponto; readonly b: Ponto; readonly largura: number }

function cantosDaFaixa({ a, b, largura }: Faixa): Ponto[] {
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const [nx, ny] = [(-(b[1] - a[1]) / l) * (largura / 2), ((b[0] - a[0]) / l) * (largura / 2)]
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]
}

export function riscarPassagem(pena: PenaDoRelevo, a: Ponto, b: Ponto, { faixas, faltou, recusa }: PassagemPrevista, alturaEm: (p: Ponto) => number): Placa[] {
  const { g, grade } = pena
  riscar(pena, () => tracejado(pena, [a, b], 6, 12), recusa === null ? LATAO : BRASA, 2)
  const placas: Placa[] = []
  const noMeio = (p: Ponto, q: Ponto, texto: string, mais: Partial<Placa> = {}): number => placas.push({ x: ((p[0] + q[0]) / 2) * grade, y: ((p[1] + q[1]) / 2) * grade, texto, ...mais })
  for (const f of faixas) {
    const cantos = naTela(cantosDaFaixa(f), grade)
    g.poly(cantos, true).fill({ color: LATAO, alpha: 0.42 })
    riscar(pena, () => void g.poly(cantos, true), LATAO, 1.5)
    noMeio(f.a, f.b, `${dizerAltura(Math.round(alturaEm(f.a)))} a ${dizerAltura(Math.round(alturaEm(f.b)))}`)
  }
  // O andar em que não cabe fica marcado no lugar dele: sem isso a escada pela metade parece inteira.
  for (const f of faltou) {
    riscar(pena, () => linha(pena, [f.a, f.b]), BRASA, 4)
    // Uma linha acima: num andar estreito ele cairia em cima do número da escada que coube.
    noMeio(f.a, f.b, `${dizerAltura(f.de)} a ${dizerAltura(f.para)}: não cabe`, { cor: BRASA, acima: 28 })
  }
  return placas
}

// ---------------------------------------------------------------- o rio

const emPontos = (xy: readonly number[]): Ponto[] => Array.from({ length: xy.length / 2 }, (_, k): Ponto => [xy[k * 2], xy[k * 2 + 1]])

/** A faixa da água na cor dela, e a queda de cada degrau por onde ela vai cair. */
export function riscarRio(pena: PenaDoRelevo, traco: readonly Ponto[], largura: number, cor: number, quedas: readonly QuedaDoRio[]): Placa[] {
  const { g, grade } = pena
  linha(pena, emPontos(fioDoRio(traco)))
  g.stroke({ width: largura * grade, color: cor, alpha: 0.6, cap: 'round', join: 'round' })
  return quedas.map(({ de, ate, altura }) => {
    const l = comprimento(ate[0] - de[0], ate[1] - de[1]) || 1
    const [nx, ny] = [(-(ate[1] - de[1]) / l) * (largura / 2), ((ate[0] - de[0]) / l) * (largura / 2)]
    riscar(pena, () => linha(pena, [[de[0] + nx, de[1] + ny], [de[0] - nx, de[1] - ny]]), LATAO, 3)
    return { x: ((de[0] + ate[0]) / 2) * grade, y: ((de[1] + ate[1]) / 2) * grade, texto: dizerQueda(altura) }
  })
}

// ---------------------------------------------------------------- o pincel

/** O que o pincel já cobriu, enquanto o mapa de verdade não chega: cada fileira vira poucos retângulos, e nada escurece duas vezes. */
export function riscarMancha({ g, grade }: PenaDoRelevo, celulas: ReadonlySet<number>, cor: number, forca: number): void {
  const lado = grade / 2
  const fileiras = new Map<number, number[]>()
  for (const q of celulas) {
    const fileira = fileiras.get(linhaDe(q))
    if (fileira === undefined) fileiras.set(linhaDe(q), [colunaDe(q)])
    else fileira.push(colunaDe(q))
  }
  if (fileiras.size === 0) return
  for (const [j, colunas] of fileiras) {
    colunas.sort((a, b) => a - b)
    let de = colunas[0]
    colunas.forEach((i, k) => {
      if (colunas[k + 1] === i + 1) return
      g.rect(de * lado, j * lado, (i + 1 - de) * lado, lado)
      de = colunas[k + 1]
    })
  }
  g.fill({ color: cor, alpha: forca })
}

export function riscarPincel(pena: PenaDoRelevo, [x, y]: Ponto, tamanho: number, cor: number): void {
  riscar(pena, () => void pena.g.circle(x * pena.grade, y * pena.grade, (tamanho / 2) * pena.grade), cor, 2)
}

// ---------------------------------------------------------------- o escolhido

const DA_MONTANHA = [9, 16] as const
const DO_PENHASCO = [8, 15] as const

function voltasDaMancha(mancha: ManchaDeCelulas, medida: MedidaDaMalha): (readonly Ponto[])[] {
  const celulas = new Set(lerMancha(mancha) ?? [])
  if (celulas.size === 0) return []
  let [i0, j0, i1, j1] = [Infinity, Infinity, 0, 0]
  for (const q of celulas) {
    i0 = Math.min(i0, colunaDe(q))
    j0 = Math.min(j0, linhaDe(q))
    i1 = Math.max(i1, colunaDe(q) + 1)
    j1 = Math.max(j1, linhaDe(q) + 1)
  }
  const naMalha = new Set([...celulas].map((q) => linhaDe(q) * medida.L + colunaDe(q)))
  return voltasDasCelulas(medida, (q) => naMalha.has(q), [i0 / 2, j0 / 2, i1 / 2, j1 / 2])
}

/** A linha em volta de uma forma que já está no mapa. */
export function riscarForma(pena: PenaDoRelevo, forma: FormaDoRelevo, medida: MedidaDaMalha, cor: number = LATAO, grossura = 2): void {
  const fechar = (volta: readonly Ponto[]): readonly Ponto[] => (volta.length === 0 ? volta : [...volta, volta[0]])
  if (forma.tipo === 'montanha') {
    const d = degrausDaMontanha(forma)
    const voltas = voltasDasCelulas(d, (q) => d.degrau[q] !== 0, [0, 0, d.L / 2, d.A / 2])
    for (const volta of voltas) riscar(pena, () => tracejado(pena, fechar(volta.map(([x, y]): Ponto => [x + d.i0 / 2, y + d.j0 / 2])), ...DA_MONTANHA), cor, grossura)
  } else if (forma.tipo === 'penhasco') {
    hachura(pena, forma.linha, forma.lado, cor)
    riscar(pena, () => tracejado(pena, fechar(contornoDoPenhasco(forma)), ...DO_PENHASCO), cor, grossura)
  } else if (forma.tipo === 'rio') riscar(pena, () => linha(pena, emPontos(fioDoRio(forma.linha))), cor, grossura)
  else if (forma.tipo === 'passagem' || forma.tipo === 'ponte') riscar(pena, () => void pena.g.poly(naTela(cantosDaFaixa(forma), pena.grade), true), cor, grossura)
  else for (const volta of forma.tipo === 'muralha' ? forma.altos : voltasDaMancha(forma.celulas, medida)) riscar(pena, () => void pena.g.poly(naTela(volta, pena.grade), true), cor, grossura)
}
