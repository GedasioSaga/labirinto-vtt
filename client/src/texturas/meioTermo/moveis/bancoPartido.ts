/**
 * BANCO COMPRIDO PARTIDO (22/12/2026): o banco de encosto depois do saque da capela ou da briga da taverna. Aqui o
 * PARTIDO AO MEIO; o caído de costas, o sem encosto e o queimado moram em `versoes/bancoPartidoVersoes.ts`.
 *
 * DE CIMA um banco inteiro são faixas compridas: o corrimão claro do encosto, as duas tábuas do assento e as cabeceiras
 * que fecham as pontas. Partido, as faixas param no meio, cada uma num lugar, em dentes de madeira clara, e a outra
 * metade está torta, a um passo dali, com as lascas no vão. A 25% de zoom sobram as duas barras fora de linha e o claro
 * da quebra: lê como banco arrebentado, e não como dois bancos.
 *
 * Cada metade é o MESMO meio banco (`Metade`), desenhado da ponta para a quebra: a da direita é a da esquerda espelhada
 * e girada, então as tábuas combinam. Pegada: 3 x 0,9 casa; quem senta olha para baixo. Material: `madeira`.
 */
import { misturar, type Rgb } from '../../ruido'
import { caixa, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, type Cena, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { noTamanho, type Risco } from './apoioDosLivrosEPapeis'
import { contornoDaPrancha, derramado, ESCURO_DO_GASTO, lascaSolta, madeiraDeAnos, mioloDe, pranchaPartida, veioDeAnos, type Prancha } from './apoioDosMoveisGastos'
import { folhaSeca, madeiraEscura, texDaVoluta } from './apoioDasCadeirasEBancos'

/** O espaço (px) em que as medidas abaixo foram feitas: 3 x 0,9 casa. */
export const PEGADA_DO_BANCO = [168, 50.4] as const

/** As alturas (px do chão): o assento, o alto do encosto e o da cabeceira. */
export const ALTO_DO_ASSENTO = 0.3 * G
export const ALTO_DO_ENCOSTO = 0.62 * G

/** O corte do banco, de trás para a frente (px): o encosto, o corrimão em cima dele e as duas tábuas do assento. */
export const FAIXAS = { encosto: [-14.8, -8.2], corrimao: [-16, -11.4], deTras: [-9.4, 2], daFrente: [2.7, 13.6] } as const
/** A cabeceira: a grossura, até onde ela vai na frente e a voluta de trás. */
const CABECEIRA = { grossa: 4.8, frente: 15.4, voluta: 4 } as const

/** A madeira de banco velho: parda, sem cera, um tanto mais escura que a escolhida. */
export const madeiraDoBanco = (c: ContextoDoMovel): MaterialDaPeca => madeiraEscura(madeiraDeAnos(c.m.madeira, 0.24), 0.22)
const QUEBRA: Rgb = [0xe2, 0xb9, 0x8a]
/** O claro da quebra: tem de saltar da madeira velha a 1x. */
export const quebraDe = (m: MaterialDaPeca): MaterialDaPeca => {
  const miolo = mioloDe(m)
  return { ...miolo, rgb: misturar(miolo.rgb, QUEBRA, 0.55) }
}

const POEIRA: Rgb = [0xb7, 0xad, 0x9c]

/** Um trecho de banco: o lugar da ponta dele, com x andando da ponta para dentro. `s` = -1 é o lado direito: espelhado. */
export interface Trecho {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  readonly lugar: Lugar
  readonly s: 1 | -1
  readonly mat: MaterialDaPeca
}

/** Um ponto do trecho no móvel (px). */
export function noMovel({ lugar, s }: Pick<Trecho, 'lugar' | 's'>, x: number, y: number): Ponto {
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  return [lugar.x + x * co - s * y * si, lugar.y + x * si + s * y * co]
}

/** O contrário: leva um ponto do móvel às medidas do trecho, já sem o espelho. */
function noTrecho({ lugar, s }: Trecho): (x: number, y: number) => Ponto {
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  return (x, y) => {
    const [dx, dy] = [x - lugar.x, y - lugar.y]
    return [dx * co + dy * si, s * (dy * co - dx * si)]
  }
}

/** O lado do trecho em que uma caixa cai: espelhado, a de cima vira a de baixo. */
export function faixa({ s }: Pick<Trecho, 's'>, x0: number, y0: number, x1: number, y1: number, raio = 0): Forma {
  return s > 0 ? caixa(x0, y0, x1, y1, raio) : caixa(x0, -y1, x1, -y0, raio)
}

export interface FeitioDaTabua {
  readonly tom: number
  readonly sem: number
  /** A lasca mais comprida da quebra (px); ausente = a tábua acaba inteira, só roída. */
  readonly quebra?: number
  readonly marcas?: readonly Risco[]
  readonly bisel?: number
  readonly projeta?: OpcoesDaPeca['projeta']
  readonly semTrinca?: true
}

/** Uma tábua do banco, de `x0` a `x1` na faixa `[y0, y1]`: a pele de anos e, na ponta partida, o miolo claro. */
export function porTabuaDoBanco(t: Trecho, x0: number, x1: number, [y0, y1]: readonly [number, number], o: FeitioDaTabua): void {
  const por = porNoLugar(t.c, t.cena, t.lugar)
  const p: Prancha = { x0, x1, y0: t.s > 0 ? y0 : -y1, y1: t.s > 0 ? y1 : -y0, tom: o.tom, sem: o.sem }
  const textura = veioDeAnos({ sem: o.sem, trincas: o.semTrinca === true ? 0 : 1, de: x0, ate: x1, meio: (y0 + y1) / 2, m: (y1 - y0) / 2, marcas: o.marcas, dentro: noTrecho(t) })
  const pele = { tabua: 0, bisel: o.bisel ?? 1.2, contorno: 0.16, tom: o.tom, semente: o.sem, textura, projeta: o.projeta }
  if (o.quebra === undefined) {
    por(poligono(contornoDaPrancha(p, 0.5)), t.mat, pele)
    return
  }
  const partida = pranchaPartida(p, o.quebra, 1)
  por(poligono(partida.miolo), quebraDe(t.mat), { tabua: 0, bisel: 0.6, contorno: 0.2, tom: Math.min(1, o.tom), semente: o.sem })
  por(poligono(partida.pele), t.mat, pele)
}

/** A cabeceira que fecha a ponta do banco: a tábua grossa, com o braço na frente e a voluta alta atrás. */
export function porCabeceira(t: Trecho, tom = 0.9): void {
  const por = porNoLugar(t.c, t.cena, t.lugar)
  const { grossa, frente, voluta: r } = CABECEIRA
  const [vx, vy] = [grossa / 2, -12.4 * t.s]
  const braco = faixa(t, 0, -12, grossa, frente, 2)
  const voluta = elipse(vx, vy, r, r)
  const inteira = uniao(braco, voluta)
  t.cena.sombras.push(contato(levada(inteira, t.lugar), 0.34), { forma: levada(inteira, t.lugar), z: ALTO_DO_ENCOSTO * 0.8, forca: 0.26 })
  por(braco, t.mat, { eixo: QUARTO, tabua: 0, bisel: 1.4, contorno: 0.2, tom, semente: 90, projeta: { dist: 2.4, forca: 0.32, suave: 1.2 } })
  const [mx, my] = noMovel(t, vx, -12.4)
  por(voluta, t.mat, { tabua: 0, bisel: 1.5, contorno: 0.2, tom: tom * 1.06, semente: 91, textura: texDaVoluta(mx, my, r, t.s), projeta: { dist: 2, forca: 0.3, suave: 1 } })
}

/** A sombra do banco no chão: o assento no ar e o encosto mais alto. */
export function sombraDoBanco(t: Trecho, x0: number, x1: number, comEncosto = true): void {
  const assento = levada(faixa(t, x0, FAIXAS.deTras[0], x1, FAIXAS.daFrente[1], 1.5), t.lugar)
  // O chão debaixo do assento, perto e fundo, e a sombra comprida que sai dele.
  t.cena.sombras.push({ forma: assento, z: ALTO_DO_ASSENTO, solta: true, forca: 0.32 }, { forma: assento, z: 5, forca: 0.36, suave: 1.8 })
  if (comEncosto) t.cena.sombras.push({ forma: levada(faixa(t, x0, FAIXAS.corrimao[0], x1, FAIXAS.encosto[1], 1), t.lugar), z: ALTO_DO_ENCOSTO, solta: true, forca: 0.28 })
}

/** A sombra que o encosto faz no assento. */
const SOMBRA_DO_ENCOSTO = { dist: 4.6, forca: 0.36, suave: 1.6 } as const

/** Onde a quebra pegou cada tábua, para além (+) ou para aquém (-) do comprimento da metade (px). */
interface Quebra {
  readonly deTras: number
  readonly daFrente: number
  readonly encosto: number
  readonly corrimao: number
}

/** Meio banco: da cabeceira à quebra, a `l` px dela. */
function porMetade(t: Trecho, l: number, q: Quebra, sem: number, marcas: readonly Risco[]): void {
  sombraDoBanco(t, 2, l - 2)
  const ponta = CABECEIRA.grossa - 1
  // A ponta quebrada arriou até o chão: o contato fica só ali e na cabeceira.
  t.cena.sombras.push(contato(levada(faixa(t, l - 9, FAIXAS.deTras[0] + 1, l + 2, FAIXAS.daFrente[1] - 1, 1), t.lugar), 0.36))
  porTabuaDoBanco(t, ponta, l + q.deTras, FAIXAS.deTras, { tom: 0.98, sem, quebra: 9, marcas })
  porTabuaDoBanco(t, ponta, l + q.daFrente, FAIXAS.daFrente, { tom: 1.07, sem: sem + 1, quebra: 10, bisel: 1.8, marcas })
  porTabuaDoBanco(t, ponta, l + q.encosto, FAIXAS.encosto, { tom: 0.86, sem: sem + 2, quebra: 7, semTrinca: true, projeta: SOMBRA_DO_ENCOSTO })
  porTabuaDoBanco(t, ponta, l + q.corrimao, FAIXAS.corrimao, { tom: 1.24, sem: sem + 3, quebra: 8, bisel: 1.5, semTrinca: true })
  porCabeceira(t)
}

/** A poeira de anos no canto do assento, encostada no encosto e na cabeceira. */
export function poeira(sem: number, l: number): Risco[] {
  return [derramado(l * 0.1, -5.4, l * 0.13, 4.4, 0.26, sem, POEIRA)]
}

/** O comprimento de cada metade (px), da cabeceira ao meio da quebra. */
const ESQUERDA = 74
const DIREITA = 64
/** As lascas que voaram no vão: x, y, comprimento e giro. */
const LASCAS: readonly (readonly [number, number, number, number])[] = [
  [3, -12, 7, 0.5], [8.6, -4, 5.4, -0.9], [-1, 17.6, 6.4, 0.24], [4.4, 21, 4.4, -0.5], [13, 21.4, 5, 1.2], [0.6, 5, 4.6, 1.1], [16, -13, 4.4, -0.2],
]

export function porLascas(c: ContextoDoMovel, cena: Cena, mat: MaterialDaPeca, lascas: readonly (readonly [number, number, number, number])[]): void {
  const claras = [quebraDe(mat), { ...mat, rgb: misturar(mat.rgb, QUEBRA, 0.3) }]
  lascas.forEach(([x, y, l, ang], i) => lascaSolta(c, cena, x, y, l, ang, claras[i % 3 === 2 ? 1 : 0]))
}

export const montarBancoPartido: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_BANCO, (nova) => {
    nova.corDoPiso = ESCURO_DO_GASTO
    const mat = madeiraDoBanco(c)
    const esquerda: Trecho = { c, cena: nova, mat, s: 1, lugar: { x: -82.4, y: -3.2, ang: 0.035 } }
    const direita: Trecho = { c, cena: nova, mat, s: -1, lugar: { x: 79.6, y: -4.6, ang: Math.PI - 0.21 } }
    porMetade(direita, DIREITA, { deTras: 1, daFrente: -7, encosto: -4, corrimao: 4 }, 120, poeira(5, DIREITA))
    porMetade(esquerda, ESQUERDA, { deTras: -5, daFrente: 3, encosto: 2, corrimao: -6 }, 110, poeira(3, ESQUERDA))
    porLascas(c, nova, mat, LASCAS)
    const por: Por = porNoLugar(c, nova, { x: 0, y: 0, ang: 0 })
    folhaSeca(por, ...noMovel(esquerda, 40, 6), 0.7)
  })
}
