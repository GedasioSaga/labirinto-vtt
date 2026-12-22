/**
 * As VERSÕES da arma largada (22/12/2026, item 16 do goal): a 1ª, a espada reta, é o desenho de `../armaLargada.ts`.
 *
 * - `curva`: o alfanje, a lâmina em arco que alarga antes da ponta, a guarda em S e o punho de pé dobrado.
 * - `adaga`: a lâmina curta em cunha. Metade do tamanho da espada, no meio da mesma pegada.
 * - `duasAdagas`: uma por cima da outra, num X deitado: um cabo em cada ponta da pegada e as lâminas cruzadas no meio.
 * - `machado`: a meia-lua clara do gume numa ponta do cabo comprido.
 * - `facao`: a lâmina larga de um fio só, sem guarda, o cabo de madeira com três rebites e a laçada de corda.
 * - `besta`: armada, com o virote na canaleta. O T do arco e o V da corda dizem o que é.
 * - `cravada`: a espada fincada e tombada para um lado: o punho, a guarda e um palmo de lâmina que some na terra.
 */
import { hash } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { cadeia, elipse, poligono, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type Cena } from '../motor'
import { madeiraCrua, mancha } from '../apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO } from '../apoioDasMiudezasDeMesa'
import { ADAGA, besta, comprimento, contida, espada, ESPADA_LARGA, espadaCurva, facao, machado, postaEm, type Arsenal } from '../apoioDasArmas'
import { PEGADA_DA_ARMA } from '../armaLargada'
import type { VersoesDesenhadas } from '.'

/** Uma versão com o arsenal pronto: a madeira do cabo crua e o escuro neutro do ferro. */
function comArsenal(c: ContextoDoMovel, cena: Cena, desenhar: (q: Arsenal) => void): void {
  cena.corDoPiso = ESCURO_DO_FERRO
  noTamanho(c, cena, PEGADA_DA_ARMA, (alvo) => desenhar({ c, cena: alvo, metal: c.m.metal, cabo: madeiraCrua(c.m.cabo) }))
}

// ---------- a espada cravada ----------

/** Onde a lâmina entra na terra, e quanto a espada sobe por px que se afasta dali (ela está tombada, quase deitada). */
const ENTRADA: Ponto = [6.2, 0]
const SOBE = 0.78
/** Quanto da lâmina fica à vista, da guarda à terra (px): o palmo que diz "cravada", e não "caída". */
const PALMO = 11.5
const TERRA = liso([0x84, 0x6a, 0x54])
/** A terra mexida em volta da entrada, rente ao chão (px, a partir dela). */
const MEXIDA: readonly Ponto[] = [[-7.6, -1], [-6.4, -4.8], [-1.8, -6.6], [3.4, -6.4], [8, -4.4], [9.6, 0.4], [7.8, 4.8], [2.6, 6.8], [-3.2, 6.6], [-6.8, 3.8]]
/** Os torrões que a lâmina levantou, de trás para a frente: [x, y, raio]. Os miúdos, soltos em volta, são poucos. */
const TORROES: readonly (readonly [number, number, number])[] = [[-4.4, -4.4, 1.7], [-5, 4, 1.8], [-0.6, -4.9, 2.4], [-1, 4.8, 2.3], [3.8, -4.3, 2.7], [3.6, 4.5, 2.6], [6.9, -1.4, 2.5], [6.7, 2.4, 2.2], [9.7, -3.8, 0.9], [10.3, 1.6, 0.8], [-8, 2.6, 0.7]]
/** Os da frente, que cobrem o fim da lâmina: ela some DENTRO da terra, não atrás de um risco. */
const NA_FRENTE: readonly (readonly [number, number, number])[] = [[1.3, -2.2, 2.4], [1.5, 2.1, 2.5], [4, 0, 2.6]]

/** A sombra de uma espada que sai do chão: cada pedaço cai mais longe quanto mais alto está. */
function sombraDaCravada(c: ContextoDoMovel, cena: Cena, guarda: number, pomo: number, meiaGuarda: number): void {
  // O chão cai para baixo à direita da IMAGEM: no referencial da peça girada, o passo gira ao contrário.
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const passo = Math.hypot(SOMBRA_X, SOMBRA_Y) / Math.hypot(lx, ly)
  const cai = (x: number, y: number): Ponto => {
    const z = (ENTRADA[0] - x) * SOBE
    return [x - lx * passo * z, y - ly * passo * z]
  }
  const PEDACOS = 6
  for (let i = 0; i < PEDACOS; i += 1) {
    const x = (t: number): number => ENTRADA[0] + (pomo - ENTRADA[0]) * t
    const [a, b] = [i / PEDACOS, (i + 1) / PEDACOS]
    cena.sombras.push({ forma: cadeia([cai(x(a), 0), cai(x(b), 0)], 1.5), z: 0, forca: 0.36 - 0.02 * i, suave: 0.6 + 0.18 * i })
  }
  cena.sombras.push({ forma: cadeia([cai(guarda, -meiaGuarda), cai(guarda, meiaGuarda)], 1.2), z: 0, forca: 0.32, suave: 1 })
  const [px, py] = cai(pomo, 0)
  cena.sombras.push({ forma: elipse(px, py, 2.2, 2.2), z: 0, forca: 0.26, suave: 1.6 })
}

