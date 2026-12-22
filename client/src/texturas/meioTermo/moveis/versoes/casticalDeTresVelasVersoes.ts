/**
 * As VERSÕES do castiçal de três velas (22/12/2026, família "Fogo e vela" do item 16 do goal): a 1ª, o de parede, é o
 * desenho de `../casticalDeTresVelas.ts`. As outras: o DE MESA, com o pé oitavado de degraus aparecendo debaixo da barra
 * torcida; o DE PÉ, de velas grossas, com as quatro patas para fora; e o TOMBADO, deitado de lado, que mostra o perfil: o
 * pé, a haste, os três braços, as velas partidas e a cera derramada.
 */
import type { ContextoDoMovel } from '../contexto'
import { caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { contato, texturaDaClasse, type Cena, type Textura } from '../motor'
import { luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { ESCURO_DO_LATAO } from '../lampiaoDeMesa'
import { derramada, emendadas, velaDeitada } from '../apoioDoFogoEVela'
import {
  ALTURA_DO_CASTICAL,
  bolinha,
  claraoDasTres,
  ferragem,
  PEGADA_DO_CASTICAL,
  sombraDosPratos,
  vareta,
  velasNosPratos,
  voluta,
  type Copo,
} from '../casticalDeTresVelas'
import type { VersoesDesenhadas } from '.'

// ---------- de mesa ----------

const COPOS_DA_MESA: readonly Copo[] = [
  { x: -13.8, y: 0.2, r: 2.6, alta: 7, escorre: 2.9, prato: 4.6, gomos: 6, derretida: 0.6 },
  { x: 0, y: 0, r: 2.8, alta: 14, escorre: 1.4, prato: 4.6, gomos: 6 },
  { x: 13.8, y: 0.2, r: 2.6, alta: 6, escorre: 0.5, prato: 4.6, gomos: 6 },
]

/** A barra torcida: as faixas do latão enroscado. */
const torcida: Textura = (u, v, x, y, p, s, escala) => {
  texturaDaClasse(p.mat.classe)?.(u, v, x, y, p, s, escala)
  s[3] += Math.sin((u + v * 0.8) * 2.3) * 0.13
}

const FACE = Math.PI / 4
/** Um oitavado de raio `r` (do meio à quina), com uma face virada para cada lado. */
const oitavado = (r: number): Forma => poligono(Array.from({ length: 8 }, (_, i): Ponto => [Math.cos((i + 0.5) * FACE) * r, Math.sin((i + 0.5) * FACE) * r]))

/** As faces do pé: cada uma desce para o lado dela e pega a luz de um jeito. Redondo e liso, ele lia como um gongo. */
function facetas(c: ContextoDoMovel): Textura {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  return (u, v, x, y, p, s, escala) => {
    texturaDaClasse(p.mat.classe)?.(u, v, x, y, p, s, escala)
    const face = Math.round(Math.atan2(y, x) / FACE) * FACE
    s[3] += (Math.cos(face) * lx + Math.sin(face) * ly) * 0.26
  }
}

function deMesa(c: ContextoDoMovel, cena: Cena, acesas: boolean): void {
  if (acesas) claraoDasTres(c, cena, 0, 8800)
  const pe = oitavado(8.9)
  const faces = facetas(c)
  cena.sombras.push(contato(pe, 0.32), { forma: pe, z: 3.4 })
  sombraDosPratos(cena, COPOS_DA_MESA, ALTURA_DO_CASTICAL * 0.46)
  // O pé fundido: a aba, a canelura funda e o degrau de dentro.
  ferragem(c, cena, pe, 8801, { bisel: 0.8, tom: 0.86, textura: faces })
  ferragem(c, cena, menos(oitavado(7), oitavado(6.2)), 8802, { bisel: 0, contorno: 0, tom: 0.6, metal: 0.04 })
  ferragem(c, cena, oitavado(6.2), 8803, { bisel: 0.7, tom: 0.98, textura: faces, projeta: { dist: 0.7, forca: 0.28 } })
  ferragem(c, cena, capsula(-17.4, 0.2, 17.4, 0.2, 1.4), 8804, { bisel: 1.4, textura: torcida, projeta: { dist: 2.4, forca: 0.3, suave: 1.2 } })
  bolinha(c, cena, -17.8, 0.2, 1.7, 8805)
  bolinha(c, cena, 17.8, 0.2, 1.7, 8806)
  velasNosPratos(c, cena, COPOS_DA_MESA, 1.9, acesas, 8820)
}

// ---------- de pé ----------

const COPOS_DO_PE: readonly Copo[] = [
  { x: -13.2, y: 0.3, r: 3.3, alta: 9, escorre: 2.1, prato: 5.3, gomos: 12, derretida: 0.5 },
  { x: 0, y: -0.2, r: 3.5, alta: 14, escorre: 1.1, prato: 5.5, gomos: 12, derretida: 0.4 },
  { x: 13.2, y: 0.3, r: 3.2, alta: 6, escorre: -0.4, prato: 5.3, gomos: 12, derretida: 0.8 },
]

function dePe(c: ContextoDoMovel, cena: Cena, acesas: boolean): void {
  if (acesas) claraoDasTres(c, cena, 0, 8900)
  const patas: readonly Ponto[] = [[-7.2, -6.8], [7.2, -6.8], [-7.2, 6.8], [7.2, 6.8]]
  cena.sombras.push(...patas.map(([x, y]) => contato(elipse(x, y, 1.5, 1.5), 0.34)), ...patas.map(([x, y]) => ({ forma: capsula(0, 0, x, y, 1), z: 3 })))
  sombraDosPratos(cena, COPOS_DO_PE, ALTURA_DO_CASTICAL * 0.66)
  // As patas ficam no chão, longe da barra: mais escuras e com a sombra dela por cima.
  patas.forEach(([x, y], i) => {
    vareta(c, cena, voluta([0, 0], [x * 0.9, y * 0.1], [x * 0.5, y * 0.8], [x, y], 8), 1.05, 0.72, 8901 + i, 0.6)
    ferragem(c, cena, elipseGirada(x, y, 1.6, 1.25, Math.atan2(y, x)), 8905 + i, { bisel: 1, tom: 0.8, projeta: { dist: 0.6, forca: 0.26 } })
  })
  ferragem(c, cena, capsula(-13.4, 0.2, 13.4, 0.2, 1.5), 8910, { bisel: 1.5, projeta: { dist: 4, forca: 0.38, suave: 1.6 } })
  // As volutas do meio para os pratos de fora, em cima da barra.
  ;[-1, 1].forEach((lado, i) => vareta(c, cena, voluta([lado * 3, -0.4], [lado * 5.4, -3.6], [lado * 8.6, -2.8], [lado * 9.6, 0], 8), 0.8, 0.96, 8911 + i))
  velasNosPratos(c, cena, COPOS_DO_PE, 3.2, acesas, 8920)
}

// ---------- tombado ----------

const COPOS_TOMBADOS: readonly Ponto[] = [[8.6, -5.2], [10.6, 0], [8.6, 5.2]]

function tombado(c: ContextoDoMovel, cena: Cena): void {
  // A cera que correu das velas quando ele caiu.
  derramada(c, cena, emendadas([[14.4, 4.6, 2.4], [16.6, 5.8, 1.5], [13, 6.4, 1.2], [11.6, 3.4, 1.8], [17.9, 3.6, 0.8]], 2.6, 0.5, 9001), 9002)
  const pe = uniao(elipse(-16.4, 0.2, 2.6, 7.6), caixa(-16.4, -3.6, -13, 4, 1.4))
  const haste = capsula(-13.6, 0.2, 3.4, 0, 1.35)
  cena.sombras.push(contato(pe, 0.34), { forma: pe, z: 9 }, contato(haste, 0.3), { forma: haste, z: 5 }, ...COPOS_TOMBADOS.map(([x, y]) => ({ forma: elipse(x, y, 2.4, 2.4), z: 4 })))
  ferragem(c, cena, elipse(-16.4, 0.2, 2.7, 7.7), 9003, { bisel: 1.7, tom: 0.9 })
  ferragem(c, cena, caixa(-15.4, -4.2, -12.8, 4.6, 1.3), 9004, { bisel: 1.2, projeta: { dist: 0.8, forca: 0.3 } })
  // Os três braços em tridente, de lado: os de fora saem da haste e viram para o mesmo lado que ela.
  ;[-1, 1].forEach((lado, i) => vareta(c, cena, voluta([0.4, 0], [2.6, lado * 6.4], [3.4, lado * 5.2], [7.8, lado * 5.2], 9), 0.95, 0.96, 9005 + i))
  vareta(c, cena, [[-13.4, 0.2], [9.8, 0]], 1.35, 1, 9007)
  ;([[-9.6, 1.4, 2.2], [-4.2, 1.9, 2.8], [0.6, 1.4, 2.2]] as const).forEach(([x, rx, ry], i) => ferragem(c, cena, elipse(x, 0.1, rx, ry), 9008 + i, { bisel: 1.2, tom: 1.02, projeta: { dist: 0.7, forca: 0.28 } }))
  // O toco que ficou preso no copo do meio e o resto do de cima.
  velaDeitada(c, cena, { x: 12, y: 0, ang: -0.06, longa: 5, r: 1.9 }, 9020)
  velaDeitada(c, cena, { x: 10.2, y: -5.2, ang: 0.02, longa: 2.4, r: 1.8, semPonta: true }, 9030)
  COPOS_TOMBADOS.forEach(([x, y], i) => {
    ferragem(c, cena, caixa(x + 0.2, y - 1.9, x + 2.4, y + 1.9, 0.8), 9040 + i, { bisel: 1, tom: 0.98, projeta: { dist: 0.7, forca: 0.28 } })
    ferragem(c, cena, elipse(x, y, 1, 2.7), 9044 + i, { bisel: 0.7, tom: 1.04, projeta: { dist: 0.7, forca: 0.3 } })
  })
  // As que rolaram: uma inteira e um pedaço.
  velaDeitada(c, cena, { x: -9.4, y: 5.6, ang: 0.08, longa: 9.4, r: 1.9 }, 9050)
  velaDeitada(c, cena, { x: -2.4, y: -6, ang: 2.9, longa: 5.6, r: 1.8, semPonta: true }, 9060)
}

export const versoesDoCasticalDeTresVelas: VersoesDesenhadas = {
  deMesa(c, cena) {
    cena.corDoPiso = ESCURO_DO_LATAO
    noTamanho(c, cena, PEGADA_DO_CASTICAL, (alvo) => deMesa(c, alvo, c.variante !== 1))
  },
  dePe(c, cena) {
    cena.corDoPiso = ESCURO_DO_LATAO
    noTamanho(c, cena, PEGADA_DO_CASTICAL, (alvo) => dePe(c, alvo, c.variante !== 1))
  },
  tombado(c, cena) {
    cena.corDoPiso = ESCURO_DO_LATAO
    noTamanho(c, cena, PEGADA_DO_CASTICAL, (alvo) => tombado(c, alvo))
  },
}
