/**
 * ÁRVORE NUA DE CIMA (22/12/2026): a árvore sem folha vista do alto, de braços compridos que passam por cima do muro e da
 * estrada. Como lê a 25% de zoom: um nó escuro com braços tortos em roda, que afinam e se dividem até virar garra.
 *
 * Dois andares, cada um numa forma só: os braços de baixo e, por cima, os outros com o nó do tronco. A sombra de um andar no
 * outro é que diz qual galho passa por cima; com tudo fundido, o cruzamento lia como teia.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { crescer, encosta, girado, madeira, noQuadro, texturaDoGalho, type Braco, type CoresDoGalho, type Galho, type No } from './_arvoresNuas'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASA = 56

const CINZA: CoresDoGalho = { escada: ['#423b33', '#564e43', '#756b59', '#968a72', '#b8ad95'].map(rgb) }
/** A casca das copas abertas: é a árvore que se vê pelo buraco delas. */
const MARROM: CoresDoGalho = { escada: ['#41332d', '#574439', '#755f50', '#957d6a', '#b79f8a'].map(rgb) }
const NO_INVERNO: CoresDoGalho = { escada: ['#3e353a', '#54484e', '#6f6269', '#8c7e86', '#aa9ea5'].map(rgb), neve: { neve: rgb('#e4ecf2'), sombra: rgb('#b4c5d5'), cobre: [0.26, 0.74] } }
/** O que o vulcão deixou de pé: carvão com cinza no lado da luz. A que ainda queima tem as rachas acesas. */
const CARVAO: CoresDoGalho = { escada: ['#1b1719', '#2b2628', '#3f393a', '#5e5755', '#8d8580'].map(rgb) }
const EM_BRASA: CoresDoGalho = { escada: ['#1d1514', '#2f2120', '#43302c', '#5c443c', '#7f6355'].map(rgb), brasa: { beira: rgb('#c2461c'), miolo: rgb('#ffb45a') } }

// ---------- os planos ----------

/** Um braço: rumo (graus), alcance e largura no pé (casas), a quina (0 = cobra, 1 = cotovelo), se passa por cima e quanto se enrola. */
type NoPlano = readonly [rumo: number, alcance: number, largura: number, quina: number, porCima: 0 | 1, rolo?: number]

interface Plano {
  /** O pé da árvore em relação ao meio do quadro (casas). */
  readonly pe: Ponto
  /** Quanto o braço balança no caminho (radianos). */
  readonly balanco: number
  /** A fase da onda: igual em todos os braços, a árvore gira como redemoinho; ausente, cada um tem a sua. */
  readonly fase?: number
  readonly bracos: readonly NoPlano[]
  /** O raio (px) da guia que o vento levou: o toco dela aponta para quem olha, no alto do nó. */
  readonly toco?: number
}

