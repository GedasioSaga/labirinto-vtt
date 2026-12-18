/**
 * A VÁLVULA DO TUBULÃO (14/12/2026): o castelo aparafusado no lombo do cano, a haste e a roda de seis raios (1,6 casa).
 * A roda está no ar, acima do cano: a sombra dela cai na chapa curva e se afasta da roda para os lados, e é isso que
 * diz a altura na vista de cima. Na 3/4 a mesma roda aparece deitada sobre o cano, com a espessura e a haste à mostra.
 */
import { capsula, elipse, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { varrer } from '../tresQuartos'
import { noTrecho, uniaoDe, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import type { Acrescimo, CanoPronto } from './cano'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, tonsDoMetalVelho, type TonsDoMetal } from './chapa'
import { cabecaSextavada } from './flange'

// As medidas (px do protótipo, num tubulão de 3 casas).
const RAIO_DA_RODA = 44.8
const GROSSURA_DO_ARO = 7.6
const RAIOS = 6
const GROSSURA_DO_RAIO = 5.2
const RAIO_DO_CUBO = 10
/** A altura da roda e do castelo acima do lombo do cano. */
const ALTURA_DA_RODA = 25
const ALTURA_DO_CASTELO = 9
const RAIO_DO_CASTELO = 27
const PORCAS_DO_CASTELO = 8
/** Quanto a sombra da roda anda na chapa a cada px de altura. */
const SOMBRA_POR_PX: Ponto = [0.46, 0.36]
/** Até que altura a sombra da roda anda (px). */
const SOMBRA_MAIS_LONGA = 36
/** A torção da roda: nenhum raio alinhado com o cano. */
const TORCAO = 0.26
/**
 * Na 3/4 a roda vem achatada na altura da tela (deitada, como o castelo): a 3/4 do motor não encurta o que é
 * horizontal, e a roda redonda, de frente, lia como timão em pé (quarta crítica de 16/12).
 */
const DEITADA = 0.5

/** Achata uma peça da roda em volta da linha `cy` (a forma e a textura, que segue lendo as medidas da roda redonda). */
function deitar(p: PecaNaVista, cy: number): PecaNaVista {
  const f = p.forma
  const forma: Forma = { b: [f.b[0], cy + (f.b[1] - cy) * DEITADA, f.b[2], cy + (f.b[3] - cy) * DEITADA], d: (x, y) => f.d(x, cy + (y - cy) / DEITADA) * DEITADA }
  const textura = p.o.textura
  return { ...p, forma, o: { ...p.o, textura: textura === undefined ? undefined : (u, v, X, Y, peca, s, escala) => textura(u, v, X, cy + (Y - cy) / DEITADA, peca, s, escala) } }
}

/** De onde vem a luz e para onde está virado o lombo claro de uma barra redonda (iguais aos do motor e dos tubos). */
const LUZ = [-0.62, -0.48, 0.62] as const
const LOMBO = [-0.47, -0.39, 0.79] as const

/** O tom de uma barra redonda no ponto que está a `q` (-1 a 1) do meio dela, no rumo de través (tx, ty). */
function pintarBarra(tons: TonsDoMetal, q: number, tx: number, ty: number, s: Float32Array): void {
  const c = Math.max(-1, Math.min(1, q))
  const w = Math.sqrt(1 - c * c)
  pintarTom(tons, c * (tx * LUZ[0] + ty * LUZ[1]) + w * LUZ[2], s)
  const longe = 1 - c * (tx * LOMBO[0] + ty * LOMBO[1]) - w * LOMBO[2]
  puxar(s, tons.faixa, Math.exp(-longe / 0.07) * 0.72)
  assentar(s)
}

/** O aro da roda: a distância certa até a barra dele, que `anel` (uma elipse menos a outra) não dá. */
function aroRedondo(cx: number, cy: number, raio: number, grossura: number): Forma {
  const meia = grossura / 2
  return { b: [cx - raio, cy - raio, cx + raio, cy + raio], d: (x, y) => Math.abs(Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy)) - raio + meia) - meia }
}

