/**
 * DE ONDE COPIAR O REMENDO (23/12/2026, item 27): acha o passo em que o desenho em volta do segredo mais se parece com o
 * desenho em volta do lugar copiado. É isso que põe a tábua, o ladrilho e o rejunte na mesma linha dos dois lados da beira.
 * Só olha px que ela já conhece. Pura.
 */
import type { AparenciaDosQuartos, CopiaPequena } from './aparencia'
import { type Chao, estranheza } from './chaoEmVolta'
import { type GradeDeQuartos, QUARTOS_POR_CASA } from './quartosDeCasa'

/** Quanto andar, em quartos e com fração, do quarto tapado até o desenho que vai no lugar dele. */
export interface Passo {
  readonly dx: number
  readonly dy: number
}

export interface BuscaDoPasso {
  readonly grade: GradeDeQuartos
  readonly aparencia: AparenciaDosQuartos
  /** Os quartos por tapar, todos do mesmo lugar. */
  readonly bloco: readonly number[]
  readonly livre: (quarto: number) => boolean
  readonly chaoDe: (quarto: number) => Chao | null
}

/** Até onde se procura, em quartos. */
const ALCANCE = 12 * QUARTOS_POR_CASA
/** Quantos quartos do bloco e quantos px em volta dele bastam para comparar: na busca larga e no acerto fino. */
const QUARTOS_DA_AMOSTRA = 45
const PX_DA_BUSCA = 90
const PX_DO_ACERTO = 260
/** Quantos lugares da busca larga ganham o acerto fino. */
const FINALISTAS = 7
/** A largura da volta comparada, em quartos. */
const VOLTA = 2
/**
 * O que pesa na escolha, na medida da diferença de cor (0 a 255). O tom pesa pouco, porque é acertado depois (`acertoDoTom.ts`);
 * o que decide é o desenho cair no lugar. O mapa pronto quase sempre se repete de casa em casa: na dúvida, casas inteiras.
 */
const PESO = { semTapar: 90, foraDoChao: 6, semComparar: 30, tom: 0.3, foraDaGrade: 1.5, longe: 0.04 }
/** A menos disto do quarto exato, em px da cópia, o passo é o quarto exato: no mapa de ladrilho o risco cai na linha da grade. */
const QUASE_NO_QUARTO = 0.75
/** Encostar na beira do quarto vizinho não é tocar nele. */
const FOLGA = 1e-6
/** Espalha a amostra sem cair no ritmo do desenho. */
const RAZAO_AUREA = 0.618034

/** Os quartos que o desenho copiado toca, um a quatro. Se algum não serve, o passo não serve. */
export function fonteLivre(quarto: number, { dx, dy }: Passo, { colunas, linhas }: GradeDeQuartos, livre: (quarto: number) => boolean): boolean {
  const [x, y] = [(quarto % colunas) + dx, Math.floor(quarto / colunas) + dy]
  const [deColuna, ateColuna] = [Math.floor(x + FOLGA), Math.ceil(x + 1 - FOLGA)]
  const [deLinha, ateLinha] = [Math.floor(y + FOLGA), Math.ceil(y + 1 - FOLGA)]
  if (deColuna < 0 || deLinha < 0 || ateColuna > colunas || ateLinha > linhas) return false
  for (let l = deLinha; l < ateLinha; l += 1) for (let c = deColuna; c < ateColuna; c += 1) if (!livre(l * colunas + c)) return false
  return true
}

/** O quanto o desenho copiado foge do chão que devia estar ali (`estranheza`); 0 quando não se sabe como ele é. */
export function estranhezaDaFonte(quarto: number, { dx, dy }: Passo, { grade, aparencia, chaoDe }: Pick<BuscaDoPasso, 'grade' | 'aparencia' | 'chaoDe'>): number {
  const chao = chaoDe(quarto)
  return chao === null ? 0 : estranheza(aparencia, quarto + Math.round(dy) * grade.colunas + Math.round(dx), chao)
}

/** O que ela conhece em volta do bloco. */
export function quartosEmVolta({ grade, bloco, livre }: BuscaDoPasso): number[] {
  const volta = new Set<number>()
  for (const quarto of bloco) {
    const [coluna, linha] = [quarto % grade.colunas, Math.floor(quarto / grade.colunas)]
    for (let l = Math.max(0, linha - VOLTA); l <= Math.min(grade.linhas - 1, linha + VOLTA); l += 1) {
      for (let c = Math.max(0, coluna - VOLTA); c <= Math.min(grade.colunas - 1, coluna + VOLTA); c += 1) if (livre(l * grade.colunas + c)) volta.add(l * grade.colunas + c)
    }
  }
  return [...volta]
}

/** Px da cópia espalhados pelos quartos, em pares `x, y`. */
export function pxDosQuartos(quartos: readonly number[], quantos: number, grade: GradeDeQuartos, { largura, altura, escala }: CopiaPequena): number[] {
  const lado = grade.lado * escala
  return Array.from({ length: quartos.length === 0 ? 0 : quantos }, (_, i) => {
    const quarto = quartos[Math.floor((((i + 1) * RAZAO_AUREA) % 1) * quartos.length)]
    const x = ((quarto % grade.colunas) + ((i * 0.7548777) % 1)) * lado
    const y = (Math.floor(quarto / grade.colunas) + ((i * 0.5698403) % 1)) * lado
    return [Math.min(largura - 1, Math.floor(x)), Math.min(altura - 1, Math.floor(y))]
  }).flat()
}