/** Em roda: a cobra, as três pernadas, a de cotovelos, o redemoinho, a comprida, a solta, a cheia e a que puxa para um lado. */
const EM_RODA: readonly Plano[] = [
  { pe: [0, 0], balanco: 0.5, bracos: [[-100, 2.3, 0.42, 0, 1], [-52, 1.9, 0.34, 0.2, 0], [-8, 2.4, 0.44, 0, 1], [40, 1.9, 0.34, 0, 0], [82, 2.3, 0.42, 0.1, 1], [126, 1.7, 0.32, 0, 0], [170, 2.4, 0.44, 0, 1], [-140, 2, 0.34, 0.2, 0]] },
  { pe: [0.1, -0.1], balanco: 0.46, toco: 9.5, bracos: [[-72, 2.3, 0.5, 0.1, 1], [44, 2.3, 0.5, 0, 1], [164, 2.35, 0.5, 0.2, 1], [-20, 1.6, 0.3, 0, 0], [96, 1.9, 0.32, 0, 0], [-128, 1.8, 0.32, 0, 0], [128, 1.4, 0.28, 0.4, 0]] },
  { pe: [0, 0], balanco: 0.6, bracos: [[-88, 2.2, 0.4, 0.9, 1], [-46, 2.3, 0.34, 1, 0], [0, 2, 0.4, 0.9, 1], [34, 2.3, 0.34, 0.9, 0], [78, 2.1, 0.4, 1, 1], [118, 2.3, 0.32, 0.9, 0], [162, 2.2, 0.42, 0.9, 1], [-150, 1.8, 0.3, 1, 0], [-118, 2.2, 0.32, 0.9, 0]] },
  { pe: [0, 0], balanco: 0.72, fase: 0.02, bracos: [[-90, 2.3, 0.42, 0, 1], [-45, 2, 0.34, 0, 0], [4, 2.35, 0.42, 0, 1], [48, 1.9, 0.34, 0, 0], [92, 2.3, 0.42, 0, 1], [134, 2.1, 0.34, 0, 0], [182, 2.25, 0.42, 0, 1], [-134, 1.8, 0.34, 0, 0]] },
  { pe: [0, 0], balanco: 0.5, toco: 10, bracos: [[-14, 2.45, 0.5, 0.2, 1], [170, 2.45, 0.5, 0.2, 1], [-74, 1.8, 0.34, 0.5, 0], [-112, 1.9, 0.32, 0, 1], [62, 1.8, 0.36, 0, 1], [104, 1.9, 0.32, 0.4, 0], [30, 1.7, 0.28, 0, 0], [-144, 1.6, 0.28, 0, 0]] },
  { pe: [-0.1, 0.1], balanco: 0.55, bracos: [[-62, 2.4, 0.46, 0.5, 1], [-116, 2.1, 0.36, 0.3, 0], [16, 2.3, 0.42, 0.4, 1], [66, 2.2, 0.36, 0.6, 0], [112, 2.2, 0.42, 0.4, 1], [178, 2.2, 0.44, 0.5, 1], [-24, 1.6, 0.28, 0, 0]] },
  { pe: [0, 0], balanco: 0.42, bracos: [[-96, 2.3, 0.36, 0, 1], [-66, 1.8, 0.28, 0.3, 0], [-36, 2.3, 0.32, 0, 0], [-4, 2.1, 0.36, 0.2, 1], [30, 2.3, 0.3, 0, 0], [58, 1.7, 0.28, 0, 0], [86, 2.3, 0.36, 0, 1], [118, 2, 0.28, 0.3, 0], [148, 2.3, 0.34, 0, 0], [178, 1.9, 0.36, 0, 1], [-152, 2.3, 0.3, 0, 0], [-124, 1.7, 0.28, 0.2, 0]] },
  { pe: [-0.6, 0.35], balanco: 0.5, toco: 9, bracos: [[-34, 2.9, 0.5, 0.1, 1], [2, 2.8, 0.4, 0, 0], [-70, 2.5, 0.42, 0.3, 0], [36, 2.2, 0.42, 0, 1], [84, 1.8, 0.4, 0.2, 0], [138, 1.7, 0.36, 0, 1], [-168, 1.7, 0.34, 0, 0], [-114, 2, 0.4, 0, 1]] },
]

const espelhado = (p: Plano): Plano => ({ ...p, pe: [p.pe[0], -p.pe[1]], bracos: p.bracos.map(([rumo, alcance, largura, quina, cima, rolo = 0]): NoPlano => [-rumo, alcance, largura, quina, cima, -rolo]) })

