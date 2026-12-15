/**
 * O FERRO DO CADINHO DE FUNDIÇÃO (14/12/2026): o pote (a pele de fora e a beira grossa), o bico de derramar, os dois
 * munhões, o suporte em U com os pés e as capas, e o que ficou no chão: a fuligem e o respingo velho embaixo do bico.
 * O pote cheio esquenta: a beira avermelha junto do metal e a parede de cima pega a cor do calor.
 */
import type { Rgb } from '../../../ruido'
import { caixa, elipse, poligono, uniao, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca, type Sombra } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { barraNoAr, bolaDeFerro, sombraDaBarra } from '../doCorpoEmPe/barras'
import { sombraDoCorpo, type LuzNoCorpo, type VistoNoCorpo } from '../doCorpoEmPe/corpo'
import { torneado } from '../doTanqueDeVidro/ferragem'
import { ALTO_DA_BEIRA, BARRA_DO_U, BEIRA, BRACO, CAPA, comoTanque, MUNHAO, noLugar, noObjeto, PAREDE, PE, PE_DA_BOCA, PONTA_DO_BICO, POTE, RAIO_DA_BOCA, type Cadinho } from './obra'

type PorCima = (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array) => void

const AMBAR: Rgb = [0xc9, 0x8b, 0x45]
const AMBAR_CLARO: Rgb = [0xd8, 0xa4, 0x64]
const BRASA_FOSCA: Rgb = [0x86, 0x48, 0x3e]
const CALOR: Rgb = [0x5e, 0x3a, 0x4a]
const FULIGEM: Rgb = [0x34, 0x30, 0x38]
const METAL_FRIO: Rgb = [0x7e, 0x76, 0x74]
const ESCORRIDO_FRIO: Rgb = [0x5c, 0x55, 0x5a]
const BORRA: Rgb = [0x4c, 0x45, 0x4a]
const MANCHA_DO_CHAO: MaterialDaPeca = { classe: 'liso', rgb: [0x2c, 0x28, 0x2e] }

/** O bico, em px a partir do meio do pote (ao longo do bico, de través): a beira de fora até a ponta. */
const CONTORNO_DO_BICO: readonly Ponto[] = [
  [42, -15.6],
  [48.6, -13.6],
  [53.8, -9.6],
  [57.4, -4.8],
  [PONTA_DO_BICO, 0],
  [57.4, 4.8],
  [53.8, 9.6],
  [48.6, 13.6],
  [42, 15.6],
]
/** Até onde desce a face de lado do bico, e a largura do rego (de cada lado) na raiz e na ponta. */
const PE_DO_BICO = 55.6
const REGO_NA_RAIZ = 6.8
const REGO_NA_PONTA = 2.2

/** Os escorridos de metal que endureceram embaixo do bico: onde (px em volta, a partir do bico), a meia largura e o pé. */
const ESCORRIDOS = [
  { ao: -8.4, meia: 1.2, pe: 45 },
  { ao: -2.6, meia: 2, pe: 29 },
  { ao: 3.6, meia: 1.5, pe: 37 },
  { ao: 9.2, meia: 1, pe: 49 },
] as const

/** Uma caixa de ferro no espaço (px do protótipo, a partir do meio da pegada, sem giro). */
interface Bloco {
  readonly x0: number
  readonly x1: number
  readonly y0: number
  readonly y1: number
  readonly z0: number
  readonly z1: number
}

/** Uma caixa de ferro fundido: o tampo na luz, a face da frente de costas para ela, as quinas gastas e a ferrugem que desce. */
function bloco(q: Cadinho, olhar: Olhar, b: Bloco, tons: TonsDoMetal, semente: number): PecaNaVista {
  const { k } = q
  const [ax, ay] = naTela(q.quartos, b.x0 * k, b.y0 * k)
  const [bx, by] = naTela(q.quartos, b.x1 * k, b.y1 * k)
  const [x0, x1, y0, y1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)]
  const [z0, z1] = [b.z0 * k, b.z1 * k]
  const topo = y1 - olhar * z1
  const quina = 1.3 * k
  return {
    forma: caixa(x0, y0 - olhar * z1, x1, y1 - olhar * z0, Math.min(1.2 * k, (x1 - x0) / 3, (y1 - y0) / 3)),
    mat: q.mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente,
      projeta: { dist: 0.9 * k, forca: 0.3, suave: 0.8 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        const naFrente = olhar === 1 && Y > topo
        const esquerda = degrau(quina, 0, X - x0)
        const direita = degrau(quina, 0, x1 - X)
        let direta: number
        if (naFrente) {
          const alto = (y1 - Y) / Math.max(1e-3, z1 - z0)
          direta = 0.06 + 0.16 * alto + 0.55 * degrau(quina, 0, Y - topo) + 0.2 * esquerda - 0.1 * direita
        } else {
          direta = 0.6 + 0.22 * esquerda + 0.16 * degrau(quina, 0, Y - (y0 - olhar * z1)) - 0.3 * direita - (olhar === 0 ? 0.28 * degrau(quina, 0, y1 - Y) : 0)
        }
        pintarTom(tons, direta, s)
        const mancha = ruido(X * 0.09 + peca.su, Y * 0.09 + peca.sv)
        const desce = naFrente ? degrau(0.12, 0.5, ruido(X * 0.24 + peca.sv, Y * 0.026)) * degrau(0, 0.5, (Y - topo) / Math.max(1e-3, z1 - z0)) : 0
        const velha = Math.max(degrau(0.12, 0.55, mancha) * 0.55, desce * 0.7)
        if (velha > 0.02) enferrujar(s, velha, 0.35, direta)
        clarear(s, 1 + ruido(X * 0.5, Y * 0.5) * 0.05)
        assentar(s)
      },
    },
  }
}

