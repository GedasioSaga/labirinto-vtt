/**
 * HIDRANTE (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade moderna):
 * o hidrante de coluna da calçada, de ferro fundido pintado, sem marca. A boca grande (a de bombeiro) aponta para a
 * frente da pegada (para a rua, giro 0), as duas bocas de mangueira para os lados.
 *
 * De cima com volume: a FLANGE da base presa no chão com os quatro parafusos nas diagonais; o CORPO redondo com o
 * colar do capacete um nada mais largo; o CAPACETE em cúpula, de chanfro largo, com o brilho do lado da luz; a PORCA
 * de manobra pentagonal no alto, de ferro escuro; as BOCAS dos lados e a da frente, cada uma com a tampa e a porca
 * dela; e o gasto da rua: a tinta lascada na beira do capacete e das tampas, o ferro escuro aparecendo. A coluna faz a
 * sombra curta para baixo à direita, e as bocas, soltas no ar, a delas.
 *
 * Na 3/4 (perfil `DERIVADO`): o corpo é a coluna que sobe até o capacete, as bocas são tampos no ar na altura delas,
 * e a flange fica no chão (a caixa dela é esticada para trás: o meio cai fora do corpo, e a 3/4 não a sobe junto).
 *
 * Pegada de partida: 0,5 x 0,5 casa; o desenho escala com o menor lado. Material: `pintura` (o corpo, as bocas e as
 * tampas: vale o tom do material, pintado como metal); o ferro da porca e dos parafusos é fixo.
 */
import { capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type MaterialDaPeca, type Textura } from './motor'
import type { MontarMovel } from './contexto'

/** O ferro escuro da porca, dos parafusos e das lascas: um cinza quente, sem chegar ao preto. */
const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x55, 0x51, 0x4d] }
const LASCA: MaterialDaPeca = { classe: 'liso', rgb: [0x5a, 0x50, 0x4a] }
/** A meia pegada de partida (px do protótipo): as medidas abaixo valem nela. */
const MEIA_DE_PARTIDA = 14
/** As alturas, em casas: o alto do capacete, as bocas dos lados e a boca da frente. */
const ALTURA_DO_CAPACETE = 0.5
const ALTURA_DAS_BOCAS = 0.3
const ALTURA_DA_BOCA_DA_FRENTE = 0.26
/** Os raios (px na pegada de partida): a flange, o colar e a cúpula do capacete (o corpo fica escondido debaixo do colar). */
const FLANGE = 8.6
const COLAR = 6.9
const CUPULA = 5.4
/** A tinta fica mais clara que o tom do material (o vinho cru lia como ferrugem). */
const TOM_DA_TINTA = 1.22

/** O pentágono da porca, girado para a ponta apontar para a frente. */
function pentagono(cx: number, cy: number, r: number, giro: number): Forma {
  const pontos: Ponto[] = [0, 1, 2, 3, 4].map((i) => {
    const a = giro + (i / 5) * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  })
  return poligono(pontos)
}

/**
 * A forma com a caixa esticada para TRÁS (`atras` px): o meio dela sai do corpo e a 3/4, que sobe a peça com a
 * estrutura que contém o meio da caixa, a deixa no chão. A distância (o desenho) não muda.
 */
function noChao(f: Forma, atras: number): Forma {
  return { b: [f.b[0], f.b[1] - atras, f.b[2], f.b[3]], d: f.d }
}

/** O ferro fundido pintado: o grão miúdo da tinta grossa, sem risco de escovado. */
const texTinta: Textura = (_u, _v, x, y, _p, s) => {
  s[3] += ruido(x * 0.8 + 11, y * 0.8) * 0.035 + ruido(x * 0.22, y * 0.22 + 5) * 0.03
}