/** O quanto o desenho em volta difere do que está a (dx, dy) dele; o que cai fora do conhecido pesa como diferente. */
export function diferenca(px: readonly number[], dx: number, dy: number, { grade, aparencia: { copia }, livre }: BuscaDoPasso): number {
  if (px.length === 0) return 0
  const lado = grade.lado * copia.escala
  const [soma, soma2] = [[0, 0, 0], [0, 0, 0]]
  let vistos = 0
  for (let i = 0; i < px.length; i += 2) {
    const [x, y] = [px[i] + dx, px[i + 1] + dy]
    if (x < 0 || y < 0 || x >= copia.largura || y >= copia.altura || !livre(Math.floor(y / lado) * grade.colunas + Math.floor(x / lado))) continue
    const [daqui, dali] = [(px[i + 1] * copia.largura + px[i]) * 4, (y * copia.largura + x) * 4]
    for (let canal = 0; canal < 3; canal += 1) {
      const d = copia.px[daqui + canal] - copia.px[dali + canal]
      soma[canal] += d
      soma2[canal] += d * d
    }
    vistos += 1
  }
  const semComparar = PESO.semComparar * (1 - vistos / (px.length / 2))
  if (vistos === 0) return semComparar
  const tom = Math.hypot(soma[0], soma[1], soma[2]) / vistos
  const desenho = Math.sqrt((soma2[0] + soma2[1] + soma2[2]) / vistos - tom * tom)
  return desenho + tom * PESO.tom + semComparar
}

const emCasas = (quartos: number): boolean => quartos % QUARTOS_POR_CASA === 0

interface Achado {
  readonly passo: Passo
  readonly nota: number
}

/** O melhor passo para o bloco; `null` = nenhum tapa quarto algum. */
export function melhorPasso(busca: BuscaDoPasso): Passo | null {
  const { grade, aparencia, bloco, livre } = busca
  const ladoNaCopia = grade.lado * aparencia.copia.escala
  const amostra = bloco.filter((_, i) => i % Math.ceil(bloco.length / QUARTOS_DA_AMOSTRA) === 0)
  const volta = quartosEmVolta(busca)
  const poucos = pxDosQuartos(volta, PX_DA_BUSCA, grade, aparencia.copia)
  const muitos = pxDosQuartos(volta, PX_DO_ACERTO, grade, aparencia.copia)

  /** Menor é melhor; o que passa do teto larga a conta no meio. */
  const nota = (passo: Passo, px: readonly number[], teto: number): number => {
    const doLugar = PESO.longe * Math.hypot(passo.dx, passo.dy) + (emCasas(passo.dx) && emCasas(passo.dy) ? 0 : PESO.foraDaGrade)
    let [doBloco, faltam] = [doLugar, 0]
    for (const quarto of amostra) {
      const fora = fonteLivre(quarto, passo, grade, livre) ? estranhezaDaFonte(quarto, passo, busca) : Infinity
      if (fora > 1) faltam += 1
      doBloco += (fora > 1 ? PESO.semTapar : PESO.foraDoChao * fora) / amostra.length
      if (doBloco >= teto) return Infinity
    }
    return faltam === amostra.length ? Infinity : doBloco + diferenca(px, Math.round(passo.dx * ladoNaCopia), Math.round(passo.dy * ladoNaCopia), busca)
  }

  const finalistas: Achado[] = []
  for (let dy = -ALCANCE; dy <= ALCANCE; dy += 1) {
    for (let dx = -ALCANCE; dx <= ALCANCE; dx += 1) {
      const teto = finalistas.length < FINALISTAS ? Infinity : finalistas[FINALISTAS - 1].nota
      const achado = { passo: { dx, dy }, nota: nota({ dx, dy }, poucos, teto) }
      if (achado.nota >= teto) continue
      const lugar = finalistas.findIndex((f) => f.nota > achado.nota)
      finalistas.splice(lugar === -1 ? finalistas.length : lugar, 0, achado)
      finalistas.length = Math.min(finalistas.length, FINALISTAS)
    }
  }

  const aoRedor = (melhor: Achado, { dx, dy }: Passo, pulo: number, pulos: number): Achado => {
    let achado = melhor
    for (let y = -pulos; y <= pulos; y += 1) {
      for (let x = -pulos; x <= pulos; x += 1) {
        const passo = { dx: dx + (x * pulo) / ladoNaCopia, dy: dy + (y * pulo) / ladoNaCopia }
        const desta = nota(passo, muitos, achado.nota)
        if (desta < achado.nota) achado = { passo, nota: desta }
      }
    }
    return achado
  }
  // Metade de um quarto para cada lado, em quatro pulos, e depois px a px em volta do melhor.
  const pulo = Math.max(1, Math.ceil(ladoNaCopia / 8))
  const [primeiro] = finalistas
  if (primeiro === undefined) return null
  const perto = finalistas.reduce((melhor, { passo }) => aoRedor(melhor, passo, pulo, 4), { passo: primeiro.passo, nota: Infinity })
  const { passo } = pulo === 1 ? perto : aoRedor(perto, perto.passo, 1, pulo - 1)
  const noQuarto = (d: number): number => (Math.abs(d - Math.round(d)) * ladoNaCopia <= QUASE_NO_QUARTO ? Math.round(d) : d)
  return { dx: noQuarto(passo.dx), dy: noQuarto(passo.dy) }
}