/** A volta inteira, para os dois lados do eixo, em radianos: de -pi a pi. */
function volta(a: number): number {
  return a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
}

/** A pele de fora do pote: a fuligem do fogo velho embaixo, o calor em cima (cheio) e os escorridos embaixo do bico. */
function peleDoPote(q: Cadinho): PorCima {
  const { k } = q
  const [bx, by] = naTela(q.quartos, 1, 0)
  const doBico = Math.atan2(bx, by)
  const quente = q.versao === 'cheio'
  return (v, _luz, s) => {
    const z = v.z / k
    puxar(s, FULIGEM, 0.45 * degrau(24, 8, z) * (0.8 + 0.4 * ruido(v.ang * 5, z * 0.1)))
    if (quente) puxar(s, CALOR, 0.5 * degrau(34, 56, z) * (0.75 + 0.5 * ruido(v.ang * 4 + 2, z * 0.08)))
    const ao = (volta(v.ang - doBico) * v.r) / k
    for (const e of ESCORRIDOS) {
      if (z < e.pe - 2 || z > 58) continue
      const cai = degrau(58, e.pe, z)
      const meia = e.meia * (1 - 0.35 * cai) + 1.1 * degrau(e.pe + 3, e.pe, z)
      const fora = Math.abs(ao - e.ao) - meia
      if (fora > 0.8) continue
      const dentro = degrau(0.8, -0.4, fora) * degrau(e.pe - 2, e.pe + 0.5, z)
      // Escuros e mansos: de frente (o bico olha para quem vê), claros liam como dois palitos soltos.
      puxar(s, ESCORRIDO_FRIO, 0.62 * dentro)
      clarear(s, 1 + 0.14 * dentro * degrau(0, -meia, ao - e.ao))
    }
  }
}

/** A beira: cheio, ela avermelha junto do metal e a face de dentro brilha baixo; vazio, a face de dentro tem fuligem. */
function calorNaBeira(q: Cadinho): PorCima {
  const { k } = q
  const quente = q.versao === 'cheio'
  return (v, _luz, s) => {
    const r = v.r / k
    const z = v.z / k
    const deDentro = v.nr < -0.5 ? 1 : 0
    if (!quente) {
      puxar(s, FULIGEM, 0.5 * deDentro)
      return
    }
    const junto = Math.max(degrau(44.5, RAIO_DA_BOCA + 0.5, r) * 0.55, deDentro * degrau(PE_DA_BOCA + 7, PE_DA_BOCA, z))
    puxar(s, BRASA_FOSCA, 0.65 * junto * (0.8 + 0.4 * ruido(v.ang * 7, 3.1)))
    s[4] = Math.max(s[4], 0.35 * junto * deDentro)
  }
}

/** O pote: a pele de fora (só aparece na 3/4: de cima, a beira a cobre) e a beira com o furo da boca. */
export function parede(q: Cadinho, olhar: Olhar): PecaNaVista {
  const [cx, cy] = noLugar(q, POTE.x, POTE.y, 0)
  return torneado(comoTanque(q), olhar, 69000, { perfil: PAREDE, cx, cy, ferro: true, ferrugem: 0.5, porCima: peleDoPote(q) })
}
export function beira(q: Cadinho, olhar: Olhar): PecaNaVista {
  const [cx, cy] = noLugar(q, POTE.x, POTE.y, 0)
  return torneado(comoTanque(q), olhar, 69010, {
    perfil: BEIRA,
    cx,
    cy,
    ferro: true,
    ferrugem: 0.7,
    projeta: 1.6,
    furo: { r: RAIO_DA_BOCA, de: PE_DA_BOCA, ate: ALTO_DA_BEIRA },
    porCima: calorNaBeira(q),
  })
}

