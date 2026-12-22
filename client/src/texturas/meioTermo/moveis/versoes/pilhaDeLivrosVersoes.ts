/**
 * As VERSÕES da pilha de livros (22/12/2026, item 16 do goal): a 1ª, três livros, é o desenho de `../pilhaDeLivros.ts`.
 *
 * - CINCO: duas pilhas encostadas, três livros à esquerda e dois menores à direita; a silhueta é um degrau largo.
 * - LEQUE: a pilha que caiu: cinco livros escorregados um por cima do outro, abertos como cartas na mão, cada um com a
 *   lombada de nervos à vista.
 * - VELA: a pilha de três com um castiçal de mão em cima: o prato de ferro com a alça, a cera derramada e o toco aceso
 *   (cera derramada direto na capa lia como ovo frito). A chama aponta para cima na tela em qualquer giro.
 *
 * O `capa` vale para o livro de cima (no leque, o da frente).
 */
import type { Rgb } from '../../../ruido'
import { anel, elipse, poligono, type Ponto } from '../formas'
import { type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { BURACO, type ContextoDoMovel } from '../contexto'
import { CERA } from '../apoioDasReferencias'
import { mancha } from '../apoioDosCaixotes'
import { ESCURO_DO_PAPEL, noTamanho } from '../apoioDosLivrosEPapeis'
import { AZUL, capaDoMaterial, COURO, GROSSURA, livroFechado, OLIVA, PEGADA_DA_PILHA, TIJOLO, VIOLETA } from '../pilhaDeLivros'
import type { VersoesDesenhadas } from '.'

// ---------- a vela ----------

const PE_DA_CHAMA: Rgb = [0xf5, 0xe8, 0xb8]
const MEIO_DA_CHAMA: Rgb = [0xf2, 0xc4, 0x6a]
const PONTA_DA_CHAMA: Rgb = [0xde, 0x86, 0x42]
const CHAMA: MaterialDaPeca = { classe: 'liso', rgb: PE_DA_CHAMA }
const COR_DO_HALO: Rgb = [226, 170, 96]
const ALFA_DO_HALO = 0.42

/** Para que lado do desenho fica o "para cima" da tela, com o quarto de volta do objeto desfeito. */
function paraCimaNaTela(giro: number): Ponto {
  const quartos = ((Math.round(giro / 90) % 4) + 4) % 4
  return ([[0, -1], [-1, 0], [0, 1], [1, 0]] as const)[quartos]
}

/** O castiçal é de ferro escuro: em latão, com a cera clara no meio, de longe era uma xícara no pires. */
const FERRO_DO_CASTICAL: MaterialDaPeca = { classe: 'metal', rgb: [0x66, 0x62, 0x60] }
/** O prato do castiçal e o toco (px). */
const PRATO = 4.6
const TOCO = 1.95

/** O castiçal de mão com o toco aceso: a alça, o prato, a cera derramada, o toco com a cova, o pavio e a chama. */
function vela(c: ContextoDoMovel, cena: Cena, x: number, y: number, alto: number): void {
  const P = c.peca
  const L = cena.partes
  const sombra = { dist: 1.4, forca: 0.42, suave: 0.8 }
  L.push(P(anel(x + PRATO + 0.9, y + 1.8, 2, 2, 1.1, 1.1), FERRO_DO_CASTICAL, { bisel: 0.5, contorno: 0.24, metal: 0.12, semente: 9468, projeta: sombra }))
  L.push(P(elipse(x, y, PRATO, PRATO), FERRO_DO_CASTICAL, { bisel: 0.8, contorno: 0.24, metal: 0.12, tom: 1.06, semente: 9469, projeta: sombra }))
  L.push(P(elipse(x, y, PRATO - 1, PRATO - 1), FERRO_DO_CASTICAL, { bisel: 0, contorno: 0.12, metal: 0, tom: 0.76, recesso: { k: 0.9, forca: 0.3 }, semente: 9470 }))
  const r = TOCO
  const cera = mancha([[x + r * 1.25, y - r * 0.1], [x + r * 0.8, y + r * 0.95], [x - r * 0.2, y + r * 1.6], [x - r * 0.75, y + r * 1.05], [x - r * 1.3, y + r * 0.1], [x - r * 0.9, y - r * 0.95], [x + r * 0.5, y - r * 1.15]])
  L.push(P(cera, CERA, { tabua: 0, bisel: 0.5, contorno: 0.22, tom: 0.82, semente: 9471 }))
  const toco = elipse(x, y, r, r)
  cena.sombras.push({ forma: toco, z: alto, forca: 0.22 })
  L.push(P(toco, CERA, { tabua: 0, bisel: r * 0.3, contorno: 0.26, tom: 0.98, semente: 9472, projeta: { dist: 1.8, forca: 0.4, suave: 0.8 } }))
  L.push(P(elipse(x, y, r * 0.56, r * 0.56), CERA, { tabua: 0, bisel: 0, contorno: 0, tom: 0.84, recesso: { k: 0.5, forca: 0.26 }, semente: 9473 }))
  L.push(P(elipse(x, y, 0.45, 0.45), BURACO, { tabua: 0, bisel: 0, contorno: 0, semente: 9474 }))
  const [ux, uy] = paraCimaNaTela(c.giro)
  const [comprida, larga] = [r * 1.75, r * 0.8]
  const [cx, cy] = [x + ux * comprida * 0.8, y + uy * comprida * 0.8]
  const em = (ao: number, de: number): Ponto => [cx + ao * comprida * ux - de * larga * uy, cy + ao * comprida * uy + de * larga * ux]
  const gota = poligono([em(-1, 0.35), em(-0.7, 0.8), em(-0.3, 1), em(0.15, 0.85), em(0.6, 0.45), em(1.05, 0), em(0.6, -0.45), em(0.15, -0.85), em(-0.3, -1), em(-0.7, -0.8), em(-1, -0.35)])
  const rHalo = r * 4.6
  const halo: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.min(1, ((px - cx) ** 2 + (py - cy) ** 2) / (rHalo * rHalo))
    s[0] = COR_DO_HALO[0]
    s[1] = COR_DO_HALO[1]
    s[2] = COR_DO_HALO[2]
    s[4] = 1
    s[5] = ALFA_DO_HALO * (1 - t) * (1 - t)
  }
  const chama: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.max(0, Math.min(1, (((px - cx) * ux + (py - cy) * uy) / comprida + 1) / 2)) * 2
    const [de, para, k] = t >= 1 ? [MEIO_DA_CHAMA, PONTA_DA_CHAMA, t - 1] : [PE_DA_CHAMA, MEIO_DA_CHAMA, t]
    for (let i = 0; i < 3; i += 1) s[i] = de[i] + (para[i] - de[i]) * k
    s[4] = 1
  }
  L.push(P(elipse(cx, cy, rHalo, rHalo), CERA, { tabua: 0, bisel: 0, contorno: 0, textura: halo, semente: 9475 }))
  L.push(P(gota, CHAMA, { tabua: 0, bisel: 0, contorno: 0, suave: 0.6, textura: chama, semente: 9476 }))
}

