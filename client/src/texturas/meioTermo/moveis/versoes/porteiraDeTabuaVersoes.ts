/**
 * As versões da PORTEIRA DE TÁBUA (22/12/2026, item 16 do goal, família "Horta e quintal"). A 1ª, fechada, é
 * `montarPorteiraDeTabua`; aqui ficam as outras três, com os mourões no mesmo lugar (trocar a versão não mexe na emenda):
 *
 * - ABERTA: a folha girou na dobradiça e parou em diagonal, com o arco que ela raspou na terra. Ela PASSA DA PEGADA para a
 *   frente, como a tampa do alçapão aberto: a pegada é a da linha da cerca, e o mestre gira a peça para escolher o lado;
 * - DUPLA, DE CARROÇA: duas folhas escancaradas, cada uma no seu mourão, e os dois sulcos de roda passando no meio. Quase
 *   fechadas, a esta largura, liam como uma viga quebrada. Também passam da pegada para a frente. Esticada para três
 *   casas, é a entrada da fazenda;
 * - CAÍDA, COM A DOBRADIÇA SOLTA: a folha deitada no chão. É a única em que se vê a porteira inteira: as quatro tábuas, as
 *   duas travessas e a mão-francesa.
 */
import type { VersoesDesenhadas } from '.'
import { hash, limitar01, passoSuave, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { caixa, elipse, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena, type Textura } from '../motor'
import { porBuraco, porCavacos, porLascas, porViga, tonsDaCerca, type TonsDaCerca } from '../apoioDasCercas'
import { liso } from '../apoioDosLivrosEPapeis'
import { ALTURA_DA_FOLHA, aoComprido, ESCURO_DA_CERCA, porArgola, porDobradica, porFolhaDaPorteira, porMourao, TABUA_RETA, vaoDaPorteira, type Folha } from '../porteiraDeTabua'

/** A terra raspada, na cor do caminho, e a que a folha empurrou. */
const TERRA_RASPADA: Rgb = [0x8a, 0x70, 0x56]
const TERRA_SOLTA: Rgb = [0x74, 0x5c, 0x46]

// ---------- aberta ----------

/** Quanto a folha abriu (rad) e de que raio em diante ela raspa o chão, em fração do comprimento. */
const ABRIU = 0.86
const RASPA_DESDE = 0.42
/** A faixa que a ponta raspou, a parte funda do arco: de onde até onde, em fração do comprimento. */
const FAIXA = [0.85, 1] as const

/**
 * O arco que a folha raspou na terra ao abrir: a faixa da ponta, inteira de um lado ao outro, e uns riscos fracos por dentro.
 * É a faixa que se lê de longe, como o arco de porta de uma planta; só com os riscos, ele parecia um feixe de palha.
 */
function porArcoRaspado(c: ContextoDoMovel, cena: Cena, [px, py]: Ponto, comprida: number, abriu: number): void {
  const forma: Forma = {
    b: [px + comprida * RASPA_DESDE * Math.cos(abriu) * 0.6, py - 4, px + comprida + 3, py + comprida * Math.sin(abriu) + 4],
    d: (x, y) => {
      const h = Math.hypot(x - px, y - py)
      return Math.max(h - comprida - 2, comprida * RASPA_DESDE - h)
    },
  }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const [dx, dy] = [x - px, y - py]
    const a = Math.atan2(dy, dx)
    const k = Math.hypot(dx, dy) / comprida + 0.035 * ruido(a * 7, 2.3) + 0.02 * ruido(x * 0.6, y * 0.6)
    const nua = 0.74 + 0.7 * ruido(x * 0.17 + 3, y * 0.17)
    const naFaixa = passoSuave(FAIXA[0] - 0.03, FAIXA[0] + 0.03, k) * passoSuave(FAIXA[1] + 0.02, FAIXA[1] - 0.03, k) * passoSuave(0.01, 0.2, a + 0.12 * ruido(k * 40, 7)) * passoSuave(abriu + 0.05, abriu - 0.04, a)
    // Por dentro, cada risco é um pedaço de arco, que começa e acaba num lugar dele.
    const t = (k * comprida) / 3.1
    const n = Math.floor(t)
    const [de, ate] = [0.06 + 0.34 * hash(n, 1, 801), abriu - 0.04 - 0.2 * hash(n, 2, 801)]
    const risco = passoSuave(1, 0.3, Math.abs(t - n - 0.5) * 2) * passoSuave(de - 0.1, de + 0.14, a) * passoSuave(ate + 0.08, ate - 0.06, a) * passoSuave(RASPA_DESDE, 0.76, k) * passoSuave(FAIXA[0] + 0.02, FAIXA[0] - 0.02, k)
    // A faixa é funda: a beira de dentro dá as costas para a luz e a terra levantada na de fora olha para ela. Só com a cor,
    // o arco sumia no chão de terra.
    const [dentro, fora] = [(k - FAIXA[0] - 0.02) / 0.026, (k - FAIXA[1] + 0.02) / 0.022]
    s[3] += 0.2 * ruido(x * 0.45, y * 0.45) - 0.05 * naFaixa - 0.27 * Math.exp(-dentro * dentro) + 0.3 * Math.exp(-fora * fora)
    s[5] = Math.min(0.88, Math.max(0, nua * (0.95 * naFaixa + 0.4 * risco)))
  }
  cena.partes.push(c.peca(forma, liso(TERRA_RASPADA), { bisel: 0, contorno: 0, semente: 3, textura }))
}