/** De canto: o pé encosta na beira esquerda do quadro e os braços vão todos para a direita. */
const DE_CANTO_DIREITOS: readonly Plano[] = [
  { pe: [-1.75, 0.15], balanco: 0.42, bracos: [[-6, 4, 0.5, 0, 1], [-34, 3.3, 0.42, 0.2, 0], [28, 3.3, 0.44, 0, 1], [-62, 2.1, 0.36, 0, 1], [58, 2.2, 0.36, 0.2, 0], [84, 1.2, 0.28, 0, 1]] },
  { pe: [-1.7, 0.5], balanco: 0.5, bracos: [[-24, 3.9, 0.5, 0.4, 1], [4, 3.6, 0.42, 0.5, 0], [-54, 2.7, 0.42, 0.3, 0], [34, 2.6, 0.4, 0.6, 1], [-84, 1.7, 0.3, 0, 1], [66, 1.4, 0.3, 0, 0]] },
  { pe: [-1.8, 0], balanco: 0.6, fase: 0.05, bracos: [[-18, 3.9, 0.48, 0, 1], [14, 3.9, 0.46, 0, 0], [42, 2.9, 0.4, 0, 1], [-48, 2.7, 0.38, 0, 0], [-76, 1.6, 0.32, 0, 1], [72, 1.7, 0.32, 0, 0]] },
  { pe: [-1.7, -0.2], balanco: 0.38, bracos: [[8, 4, 0.46, 0, 1], [-20, 3.6, 0.36, 0.2, 0], [32, 3.4, 0.38, 0, 0], [-44, 2.5, 0.32, 0, 1], [54, 2.5, 0.34, 0.3, 1], [-70, 1.7, 0.28, 0, 0], [80, 1.6, 0.28, 0, 0]] },
]
const DE_CANTO: readonly Plano[] = [...DE_CANTO_DIREITOS, ...DE_CANTO_DIREITOS.map(espelhado)]

/** Grossa: poucos braços, curtos e gordos, cada um enrolado na ponta. */
const GROSSOS: readonly Plano[] = [
  { pe: [0, 0], balanco: 0.3, bracos: [[-95, 1.9, 0.62, 0, 1, 2.2], [-20, 2.1, 0.6, 0, 1, -2.3], [48, 1.6, 0.5, 0, 0, 2.4], [100, 2, 0.6, 0, 1, -2.1], [170, 2.1, 0.62, 0, 1, 2.3], [-142, 1.5, 0.48, 0, 0, -2.4]] },
  { pe: [0, 0.05], balanco: 0.36, toco: 11, bracos: [[-64, 2.1, 0.64, 0.1, 1, 2], [14, 1.7, 0.52, 0, 0, 2.3], [64, 2, 0.6, 0, 1, 2.2], [138, 1.7, 0.54, 0.1, 0, 2.1], [-172, 2.1, 0.62, 0, 1, 2.2], [-118, 1.5, 0.48, 0, 0, 2.4]] },
  { pe: [0.05, 0], balanco: 0.3, bracos: [[-80, 1.8, 0.56, 0, 1, -2.6], [-34, 1.6, 0.46, 0, 0, 2.2], [8, 2.1, 0.6, 0, 1, 2.2], [60, 1.6, 0.48, 0, 0, -2.3], [104, 2, 0.58, 0, 1, 2.3], [152, 1.6, 0.46, 0, 0, 2.4], [-164, 1.9, 0.58, 0, 1, -2.2], [-122, 1.5, 0.44, 0, 0, -2]] },
  { pe: [-0.05, 0], balanco: 0.42, bracos: [[-112, 2.1, 0.66, 0.2, 1, 1.9], [-10, 2.2, 0.66, 0.2, 1, 2], [106, 2.1, 0.64, 0.1, 1, 2], [-58, 1.5, 0.46, 0, 0, -2.2], [52, 1.5, 0.46, 0, 0, -2.2], [170, 1.6, 0.48, 0, 0, -2.1]] },
]
const GROSSA: readonly Plano[] = [...GROSSOS, ...GROSSOS.map(espelhado)]

/** Densa: de 14 a 18 braços finos em roda, um por cima e um por baixo. */
function planoDenso(semente: number): Plano {
  const sorte = sorteioDaPeca(semente, 14900)
  const quantos = 14 + 2 * (semente % 3)
  return {
    pe: [0.1 * (sorte(1, 1) - 0.5), 0.1 * (sorte(1, 2) - 0.5)],
    balanco: 0.42,
    bracos: Array.from({ length: quantos }, (_v, i): NoPlano => [(360 * (i + 0.5 * sorte(i, 3))) / quantos, 1.75 + 0.7 * sorte(i, 4), 0.2 + 0.1 * sorte(i, 5), sorte(i, 6) < 0.3 ? 0.6 : 0, i % 2 === 0 ? 1 : 0]),
  }
}