/** O envoltório convexo de uma nuvem de pontos (cadeia monótona). */
function envoltorio(pontos: readonly Ponto[]): Ponto[] {
  const p = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const giro = (o: Ponto, a: Ponto, b: Ponto): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const baixo: Ponto[] = []
  for (const x of p) {
    while (baixo.length >= 2 && giro(baixo[baixo.length - 2], baixo[baixo.length - 1], x) <= 0) baixo.pop()
    baixo.push(x)
  }
  const cima: Ponto[] = []
  for (const x of [...p].reverse()) {
    while (cima.length >= 2 && giro(cima[cima.length - 2], cima[cima.length - 1], x) <= 0) cima.pop()
    cima.push(x)
  }
  return [...baixo.slice(0, -1), ...cima.slice(0, -1)]
}

/** O bico de derramar: o tampo com o rego (o metal escorrendo nele, cheio; a borra seca, vazio) e, na 3/4, a face de lado. */
export function bico(q: Cadinho, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const naTelaEm = (a: number, b: number, z: number): Ponto => {
    const [x, y, zz] = noLugar(q, POTE.x + a, POTE.y + b, z)
    return [x, y - olhar * zz]
  }
  const a0 = Math.asin(15.6 / RAIO_DA_BOCA)
  const boca: Ponto[] = []
  for (let i = 0; i <= 6; i += 1) {
    const a = a0 - (2 * a0 * i) / 6
    boca.push([RAIO_DA_BOCA * Math.cos(a) - 0.6, RAIO_DA_BOCA * Math.sin(a)])
  }
  const tampo = poligono([...CONTORNO_DO_BICO, ...boca].map(([a, b]) => naTelaEm(a, b, ALTO_DA_BEIRA)))
  const forma: Forma = olhar === 0 ? tampo : uniao(tampo, poligono(envoltorio(CONTORNO_DO_BICO.flatMap(([a, b]) => [naTelaEm(a, b, ALTO_DA_BEIRA), naTelaEm(a, b, PE_DO_BICO)]))))
  const [cx, cy] = noLugar(q, POTE.x, POTE.y, 0)
  const [wx, wy] = naTela(q.quartos, 0, 1)
  const cheio = q.versao === 'cheio'
  const pecas: PecaNaVista[] = [
    {
      forma,
      mat: q.mat,
      o: {
        bisel: 0,
        contorno: 0.34,
        metal: 0,
        semente: 69020,
        projeta: { dist: 1.2 * k, forca: 0.32, suave: k },
        textura: (_u, _v, X, Y, peca, s) => {
          if (olhar === 1 && tampo.d(X, Y) > 0.4) {
            // A face de lado, de pé e de costas para a luz, com os escorridos que desceram dela.
            const desce = Math.max(0, tampo.d(X, Y)) / k
            pintarTom(q.escuro, 0.26 - 0.12 * degrau(0, 8, desce) + 0.4 * degrau(1.4, 0, desce), s)
            // Os escorridos frios, curtos e apagados: compridos e claros, de frente, liam como dois palitos soltos.
            puxar(s, METAL_FRIO, 0.26 * degrau(0.25, 0.55, ruido((X / k) * 0.3 + peca.su, (Y / k) * 0.03)) * degrau(9, 2, desce))
            if (cheio) puxar(s, BRASA_FOSCA, 0.4 * degrau(3, 0, desce))
            assentar(s)
            return
          }
          const [a, b] = noObjeto(q, X - cx, Y + olhar * ALTO_DA_BEIRA * k - cy)
          const rego = REGO_NA_RAIZ + (REGO_NA_PONTA - REGO_NA_RAIZ) * Math.max(0, Math.min(1, (a - 40) / (PONTA_DO_BICO - 40)))
          const t = Math.abs(b) / rego
          if (t < 1) {
            // O rego: a parede de cada lado olha para o meio; a que olha para a luz clareia.
            const lado = Math.sign(b) * (0.62 * wx + 0.48 * wy)
            const direta = 0.24 + 0.5 * lado * degrau(0.25, 1, t)
            pintarTom(q.escuro, direta, s)
            if (cheio) {
              const fio = 0.5 * (0.85 + 0.3 * ruido(a * 0.3, 1.7)) * degrau(PONTA_DO_BICO - 1, PONTA_DO_BICO - 4, a)
              const metal = degrau(fio + 0.08, fio - 0.08, t)
              puxar(s, AMBAR, metal)
              puxar(s, AMBAR_CLARO, 0.5 * metal * degrau(fio * 0.7, 0, t))
              puxar(s, BRASA_FOSCA, 0.5 * (1 - metal) * degrau(1, 0.4, t))
              s[4] = 0.75 * metal
            } else {
              puxar(s, BORRA, 0.6 * degrau(0.8, 0.2, t))
              const ferrugem = degrau(0.15, 0.5, ruido(a * 0.4, b * 0.4))
              if (ferrugem > 0.02) enferrujar(s, 0.5 * ferrugem, 0.55, direta)
            }
          } else {
            // O tampo: ferro na luz, a quina do rego clara e, cheio, o calor em volta dele.
            pintarTom(q.ferro, 0.58 + 0.1 * ruido(a * 0.2 + peca.su, b * 0.2), s)
            puxar(s, q.ferro.faixa, 0.3 * degrau(1.35, 1, t) * Math.max(0, -Math.sign(b) * (0.62 * wx + 0.48 * wy)))
            if (cheio) puxar(s, BRASA_FOSCA, 0.45 * degrau(1.9, 1, t))
            const velha = degrau(0.2, 0.55, ruido(a * 0.12 + peca.sv, b * 0.12))
            if (velha > 0.02) enferrujar(s, 0.5 * velha, 0.4, 0.5)
          }
          assentar(s)
        },
      },
    },
  ]
  return pecas
}