/**
 * Um torrão: a placa de terra de seis lados que a lâmina levantou, comprida para fora e caída para longe dela. Redondo e
 * abaulado, um montinho deles lia como feijão.
 */
function torrao(q: Arsenal, x: number, y: number, r: number, sem: number): void {
  const { por, sombra, luz, pintada } = postaEm(q, { x: ENTRADA[0] + x, y: ENTRADA[1] + y, ang: Math.atan2(y, x) + (hash(sem, 1, 990) - 0.5) * 0.7 })
  const LADOS = 6
  const forma = poligono(Array.from({ length: LADOS }, (_, i): Ponto => {
    const a = ((i + 0.5 + (hash(i, sem, 991) - 0.5) * 0.7) / LADOS) * Math.PI * 2
    const longe = r * (0.86 + 0.32 * hash(i, sem, 992))
    return [Math.cos(a) * longe * 1.14, Math.sin(a) * longe * 0.86]
  }))
  sombra(forma, r * 0.9, 0.3)
  por(forma, TERRA, {
    bisel: Math.min(0.8, r * 0.34),
    contorno: 0.14,
    tom: 0.94 + 0.14 * hash(sem, 2, 993),
    semente: sem,
    projeta: { dist: r * 0.32, forca: 0.32, suave: 0.6 },
    textura: pintada((px, py, s) => {
      s[3] += contida(claridade(luz, -0.42, 0) + ruido(px * 0.9 + sem, py * 0.9) * 0.24 + ruido(px * 2.2, py * 2.2 + sem) * 0.14)
    }),
  })
}

/** O chão que a lâmina abriu: a terra mexida e os torrões levantados. Racha riscada em volta lia como raiz. */
function terraRevolvida(q: Arsenal): void {
  const { por, pintada } = postaEm(q, { x: ENTRADA[0], y: ENTRADA[1], ang: 0 })
  por(mancha(MEXIDA), TERRA, {
    bisel: 0,
    contorno: 0,
    alfa: 0.94,
    suave: 2.2,
    tom: 0.86,
    semente: 9680,
    textura: pintada((px, py, s) => {
      s[3] += ruido(px * 0.8, py * 0.8 + 3) * 0.3 + ruido(px * 2, py * 2) * 0.16 - 0.2 * Math.max(0, 1 - Math.hypot(px, py) / 5)
    }),
  })
  TORROES.forEach(([x, y, r], i) => torrao(q, x, y, r, 9690 + i))
}

export const versoesDaArmaLargada: VersoesDesenhadas = {
  curva: (c, cena) => comArsenal(c, cena, (q) => espadaCurva(q, { x: 5.1, y: 1.1, ang: 0.06 }, 9610)),
  adaga: (c, cena) => comArsenal(c, cena, (q) => espada(q, { x: 0, y: 0, ang: 0, k: 1.3 }, ADAGA, 9620)),
  duasAdagas: (c, cena) => comArsenal(c, cena, (q) => {
    // Um cabo de cada lado: com os dois do mesmo lado, as guardas se encostavam e davam um nó de latão.
    espada(q, { x: 4.6, y: -0.8, ang: Math.PI + 0.5, k: 1.22 }, ADAGA, 9630)
    espada({ ...q, emCima: true, doChao: 0 }, { x: -4.6, y: -0.8, ang: -0.5, k: 1.22 }, ADAGA, 9640)
  }),
  machado: (c, cena) => comArsenal(c, cena, (q) => machado(q, { x: 1.8, y: 4.2, ang: 0 }, 9650)),
  facao: (c, cena) => comArsenal(c, cena, (q) => facao(q, { x: 0, y: -0.4, ang: 0, k: 1.08 }, 9660)),
  besta: (c, cena) => comArsenal(c, cena, (q) => besta(q, { x: 0, y: 0, ang: 0 }, 9666)),
  cravada: (c, cena) => comArsenal(c, cena, (q) => {
    const f = { ...ESPADA_LARGA, lamina: PALMO + 5, sulco: 1 }
    // Da ponta do pomo à guarda.
    const tras = comprimento(f) - f.lamina
    const guarda = ENTRADA[0] - PALMO
    const pomo = guarda - tras + f.pomo
    sombraDaCravada(c, q.cena, guarda, pomo, f.guarda)
    terraRevolvida(q)
    // A espada não deita no chão: a sombra dela é a de cima, e não a de coisa pousada.
    espada({ ...q, emCima: true }, { x: (guarda - tras + ENTRADA[0] + 5) / 2, y: 0, ang: 0 }, f, 9670)
    NA_FRENTE.forEach(([x, y, r], i) => torrao({ ...q, emCima: true }, x, y, r, 9710 + i))
  }),
}