/** O que a folha empurrou: uns torrões chatos, encostados na ponta dela. */
function porTerraEmpurrada(c: ContextoDoMovel, cena: Cena, [px, py]: Ponto, comprida: number, rumo: number): void {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u: number, v: number): Ponto => [px + u * co - v * si, py + u * si + v * co]
  for (let i = 0; i < 7; i += 1) {
    const u = comprida * (0.66 + 0.34 * hash(i, 1, 802))
    const [x, y] = em(u, 4.6 + 2.6 * hash(i, 2, 802) ** 2)
    const r = 0.7 + 0.8 * hash(i, 3, 802)
    const forma = elipse(x, y, r * 1.2, r)
    cena.sombras.push({ forma, z: 1.8, forca: 0.3, suave: 0.8 })
    cena.partes.push(c.peca(forma, liso(TERRA_SOLTA), { bisel: r * 0.7, contorno: 0.1, tom: 0.9 + 0.3 * hash(i, 4, 802), semente: 4 + i }))
  }
}

const aberta = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const { mourao, livre } = vaoDaPorteira(c)
  const pino: Ponto = [-livre / 2 + 0.6, 1.6]
  const folha: Folha = { pino, rumo: ABRIU, comprida: livre - 2, sem: TABUA_RETA, alto: ALTURA_DA_FOLHA * c.g }
  porArcoRaspado(c, cena, pino, folha.comprida, ABRIU)
  porTerraEmpurrada(c, cena, pino, folha.comprida, ABRIU)
  porFolhaDaPorteira(c, cena, tons, folha)
  porDobradica(c, cena, folha)
  porMourao(c, cena, tons, -mourao, 0, 33)
  porMourao(c, cena, tons, mourao, 0.3, 47)
  // A argola ficou no mourão dela, caída para dentro.
  porArgola(c, cena, mourao, 0.3, 8.4, 2)
})

// ---------- dupla, de carroça ----------

/** Quanto cada folha abriu (rad): uma mais do que a outra. */
const ESCANCARADA = [1.18, 1.42] as const

/** Os sulcos de roda: a que distância do meio, em fração do vão, a meia largura e até onde eles vão, para trás e para a frente (px). */
const DO_MEIO = 0.2
const MEIA_RODA = 2.5
const DE_TRAS = -30
const PARA_A_FRENTE = 36

/** Os dois sulcos que a carroça deixou, atravessando a linha da cerca e sumindo dos dois lados. */
function porSulcosDeRoda(c: ContextoDoMovel, cena: Cena, livre: number): void {
  for (const l of [-1, 1]) {
    const x0 = l * livre * DO_MEIO
    const forma = caixa(x0 - 6, DE_TRAS, x0 + 6, PARA_A_FRENTE)
    const textura: Textura = (_u, _v, x, y, _p, s) => {
      const d = x - x0 - 2.4 * ruido(y * 0.06 + l * 9, 3.3)
      const k = Math.abs(d) / MEIA_RODA
      const some = passoSuave(DE_TRAS, DE_TRAS + 20, y + 9 * ruido(x * 0.4, l * 5)) * passoSuave(PARA_A_FRENTE, PARA_A_FRENTE - 22, y + 9 * ruido(x * 0.4, l * 5 + 9))
      // O fundo do sulco, e a beira de terra que a roda levantou, clara do lado da luz.
      const beira = passoSuave(0.75, 1.1, k) * passoSuave(1.85, 1.25, k)
      s[3] += -0.1 * passoSuave(1, 0.35, k) + beira * (d > 0 ? 0.2 : 0) + 0.3 * ruido(x * 0.6, y * 0.2 + 5)
      s[5] = some * (0.7 * passoSuave(1.25, 0.7, k) + 0.4 * beira) * limitar01(0.8 + 1.5 * ruido(x * 0.24 + 7, y * 0.13 + l * 3))
    }
    cena.partes.push(c.peca(forma, liso(TERRA_RASPADA), { bisel: 0, contorno: 0, semente: 5 + l, textura }))
  }
}

const dupla = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const { mourao, livre } = vaoDaPorteira(c)
  porSulcosDeRoda(c, cena, livre)
  const comum = { comprida: livre / 2 - 1, alto: ALTURA_DA_FOLHA * c.g }
  for (const folha of [
    { ...comum, pino: [-livre / 2 + 0.5, 1.4], rumo: ESCANCARADA[0], sem: TABUA_RETA },
    { ...comum, pino: [livre / 2 - 0.5, 1.4], rumo: Math.PI - ESCANCARADA[1], sem: 11 },
  ] satisfies Folha[]) {
    porFolhaDaPorteira(c, cena, tons, folha)
    porDobradica(c, cena, folha, 11)
  }
  porMourao(c, cena, tons, -mourao, 0, 33)
  porMourao(c, cena, tons, mourao, 0.3, 47)
})