// ---------- as três ----------

/** O leque: onde fica o pé da mão de cartas, a distância dele até o meio de cada livro e o passo do giro. */
const PE_DO_LEQUE: Ponto = [-0.1, 14.4]
const RAIO_DO_LEQUE = 15.8
const PASSO_DO_LEQUE = 0.245

export const versoesDaPilhaDeLivros: VersoesDesenhadas = {
  cinco: (c, movel) => {
    noTamanho(c, movel, PEGADA_DA_PILHA, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      livroFechado(c, cena, { x: 7.4, y: 2.3, ang: 0.2, a: 5.2, b: 7.6, capa: VIOLETA, topo: GROSSURA, degrau: 0, gravado: 'losango', sem: 9401 })
      livroFechado(c, cena, { x: -5.4, y: 0.4, ang: -0.16, a: 6.8, b: 9.8, capa: OLIVA, topo: GROSSURA, degrau: 0, gravado: 'liso', sem: 9411 })
      livroFechado(c, cena, { x: 7.2, y: 2.2, ang: -0.24, a: 4.6, b: 6.6, capa: COURO, topo: GROSSURA * 2, degrau: GROSSURA, gravado: 'etiqueta', sem: 9421, nervos: 3 })
      livroFechado(c, cena, { x: -5.4, y: 0, ang: 0.24, a: 6.2, b: 8.9, capa: TIJOLO, topo: GROSSURA * 2, degrau: GROSSURA, gravado: 'medalhao', sem: 9431 })
      livroFechado(c, cena, { x: -5, y: -0.6, ang: -0.04, a: 5.5, b: 7.8, capa: capaDoMaterial(c.m.capa), topo: GROSSURA * 3, degrau: GROSSURA, gravado: 'fecho', sem: 9441 })
    })
  },
  leque: (c, movel) => {
    noTamanho(c, movel, PEGADA_DA_PILHA, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      const capas: readonly Rgb[] = [OLIVA, TIJOLO, COURO, VIOLETA, capaDoMaterial(c.m.capa)]
      capas.forEach((capa, i) => {
        // Do último para o primeiro: o da frente fica à esquerda e as lombadas dos outros saem de trás dele.
        const ang = (capas.length - 1 - i - 2) * PASSO_DO_LEQUE
        livroFechado(c, cena, {
          x: PE_DO_LEQUE[0] + Math.sin(ang) * RAIO_DO_LEQUE,
          y: PE_DO_LEQUE[1] - Math.cos(ang) * RAIO_DO_LEQUE,
          ang: ang + Math.PI,
          a: 4.3,
          b: 6.8,
          capa,
          topo: GROSSURA * (0.8 + i * 0.35),
          degrau: i === 0 ? 0 : GROSSURA * 0.7,
          gravado: i === capas.length - 1 ? 'medalhao' : 'liso',
          sem: 9451 + i * 5,
        })
      })
    })
  },
  vela: (c, movel) => {
    noTamanho(c, movel, PEGADA_DA_PILHA, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      livroFechado(c, cena, { x: 0.6, y: 0.8, ang: 1.44, a: 6.9, b: 9.8, capa: COURO, topo: GROSSURA, degrau: 0, gravado: 'liso', sem: 9461 })
      livroFechado(c, cena, { x: -0.4, y: 0.4, ang: 2.02, a: 6, b: 8.6, capa: AZUL, topo: GROSSURA * 2, degrau: GROSSURA, gravado: 'losango', sem: 9462 })
      livroFechado(c, cena, { x: 0.4, y: 0.2, ang: 1.62, a: 5.8, b: 8.2, capa: capaDoMaterial(c.m.capa), topo: GROSSURA * 3, degrau: GROSSURA, gravado: 'liso', sem: 9466 })
      vela(c, cena, 0.2, 0.2, GROSSURA * 3 + 5)
    })
  },
}
