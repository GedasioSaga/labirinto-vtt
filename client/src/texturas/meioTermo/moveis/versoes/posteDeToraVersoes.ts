/**
 * As VERSÕES do poste de tora (22/12/2026, item 16 do goal): a 1ª, o poste liso, é o desenho de `../posteDeTora.ts`.
 *
 * - CORDA: duas voltas de corda abraçando a tora, a de baixo mais frouxa, com o nó e a ponta solta no chão.
 * - FACETADO: a tora lavrada a machado em oito faces, sem casca, com o topo chanfrado. Cada face tem o tom dela.
 * - PAR: duas toras encostadas, uma mais grossa e mais alta que a outra.
 * - NEVE: o monte de neve que ficou no topo, com um lado da madeira à mostra.
 */
import { hash, misturar, type Rgb } from '../../../ruido'
import { poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Textura } from '../motor'
import type { MontarMovel } from '../contexto'
import { ESCURO_DO_FRIO } from '../caixoteNevado'
import { desgirado } from '../pedraLapidada'
import { andada, doJeito, ESCURO_DO_CAIS, FIO, liso, LUZ, PALHA, porCorda, porMonteDeNeve, porPe, porTora, rodaTorta, sobe, texDoTopo, voltaDeCorda, type Tora } from '../apoioDoCais'
import { ALTURA_DO_POSTE } from '../posteDeTora'
import type { VersoesDesenhadas } from '.'

const VOLTA = Math.PI * 2

// ---------- com corda ----------

/** Onde a corda abraça a tora, em fração da altura dela. */
const ALTURA_DA_CORDA = 0.42

const comCorda: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const lado = Math.min(c.hw, c.hh)
  const raio = lado * 0.64
  const grossura = lado * 0.118
  const altura = c.g * ALTURA_DO_POSTE
  const de = altura * ALTURA_DA_CORDA
  const tora: Tora = { x: 0, y: 0, raio, altura, degrau: 6, de, casca: c.m.lenha, sem: doJeito(c, 33) }
  porPe(c, cena, tora, de)
  const [sx, sy] = sobe(c, de)
  // Em cada jeito o nó cai para um canto.
  const noAlto = (caminho: readonly Ponto[]): Ponto[] => caminho.map(([x, y]): Ponto => {
    const [gx, gy] = desgirado(x, y, c.variante * 90)
    return [gx + sx, gy + sy]
  })
  // A ponta solta sai do nó e cai para o canto de baixo.
  const no: Ponto = [-raio * 0.62, raio * 0.92]
  porCorda(c, cena, noAlto([no, [-raio * 0.95, raio * 1.2], [-raio * 0.72, raio * 1.36], [-raio * 0.2, raio * 1.33], [raio * 0.14, raio * 1.4]]), grossura * 0.92, 60, 0)
  porCorda(c, cena, noAlto(voltaDeCorda(grossura * 0.42, grossura * 0.36, raio + grossura * 1.7, 0, VOLTA, 3, 0.02)), grossura, 61, 3)
  porCorda(c, cena, noAlto(voltaDeCorda(-grossura * 0.1, -grossura * 0.1, raio + grossura * 0.5, 0, VOLTA, 8, 0.014)), grossura, 62, 3)
  // O nó: duas passadas curtas, atravessadas nas voltas.
  porCorda(c, cena, noAlto([[no[0] - grossura * 1.2, no[1] - grossura * 1.5], [no[0] + grossura * 0.5, no[1] + grossura * 0.9]]), grossura * 1.04, 63, 2)
  porCorda(c, cena, noAlto([[no[0] + grossura * 1.3, no[1] - grossura * 0.5], [no[0] - grossura * 0.9, no[1] + grossura * 0.5]]), grossura * 1.04, 64, 2)
  porTora(c, cena, tora)
}

// ---------- facetado ----------

const FACES = 8
/** O topo que sobrou do chanfro, em fração do raio: de um canto a outro o machado comeu mais ou menos. */
const TOPO_DO_FACETADO: Ponto = [0.66, 0.84]
/** A madeira lavrada, já um pouco escura do tempo. */
const LAVRADA: Rgb = misturar(PALHA, FIO, 0.62)
/** As faces em que o machado não chegou ao fundo e a casca ficou. */
const COM_CASCA: readonly number[] = [1, 4]

