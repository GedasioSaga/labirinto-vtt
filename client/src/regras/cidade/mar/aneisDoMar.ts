/**
 * DO CAMPO PARA A ÁGUA DO MAPA, E DE VOLTA (P46): a planta desenha o mar em formas, e o mapa o guarda como toda `Agua`: um
 * contorno, a terra em anéis (`ilhas`) e a areia em anéis (`bancos`). Depois de pronto só os anéis valem: a cidade que nasce e
 * o gesto que vem depois medem a mesma beira. Pura.
 */
import { marchingSquares } from '../../../lib/floorContour'
import { areaComSinal, indiceDosAneis, invertido } from '../../../lib/agua/aneis'
import { Blocos, caixaDosPontos, comprimento, curto, distanciaAoTrecho, enxugar, entre, numeroDoTexto, type Ponto } from '../contas'
import { CAIS, FALESIA, LONGE, PRAIA, comOCais, fazerCampo, type CaisDoPlano, type CampoDoMar, type FormaDoMar } from './campo'
import { passarDaMoldura } from './margem'

/** Largura da areia, da beira para dentro. */
export const LARGURA_DA_AREIA = 3.8
/** Quanto a areia entra na água: a beira da terra fica toda debaixo dela. */
const AREIA_NA_AGUA = 0.35
/** O traço do anel perde o que muda menos que isto, em casas. */
const TOLERANCIA_DO_ANEL = 0.06
/** Pedaço de terra ou de areia menor que isto, em casas quadradas, é sujeira da conta. */
const MENOR_ANEL = 0.6

/** O mar como a cidade o lê: tudo em casas da grade dela, cada anel em x, y, x, y... */
export interface MarEmCasas {
  readonly contorno: readonly number[]
  readonly ilhas: readonly (readonly number[])[]
  readonly bancos: readonly (readonly number[])[]
  /** A beira toda é parede de pedra: o canal da capital. */
  readonly deCais?: true
}

/** Os anéis do que é negativo em `valor`, com a área positiva no de fora. A borda do campo se repete para fora: o anel da costa passa do mapa. */
function aneis(campo: CampoDoMar, valor: (q: number) => number): number[][] {
  const { L, A, passo } = campo
  const [cols, linhas] = [L + 4, A + 4]
  const valores = new Float32Array(cols * linhas).fill(1)
  for (let j = 1; j < linhas - 1; j += 1) {
    for (let i = 1; i < cols - 1; i += 1) valores[j * cols + i] = valor(entre(j - 2, 0, A - 1) * L + entre(i - 2, 0, L - 1))
  }
  const achados = marchingSquares(valores, cols, linhas, -1.5 * passo, -1.5 * passo, passo).flatMap((anel) => {
    const p = anel.map(({ x, y }): Ponto => [x, y])
    const magro = enxugar([...p, p[0]], TOLERANCIA_DO_ANEL).slice(0, -1)
    const xy = magro.flatMap(([x, y]) => [curto(x), curto(y)])
    const area = areaComSinal(xy)
    return magro.length < 3 || Math.abs(area) < MENOR_ANEL ? [] : [{ xy, area }]
  })
  // O maior é sempre um de fora: o sentido dele diz o dos outros.
  const maior = achados.reduce((m, a) => (Math.abs(a.area) > Math.abs(m) ? a.area : m), 0)
  return achados.map(({ xy }) => (maior < 0 ? invertido(xy) : xy))
}

/** A terra e a areia que o campo desenha. */
export function aneisDoCampo(campo: CampoDoMar): Pick<MarEmCasas, 'ilhas' | 'bancos'> {
  const { d, beira } = campo
  const emCasas = (q: number): number => d[q] / 256
  return {
    ilhas: aneis(campo, emCasas),
    bancos: aneis(campo, (q) => (beira[q] === PRAIA ? Math.max(emCasas(q) - AREIA_NA_AGUA, -LARGURA_DA_AREIA - emCasas(q)) : 0.5)),
  }
}

/** O anel em pontos. */
export const pares = (xy: readonly number[]): Ponto[] => {
  const p: Ponto[] = []
  for (let i = 0; i + 1 < xy.length; i += 2) p.push([xy[i], xy[i + 1]])
  return p
}
export const fechado = (p: readonly Ponto[]): Ponto[] => [...p, p[0]]

