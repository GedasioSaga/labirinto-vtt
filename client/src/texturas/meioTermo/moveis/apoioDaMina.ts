/**
 * APOIO DA MINA (22/12/2026, família "Mina" do item 16 do goal): as ferramentas de cavar deitadas no chão, vistas de
 * cima, que a picareta e pá monta em quatro arranjos: a picareta, a pá e a marreta.
 *
 * São ferramentas de meia casa, e a 64 px por casa o cabo tem 4 px: quem diz qual é qual é a PONTA. Por isso a cabeça da
 * picareta, a lâmina da pá e o bloco da marreta saem maiores do que na vida, e o cabo, claro e grosso, é só o que as liga.
 * O ferro é batido em planos: cada um tem o tom que a luz dá à inclinação dele (`claridade`), sem brilho de plástico.
 *
 * Cada ferramenta é desenhada em volta da origem, com a ponta para +x, e levada para o posto dela: a luz vem sempre de
 * cima à esquerda da imagem, em qualquer giro.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { caixa, menos, poligono, uniao, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Projecao } from './motor'
import { mancha } from './apoioDosCaixotes'
import { claridade, tingir, traco } from './apoioDosLivrosEPapeis'
import { ACO, coisaEm, cravo, FERRO, SOMBRA_DA_FERRAMENTA, type Coisa, type Posto } from './apoioDasMiudezasDeMesa'

/** A terra seca que fica na concha da pá. */
const TERRA: Rgb = [0x74, 0x5c, 0x42]
/** O ferro que a mão e a pedra não poliram: o pardo de ferrugem velha, fraco. */
const FERRUGEM_VELHA: Rgb = [0x7c, 0x5c, 0x48]
/** A sombra que a cabeça de uma ferramenta faz no cabo dela e no que estiver embaixo. */
const SOMBRA_DA_CABECA: Projecao = { dist: 1.7, forca: 0.42, suave: 0.8 }
/** A altura da ferramenta deitada (px): a sombra curta e firme que a descola do chão. */
const ALTURA_DA_FERRAMENTA = 2.8

/** O contorno de uma coisa comprida em x, dado pela meia largura em cada ponto. */
function deEixo(medidas: readonly Ponto[]): Ponto[] {
  return [...medidas.map(([x, m]): Ponto => [x, -m]), ...[...medidas].reverse().map(([x, m]): Ponto => [x, m])]
}

/** O grão do ferro batido e a ferrugem velha em manchas largas. */
function ferroBatido(px: number, py: number, s: Float32Array, sem: number, ferrugem: number): void {
  s[3] += ruido(px * 0.42 + sem, py * 0.42) * 0.13 + ruido(px * 1.3, py * 1.3 + sem) * 0.05
  tingir(s, FERRUGEM_VELHA, ferrugem * Math.max(0, Math.min(1, ruido(px * 0.2 + sem * 1.7, py * 0.2) * 3 + 0.3)))
}

// ---------- o cabo ----------

const VEIO = texturaDaClasse('madeira')
/** A madeira onde a mão pega: o pardo de suor e pó. */
const ENCARDIDO: Rgb = [0x6e, 0x56, 0x40]

/** O cabo: redondo, com o veio comprido, encardido onde a mão pega (de `x0` a `x1`) e perto do ferro (depois de `ferro`). */
function caboUsado(coisa: Coisa, forma: Forma, madeira: MaterialDaPeca, sem: number, [x0, x1, ferro]: readonly [number, number, number]): void {
  const uso = coisa.pintada((px, py, s) => {
    s[3] += ruido(px * 0.06 + sem, py * 1.5) * 0.24 + ruido(px * 0.24 + sem, py * 2.6) * 0.1
    const mao = Math.min(px - x0, x1 - px) / 4 + ruido(px * 0.4 + sem, py * 0.5) * 0.9
    const perto = (px - ferro) / 3 + ruido(px * 0.5, py * 0.6 + sem) * 0.8
    tingir(s, ENCARDIDO, 0.42 * Math.max(0, Math.min(1, Math.max(mao, perto))))
  })
  coisa.por(forma, madeira, {
    tabua: 0,
    bisel: 1.6,
    contorno: 0.24,
    tom: 0.92,
    semente: sem,
    projeta: SOMBRA_DA_FERRAMENTA,
    textura: (u, v, x, y, p, s, escala) => {
      VEIO?.(u, v, x, y, p, s, escala)
      uso(u, v, x, y, p, s, escala)
    },
  })
}

// ---------- a picareta ----------

/** Onde a cabeça cruza o cabo, até onde vai cada braço e quanto as pontas voltam para o lado do cabo. */
const CRUZA = 14.6
const BRACO = 12.4
const VOLTA_DO_BRACO = 0.042
/** Quanto cada plano da cabeça desce da crista para a beira. */
const QUEDA_DO_FERRO = 0.62
/** Daqui para a ponta o ferro é aço polido de bater na pedra. */
const COMECO_DO_ACO = 8.2