/** Os golpes do machado na face: riscos curtos de través, uns mais fundos que os outros. */
const texDaFace = (nx: number, ny: number): Textura => (_u, _v, x, y, p, s) => {
  const a = x * nx + y * ny
  const b = y * nx - x * ny
  s[3] += ruido(b * 0.16 + p.su, a * 0.8 + p.sv) * 0.26 + ruido(b * 0.7 + p.sv, a * 0.2) * 0.08
}

const facetado: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const raio = Math.min(c.hw, c.hh) * 0.95
  const rumo = (k: number): number => ((k + 0.5 + (hash(k, doJeito(c, 71), 1201) - 0.5) * 0.5) / FACES) * VOLTA
  const fora = Array.from({ length: FACES }, (_, k): Ponto => {
    const r = raio * (0.92 + 0.08 * hash(k, doJeito(c, 72), 1201))
    return [Math.cos(rumo(k)) * r, Math.sin(rumo(k)) * r]
  })
  const topo = fora.map(([x, y], k): Ponto => {
    const fica = TOPO_DO_FACETADO[0] + (TOPO_DO_FACETADO[1] - TOPO_DO_FACETADO[0]) * hash(k, doJeito(c, 74), 1201)
    return [x * fica, y * fica]
  })
  const contorno = poligono(fora)
  const altura = c.g * ALTURA_DO_POSTE
  cena.sombras.push(contato(contorno, 0.32), { forma: contorno, z: altura })
  porPe(c, cena, { x: 0, y: 0, raio, altura, casca: liso(LAVRADA), sem: 70 }, altura)
  const luz = desgirado(LUZ[0], LUZ[1], c.giro) as Ponto
  const [sx, sy] = sobe(c, altura)
  const noAlto = (pontos: readonly Ponto[]): Forma => andada(poligono(pontos), sx, sy)
  for (let k = 0; k < FACES; k += 1) {
    const j = (k + 1) % FACES
    const [dx, dy] = [fora[j][0] - fora[k][0], fora[j][1] - fora[k][1]]
    const lado = Math.hypot(dx, dy)
    const [nx, ny] = [dy / lado, -dx / lado]
    const casca = COM_CASCA.includes(k)
    cena.partes.push(c.peca(noAlto([fora[k], fora[j], topo[j], topo[k]]), liso(casca ? c.m.lenha.rgb : LAVRADA), {
      bisel: 0, contorno: 0.24, tom: 0.86 + 0.3 * (nx * luz[0] + ny * luz[1]), textura: texDaFace(nx, ny), semente: 72 + k,
    }))
  }
  const roda = rodaTorta(sx, sy, () => raio * 0.74)
  cena.partes.push(c.peca(noAlto(topo), liso(PALHA), { bisel: 0, contorno: 0.16, textura: texDoTopo(roda, doJeito(c, 77), 0.12, luz), semente: 90 }))
}

// ---------- par ----------

const par: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  const lado = Math.min(c.hw, c.hh)
  const altura = c.g * ALTURA_DO_POSTE
  const alta: Tora = { x: -lado * 0.36, y: -lado * 0.33, raio: lado * 0.64, altura, degrau: altura * 0.28, casca: c.m.lenha, sem: doJeito(c, 46) }
  const baixa: Tora = { x: lado * 0.42, y: lado * 0.4, raio: lado * 0.55, altura: altura * 0.72, casca: c.m.lenha, sem: doJeito(c, 57), velha: 0.2 }
  // De cima, a mais alta por cima; na 3/4, a de trás na tela primeiro.
  const [baixoX, baixoY] = desgirado(0, 1, c.giro)
  const altaAtras = baixoX + baixoY > 0
  for (const t of c.vista === 'tres-quartos' && altaAtras ? [alta, baixa] : [baixa, alta]) porTora(c, cena, t)
}

// ---------- com neve ----------

const comNeve: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FRIO
  const raio = Math.min(c.hw, c.hh) * 0.88
  const topo = porTora(c, cena, { x: 0, y: 0, raio, altura: c.g * ALTURA_DO_POSTE, casca: c.m.lenha, sem: doJeito(c, 21), velha: 0.3 })
  porMonteDeNeve(c, cena, topo.x, topo.y, raio, doJeito(c, 95), c.variante * 0.5 - 0.5)
}

export const versoesDoPosteDeTora: VersoesDesenhadas = { corda: comCorda, facetado, par, neve: comNeve }