interface Roda {
  readonly centro: Ponto
  readonly pontas: readonly Ponto[]
  /** A roda inteira, para a sombra na chapa (em planta). */
  readonly forma: Forma
}

/** A roda em planta, girada com o objeto. */
function rodaEmPlanta(cano: CanoPronto): Roda {
  const t = cano.trechos[0]
  const { k } = cano.m
  const meio = t.comprimento / 2
  const centro = noTrecho(t, meio, 0, 0, 0)
  const r = (RAIO_DA_RODA - GROSSURA_DO_ARO / 2) * k
  const pontas = Array.from({ length: RAIOS }, (_, i): Ponto => {
    const a = TORCAO + (i / RAIOS) * Math.PI * 2
    return noTrecho(t, meio + Math.cos(a) * r, Math.sin(a) * r, 0, 0)
  })
  return {
    centro,
    pontas,
    forma: uniaoDe([
      aroRedondo(centro[0], centro[1], RAIO_DA_RODA * k, GROSSURA_DO_ARO * k),
      ...pontas.map((p) => capsula(centro[0], centro[1], p[0], p[1], (GROSSURA_DO_RAIO / 2) * k)),
      elipse(centro[0], centro[1], RAIO_DO_CUBO * k, RAIO_DO_CUBO * k),
    ]),
  }
}

function subir(f: Forma, dy: number): Forma {
  return { b: [f.b[0], f.b[1] - dy, f.b[2], f.b[3] - dy], d: (x, y) => f.d(x, y + dy) }
}

/** O castelo: o colarinho redondo no lombo do cano, com as porcas em volta e o pescoço da haste. */
function castelo(cano: CanoPronto, roda: Roda, olhar: Olhar, mat: MaterialDaPeca): PecaNaVista[] {
  const { m, cores } = cano
  const { k } = m
  const [cx, cy] = roda.centro
  const base = olhar * (m.altura + m.raio)
  const alto = base + olhar * ALTURA_DO_CASTELO * k
  const disco = (raio: number, sobe: number, altura: number, tons: TonsDoMetal, semente: number): PecaNaVista[] => {
    const topo = elipse(cx, cy - sobe, raio, raio)
    const pecas: PecaNaVista[] = []
    if (olhar === 1) {
      // A parede do colarinho, de frente para quem olha: escura, com a luz só na quina da esquerda.
      pecas.push({
        forma: subir(varrer(elipse(cx, cy, raio, raio), altura), sobe - altura),
        mat,
        o: {
          bisel: 1 * k,
          contorno: 0.3,
          metal: 0,
          semente,
          projeta: { dist: 4 * k, forca: 0.36, suave: 1.6 * k },
          textura: (_u, _v, X, _Y, _p, s) => {
            const q = (X - cx) / raio
            pintarTom(tons, 0.22 - 0.42 * q - 0.3 * Math.sqrt(Math.max(0, 1 - q * q)), s)
            assentar(s)
          },
        },
      })
    }
    pecas.push({
      forma: topo,
      mat,
      o: {
        bisel: 1.8 * k,
        contorno: 0.28,
        metal: 0,
        semente: semente + 1,
        projeta: olhar === 0 ? { dist: 5 * k, forca: 0.4, suave: 1.8 * k } : undefined,
        textura: (_u, _v, X, Y, peca, s) => {
          const [dx, dy] = [X - cx, Y - cy + sobe]
          const r = Math.sqrt(dx * dx + dy * dy)
          const mancha = ruido(X * 0.07 + peca.su, Y * 0.07)
          pintarTom(tons, 0.5 - (dx * 0.6 + dy * 0.48) * (0.16 / raio) + mancha * 0.2, s)
          const pe = degrau(7 * k, 0, raio - r) * degrau(-0.1, 0.36, ruido(dx * 0.12 + 7, dy * 0.12 + peca.sv))
          if (pe > 0.02) enferrujar(s, pe * 0.5, 0.5 + mancha, 0.5)
        },
      },
    })
    return pecas
  }
  const voltaDasPorcas = (RAIO_DO_CASTELO - 5.6) * k
  const porcas = Array.from({ length: PORCAS_DO_CASTELO }, (_, i): PecaNaVista => {
    const a = ((i + 0.5) / PORCAS_DO_CASTELO) * Math.PI * 2
    const [x, y] = [cx + Math.cos(a) * voltaDasPorcas, cy - alto + Math.sin(a) * voltaDasPorcas]
    return {
      forma: cabecaSextavada(x, y, 3.7 * k, i * 0.9),
      mat,
      o: {
        bisel: 1.3 * k,
        contorno: 0.34,
        metal: 0,
        semente: 61420 + i,
        projeta: { dist: 1.6 * k, forca: 0.34, suave: 0.8 },
        textura: (_u, _v, X, Y, _p, s) => pintarTom(cores.porca, 0.56 - (X - x + (Y - y)) * (0.05 / k), s),
      },
    }
  })
  const pescoco = 14 * k
  return [...disco(RAIO_DO_CASTELO * k, alto, (ALTURA_DO_CASTELO + 6) * k, cores.corpo, 61400), ...porcas, ...disco(pescoco, alto + olhar * 5 * k, 5 * k, cores.flange, 61410)]
}