/** Que beira há perto de um ponto: praia onde a margem mais perto tem areia, penhasco no resto. */
export function beiraDosAneis(margens: readonly (readonly Ponto[])[], bancos: MarEmCasas['bancos']): (x: number, y: number) => number {
  const trechos = new Blocos<{ readonly a: Ponto; readonly b: Ponto }>(8)
  for (const p of margens) for (let i = 1; i < p.length; i += 1) trechos.por(caixaDosPontos([p[i - 1], p[i]], 2), { a: p[i - 1], b: p[i] })
  const areia = indiceDosAneis(bancos, 1)
  return (x, y) => {
    let menor = LONGE
    let [bx, by] = [x, y]
    for (const { a, b } of trechos.perto([x, y, x, y])) {
      const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
      if (d >= menor) continue
      menor = d
      const l = comprimento(b[0] - a[0], b[1] - a[1]) ** 2 || 1
      const t = entre(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l, 0, 1);
      [bx, by] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    }
    return areia.dentro(bx, by) ? PRAIA : FALESIA
  }
}

/** O campo da água que está no mapa: a mesma conta, com os anéis no lugar das formas. */
export function campoDosAneis({ contorno, ilhas, bancos, deCais }: MarEmCasas, largura: number, altura: number, cais: readonly CaisDoPlano[] = []): CampoDoMar {
  // O anel de fora primeiro, e a lagoa dentro dele depois: a última forma vence.
  const daTerra = ilhas.map((xy) => ({ xy, area: areaComSinal(xy) })).sort((a, b) => Math.abs(b.area) - Math.abs(a.area))
  const formas: FormaDoMar[] = [
    { faz: 'agua', reta: true, beira: 'falesia', p: fechado(passarDaMoldura(pares(contorno), largura, altura)) },
    ...daTerra.map(({ xy, area }): FormaDoMar => ({ faz: area >= 0 ? 'terra' : 'agua', reta: true, beira: 'falesia', p: fechado(pares(xy)) })),
  ]
  return comOCais(fazerCampo({ base: 'terra', formas }, largura, altura, [], { beiraEm: deCais === true ? () => CAIS : beiraDosAneis(formas.map((f) => f.p), bancos), exata: true }), cais)
}

/** Os trechos da beira que não têm areia nem calçamento: é onde o penhasco se desenha. Cada um em casas, com a água à esquerda de quem anda. `qual` = a parede do canal pede os dela. */
export function trechosDePenhasco(campo: CampoDoMar, ilhas: MarEmCasas['ilhas'], qual = FALESIA): Ponto[][] {
  const { passo, L, A, beira } = campo
  const [largura, altura] = [L * passo, A * passo]
  const ehPenhasco = ([x, y]: Ponto): boolean => x > 0 && y > 0 && x < largura && y < altura && beira[Math.min(A - 1, Math.floor(y / passo)) * L + Math.min(L - 1, Math.floor(x / passo))] === qual
  return ilhas.flatMap((xy) => {
    const p = pares(invertido(xy)).flatMap((a, i, todos): Ponto[] => {
      const b = todos[(i + 1) % todos.length]
      const partes = Math.max(1, Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) / 2))
      return Array.from({ length: partes }, (_, k): Ponto => [a[0] + ((b[0] - a[0]) * k) / partes, a[1] + ((b[1] - a[1]) * k) / partes])
    })
    const marca = p.map(ehPenhasco)
    if (marca.every(Boolean)) return [fechado(p)]
    const inicio = marca.indexOf(false)
    const saida: Ponto[][] = []
    let atual: Ponto[] = []
    for (let k = 1; k <= p.length; k += 1) {
      const i = (inicio + k) % p.length
      if (marca[i]) atual.push(p[i])
      else {
        if (atual.length > 1) saida.push(atual)
        atual = []
      }
    }
    return saida
  })
}

const guardados = new Map<string, CampoDoMar>()
/** O mapa e o que está sendo mudado nele: mais do que isto só enche a memória (cada um tem até 7 MB). */
const CAMPOS_GUARDADOS = 4

/** O campo guardado pelo texto do mar: a cena chega de novo a cada gesto, e o mar quase nunca mudou. */
export function campoGuardado(mar: MarEmCasas, largura: number, altura: number, cais: readonly CaisDoPlano[]): CampoDoMar {
  const texto = JSON.stringify([mar, largura, altura, cais])
  const chave = `${texto.length}:${numeroDoTexto(texto)}`
  let campo = guardados.get(chave)
  if (campo === undefined) {
    // O calçamento novo não refaz a conta do mar: ela é a mesma sem ele.
    campo = cais.length === 0 ? campoDosAneis(mar, largura, altura) : comOCais(campoGuardado(mar, largura, altura, []), cais)
    const [maisVelho] = guardados.keys()
    if (guardados.size >= CAMPOS_GUARDADOS) guardados.delete(maisVelho)
  }
  // Quem acabou de ser usado vai para o fim da fila: o mar de antes do gesto serve de novo no gesto seguinte.
  guardados.delete(chave)
  guardados.set(chave, campo)
  return campo
}
