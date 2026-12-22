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
import { cadeia, capsula, elipse, poligono, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type Cena, type Textura } from '../motor'
import { madeiraCrua, mancha } from '../apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO, type Coisa } from '../apoioDasMiudezasDeMesa'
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
/** O montinho de terra em volta da entrada (px, a partir dela): o contorno, o alto e os raios do bojo dele. */
const MONTINHO: readonly Ponto[] = [[-6.2, -1.2], [-4.8, -5], [-0.6, -7.2], [4.4, -6.9], [8.6, -4.8], [10.6, -0.6], [9, 4], [4.8, 6.7], [-0.4, 7.3], [-4.8, 5.2]]
const ALTO_DO_MONTINHO: Ponto = [2, 0]
const RAIOS_DO_MONTINHO: Ponto = [9, 7.4]
/** A beira do montinho que fica por cima da lâmina: ela some DENTRO da terra, não atrás de um risco. */
const BEIRA: readonly Ponto[] = [[-1.2, -1.2], [-0.4, -2.8], [1.6, -4], [4.4, -3.4], [6, -0.4], [4.8, 3.2], [2, 4.1], [-0.8, 3], [-0.2, 1.6], [-1.8, 0.4]]
/** Os torrões e as migalhas que a lâmina jogou em volta: [x, y, raio]. */
const TORROES: readonly (readonly [number, number, number])[] = [[-3.2, -5.6, 1.6], [3.4, -6.2, 1.9], [8.4, -3, 1.6], [7.4, 4, 1.9], [0.8, 6.4, 1.6], [-5.2, 4, 1.2], [11.6, -5.4, 0.7], [12.2, 1.8, 0.9], [10, 6.8, 0.7], [-7.8, -3.8, 0.8], [-7.4, 6.4, 0.6], [5.2, 8.6, 0.7], [-1.8, -8.8, 0.6], [13.8, -1.8, 0.5]]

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

/** Um torrão: a pedra de terra de sete lados, que caiu de qualquer jeito. */
function torrao(q: Arsenal, x: number, y: number, r: number, sem: number): void {
  const { por, sombra, luz, pintada } = postaEm(q, { x: ENTRADA[0] + x, y: ENTRADA[1] + y, ang: hash(sem, 1, 990) * 6 })
  const LADOS = 7
  const forma = poligono(Array.from({ length: LADOS }, (_, i): Ponto => {
    const a = ((i + (hash(i, sem, 991) - 0.5) * 0.7) / LADOS) * Math.PI * 2
    const longe = r * (0.82 + 0.34 * hash(i, sem, 992))
    return [Math.cos(a) * longe * 1.1, Math.sin(a) * longe * 0.86]
  }))
  sombra(forma, r * 0.9, 0.3)
  por(forma, TERRA, {
    bisel: r * 0.42,
    contorno: 0.12,
    tom: 0.96 + 0.14 * hash(sem, 2, 993),
    semente: sem,
    projeta: { dist: r * 0.4, forca: 0.32, suave: 0.6 },
    textura: pintada((px, py, s) => {
      s[3] += contida(claridade(luz, (-0.24 * px) / r, (-0.24 * py) / r) + ruido(px * 0.9 + sem, py * 0.9) * 0.24 + ruido(px * 2.2, py * 2.2 + sem) * 0.14)
    }),
  })
}

/** Terra solta com o bojo do montinho: o lado da luz claro, o outro fundo, e o grão por cima. */
function texturaDaTerra({ luz, pintada }: Coisa): Textura {
  const [mx, my] = ALTO_DO_MONTINHO
  const [rx, ry] = RAIOS_DO_MONTINHO
  return pintada((px, py, s) => {
    const [dx, dy] = [(px - mx) / rx, (py - my) / ry]
    // O passo do montinho é mais forte a meio caminho: no alto e na beira a terra fica quase deitada.
    const passo = 1.5 * Math.exp(-1.6 * (dx * dx + dy * dy))
    const grao = ruido(px * 0.9, py * 0.9 + 3) * 0.24 + ruido(px * 2.1 + 5, py * 2.1) * 0.2
    s[3] += contida(claridade(luz, -passo * dx, -passo * dy) + grao)
  })
}

/** O chão que a lâmina abriu: o montinho e, em volta, o que ela jogou. */
function terraRevolvida(q: Arsenal): void {
  const coisa = postaEm(q, { x: ENTRADA[0], y: ENTRADA[1], ang: 0 })
  coisa.sombra(mancha(MONTINHO), 2.4, 0.3)
  coisa.por(mancha(MONTINHO), TERRA, { bisel: 0, contorno: 0, alfa: 0.96, suave: 1.5, tom: 0.94, semente: 9680, textura: texturaDaTerra(coisa) })
  // A fenda dos dois lados da lâmina.
  for (const lado of [-1, 1]) coisa.por(capsula(-5, lado * 3.2, 1, lado * 2.6, 0.8), TERRA, { bisel: 0, contorno: 0, tom: 0.6, alfa: 0.62, suave: 0.7, semente: 9681 })
  TORROES.forEach(([x, y, r], i) => torrao(q, x, y, r, 9690 + i))
}

/** A beira que cobre o fim da lâmina, com dois torrões em cima dela. */
function beiraDaTerra(q: Arsenal): void {
  const coisa = postaEm(q, { x: ENTRADA[0], y: ENTRADA[1], ang: 0 })
  coisa.por(mancha(BEIRA), TERRA, { bisel: 0.8, contorno: 0.1, tom: 0.98, semente: 9682, projeta: { dist: 1.2, forca: 0.44, suave: 0.6 }, textura: texturaDaTerra(coisa) })
  torrao(q, 1.6, -2.6, 1.3, 9710)
  torrao(q, 3.6, 1.6, 1.7, 9711)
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
    beiraDaTerra({ ...q, emCima: true })
  }),
}