/** A roda numa vista: o aro, os raios e o cubo, com a espessura deles à mostra na 3/4. */
function rodaNaVista(cano: CanoPronto, roda: Roda, olhar: Olhar, mat: MaterialDaPeca): PecaNaVista[] {
  const { m, cores } = cano
  const { k } = m
  const tons = tonsDoMetalVelho(mat, 1.12)
  const z = olhar * (m.altura + m.raio + ALTURA_DA_RODA * k)
  const [cx, cy] = [roda.centro[0], roda.centro[1] - z]
  const rAro = RAIO_DA_RODA * k
  const meioAro = (GROSSURA_DO_ARO / 2) * k
  const meioRaio = (GROSSURA_DO_RAIO / 2) * k
  const pecas: PecaNaVista[] = []
  const aro = aroRedondo(cx, cy, rAro, GROSSURA_DO_ARO * k)
  const raios = roda.pontas.map((p) => capsula(cx, cy, p[0], p[1] - z, meioRaio))
  if (olhar === 1) {
    const pe = cy + ALTURA_DA_RODA * k - (ALTURA_DO_CASTELO + 5) * k
    pecas.push({
      forma: capsula(cx, cy, cx, pe, 5.4 * k),
      mat,
      o: { bisel: 1 * k, contorno: 0.3, metal: 0, semente: 61430, textura: (_u, _v, X, _Y, _p, s) => pintarBarra(cores.porca, (X - cx) / (5.4 * k), 1, 0, s) },
    })
    // A espessura da roda: a mesma forma, um pouco mais baixa e na sombra (já contando o achatado da roda deitada).
    for (const [i, f] of [aro, ...raios].entries()) {
      pecas.push({
        forma: subir(f, (-4.4 * k) / DEITADA),
        mat,
        o: { bisel: 0, contorno: 0.24, metal: 0, semente: 61440 + i, textura: (_u, _v, _X, _Y, _p, s) => pintarTom(tons, 0.06, s) },
      })
    }
  }
  raios.forEach((f, i) => {
    const [px, py] = roda.pontas[i]
    const [rx, ry] = [(px - roda.centro[0]) / (rAro - meioAro), (py - roda.centro[1]) / (rAro - meioAro)]
    pecas.push({
      forma: f,
      mat,
      o: {
        bisel: 1 * k,
        contorno: 0.3,
        metal: 0,
        semente: 61450 + i,
        textura: (_u, _v, X, Y, peca, s) => {
          const q = (-(X - cx) * ry + (Y - cy) * rx) / meioRaio
          pintarBarra(tons, q, -ry, rx, s)
          const ao = (X - cx) * rx + (Y - cy) * ry
          const suja = degrau(9 * k, 0, rAro - ao) * degrau(-0.1, 0.3, ruido(ao * 0.2 + peca.su, q))
          if (suja > 0.02) enferrujar(s, suja * 0.6, 0.6, 0.5)
        },
      },
    })
  })
  pecas.push({
    forma: aro,
    mat,
    o: {
      bisel: 1 * k,
      contorno: 0.32,
      metal: 0,
      semente: 61460,
      projeta: { dist: 1.6 * k, forca: 0.26, suave: 0.9 },
      textura: (_u, _v, X, Y, peca, s) => {
        const [dx, dy] = [X - cx, Y - cy]
        const r = Math.sqrt(dx * dx + dy * dy) || 1
        pintarBarra(tons, (r - rAro + meioAro) / meioAro, dx / r, dy / r, s)
        // Onde as mãos pegam a tinta sumiu; no resto a ferrugem fica em pedaços.
        const onde = ruido((dx / r) * 2.3 + peca.su, (dy / r) * 2.3)
        if (onde > 0.12) enferrujar(s, degrau(0.12, 0.4, onde) * 0.55, 0.55, 0.5)
        else if (onde < -0.2) puxar(s, tons.faixa, degrau(-0.2, -0.45, onde) * 0.3)
      },
    },
  })
  pecas.push({
    forma: elipse(cx, cy, RAIO_DO_CUBO * k, RAIO_DO_CUBO * k),
    mat,
    o: {
      bisel: 2.6 * k,
      contorno: 0.32,
      metal: 0,
      semente: 61470,
      projeta: { dist: 2.4 * k, forca: 0.34, suave: 1 },
      textura: (_u, _v, X, Y, _p, s) => pintarTom(tons, 0.62 - (X - cx + (Y - cy)) * (0.02 / k), s),
    },
  })
  pecas.push({
    forma: cabecaSextavada(cx, cy - olhar * 2 * k, 5 * k, 0.4),
    mat,
    o: {
      bisel: 1.5 * k,
      contorno: 0.36,
      metal: 0,
      semente: 61471,
      projeta: { dist: 1.8 * k, forca: 0.36, suave: 0.8 },
      textura: (_u, _v, X, Y, _p, s) => pintarTom(cores.porca, 0.6 - (X - cx + (Y - cy)) * (0.04 / k), s),
    },
  })
  // Na 3/4 tudo da roda deita, menos a haste (a primeira peça), que continua em pé até o castelo.
  return olhar === 1 ? pecas.map((p, i) => (i === 0 ? p : deitar(p, cy))) : pecas
}