const eixoDaCabeca = (y: number): number => CRUZA - VOLTA_DO_BRACO * y * y

/** A meia grossura dos dois braços, do olho à ponta: o de cima acaba em bico, o de baixo abre na talhadeira. */
const BICO: readonly Ponto[] = [[0, 3.5], [2.6, 3.3], [4.2, 2.5], [7, 1.95], [9.6, 1.45], [11.4, 0.85], [BRACO, 0.3]]
const TALHADEIRA: readonly Ponto[] = [[0, 3.5], [2.6, 3.3], [4.2, 2.4], [7, 1.8], [9.2, 1.95], [11, 2.5], [11.9, 2.75]]

function cabecaDaPicareta(): Forma {
  const beira = (medidas: readonly Ponto[], lado: 1 | -1, q: 1 | -1): Ponto[] => medidas.map(([y, m]): Ponto => [eixoDaCabeca(y) + q * m, lado * y])
  return poligono([...beira(BICO, -1, -1).reverse(), ...beira(TALHADEIRA, 1, -1), ...beira(TALHADEIRA, 1, 1).reverse(), ...beira(BICO, -1, 1)])
}

/** A picareta, do pé do cabo (-20) ao alto da cabeça (17): 0,66 casa de cabo e a cabeça curva de 0,43, de duas pontas. */
export function picareta(c: ContextoDoMovel, cena: Cena, posto: Posto, cabo: MaterialDaPeca, sem: number): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra, luz, pintada } = coisa
  const haste = poligono(deEixo([[-20, 1.3], [-19.3, 1.95], [-17, 1.9], [-9, 1.5], [2, 1.55], [9, 1.95], [17, 2.2], [17.4, 1.9]]))
  const cabeca = cabecaDaPicareta()
  sombra(uniao(haste, cabeca), ALTURA_DA_FERRAMENTA)
  caboUsado(coisa, haste, cabo, sem, [-17, -5, 9])
  const [daFrente, deTras] = [claridade(luz, -QUEDA_DO_FERRO, 0), claridade(luz, QUEDA_DO_FERRO, 0)]
  por(cabeca, FERRO, {
    tabua: 0,
    bisel: 0.5,
    contorno: 0.2,
    metal: 0.04,
    semente: sem + 1,
    projeta: SOMBRA_DA_CABECA,
    textura: pintada((px, py, s, escala) => {
      const longe = Math.abs(py)
      ferroBatido(px, py, s, sem, 0.34)
      // A ponta que bate na pedra é clara e lisa.
      const aco = (longe - COMECO_DO_ACO + ruido(px * 0.5, py * 0.5 + sem) * 1.6) / 1.6
      if (aco > 0) tingir(s, ACO.rgb, 0.86 * Math.min(1, aco))
      // Os dois planos da crista, com o fio dela mais claro.
      const fora = px - eixoDaCabeca(py)
      const t = Math.max(-1, Math.min(1, fora * 2.2))
      s[3] += (daFrente * (1 + t) + deTras * (1 - t)) / 2 + 0.16 * traco(fora, 0.32, escala)
    }),
  })
  // O olho: a luva por onde o cabo passa, mais alta que os braços e afinando para o lado dele.
  por(poligono([[CRUZA - 5.4, -1.9], [CRUZA - 4.8, -2.2], [CRUZA - 1.6, -2.7], [CRUZA + 2.2, -2.5], [CRUZA + 2.9, -1.7], [CRUZA + 2.9, 1.7], [CRUZA + 2.2, 2.5], [CRUZA - 1.6, 2.7], [CRUZA - 4.8, 2.2], [CRUZA - 5.4, 1.9]]), FERRO, { tabua: 0, bisel: 1.5, contorno: 0.14, metal: 0.08, tom: 1.05, semente: sem + 2, projeta: { dist: 0.6, forca: 0.26, suave: 0.6 } })
}

// ---------- a pá ----------

/** A lâmina em gota: os ombros retos onde o pé empurra e a ponta gasta. */
const LAMINA: readonly Ponto[] = [
  [4.8, -1.8], [4.9, -4.8], [6, -6], [9.4, -6.5], [13, -5.7], [16.4, -4.1], [19.2, -1.9], [20.6, 0],
  [19.2, 1.9], [16.4, 4.1], [13, 5.7], [9.4, 6.5], [6, 6], [4.9, 4.8], [4.8, 1.8],
]
/** O fundo da concha e a inclinação das paredes dela. */
const FUNDO_DA_CONCHA = 12.4
const INCLINA_DA_CONCHA = 0.95