// ---------- a árvore ----------

interface Jeito {
  readonly casas: number
  readonly cores: CoresDoGalho
  readonly plano: (semente: number) => Plano
  /** Separa os sorteios desta versão dos da árvore em roda. */
  readonly salto: number
  readonly filhas: number
}

/** A que distância do pé (px) os braços ainda se tocam. */
const PERTO_DO_NO = 36

/** A madeira do toco, de dentro para fora: o miolo, o lenho e o anel claro. */
const LENHO: readonly Rgb[] = ['#57463a', '#8f7c5f', '#b9a581'].map(rgb)

/** A guia quebrada, vista de topo: os anéis, uma racha e a casca em volta, clara do lado da luz. */
function porToco(c: ContextoDoCarimbo, cena: Cena, x0: number, y0: number, raio: number, casca: readonly Rgb[]): void {
  const beira = (volta: number): number => raio * (1 + 0.2 * ruido(volta * 1.1 + 40, c.semente * 5.3) + 0.1 * ruido(volta * 3.1 + 80, c.semente * 3.9))
  const forma: Forma = { b: [x0 - raio * 1.2, y0 - raio * 1.2, x0 + raio * 1.2, y0 + raio * 1.2], d: (x, y) => Math.hypot(x - x0, y - y0) - beira(Math.atan2(y - y0, x - x0)) }
  const racha = 0.6 + c.semente
  const textura: Textura = (_u, _v, x, y, p, s) => {
    const dx = x - x0
    const dy = y - y0
    const longe = Math.hypot(dx, dy)
    const t = longe / beira(Math.atan2(dy, dx))
    const anel = Math.sin(longe * 2.1 + 1.6 * ruido(x * 0.2 + p.su, y * 0.2 + p.sv))
    let cor = misturar(LENHO[2], LENHO[1], passoSuave(0.1, 0.8, anel) * 0.8)
    const fora = Math.abs(dx * Math.sin(racha) - dy * Math.cos(racha) + ruido(longe * 0.3, racha) * 3)
    const aberta = (0.5 + 0.09 * longe) * passoSuave(-2, 1, dx * Math.cos(racha) + dy * Math.sin(racha))
    cor = misturar(LENHO[0], cor, passoSuave(aberta - 0.5, aberta + 0.5, fora))
    cor = misturar(cor, misturar(casca[0], casca[3], passoSuave(-0.5, 0.6, (dx * LUZ_X + dy * LUZ_Y) / raio)), passoSuave(0.76, 0.84, t))
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
  }
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: LENHO[1] }, { textura, bisel: 1.6, contorno: 0.16, semente: 50, projeta: { dist: 4.5, forca: 0.5, suave: 1.8 } }))
}

