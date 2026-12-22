/**
 * As VERSÕES da armadura vista de cima (22/12/2026, item 16 do goal): a 1ª, a de aço, é o desenho de
 * `../armaduraDeCima.ts`.
 *
 * - `gala`: a guarnição de latão em todas as beiras e o penacho vermelho caindo para trás.
 * - `lanca`: a de aço com a lança na mão e a flâmula na ponta.
 * - `enferrujada`: o aço comido, a ombreira escorregada e a crista quebrada.
 * - `suporte`: só a madeira: a base, o poste, a trave dos ombros e a cabeça de pau.
 */
import type { Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { cadeia, caixa, capsula, elipse, poligono, type Ponto } from '../formas'
import { ruido, type Cena, type MaterialDaPeca } from '../motor'
import { mancha } from '../apoioDosCaixotes'
import { claridade, liso, noTamanho, traco } from '../apoioDosLivrosEPapeis'
import { ACO, coisaEm, cravo, ESCURO_DO_FERRO, type Coisa } from '../apoioDasMiudezasDeMesa'
import { contida, limitar } from '../apoioDasArmas'
import { polido } from '../apoioDosEscudos'
import { armaduraEmPe, baseDoSuporte, PEGADA_DA_ARMADURA_DE_CIMA, type Feicao } from '../armaduraDeCima'
import type { VersoesDesenhadas } from '.'

const NOVA: Feicao = { ferrugem: 0, gala: false, caida: false, sem: 10500 }
const VERMELHO: Rgb = [0xa4, 0x4c, 0x44]

/** As mechas do penacho, das de fora para a do meio: [vira, comprida, meia largura, tom]. */
const MECHAS: readonly (readonly [number, number, number, number])[] = [[-0.74, 8, 2.1, 0.74], [0.78, 7.8, 2.1, 0.8], [-0.42, 9.6, 2.3, 0.86], [0.48, 9.4, 2.3, 0.92], [0.03, 10.4, 2.6, 0.98]]
/** De onde o penacho nasce: o canudo, no alto da crista. */
const CANUDO: Ponto = [0, -5.6]

/** O penacho: o leque de mechas que nasce na crista e cai para trás, com o canudo de metal no pé. */
function penacho({ por, luz, pintada }: Coisa, metal: MaterialDaPeca): void {
  MECHAS.forEach(([vira, l, meia, tom], i) => {
    const [co, si] = [Math.cos(vira), Math.sin(vira)]
    const em = (d: number, fora: number): Ponto => [CANUDO[0] + si * d + co * fora, CANUDO[1] - co * d + si * fora]
    const forma = mancha([em(-0.6, -0.8), em(l * 0.42, -meia * 0.94), em(l * 0.8, -meia), em(l * 0.99, -meia * 0.4), em(l * 0.97, meia * 0.5), em(l * 0.78, meia), em(l * 0.4, meia * 0.9), em(-0.6, 0.8)])
    por(forma, liso(VERMELHO), {
      bisel: 0.9,
      contorno: 0.18,
      tom,
      semente: 10560 + i,
      projeta: { dist: 1.8, forca: 0.38, suave: 1 },
      textura: pintada((px, py, s, escala) => {
        // As barbas saem do talo para a beira, a favor da ponta; o talo é o risco claro do meio.
        const [dx, dy] = [px - CANUDO[0], py - CANUDO[1]]
        const d = dx * si - dy * co
        const fora = dx * co + dy * si
        const barba = (d - Math.abs(fora) * 0.8) / 1.9 + ruido(px * 0.4 + i, py * 0.4) * 0.6
        const cai = -0.4 * limitar(fora / meia, -1, 1)
        s[3] += contida(claridade(luz, cai * co, cai * si) + 0.08 * Math.cos((barba - Math.round(barba)) * Math.PI * 2) + 0.1 * traco(fora, 0.28, escala) + ruido(px * 0.4, py * 0.4 + i) * 0.1)
      }),
    })
  })
  por(elipse(CANUDO[0], CANUDO[1], 1.6, 1.8), metal, { tabua: 0, bisel: 1.1, contorno: 0.28, metal: 0.08, tom: 0.98, semente: 10570, projeta: { dist: 1, forca: 0.36, suave: 0.6 } })
}

/** A lança: o pé na base, a haste passando pela manopla, a ponta para trás e a flâmula presa abaixo dela. */
function lanca(c: ContextoDoMovel, cena: Cena, coisa: Coisa, metal: MaterialDaPeca): void {
  const { por, luz, pintada } = coisa
  const [pe, alto]: readonly [Ponto, Ponto] = [[-16.4, 14.4], [-14, -8.4]]
  const haste = capsula(pe[0], pe[1], alto[0], alto[1], 1.05)
  const bandeira = mancha([[-14, -8.8], [-9.6, -12.2], [-5, -11], [-0.6, -13.4], [2.6, -12.6], [-1, -10], [1.6, -7.6], [-3.4, -7.2], [-8, -8], [-13.6, -4.4]])
  cena.sombras.push({ forma: cadeia([pe, [alto[0] + 14, alto[1] + 11]], 1), z: 0, forca: 0.24, suave: 1.2 })
  por(bandeira, liso(VERMELHO), {
    bisel: 0.7,
    contorno: 0.2,
    semente: 10580,
    projeta: { dist: 4.6, forca: 0.36, suave: 1.6 },
    textura: pintada((px, py, s) => {
      const onda = Math.cos((px + py * 0.3) * 0.62 + 0.8) * 0.6
      s[3] += claridade(luz, onda, onda * 0.3) + ruido(px * 0.5, py * 0.5) * 0.1
    }),
  })
  por(haste, c.m.madeira, { eixo: Math.atan2(alto[1] - pe[1], alto[0] - pe[0]), tabua: 0, bisel: 1, contorno: 0.24, tom: 1.24, semente: 10581, projeta: { dist: 3, forca: 0.36, suave: 1 } })
  const folha = poligono([[-14.9, -8.2], [-16.3, -11.2], [-15.2, -14], [-13.4, -16.7], [-12.2, -13.7], [-11.7, -10.8], [-13.1, -8]])
  por(folha, ACO, {
    tabua: 0,
    bisel: 0.4,
    contorno: 0.26,
    metal: 0,
    tom: 1.12,
    semente: 10582,
    projeta: { dist: 3.4, forca: 0.36, suave: 1 },
    textura: pintada((px, py, s, escala) => {
      const d = px + 13.85 - (py + 12.4) * -0.105
      s[3] += contida(claridade(luz, d < 0 ? 0.7 : -0.7, 0) + 0.1 * traco(d, 0.3, escala))
    }),
  })
  por(capsula(-14.6, -6.6, -14.1, -8.8, 1.35), metal, { tabua: 0, bisel: 1, contorno: 0.26, metal: 0.16, semente: 10583 })
  // O antebraço que sai de baixo do ombro e a manopla fechada na haste, por cima dela.
  por(capsula(-14, 1.6, -15.2, 5, 2.5), ACO, { tabua: 0, bisel: 1.6, contorno: 0.26, metal: 0, tom: 0.74, semente: 10585, projeta: { dist: 2.4, forca: 0.42, suave: 1 } })
  por(elipse(-15.3, 5.6, 3, 2.7), ACO, {
    tabua: 0,
    bisel: 0.6,
    contorno: 0.26,
    metal: 0,
    tom: 0.88,
    semente: 10584,
    projeta: { dist: 1.4, forca: 0.42, suave: 0.8 },
    textura: pintada((px, py, s, escala) => {
      s[3] += contida(claridade(luz, -0.6 * ((px + 15.3) / 3), -0.6 * ((py - 5.6) / 2.7)))
      const dedo = (py - 5.6) / 1.25 + 0.5
      s[3] -= 0.34 * traco((dedo - Math.round(dedo)) * 1.25, 0.22, escala) * (px < -14.8 ? 1 : 0)
    }),
  })
}

/** Só o suporte: o que segura a armadura quando ela está em uso. */
function suporteVazio(c: ContextoDoMovel, cena: Cena): void {
  const coisa = coisaEm(c, cena, { x: 0, y: 0, ang: 0 })
  const { por, luz, pintada } = coisa
  const { madeira } = c.m
  const metal = polido(c.m.metal, 128)
  const trave = caixa(-16.4, -2.5, 16.4, 2.5, 1.6)
  const poste = caixa(-2.6, -2.6, 2.6, 2.6, 0.6)
  cena.sombras.push({ forma: poste, z: 58, forca: 0.28, suave: 1 }, { forma: trave, z: 50, solta: true, forca: 0.28, suave: 2 }, { forma: elipse(0, 0, 4.6, 5.2), z: 62, solta: true, forca: 0.26, suave: 2.2 })
  baseDoSuporte(coisa, cena, madeira, metal, 10600)
  // Os quatro esteios que prendem o poste na base.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) por(poligono([[dx * 2 - dy * 1.4, dy * 2 + dx * 1.4], [dx * 7.4 - dy * 0.9, dy * 7.4 + dx * 0.9], [dx * 7.4 + dy * 0.9, dy * 7.4 - dx * 0.9], [dx * 2 + dy * 1.4, dy * 2 - dx * 1.4]]), madeira, { eixo: Math.atan2(dy, dx), tabua: 0, bisel: 0.7, contorno: 0.24, tom: 1.06, semente: 10610, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
  por(poste, madeira, { tabua: 0, bisel: 0.6, contorno: 0.24, semente: 10612, projeta: { dist: 2.4, forca: 0.4, suave: 0.8 } })
  por(trave, madeira, { tabua: 0, bisel: 1.5, contorno: 0.24, tom: 1.14, semente: 10613, projeta: { dist: 13.4, forca: 0.26, suave: 2.6 } })
  // As almofadas de couro das pontas, onde a ombreira assenta.
  for (const lado of [-1, 1]) {
    por(caixa(lado * 12.6 - 3.2, -3.2, lado * 12.6 + 3.2, 3.2, 1.8), liso([0x7e, 0x57, 0x3c]), {
      bisel: 1.6,
      contorno: 0.24,
      semente: 10614,
      projeta: { dist: 1, forca: 0.36, suave: 0.7 },
      textura: pintada((px, py, s, escala) => {
        s[3] += ruido(px * 0.6, py * 0.6 + lado) * 0.16 - 0.24 * traco(Math.abs(px - lado * 12.6) - 1.5, 0.24, escala)
      }),
    })
    cravo(por, lado * 7.2, 0, 0.9, metal, 10616, 0.94)
  }
  por(elipse(0, 0, 4.5, 5.1), madeira, {
    tabua: 0,
    bisel: 0,
    contorno: 0.24,
    tom: 1.24,
    semente: 10618,
    projeta: { dist: 3.4, forca: 0.44, suave: 1.2 },
    textura: pintada((px, py, s, escala) => {
      const r = Math.hypot(px / 4.5, py / 5.1)
      const anel = Math.hypot(px + 0.6, py - 0.4) / 1.25 + ruido(px * 0.5, py * 0.5) * 0.5
      s[3] += contida(claridade(luz, (-0.8 * px) / 4.5, (-0.8 * py) / 5.1)) - 0.1 * traco((anel - Math.round(anel)) * 1.25, 0.24, escala) * (r < 0.8 ? 1 : 0)
    }),
  })
}

function comTamanho(desenhar: (c: ContextoDoMovel, cena: Cena) => void): VersoesDesenhadas[string] {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_DO_FERRO
    noTamanho(c, cena, PEGADA_DA_ARMADURA_DE_CIMA, (alvo) => desenhar(c, alvo))
  }
}

export const versoesDaArmaduraDeCima: VersoesDesenhadas = {
  gala: comTamanho((c, cena) => {
    const metal = polido(c.m.metal, 128)
    const coisa = armaduraEmPe(c, cena, { ...NOVA, gala: true, sem: 10520 })
    penacho(coisa, metal)
  }),
  lanca: comTamanho((c, cena) => {
    armaduraEmPe(c, cena, NOVA, (coisa) => lanca(c, cena, coisa, polido(c.m.metal, 128)))
  }),
  enferrujada: comTamanho((c, cena) => {
    armaduraEmPe(c, cena, { ferrugem: 0.42, gala: false, caida: true, sem: 10540 })
  }),
  suporte: comTamanho(suporteVazio),
}