/** A pá, da empunhadura (-22) à ponta da lâmina (20,6): 0,76 casa, com a lâmina em gota de 0,28. */
export function pa(c: ContextoDoMovel, cena: Cena, posto: Posto, cabo: MaterialDaPeca, sem: number): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra, luz, pintada } = coisa
  const haste = poligono(deEixo([[-17, 1.6], [-8, 1.65], [0.5, 1.8], [2, 1.8]]))
  const lamina = mancha(LAMINA)
  const garfo = menos(poligono([[-21.8, -4.4], [-20.6, -4.6], [-14.6, -1.7], [-14.6, 1.7], [-20.6, 4.6], [-21.8, 4.4]]), poligono([[-20.2, -2.7], [-16.6, -0.75], [-16.6, 0.75], [-20.2, 2.7]]))
  sombra(uniao(haste, uniao(lamina, garfo)), ALTURA_DA_FERRAMENTA)
  caboUsado(coisa, haste, cabo, sem, [-13, -5, 1])
  por(garfo, FERRO, { tabua: 0, bisel: 0.8, contorno: 0.24, metal: 0.12, tom: 1.02, semente: sem + 1 })
  por(caixa(-22.9, -4.9, -20.3, 4.9, 1.1), cabo, { tabua: 0, bisel: 1.1, contorno: 0.26, tom: 0.94, eixo: Math.PI / 2, semente: sem + 2, projeta: { dist: 0.8, forca: 0.34, suave: 0.5 } })
  por(lamina, FERRO, {
    tabua: 0,
    bisel: 0.4,
    contorno: 0.18,
    metal: 0,
    tom: 1.18,
    semente: sem + 3,
    projeta: { dist: 0.8, forca: 0.3, suave: 0.6 },
    textura: pintada((px, py, s, escala) => {
      const funda = -lamina.d(px, py)
      ferroBatido(px, py, s, sem + 9, 0.3)
      // A terra que secou no fundo, com a beira solta.
      const terra = 1.15 - Math.hypot((px - 11) / 5.4, py / 3.6) + ruido(px * 0.34 + sem, py * 0.34) * 1.5
      tingir(s, TERRA, 0.7 * Math.max(0, Math.min(1, terra * 2.2)))
      s[3] += claridade(luz, (INCLINA_DA_CONCHA * 0.6 * (px - FUNDO_DA_CONCHA)) / 8, (INCLINA_DA_CONCHA * py) / 6.4)
      // O fio gasto da ponta: aço claro na beira.
      if (px > 9) tingir(s, ACO.rgb, 0.9 * traco(funda - 0.5, 0.75, escala) * Math.min(1, (px - 9) / 3))
    }),
  })
  // A luva que segura o cabo e desce pela lâmina num espinhaço.
  por(poligono(deEixo([[-2.6, 2], [3, 2.15], [6.4, 1.8], [10.6, 0.7], [12, 0.25]])), FERRO, { tabua: 0, bisel: 1.1, contorno: 0.22, metal: 0.14, tom: 1.08, semente: sem + 4, projeta: { dist: 0.8, forca: 0.32, suave: 0.5 } })
  cravo(por, -0.8, 0, 0.6, ACO, sem + 5)
  cravo(por, 2.4, 0, 0.6, ACO, sem + 6)
}

// ---------- a marreta ----------

/** A marreta, do pé do cabo (-20) à face de cima (18,4): o bloco de ferro grande, de duas faces de bater. */
export function marreta(c: ContextoDoMovel, cena: Cena, posto: Posto, cabo: MaterialDaPeca, sem: number): void {
  const coisa = coisaEm(c, cena, posto)
  const { por, sombra, luz, pintada } = coisa
  const haste = poligono(deEixo([[-20, 1.4], [-19.3, 2], [-16, 1.95], [-6, 1.55], [6, 1.6], [18, 1.9], [19, 1.5]]))
  const bloco = poligono([[9.8, -4.6], [10.5, -5.6], [10.5, -7.2], [16.4, -7.2], [16.4, -5.6], [17.1, -4.6], [17.1, 4.6], [16.4, 5.6], [16.4, 7.2], [10.5, 7.2], [10.5, 5.6], [9.8, 4.6]])
  sombra(uniao(haste, bloco), ALTURA_DA_FERRAMENTA * 1.5)
  caboUsado(coisa, haste, cabo, sem, [-17, -5, 6])
  por(bloco, FERRO, {
    tabua: 0,
    bisel: 1.5,
    contorno: 0.22,
    metal: 0.06,
    semente: sem + 1,
    projeta: { dist: 2.4, forca: 0.44, suave: 0.9 },
    textura: pintada((px, py, s, escala) => {
      ferroBatido(px, py, s, sem, 0.3)
      // O pescoço chanfrado entre o corpo do bloco e cada face de bater.
      s[3] += claridade(luz, 0, py > 4.6 ? -0.45 : py < -4.6 ? 0.45 : 0) - 0.1 * traco(Math.abs(py) - 4.6, 0.35, escala)
    }),
  })
  // As duas faces de bater, polidas e um pouco amassadas para fora.
  for (const lado of [-1, 1]) {
    por(caixa(10, lado > 0 ? 6 : -7.7, 16.8, lado > 0 ? 7.7 : -6, 0.5), ACO, { tabua: 0, bisel: 0.6, contorno: 0.16, metal: 0.06, tom: 0.95, semente: sem + 3 + lado })
  }
}