/** Um lado do suporte: o pé deitado no chão, o braço do U, o munhão com o parafuso da ponta e a capa por cima. */
export function ladoDoU(q: Cadinho, olhar: Olhar, lado: -1 | 1): PecaNaVista[] {
  const { k, kd } = q
  const de = (a: number, b: number): readonly [number, number] => (lado === 1 ? [a, b] : [-b, -a])
  const [pe0, pe1] = de(PE.de, PE.ate)
  const [br0, br1] = de(BRACO.de, BRACO.ate)
  const [ca0, ca1] = de(CAPA.de, CAPA.ate)
  const x = POTE.x
  const semente = 69040 + (lado === 1 ? 10 : 0)
  return [
    bloco(q, olhar, { x0: x + PE.a0, x1: x + PE.a1, y0: pe0, y1: pe1, z0: 0, z1: PE.alto }, q.escuro, semente),
    bloco(q, olhar, { x0: x - BRACO.meiaLargura, x1: x + BRACO.meiaLargura, y0: br0, y1: br1, z0: 0, z1: BRACO.alto }, q.escuro, semente + 1),
    barraNoAr(noLugar(q, x, lado * MUNHAO.de, MUNHAO.z), noLugar(q, x, lado * MUNHAO.ate, MUNHAO.z), MUNHAO.raio * k, olhar, q.ferro, q.mat, { semente: semente + 2, claro: 0.75, ferrugem: 0.6 }),
    bolaDeFerro(noLugar(q, x, lado * (MUNHAO.ate + 0.6), MUNHAO.z), 2.9 * kd, olhar, q.ferro, q.mat, semente + 3, 0.6 * k),
    bloco(q, olhar, { x0: x - CAPA.meiaLargura, x1: x + CAPA.meiaLargura, y0: ca0, y1: ca1, z0: CAPA.z0, z1: CAPA.z1 }, q.ferro, semente + 4),
  ]
}

/** A barra de baixo do U, de um braço ao outro, embaixo do pote. */
export function barraDoU(q: Cadinho, olhar: Olhar): PecaNaVista {
  const x = POTE.x
  return bloco(q, olhar, { x0: x - BARRA_DO_U.meiaLargura, x1: x + BARRA_DO_U.meiaLargura, y0: -BRACO.ate, y1: BRACO.ate, z0: 0, z1: BARRA_DO_U.alto }, q.escuro, 69060)
}

/** O chão: a fuligem embaixo do pote. O respingo solto saiu: longe do bico, lia como erro. */
export function noChao(q: Cadinho): PecaNaVista[] {
  const { k } = q
  const [cx, cy] = noLugar(q, POTE.x, POTE.y, 0)
  // Deslocada para baixo e para a direita, o lado para onde a luz joga a sombra: o pote pendurado a faz no chão.
  return [{ forma: elipse(cx + 5 * k, cy + 4 * k, 53 * k, 51 * k), mat: MANCHA_DO_CHAO, o: { bisel: 0, contorno: 0, metal: 0, alfa: 0.34, suave: 7 * k, semente: 69070 } }]
}

/** As sombras no chão: a do pote e a de cada braço com o munhão. */
export function sombrasDoCadinho(q: Cadinho): Sombra[] {
  const { k } = q
  const [cx, cy] = noLugar(q, POTE.x, POTE.y, 0)
  const braco = (lado: number): Sombra => sombraDaBarra(noLugar(q, POTE.x, lado * 49.5, 0), noLugar(q, POTE.x, lado * 49.5, CAPA.z1), 7.5 * k, 0.24)
  return [sombraDoCorpo(cx, cy, 30 * k, [47.8 * k, ALTO_DA_BEIRA * k], 5 * k, 0.3), braco(-1), braco(1)]
}