/** A válvula em cima do meio do cano. */
export const valvulaNoLombo: Acrescimo = {
  pecas(cano, olhar) {
    const roda = rodaEmPlanta(cano)
    return { emCima: [...castelo(cano, roda, olhar, cano.flanges), ...rodaNaVista(cano, roda, olhar, cano.flanges)] }
  },
  naChapa(cano) {
    const { m } = cano
    const roda = rodaEmPlanta(cano)
    const [cx, cy] = roda.centro
    const zRoda = m.altura + m.raio + ALTURA_DA_RODA * m.k
    const suave = 3.4 * m.k
    const alcance = (RAIO_DA_RODA + ALTURA_DA_RODA + 22) * m.k
    return (visto, _volta, _luz, s) => {
      if (Math.abs(visto.x - cx) > alcance * 1.4 || Math.abs(visto.y - cy) > alcance * 1.4) return
      const altura = zRoda - visto.z
      // Na frente do cano a sombra ficaria comprida como perna de aranha: ela para de andar e se apaga.
      const dz = Math.min(altura, SOMBRA_MAIS_LONGA * m.k)
      const d = roda.forma.d(visto.x - SOMBRA_POR_PX[0] * dz, visto.y - SOMBRA_POR_PX[1] * dz)
      clarear(s, 1 - 0.44 * degrau(suave, -suave * 0.5, d) * degrau(2.3 * SOMBRA_MAIS_LONGA * m.k, SOMBRA_MAIS_LONGA * m.k, altura))
      // O pé do castelo: sujeira e sombra na chapa em volta dele.
      const doPe = Math.hypot(visto.x - cx - 3 * m.k, visto.y - cy - 2.4 * m.k) - RAIO_DO_CASTELO * m.k
      clarear(s, 1 - 0.34 * degrau(6 * m.k, 0, doPe))
    }
  },
}