export const montarHidrante: MontarMovel = (c, cena) => {
  const P = c.peca
  const k = Math.min(c.hw, c.hh) / MEIA_DE_PARTIDA
  const g = c.g
  const tinta: MaterialDaPeca = { classe: 'metal', rgb: c.m.pintura.rgb }
  const L = cena.partes

  // As sombras: o contato da flange, a coluna do corpo até o capacete e as bocas soltas no ar.
  cena.sombras.push(contato(elipse(0, 0, FLANGE * k, FLANGE * k), 0.32), { forma: elipse(0, 0, COLAR * k, COLAR * k), z: ALTURA_DO_CAPACETE * g })

  // A FLANGE no chão e os quatro parafusos nas diagonais (fora do corpo e das bocas: ficam no chão na 3/4).
  L.push(P(noChao(elipse(0, 0, FLANGE * k, FLANGE * k), FLANGE * k * 2), tinta, { tabua: 0, bisel: 1.3 * k, contorno: 0.24, tom: TOM_DA_TINTA * 0.86, metal: 0.25, textura: texTinta, semente: 7101 }))
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    const [bx, by] = [Math.cos(a) * 7.3 * k, Math.sin(a) * 7.3 * k]
    L.push(P(elipse(bx, by, 1.05 * k, 1.05 * k), FERRO, { tabua: 0, bisel: 0.6 * k, contorno: 0.3, metal: 0.4, semente: 7102 + i }))
  }

  // As BOCAS dos lados: o cano curto, a tampa e a porca dela, soltos no ar.
  for (const lado of [-1, 1]) {
    const y = 0.6 * k
    const tampa = elipse(lado * 10.2 * k, y, 2.75 * k, 2.75 * k)
    cena.sombras.push({ forma: capsula(lado * 5.4 * k, y, lado * 10.2 * k, y, 2.75 * k), z: ALTURA_DAS_BOCAS * g + 2.75 * k, solta: true, forca: 0.24 })
    L.push(P(capsula(lado * 5.2 * k, y, lado * 9.4 * k, y, 2.15 * k), tinta, { tabua: 0, bisel: 1 * k, contorno: 0.22, tom: TOM_DA_TINTA * 0.94, metal: 0.25, textura: texTinta, semente: 7110 + lado }))
    L.push(P(tampa, tinta, { tabua: 0, bisel: 1.2 * k, contorno: 0.24, tom: TOM_DA_TINTA * 1.04, metal: 0.3, textura: texTinta, semente: 7112 + lado }))
    L.push(P(pentagono(lado * 10.2 * k, y, 1.15 * k, lado * 0.3), FERRO, { tabua: 0, bisel: 0.5 * k, contorno: 0.28, metal: 0.4, semente: 7114 + lado }))
  }

  // A BOCA DA FRENTE (a de bombeiro, mais grossa), virada para a rua.
  cena.sombras.push({ forma: capsula(0, 5 * k, 0, 9.8 * k, 3.3 * k), z: ALTURA_DA_BOCA_DA_FRENTE * g + 3.3 * k, solta: true, forca: 0.24 })
  L.push(P(capsula(0, 5 * k, 0, 9 * k, 2.75 * k), tinta, { tabua: 0, bisel: 1.1 * k, contorno: 0.22, tom: TOM_DA_TINTA * 0.94, metal: 0.25, textura: texTinta, semente: 7120 }))
  L.push(P(elipse(0, 9.8 * k, 3.3 * k, 3.3 * k), tinta, { tabua: 0, bisel: 1.3 * k, contorno: 0.24, tom: TOM_DA_TINTA * 1.04, metal: 0.3, textura: texTinta, semente: 7121 }))
  L.push(P(pentagono(0, 9.8 * k, 1.4 * k, 0), FERRO, { tabua: 0, bisel: 0.6 * k, contorno: 0.28, metal: 0.4, semente: 7122 }))

  // O COLAR do capacete, a CÚPULA com o brilho do lado da luz e a PORCA de manobra no alto.
  L.push(P(elipse(0, 0, COLAR * k, COLAR * k), tinta, { tabua: 0, bisel: 1 * k, contorno: 0.26, tom: TOM_DA_TINTA * 0.98, metal: 0.25, textura: texTinta, semente: 7130 }))
  L.push(P(elipse(0, 0, CUPULA * k, CUPULA * k), tinta, { tabua: 0, bisel: 3.4 * k, contorno: 0.12, tom: TOM_DA_TINTA * 1.08, metal: 0.42, textura: texTinta, semente: 7131 }))
  L.push(P(pentagono(0, 0, 2.3 * k, 0.15), FERRO, { tabua: 0, bisel: 0.9 * k, contorno: 0.3, metal: 0.45, semente: 7132, projeta: { dist: 0.8 * k, forca: 0.3 } }))

  // O gasto: a tinta lascada na beira do colar e na tampa da frente (o ferro escuro aparecendo).
  const lascas: readonly (readonly [number, number, number, number])[] = [
    [-4.6, -4.4, 1.1, 0.4],
    [5.2, -3.1, 0.8, 1.2],
    [-1.6, 6.3, 0.9, 2.1],
    [1.3, 11.1, 0.8, 0.7],
  ]
  lascas.forEach(([x, y, r, giro], i) => {
    const pontos: Ponto[] = [0, 1, 2, 3, 4].map((j) => {
      const a = giro + (j / 5) * Math.PI * 2
      const rr = r * k * (0.65 + ((j * 37 + i * 11) % 10) / 22)
      return [x * k + Math.cos(a) * rr, y * k + Math.sin(a) * rr * 0.7]
    })
    L.push(P(poligono(pontos), LASCA, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.7, suave: 0.4, semente: 7140 + i }))
  })
}