// ---------- caída ----------

/** A folha deitada: a altura dela (px), a grossura da tábua e quanto ela virou (rad). */
const DEITADA = { alta: 19.4, tabua: 4.1, virou: 0.075, alto: 5 } as const

/** A porteira inteira, de face: as quatro tábuas, uma delas partida, as duas travessas e a mão-francesa. */
function porFolhaDeitada(c: ContextoDoMovel, cena: Cena, tons: TonsDaCerca, [x0, y0]: Ponto, comprida: number): void {
  const [co, si] = [Math.cos(DEITADA.virou), Math.sin(DEITADA.virou)]
  const em = (u: number, v: number): Ponto => [x0 + u * co - v * si, y0 + u * si + v * co]
  const { alta, tabua, alto } = DEITADA
  const [a, passo] = [comprida / 2, (alta - tabua) / 3]
  const NO_CHAO = { suave: 1.4, forca: 0.36 }
  for (let i = 0; i < 4; i += 1) {
    const v = -alta / 2 + tabua / 2 + i * passo
    const sobra = (hash(i, 3, 803) - 0.5) * 2.4
    if (i === 2) {
      // Esta partiu na queda.
      porLascas(c, cena, tons, { x: em(-a * 0.16, v)[0], y: em(-a * 0.16, v)[1], rumo: DEITADA.virou, meia: tabua * 0.42, comprida: 6, sem: 71 })
      porViga(c, cena, tons, { de: em(-a + sobra, v), ate: em(-a * 0.16, v), larg: tabua, z: alto, sombra: NO_CHAO, sem: 80 + i * 7, claro: 0.42, partida: [false, true] })
      porViga(c, cena, tons, { de: em(a * 0.12, v + 1.3), ate: em(a - 0.6, v), larg: tabua, z: alto, sombra: NO_CHAO, sem: 83 + i * 7, claro: 0.42, partida: [true, false] })
      continue
    }
    porViga(c, cena, tons, { de: em(-a + sobra, v), ate: em(a + sobra * 0.5, v), larg: tabua, z: alto, sombra: NO_CHAO, sem: 80 + i * 7, claro: 0.42 + 0.3 * (hash(i, 4, 803) - 0.5) })
  }
  const PREGADA = { dist: 1.5, forca: 0.44, suave: 0.8 } as const
  const b = alta / 2 + 0.7
  porViga(c, cena, tons, { de: em(-a + 8.4, b - 4), ate: em(a - 9, -b + 4), larg: 3.9, z: alto + 2, sombra: NO_CHAO, sem: 103, claro: 0.24, tom: 0.95, projeta: PREGADA })
  for (const l of [-1, 1]) {
    const u = l * (a - 6)
    porViga(c, cena, tons, { de: em(u, -b), ate: em(u + l * 0.3, b), larg: 4.6, z: alto + 2, sombra: NO_CHAO, sem: 107 + l, claro: 0.5, projeta: PREGADA })
    for (let i = 0; i < 4; i += 1) cena.partes.push(c.peca(elipse(...em(u + (i % 2 === 0 ? -0.7 : 0.7), -alta / 2 + tabua / 2 + i * passo), 0.68, 0.68), c.m.ferragens, { bisel: 0.6, contorno: 0, metal: 0.2, tom: 0.7, semente: 16 }))
  }
}

const caida = aoComprido((c, cena) => {
  cena.corDoPiso = ESCURO_DA_CERCA
  const tons = tonsDaCerca(c.m.madeira)
  const { mourao, livre } = vaoDaPorteira(c)
  porCavacos(c, cena, tons, [[-livre * 0.06, 9.6, 8, 3], [-livre * 0.42, -6, 4, 3]], 360)
  porFolhaDeitada(c, cena, tons, [1.6, 0.4], livre - 1)
  // A cinta soltou do mourão: ficou presa à folha por um cravo só, torta.
  porDobradica(c, cena, { pino: [-livre / 2 + 3.4, -9.6], rumo: 0.52 }, 14.5)
  // No mourão, só a chapa com o pino vazio. O outro cedeu para fora.
  porBuraco(c, cena, mourao - 5.4, 1.4, 5.6, 6.6, 9)
  porMourao(c, cena, tons, -mourao, 0, 33)
  const chapa: Forma = poligono([[-mourao + 4.4, -2.4], [-mourao + 7.9, -1.9], [-mourao + 7.9, 1.5], [-mourao + 4.4, 2]])
  cena.partes.push(c.peca(chapa, c.m.ferragens, { bisel: 0.7, contorno: 0.24, tom: 0.86, metal: 0.26, semente: 17, projeta: { dist: 1, forca: 0.4, suave: 0.7 } }))
  porViga(c, cena, tons, { de: [mourao, 0.4], ate: [mourao - 6.6, 1.6], larg: 11.6, z: 12, sem: 49, flanco: 0.36, tom: 0.84 })
  porMourao(c, cena, tons, mourao + 0.6, 0.2, 47)
})

export const versoesDaPorteiraDeTabua: VersoesDesenhadas = { aberta, dupla, caida }