function porArvore(c: ContextoDoCarimbo, cena: Cena, j: Jeito): void {
  cena.corDoPiso = j.cores.escada[0]
  const plano = j.plano(c.semente)
  const sorte = sorteioDaPeca(c.semente, 14100 + j.salto)
  const quadro = (j.casas * CASA) / 2 - 1
  const pe: Ponto = [plano.pe[0] * CASA, plano.pe[1] * CASA]
  const andares: [Galho[][], Galho[][]] = [[], []]
  plano.bracos.forEach(([rumo, alcance, largura, quina, cima, rolo], n) => {
    const b: Braco = {
      rumo,
      alcance: alcance * CASA,
      grosso: (largura * CASA) / 2,
      onda: { balanco: plano.balanco * (0.85 + 0.3 * sorte(n, 20)), quina, voltas: 1.15 + 0.5 * sorte(n, 21), fase: plano.fase ?? sorte(n, 22) },
      rolo,
      filhas: j.filhas,
      liso: rolo !== undefined,
    }
    const doAndar = andares[cima].flat()
    andares[cima].push(crescer(pe, b, sorte, n + 1, (g) => noQuadro(g, quadro) && !encosta(g, doAndar, pe, PERTO_DO_NO, 4)))
  })
  const [deBaixo, deCima] = andares.map((andar) => andar.map((galhos) => galhos.map((g) => girado(g, c.giro))))
  const [x, y] = deCima[0][0].pontos[0]
  const mat = { classe: 'liso', rgb: j.cores.escada[2] } as const
  const baixo = madeira(deBaixo.flat(), 9)
  cena.partes.push(c.peca(baixo.forma, mat, { textura: texturaDoGalho(baixo, j.cores), bisel: 1.8, contorno: 0.16, semente: 3, luz: -0.08 }))
  const alto = madeira(deCima.flat(), 11)
  const no: No = { x, y, raio: Math.max(...deCima.map((g) => g[0].raios[0])) * 1.3 }
  cena.partes.push(c.peca(alto.forma, mat, { textura: texturaDoGalho(alto, j.cores, no), bisel: 1.8, contorno: 0.16, semente: 40, projeta: { dist: 5, forca: 0.46, suave: 2 } }))
  // Debaixo da neve o corte não aparece.
  if (plano.toco !== undefined && j.cores.neve === undefined) porToco(c, cena, x, y, plano.toco, j.cores.escada)
}

const arvore = (id: string, nome: string, j: Jeito): CarimboPintado => carimboPintado({ id, nome, casas: j.casas, altura: 2.5, sombra: 'deitada', montar: (c, cena) => porArvore(c, cena, j) })
/** Os oito planos em roda, a partir do `desde`: a irmã de outra cor não repete a árvore cinza do mesmo rumo. */
const emRoda = (desde: number) => (semente: number): Plano => EM_RODA[(semente + desde) % EM_RODA.length]

export const carimbo = arvore('arvore-nua-de-cima', 'Árvore nua de cima', { casas: 5, cores: CINZA, plano: emRoda(0), salto: 0, filhas: 1 })
export const densa = arvore('arvore-nua-de-cima-densa', 'Árvore nua de galhos finos', { casas: 5, cores: CINZA, plano: planoDenso, salto: 100, filhas: 0.7 })
export const grossa = arvore('arvore-nua-de-cima-grossa', 'Árvore nua de galhos enrolados', { casas: 4, cores: CINZA, plano: (s) => GROSSA[s % GROSSA.length], salto: 200, filhas: 0.6 })
/** Sem giro, o pé fica à esquerda e os braços vão para a direita: é a árvore da beira do mapa e do canto do muro. */
export const deCanto = arvore('arvore-nua-de-cima-canto', 'Árvore nua de canto', { casas: 5, cores: CINZA, plano: (s) => DE_CANTO[s % DE_CANTO.length], salto: 300, filhas: 0.85 })
/** Para debaixo da copa que tem buraco: a mesma casca dela. */
export const marrom = arvore('arvore-nua-de-cima-marrom', 'Árvore nua marrom', { casas: 5, cores: MARROM, plano: emRoda(3), salto: 400, filhas: 1 })
export const nevada = arvore('arvore-nua-de-cima-nevada', 'Árvore nua com neve', { casas: 5, cores: NO_INVERNO, plano: emRoda(5), salto: 500, filhas: 1 })
/** As duas do vulcão (30/12/2026): poucos galhos, que os finos o fogo levou. */
export const carbonizada = arvore('arvore-carbonizada', 'Árvore carbonizada', { casas: 5, cores: CARVAO, plano: emRoda(1), salto: 600, filhas: 0.45 })
export const emBrasa = arvore('arvore-em-brasa', 'Árvore em brasa', { casas: 5, cores: EM_BRASA, plano: emRoda(6), salto: 700, filhas: 0.4 })

export const paleta: readonly Rgb[] = [...CINZA.escada, ...MARROM.escada, ...NO_INVERNO.escada, ...CARVAO.escada, ...EM_BRASA.escada, rgb('#c2461c'), rgb('#ffb45a'), ...LENHO, rgb('#e4ecf2'), rgb('#b4c5d5')]
