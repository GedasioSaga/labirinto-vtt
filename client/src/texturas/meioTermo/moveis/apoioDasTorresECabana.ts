/**
 * APOIO DAS TORRES E DA CABANA (22/12/2026, família "Torres, cabana e telhado rompido" do item 16 do goal): o que a torre em
 * ruína, a torre com espinhos e a cabana redonda dividem: a planta (redonda, quadrada ou em ferradura), a fiada de pedra que
 * dá a volta, a escama em cone, o ferro (espinho, cinta e bico), o bloco que caiu, o tufo e a tábua partida.
 *
 * Tudo o que dá a volta é UMA peça com a conta na textura: um anel de cinquenta blocos, bloco a bloco, passava de 150 ms; numa
 * peça só sai por um terço. O preço é que a luz de cada bloco se calcula aqui, pelo rumo da beira mais perto, e não no chanfro
 * do motor; por isso toda função recebe a luz já no referencial do desenho (`luzNaCoisa`): girada a torre, o lado claro
 * continua em cima e à esquerda na tela.
 */
import { hash, limitar01, misturar, rgb, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { capsula, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { levada, type Lugar } from './apoioDosCaixotes'
import { semEstourar } from './apoioDosFardosSacosEVasos'
import { liso, luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { paraBaixo, porTom, TOM_DO_TAMPO } from './apoioDaRuinaDePedra'
import { disco } from './apoioDasReferencias'
import type { TonsDaPedra } from './pedraPartida'

export const VOLTA = Math.PI * 2

// ---------- a luz ----------

/** A força e a altura da luz do motor, e o ganho que leva a claridade ao tom (-1 = a sombra, 1 = a luz). */
const FORCA_DA_LUZ = 0.9
const ALTURA_DA_LUZ = 0.62
const GANHO = 2.9

/** O tom que um plano ganha ao cair `queda` px por px, dado o quanto o rumo da queda olha para a luz (`rumo · luz`). */
export function luzDaQueda(queda: number, ganho = GANHO): (olha: number) => number {
  const inverso = 1 / Math.sqrt(1 + queda * queda)
  return (olha) => FORCA_DA_LUZ * ganho * ((ALTURA_DA_LUZ + queda * olha) * inverso - ALTURA_DA_LUZ)
}

/** Três tons de um material que o mestre escolhe: `k` multiplica a cor dele no escuro, no meio e no claro. */
export function tonsDe({ rgb: cor }: MaterialDaPeca, [escuro, meio, claro]: readonly [number, number, number], teto = 226): TonsDaPedra {
  const vezes = (k: number): Rgb => {
    const preso = Math.min(k, teto / Math.max(...cor))
    return [cor[0] * preso, cor[1] * preso, cor[2] * preso]
  }
  return [vezes(escuro), vezes(meio), vezes(claro)]
}

// ---------- a sombra da coisa alta ----------

/** Para onde a sombra de uma coisa de `alto` px cai, no referencial do desenho. */
export function rumoDaSombra(giro: number, alto: number): Ponto {
  const [lx, ly] = luzNaCoisa(giro, 0)
  const k = (-alto * Math.hypot(SOMBRA_X, SOMBRA_Y)) / Math.hypot(lx, ly)
  return [lx * k, ly * k]
}

/** O disco arrastado do pé ao alto. */
export function discoArrastado(giro: number, x: number, y: number, r: number, alto: number): Forma {
  const [dx, dy] = rumoDaSombra(giro, alto)
  return capsula(x, y, x + dx, y + dy, r)
}

/** A forma de quinas para fora, dita pelos pontos dela, arrastada do pé ao alto: o contorno que abraça as duas pontas. */
export function quinasArrastadas(giro: number, pontos: readonly Ponto[], alto: number): Forma {
  const [dx, dy] = rumoDaSombra(giro, alto)
  const todos = pontos.flatMap(([x, y]): Ponto[] => [[x, y], [x + dx, y + dy]]).sort((p, q) => p[0] - q[0] || p[1] - q[1])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const fio: Ponto[] = []
    for (const p of lista) {
      while (fio.length > 1) {
        const [a, b] = [fio[fio.length - 2], fio[fio.length - 1]]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
        fio.pop()
      }
      fio.push(p)
    }
    return fio.slice(0, -1)
  }
  return poligono([...metade(todos), ...metade([...todos].reverse())])
}

/** A forma aberta (o anel com o vão) arrastada em poucos passos: a borda macia esconde o degrau entre eles. */
export function formaArrastada(giro: number, forma: Forma, alto: number, passos: number): Forma {
  const [dx, dy] = rumoDaSombra(giro, alto)
  const [x0, y0, x1, y1] = forma.b
  return {
    b: [x0 + Math.min(0, dx), y0 + Math.min(0, dy), x1 + Math.max(0, dx), y1 + Math.max(0, dy)],
    d(x, y) {
      let d = Infinity
      for (let j = 0; j <= passos; j += 1) {
        const aqui = forma.d(x - (dx * j) / passos, y - (dy * j) / passos)
        if (aqui < d) d = aqui
      }
      return d
    },
  }
}

/**
 * A sombra de uma coisa alta: o contato no pé, a sombra comprida numa conta só e, sem força, a altura que a vista de 3/4 lê.
 * O motor arrasta a forma em vinte amostras por pixel de chão, e numa torre de cinco casas isso sozinho passava de 150 ms.
 */
export function porSombraAlta(cena: Cena, forma: Forma, arrastada: Forma, alto: number, suave: number, forca = 0.22, noPe = 0.3): void {
  cena.sombras.push(contato(forma, noPe), { forma: arrastada, z: 0, suave, forca }, { forma, z: alto, suave: 0, forca: 0 })
}

// ---------- a planta ----------

/** O que a planta diz de um ponto. */
export interface PontoDaPlanta {
  /** Quanto ele está longe da crista (px), e o rumo em que a água cai ali. */
  desce: number
  nx: number
  ny: number
  /** 0 = o arco; 1 a 4 = um lado reto. */
  lado: number
  /** Quanto andou na volta: radianos no arco, px no lado reto. Cresce no rumo (-ny, nx). */
  ao: number
}

/** O rumo de um ponto (rad), com erro menor que 0,0003: na torre inteira o `Math.atan2` sozinho levava um décimo do tempo. */
export function rumoDe(y: number, x: number): number {
  const ax = x < 0 ? -x : x
  const ay = y < 0 ? -y : y
  const a = ax > ay ? ay / ax : ax / (ay + 1e-9)
  const q = a * a
  let r = ((-0.0464964749 * q + 0.15931422) * q - 0.327622764) * q * a + a
  if (ay >= ax) r = Math.PI / 2 - r
  if (x < 0) r = Math.PI - r
  return y < 0 ? -r : r
}

export const novoPonto = (): PontoDaPlanta => ({ desce: 0, nx: 0, ny: 0, lado: 0, ao: 0 })

export interface Planta {
  /** Quantos radianos o arco dá (0 = a planta só tem lados retos). */
  readonly arco: number
  ler(x: number, y: number, p: PontoDaPlanta): void
}

/** O círculo de meio (cx, cy); a volta começa no rumo `zero`. */
export function redonda(cx = 0, cy = 0, zero = 0): Planta {
  const [co, si] = [Math.cos(zero), Math.sin(zero)]
  return {
    arco: VOLTA,
    ler(x, y, p) {
      const dx = x - cx
      const dy = y - cy
      const r = Math.sqrt(dx * dx + dy * dy) || 1e-6
      const ao = rumoDe(dy * co - dx * si, dx * co + dy * si)
      p.desce = r
      p.nx = dx / r
      p.ny = dy / r
      p.lado = 0
      p.ao = ao < 0 ? ao + VOLTA : ao
    },
  }
}

/** Dois lados retos que saem da parede (em cima) e a frente em meia-volta, de meio (0, meio). */
export function ferradura(meio: number): Planta {
  return {
    arco: Math.PI,
    ler(x, y, p) {
      if (y < meio) {
        p.desce = Math.abs(x)
        p.nx = x < 0 ? -1 : 1
        p.ny = 0
        p.lado = x < 0 ? 2 : 1
        p.ao = x < 0 ? meio - y : y - meio
        return
      }
      const r = Math.sqrt(x * x + (y - meio) * (y - meio)) || 1e-6
      p.desce = r
      p.nx = x / r
      p.ny = (y - meio) / r
      p.lado = 0
      p.ao = rumoDe(y - meio, x)
    },
  }
}

/** O quadrado de meio na origem: a crista é a cruz das diagonais. */
export const QUADRADA: Planta = {
  arco: 0,
  ler(x, y, p) {
    const ax = Math.abs(x)
    const ay = Math.abs(y)
    if (ax > ay) {
      p.desce = ax
      p.nx = x < 0 ? -1 : 1
      p.ny = 0
      p.lado = x < 0 ? 2 : 1
      p.ao = x < 0 ? -y : y
    } else {
      p.desce = ay
      p.nx = 0
      p.ny = y < 0 ? -1 : 1
      p.lado = y < 0 ? 4 : 3
      p.ao = y < 0 ? x : -x
    }
  },
}

/** Mais longe que isto (px) nenhuma borda macia de sombra alcança. */
const LONGE_DO_ANEL = 12

/** Um pedaço de anel de meio (cx, cy), do rumo `a0` ao `a1`: serve de peça e de sombra, porque a distância é barata. */
export function arcoDePedra(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): Forma {
  const [s0, c0, s1, c1] = [Math.sin(a0), Math.cos(a0), Math.sin(a1), Math.cos(a1)]
  const largo = a1 - a0 > Math.PI
  const b: [number, number, number, number] = largo ? [cx - r1, cy - r1, cx + r1, cy + r1] : [Infinity, Infinity, -Infinity, -Infinity]
  if (!largo) {
    for (let i = 0; i <= 12; i += 1) {
      const a = a0 + ((a1 - a0) * i) / 12
      for (const r of [r0, r1 * 1.01]) {
        const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
        b[0] = Math.min(b[0], x)
        b[1] = Math.min(b[1], y)
        b[2] = Math.max(b[2], x)
        b[3] = Math.max(b[3], y)
      }
    }
  }
  const [perto, fora] = [Math.max(0, r0 - LONGE_DO_ANEL) ** 2, (r1 + LONGE_DO_ANEL) ** 2]
  return {
    b,
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      const quadrado = dx * dx + dy * dy
      // Metade da caixa de um anel é o miolo e os cantos: ali basta dizer que está longe.
      if (quadrado < perto || quadrado > fora) return LONGE_DO_ANEL
      const r = Math.sqrt(quadrado)
      const e0 = dx * s0 - dy * c0
      const e1 = dy * c1 - dx * s1
      const corte = largo ? (e0 < e1 ? e0 : e1) : e0 > e1 ? e0 : e1
      const anel = r - r1 > r0 - r ? r - r1 : r0 - r
      return anel > corte ? anel : corte
    },
  }
}

// ---------- a pedra ----------

/** Uma fila cortada em pedaços desiguais. Guarda o último achado: o pixel vizinho cai quase sempre no mesmo. */
interface Fila {
  i: number
  de: number
  ate: number
  achar(ao: number): void
}

/** `n` > 0 = a fila fecha a volta com `n` pedaços: o último e o primeiro dividem a mesma beira. */
function novaFila(largura: number, desigual: number, sem: number, n: number): Fila {
  const beira = (i: number): number => (i + (hash(n > 0 ? ((i % n) + n) % n : i, sem, 4711) - 0.5) * desigual) * largura
  const f: Fila = {
    i: 0,
    de: 0,
    ate: 0,
    achar(ao) {
      if (ao >= f.de && ao < f.ate) return
      let i = Math.floor(ao / largura)
      let de = beira(i)
      let ate = beira(i + 1)
      if (ao < de) {
        i -= 1
        ate = de
        de = beira(i)
      } else if (ao >= ate) {
        i += 1
        de = ate
        ate = beira(i + 1)
      }
      f.i = i
      f.de = de
      f.ate = ate
    },
  }
  return f
}

/** O que muda de uma pedra para a outra. */
export interface Pedra {
  /** Quanto ela é mais clara que a média. */
  readonly tom: number
  /** Quantas fiadas ela está abaixo da mais alta: a de baixo é mais escura e leva a sombra da de cima. */
  readonly nivel?: number
  readonly falta?: boolean
}

export interface Fiada {
  /** De onde a onde, a partir da crista (px). */
  readonly de: number
  readonly ate: number
  readonly largura: number
  readonly sem: number
  /** O pedaço da volta em que ela existe (rad); ausente = a volta inteira. */
  readonly trecho?: readonly [number, number]
  /** `meio` = onde está o meio da pedra (rad no arco, px no lado reto) e `i` = o número dela. */
  readonly pedra?: (meio: number, i: number, lado: number) => Pedra
}

export interface Pedras {
  readonly planta: Planta
  readonly luz: Ponto
  readonly tons: TonsDaPedra
  readonly fiadas: readonly Fiada[]
  readonly tom?: number
  readonly junta?: number
  readonly chanfro?: number
  /** O canto gasto (px). */
  readonly canto?: number
  /** Quanto a beira treme (px). */
  readonly treme?: number
  /** O que aparece na junta larga, onde a pedra falta e para lá das fiadas (a terra, o capim); ausente = a junta escura e o vazio. */
  readonly fundo?: (x: number, y: number, s: Float32Array, escala: number) => void
  /** Sem `fundo`: a junta também é vazia, e mostra o que está embaixo. */
  readonly vazada?: true
  /** Pinta por cima da pedra pronta (o musgo, a neve). `d` = px até a beira dela. */
  readonly depois?: (x: number, y: number, d: number, s: Float32Array, escala: number) => void
}

/** Px de sombra que cada fiada de diferença faz na de baixo, e a que a pedra rente ao chão faz nele. */
const SOMBRA_DO_DEGRAU = 6
const SOMBRA_DA_BAIXA = 3.4
/** Quanto a beira do tampo cai, junto à junta e junto à quina: redonda, mas com quina que pega o fio de luz. */
const QUEDA_NA_JUNTA = 1.3
const QUEDA_NA_QUINA = 0.5

const COMUM: Pedra = { tom: 0 }

/** Pinta um bloco: o tampo de tom `doTampo`, o chanfro que olha `olha` para a luz e o fio claro na quina. */
export function pintarBloco(s: Float32Array, tons: TonsDaPedra, doTampo: number, d: number, olha: number, escala: number, junta: number, chanfro: number): void {
  const daQuina = d - junta - chanfro
  const noTampo = limitar01(daQuina * escala + 0.5)
  let t = doTampo
  if (noTampo < 1) {
    const q = limitar01((d - junta) / chanfro)
    const queda = QUEDA_NA_JUNTA + (QUEDA_NA_QUINA - QUEDA_NA_JUNTA) * q
    const doChanfro = doTampo * 0.5 + 0.5 * TOM_DO_TAMPO + FORCA_DA_LUZ * GANHO * ((ALTURA_DA_LUZ + queda * olha) / Math.sqrt(1 + queda * queda) - ALTURA_DA_LUZ)
    t = doChanfro + (doTampo - doChanfro) * noTampo
  }
  porTom(s, tons, t, 1)
  if (daQuina > 0 && daQuina < 0.9 && olha > 0) s[3] += 0.13 * olha * (1 - daQuina / 0.9)
}

/** Px até a beira do bloco (com o canto redondo), dadas as distâncias aos quatro lados, e o rumo da beira em `BEIRA`. */
const BEIRA = new Float64Array(2)
function ateABeira(a0: number, a1: number, b0: number, b1: number, canto: number): number {
  const qa = a0 < a1 ? a0 : a1
  const qb = b0 < b1 ? b0 : b1
  let d: number
  let na = 0
  let nb = 0
  if (qa < canto && qb < canto) {
    const ca = canto - qa
    const cb = canto - qb
    const h = Math.sqrt(ca * ca + cb * cb) || 1e-6
    d = canto - h
    na = ca / h
    nb = cb / h
  } else if (qa < qb) {
    d = qa
    na = 1
  } else {
    d = qb
    nb = 1
  }
  BEIRA[0] = a0 < a1 ? -na : na
  BEIRA[1] = b0 < b1 ? -nb : nb
  return d
}

interface FiadaPronta extends Fiada {
  /** O raio do meio dela: é nele que a largura da pedra vale. */
  readonly raio: number
  readonly filas: Fila[]
  readonly n: number
  readonly pedras: Map<number, Pedra>
  /** A última pedra achada: o pixel vizinho cai quase sempre nela. */
  chave: number
  dela: Pedra
}

/** As fiadas de pedra de uma planta: o anel da torre, o parapeito, o piso em roda. */
export function texturaDePedras(o: Pedras): Textura {
  const p = novoPonto()
  const longe = novoPonto()
  const [lx, ly] = o.luz
  const l = Math.hypot(lx, ly)
  const [ux, uy] = [lx / l, ly / l]
  const { planta, junta = 0.7, chanfro = 2.6, canto = 4.5, treme = 0.9, tom = 0 } = o
  const escuro = misturar(o.tons[0], [40, 38, 36], 0.42)
  const fiadas = o.fiadas.map((f): FiadaPronta => {
    const raio = (f.de + f.ate) / 2
    const n = planta.arco > 0 ? Math.max(3, Math.round((planta.arco * raio) / f.largura)) : 0
    const doArco = n > 0 ? (planta.arco * raio) / n : f.largura
    return { ...f, raio, n, filas: [0, 1, 2, 3, 4].map((lado) => novaFila(lado === 0 ? doArco : f.largura, 0.5, f.sem + lado * 37, lado === 0 && planta.arco === VOLTA ? n : 0)), pedras: new Map(), chave: NaN, dela: COMUM }
  })
  const ultima = fiadas[fiadas.length - 1]
  const fiadaEm = (r: number): FiadaPronta => {
    for (let i = 0; i < fiadas.length; i += 1) if (r < fiadas[i].ate) return fiadas[i]
    return ultima
  }
  /** A pedra do ponto lido, ou `null` onde não há; a fila da fiada fica no pedaço achado. */
  const pedraEm = (f: FiadaPronta, q: PontoDaPlanta): Pedra | null => {
    if (f.trecho !== undefined && q.lado === 0 && (q.ao < f.trecho[0] || q.ao > f.trecho[1])) return null
    const fila = f.filas[q.lado]
    fila.achar(q.lado === 0 ? q.ao * f.raio : q.ao)
    const i = q.lado === 0 && planta.arco === VOLTA ? ((fila.i % f.n) + f.n) % f.n : fila.i
    const chave = i + q.lado * 10000
    if (chave !== f.chave) {
      let pedra = f.pedras.get(chave)
      if (pedra === undefined) {
        const meio = (fila.de + fila.ate) / 2
        pedra = f.pedra?.(q.lado === 0 ? meio / f.raio : meio, i, q.lado) ?? COMUM
        // A pedra que o fim do trecho corta quase toda vira um risco fino solto: essa não fica.
        if (f.trecho !== undefined && Math.min(fila.ate, f.trecho[1] * f.raio) - Math.max(fila.de, f.trecho[0] * f.raio) < f.largura * 0.4) pedra = { ...pedra, falta: true }
        f.pedras.set(chave, pedra)
      }
      f.chave = chave
      f.dela = pedra
    }
    return f.dela.falta === true ? null : f.dela
  }
  const [primeira, beira] = [fiadas[0].de, ultima.ate]
  let achada = COMUM
  let larga = 0
  let daFalha = 0
  /** Px do ponto lido até a beira da pedra dele (menos que zero = na junta); sem pedra, menos infinito. */
  const medir = (q: PontoDaPlanta, torto: number): number => {
    const r = q.desce + torto
    const f = fiadaEm(r)
    const pedra = pedraEm(f, q)
    if (pedra === null) return -Infinity
    achada = pedra
    const fila = f.filas[q.lado]
    const noArco = q.lado === 0
    const ao = noArco ? q.ao * f.raio : q.ao
    const k = noArco ? q.desce / f.raio : 1
    let a0 = (ao - fila.de) * k + torto
    let a1 = (fila.ate - ao) * k - torto
    daFalha = Math.min(r - primeira, beira - r)
    if (f.trecho !== undefined && noArco) {
      const d0 = (q.ao - f.trecho[0]) * q.desce
      const d1 = (f.trecho[1] - q.ao) * q.desce
      a0 = Math.min(a0, d0)
      a1 = Math.min(a1, d1)
      daFalha = Math.min(daFalha, d0, d1)
    }
    larga = a1 - a0
    return ateABeira(a0, a1, r - f.de, f.ate - r, canto)
  }
  /** Onde não há pedra: a terra, a sombra que a pedra baixa do lado da luz faz no chão, ou nada. */
  const semPedra = (x: number, y: number, torto: number, s: Float32Array, escala: number): void => {
    if (o.fundo !== undefined) o.fundo(x, y, s, escala)
    else if (o.vazada === true) {
      planta.ler(x + ux * SOMBRA_DA_BAIXA, y + uy * SOMBRA_DA_BAIXA, longe)
      s[0] = escuro[0]
      s[1] = escuro[1]
      s[2] = escuro[2]
      s[5] = 0.46 * limitar01(medir(longe, torto) / 2 + 0.3)
    } else s[5] = 0
  }
  return (_u, _v, x, y, _p, s, escala) => {
    // O mesmo ruído treme a beira e mancha o tampo: cada conta dessas, na torre inteira, são milhões por desenho.
    const tremor = ruido(x * 0.1 + 5, y * 0.1 + 9)
    const torto = treme * tremor
    planta.ler(x, y, p)
    const d = medir(p, torto)
    if (d === -Infinity || (d <= 0 && (o.fundo !== undefined || o.vazada === true))) {
      semPedra(x, y, torto, s, escala)
      return
    }
    // Só o canto redondo que dá para fora é vazio; onde quatro pedras se encontram, o fundo é a junta escura.
    if (d <= 0 && daFalha < canto * 0.7) {
      s[5] = limitar01(0.5 + d * escala)
      if (s[5] <= 0) return
    }
    const pedra = achada
    const olha = (BEIRA[1] * p.nx - BEIRA[0] * p.ny) * lx + (BEIRA[1] * p.ny + BEIRA[0] * p.nx) * ly
    const nivel = pedra.nivel ?? 0
    let doTampo = TOM_DO_TAMPO + tom + pedra.tom - 0.17 * nivel + 0.55 * tremor + larga * 0.004 * (p.ny * lx - p.nx * ly)
    for (let j = 1; j <= nivel; j += 1) {
      planta.ler(x + ux * SOMBRA_DO_DEGRAU * j, y + uy * SOMBRA_DO_DEGRAU * j, longe)
      if (longe.desce < primeira || longe.desce > beira) continue
      const dela = pedraEm(fiadaEm(longe.desce), longe)
      if (dela === null || nivel - (dela.nivel ?? 0) < j) continue
      doTampo -= 0.62
      break
    }
    pintarBloco(s, o.tons, doTampo, d, olha, escala, junta, chanfro)
    s[3] += 0.1 * ruido(x * 0.9, y * 0.9 + 4)
    const naJunta = limitar01((junta - d) * escala + 0.5)
    if (naJunta > 0) {
      if (o.vazada === true) s[5] *= 1 - naJunta
      else if (o.fundo === undefined) tingir(s, escuro, naJunta * 0.88)
      else {
        const r0 = s[0]
        const g0 = s[1]
        const b0 = s[2]
        const l0 = s[3]
        const a0 = s[5]
        o.fundo(x, y, s, escala)
        s[0] = r0 + (s[0] - r0) * naJunta
        s[1] = g0 + (s[1] - g0) * naJunta
        s[2] = b0 + (s[2] - b0) * naJunta
        s[3] = l0 + (s[3] - l0) * naJunta
        s[5] = a0 + (s[5] - a0) * naJunta
      }
    }
    o.depois?.(x, y, d, s, escala)
    semEstourar(s)
  }
}

/** O piso de lajes em fiadas retas, desencontradas: o terraço de cada andar. */
export function texturaDeLajes(luz: Ponto, tons: TonsDaPedra, [largura, altura]: Ponto, sem: number, tom = -0.1, depois?: Pedras['depois']): Textura {
  const filas = new Map<number, Fila>()
  const escuro = misturar(tons[0], [40, 38, 36], 0.42)
  let daVez = NaN
  let fila = novaFila(largura, 0.55, sem, 0)
  return (_u, _v, x, y, _p, s, escala) => {
    const tremor = ruido(x * 0.1 + 5, y * 0.1 + 9)
    const torto = 0.9 * tremor
    const j = Math.floor((y + torto) / altura)
    if (j !== daVez) {
      daVez = j
      fila = filas.get(j) ?? novaFila(largura, 0.55, sem + j * 13, 0)
      filas.set(j, fila)
    }
    const ao = x + 1000 + torto + (j & 1) * largura * 0.5
    fila.achar(ao)
    const d = ateABeira(ao - fila.de, fila.ate - ao, y + torto - j * altura, (j + 1) * altura - y - torto, 2)
    const olha = BEIRA[0] * luz[0] + BEIRA[1] * luz[1]
    const doTampo = TOM_DO_TAMPO + tom + (hash(fila.i, j, sem) - 0.5) * 0.44 + 0.55 * tremor
    pintarBloco(s, tons, doTampo, d, olha, escala, 0.5, 1.5)
    s[3] += 0.1 * ruido(x * 0.9, y * 0.9 + 4)
    const naJunta = limitar01((0.5 - d) * escala + 0.5)
    if (naJunta > 0) tingir(s, escuro, naJunta * 0.8)
    depois?.(x, y, d, s, escala)
    semEstourar(s)
  }
}

// ---------- o que caiu ----------

export interface BlocoCaido extends Lugar {
  /** As meias medidas (px), a altura e o número dele no sorteio. */
  readonly a: number
  readonly b: number
  readonly alto: number
  readonly sem: number
  readonly tom?: number
}

/** Quanto da altura do bloco aparece como face escura, do lado de baixo da tela. */
const FACE_DO_CAIDO = 0.4

/** Um bloco caído: a sombra, a face escura do lado de baixo e o tampo de chanfro redondo. */
export function porBlocoCaido(c: ContextoDoMovel, cena: Cena, tons: TonsDaPedra, q: BlocoCaido, depois?: Pedras['depois']): void {
  const h = (k: number): number => hash(q.sem, k, 4731) - 0.5
  const [a, b] = [q.a, q.b]
  const [torto, afina] = [h(1) * 0.3, h(2) * 0.3]
  const canto = Math.min(a, b) * (0.46 + 0.3 * h(3))
  // Um retângulo de canto redondo, um nada torto e mais fino de um lado: bloco arrancado não tem esquadro.
  const ler = (px: number, py: number): number => {
    const larga = b * (1 + (afina * px) / a)
    const ao = px + torto * py
    return ateABeira(ao + a, a - ao, py + larga, larga - py, canto)
  }
  const [fx, fy] = [a * 1.06 + Math.abs(torto) * b, b * 1.18]
  const [bx, by] = paraBaixo(c.giro)
  const [peX, peY] = [q.x + bx * q.alto * FACE_DO_CAIDO, q.y + by * q.alto * FACE_DO_CAIDO]
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  // São vinte por torre, e cada conta é paga vinte vezes: a sombra, macia, é a de um risco grosso; o contorno do tampo é a
  // própria pintura que recorta, e a peça dele é só a caixa.
  const meio = Math.max(0.1, a - b * 0.5)
  cena.sombras.push({ forma: capsula(peX - co * meio, peY - si * meio, peX + co * meio, peY + si * meio, b), z: q.alto })
  const face = liso([tons[0][0] * 0.8, tons[0][1] * 0.8, tons[0][2] * 0.8])
  const semente = q.sem % 997
  const luz = luzNaCoisa(c.giro, q.ang)
  const claro = TOM_DO_TAMPO + (q.tom ?? 0) + h(4) * 0.4
  const daCaixa = (x: number, y: number): number => Math.max(Math.abs(x) - fx, Math.abs(y) - fy)
  cena.partes.push(
    c.peca(levada({ b: [-fx, -fy, fx, fy], d: (x, y) => -ler(x, y) }, { x: peX, y: peY, ang: q.ang }), face, { bisel: 0, contorno: 0.14, semente, projeta: { dist: q.alto * 0.36, forca: 0.36, suave: 1.3 } }),
    c.peca(levada({ b: [-fx, -fy, fx, fy], d: daCaixa }, q), face, {
      bisel: 0,
      contorno: 0,
      semente,
      textura: (_u, _v, x, y, _p, s, escala) => {
        const px = (x - q.x) * co + (y - q.y) * si
        const py = (y - q.y) * co - (x - q.x) * si
        const d = ler(px, py)
        s[5] = limitar01(d * escala + 0.5)
        if (s[5] <= 0) return
        const olha = BEIRA[0] * luz[0] + BEIRA[1] * luz[1]
        const doTampo = claro + 0.44 * ruido(px * 0.1 + q.sem, py * 0.1) + 0.24 * ruido(px * 0.3, py * 0.3 + q.sem)
        pintarBloco(s, tons, doTampo, d, olha, escala, 0, Math.min(2.4, canto * 0.7))
        s[3] += 0.1 * ruido(px * 0.9, py * 0.9 + 4)
        depois?.(x, y, d, s, escala)
        semEstourar(s)
      },
    }),
  )
}

const CAPIM: readonly Rgb[] = ['#55623b', '#6f7d4b', '#8b985c'].map(rgb)

/** Um tufo de capim visto de cima: lâminas curtas que abrem de um pé só. */
export function porTufo(c: ContextoDoMovel, cena: Cena, x: number, y: number, raio: number, sem: number): void {
  cena.partes.push(c.peca(disco(x + 0.8, y + 0.6, raio * 0.62), liso(rgb('#48503a')), { bisel: 0, contorno: 0, suave: raio * 0.7, alfa: 0.5, semente: sem }))
  const laminas = 4 + Math.round(raio * 0.45)
  for (let i = 0; i < laminas; i += 1) {
    const h = (k: number): number => hash(i + sem * 31, k, 4741)
    const rumo = ((i + h(1) * 0.9) / laminas) * VOLTA
    const longe = raio * (0.6 + 0.5 * h(2))
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    const meia = 0.85 + 0.35 * h(3)
    const vira = (h(4) - 0.5) * longe * 0.5
    const lamina = poligono([
      [x - si * meia, y + co * meia],
      [x + co * longe * 0.55 - si * (vira * 0.35 + meia * 0.8), y + si * longe * 0.55 + co * (vira * 0.35 + meia * 0.8)],
      [x + co * longe - si * vira, y + si * longe + co * vira],
      [x + co * longe * 0.55 - si * (vira * 0.35 - meia * 0.6), y + si * longe * 0.55 + co * (vira * 0.35 - meia * 0.6)],
      [x + si * meia, y - co * meia],
    ])
    cena.partes.push(c.peca(lamina, { classe: 'folha', rgb: CAPIM[Math.floor(h(5) * 2.99)] }, { bisel: 0, contorno: 0.2, semente: sem + i }))
  }
}

export interface TabuaVelha extends Lugar {
  /** De ponta a ponta e a largura (px). */
  readonly comprida: number
  readonly larga: number
  readonly sem: number
  /** As pontas que partiram, em farpas claras: a de trás e a da frente. */
  readonly partidas: readonly [boolean, boolean]
  /** A altura para a sombra no chão (px); 0 = no ar, sem sombra pintada. Ausente = deitada no chão. */
  readonly alto?: number
  /** A sombra que ela faz nas peças de baixo; ausente = a de quem está deitada. */
  readonly projeta?: Projecao
  /** A cor da quebra, e quanto ela brilha sozinha (a brasa); ausente = a madeira de dentro. */
  readonly quebra?: { readonly cor: Rgb; readonly brilho: number }
}

const CERNE = rgb('#c8ae7e')

/** O que o desenho de uma peça solta usa do móvel; o carimbo, que já gira a geometria, entra com giro 0. */
export type Bancada = Pick<ContextoDoMovel, 'giro' | 'peca'>

/** Quantos px da caixa cada fatia de um pau atravessado ocupa. */
const FATIA = 26

/**
 * Um pau comprido e atravessado, cortado em fatias que não se cruzam. O motor varre a caixa inteira de cada peça, e a de um
 * caibro a 45 graus é quase toda vazia: num telhado girado, era metade do tempo. A emenda não aparece, porque cada ponto é de
 * uma fatia só.
 */
function emFatias(forma: Forma, { x, y, ang }: Lugar, meia: number): Forma[] {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const deitado = Math.abs(co) >= Math.abs(si)
  const [x0, y0, x1, y1] = forma.b
  const n = Math.min(9, Math.round((deitado ? y1 - y0 : x1 - x0) / FATIA))
  if (n < 2) return [forma]
  const [de, ate] = deitado ? [x0, x1] : [y0, y1]
  const [cai, folga] = deitado ? [si / co, meia / Math.abs(co)] : [co / si, meia / Math.abs(si)]
  return Array.from({ length: n }, (_, i): Forma => {
    const [p0, p1] = [de + ((ate - de) * i) / n, de + ((ate - de) * (i + 1)) / n]
    const [q0, q1] = deitado ? [y + (p0 - x) * cai, y + (p1 - x) * cai] : [x + (p0 - y) * cai, x + (p1 - y) * cai]
    const [menor, maior] = [Math.min(q0, q1) - folga, Math.max(q0, q1) + folga]
    const [antes, depois] = [i === 0 ? -Infinity : p0, i === n - 1 ? Infinity : p1]
    return {
      b: deitado ? [p0, menor, p1, maior] : [menor, p0, maior, p1],
      d(px, py) {
        const t = deitado ? px : py
        return t < antes || t >= depois ? 99 : forma.d(px, py)
      },
    }
  })
}

/** Uma tábua velha deitada, com o veio ao comprido e a ponta partida em farpas. */
export function porTabuaVelha(c: Bancada, cena: Cena, tons: TonsDaPedra, q: TabuaVelha): void {
  const [L, m] = [q.comprida / 2, q.larga / 2]
  const h = (k: number): number => hash(q.sem, k, 4751)
  const ponta = (lado: 1 | -1, partida: boolean): Ponto[] => {
    if (!partida) return [[lado * L, -m * lado], [lado * (L - 0.8), m * lado]]
    const bicos = 5
    return Array.from({ length: bicos }, (_, i): Ponto => [lado * (L - (i % 2 === 0 ? 0 : 5 + 5 * h(i + 20 + lado)) - 6 * h(i + 30 + lado)), lado * m * (-1 + (2 * i) / (bicos - 1))])
  }
  const contorno = poligono([...ponta(1, q.partidas[1]), ...ponta(-1, q.partidas[0])])
  // Um pau comprido e atravessado tem uma caixa enorme quase toda vazia: longe dele basta a distância ao retângulo.
  const forma: Forma = {
    b: contorno.b,
    d(x, y) {
      const fx = Math.abs(x) - L
      const fy = Math.abs(y) - m
      const fora = fx > fy ? fx : fy
      return fora > 4 ? fora : contorno.d(x, y)
    },
  }
  const luz = luzNaCoisa(c.giro, q.ang)
  const fatias = emFatias(levada(forma, q), q, m + 1.5)
  const { alto = 5, quebra = { cor: CERNE, brilho: 0 } } = q
  if (alto > 0) for (const f of fatias) cena.sombras.push(contato(f), { forma: f, z: alto })
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const px = (x - q.x) * co + (y - q.y) * si
    const py = (y - q.y) * co - (x - q.x) * si
    const beira = m - Math.abs(py)
    let t = 0.2 + 0.9 * ruido(px * 0.05 + q.sem, py * 0.62) + 0.6 * ruido(px * 0.11, py * 1.6 + q.sem) + 0.3 * ruido(px * 0.06, 3)
    if (beira < 1.5) t += (py < 0 ? -luz[1] : luz[1]) * 1.1 * (1 - beira / 1.5)
    porTom(s, tons, t, 1)
    const lado = px < 0 ? -1 : 1
    const falta = L - lado * px
    if (falta < 15 && q.partidas[lado < 0 ? 0 : 1]) {
      const k = limitar01((11 + 7 * ruido(py * 0.9 + lado, q.sem) - falta) * escala * 0.5) * 0.8
      tingir(s, quebra.cor, k)
      s[4] = k * quebra.brilho
    }
    semEstourar(s)
  }
  const projeta = q.projeta ?? { dist: 2.4, forca: 0.36, suave: 1.1 }
  for (const f of fatias) cena.partes.push(c.peca(f, liso(tons[1]), { bisel: 0, contorno: 0.16, semente: q.sem % 997, projeta, textura }))
}

// ---------- o telhado de escamas ----------

export interface Escamas {
  readonly planta: Planta
  readonly luz: Ponto
  readonly tons: TonsDaPedra
  /** Da crista à beira (px), a distância de uma fileira à outra e a largura da escama. */
  readonly r: number
  readonly passo: number
  readonly largura: number
  readonly sem: number
  /** A parte das escamas que já caiu. */
  readonly faltam?: number
}

/** Quanto a ponta da escama é redonda, em fração do passo. */
const BOJO = 0.55

/**
 * As escamas em fileiras que descem da crista, cada fileira meia escama fora da de cima: ponta redonda e clara, a sombra
 * dela na de baixo e uma água inteira clara contra a oposta escura. A beira do telhado é a ponta da última fileira.
 */
export function texturaDeEscamas(o: Escamas): Textura {
  const p = novoPonto()
  const [lx, ly] = o.luz
  const { planta, tons, sem, largura, faltam = 0 } = o
  const fileiras = Math.max(1, Math.round(o.r / o.passo))
  const passo = o.r / fileiras
  // A água de trás fica escura, mas com as escamas à vista: com o ganho das pedras ela saía um borrão só.
  const cai = luzDaQueda(0.7, 1.7)
  // Quantas escamas cabem em cada fileira do arco: um número inteiro, para a volta fechar.
  const noArco = Array.from({ length: fileiras }, (_, k) => Math.max(5, Math.round((planta.arco * (k + 0.8) * passo) / largura)))
  let numero = 0
  let q = 0
  let ponta = 0
  let meia = 0
  const achar = (k: number): void => {
    const arco = p.lado === 0
    const porUnidade = arco ? noArco[k] / planta.arco : 1 / largura
    const w = p.ao * porUnidade + (k % 2) * 0.5 + 50
    const i = Math.floor(w)
    q = (w - i) * 2 - 1
    numero = (arco && planta.arco === VOLTA ? i % noArco[k] : i) + k * 211 + p.lado * 5003
    meia = 0.5 * (arco ? p.desce / porUnidade : largura)
    ponta = (k + 1) * passo - passo * (BOJO * q * q + 0.16 * hash(numero, sem, 4721))
  }
  const tomDaqui = (daSombra: number): number => {
    const olha = p.nx * lx + p.ny * ly
    let t = 0.2 + cai(olha) + (hash(numero, sem, 4722) - 0.5) * 0.5 + q * 0.42 * (p.nx * ly - p.ny * lx)
    if (hash(numero, sem, 4723) < faltam) return -0.95 + 0.3 * q
    const ate = ponta - p.desce
    if (ate < 2.2) t += (1 - ate / 2.2) * (0.42 + 0.35 * Math.max(0, olha))
    const larga = 3.6 - 2.2 * olha
    if (daSombra < larga) t -= (0.86 + 0.4 * olha) * (1 - daSombra / larga)
    const naFresta = (1 - Math.abs(q)) * meia
    if (naFresta < 1.1) t -= 0.55 * (1 - naFresta / 1.1)
    return t
  }
  return (_u, _v, x, y, _p, s, escala) => {
    planta.ler(x, y, p)
    const k = Math.min(fileiras - 1, Math.floor(p.desce / passo))
    achar(k)
    const desta = ponta
    const cobre = limitar01(0.5 - (p.desce - desta) * escala)
    let t = 0
    if (cobre > 0) {
      let daSombra = Infinity
      if (k > 0 && p.desce < k * passo + 6) {
        achar(k - 1)
        daSombra = p.desce - ponta
        achar(k)
      }
      t = tomDaqui(daSombra) * cobre
    }
    if (k === fileiras - 1) s[5] = cobre
    else if (cobre < 1) {
      achar(k + 1)
      t += tomDaqui(Math.max(0, p.desce - desta)) * (1 - cobre)
    }
    porTom(s, tons, cobre > 0 && k === fileiras - 1 ? t / cobre : t, 1)
    s[3] += 0.12 * ruido(x * 0.5, y * 0.5) + 0.14 * ruido(x * 0.06 + sem, y * 0.06)
    semEstourar(s)
  }
}

// ---------- o ferro ----------

export interface Espinho extends Lugar {
  readonly comprido: number
  /** A meia largura da base (px). */
  readonly meia: number
  readonly sem: number
}

const DO_FERRO = luzDaQueda(1.1, 1.6)

/** Um espinho de ferro: a sapata grossa e a lâmina de duas faces, uma clara e uma escura, com o fio no meio. */
export function porEspinho(c: ContextoDoMovel, cena: Cena, tons: TonsDaPedra, q: Espinho, projeta?: Projecao): Forma {
  const { comprido: L, meia: m } = q
  const forma = levada(poligono([[-2, -m], [3, -m], [4.2, -m * 0.72], [L * 0.5, -m * 0.4], [L, 0], [L * 0.5, m * 0.4], [4.2, m * 0.72], [3, m], [-2, m]]), q)
  const [lx, ly] = luzNaCoisa(c.giro, q.ang)
  const [co, si] = [Math.cos(q.ang), Math.sin(q.ang)]
  const [deCima, deBaixo] = [DO_FERRO(-ly + 0.12 * lx), DO_FERRO(ly + 0.12 * lx)]
  cena.partes.push(
    c.peca(forma, liso(tons[1]), {
      bisel: 0,
      contorno: 0.2,
      semente: q.sem % 997,
      projeta,
      textura: (_u, _v, x, y, _p, s, escala) => {
        const dx = x - q.x
        const dy = y - q.y
        const px = dx * co + dy * si
        const py = dy * co - dx * si
        const lado = limitar01(py * escala + 0.5)
        let t = deCima + (deBaixo - deCima) * lado + 0.25 * ruido(px * 0.3 + q.sem, py * 0.6)
        if (px < 3.6) t = t * 0.55 - 0.3
        if (px > 3 && px < 4.4) t -= 0.7 * (1 - Math.abs(px - 3.7) / 0.7)
        if (px > 4) t += limitar01((0.55 - Math.abs(py)) * escala + 0.5) * 0.85
        porTom(s, tons, t, 1)
        semEstourar(s)
      },
    }),
  )
  return forma
}

/** A pintura da cinta de ferro que dá a volta, de `r0` a `r1`, com um rebite a cada `passoDoRebite` px. */
export function texturaDaCinta(giro: number, tons: TonsDaPedra, planta: Planta, [r0, r1]: Ponto, passoDoRebite: number): Textura {
  const [lx, ly] = luzNaCoisa(giro, 0)
  const p = novoPonto()
  const [raio, meia] = [(r0 + r1) / 2, (r1 - r0) / 2]
  const porVolta = planta.arco > 0 ? planta.arco / Math.round((planta.arco * raio) / passoDoRebite) : 0
  const cabeca = Math.min(2, meia * 0.62)
  return (_u, _v, x, y, _p, s, escala) => {
    planta.ler(x, y, p)
    const q = (p.desce - raio) / meia
    const olha = p.nx * lx + p.ny * ly
    let t = 0.06 + DO_FERRO(q * olha * 0.9) + 0.3 * ruido(x * 0.2, y * 0.2) + 0.2 * ruido(x * 0.7, y * 0.7)
    const naBeira = meia * (1 - Math.abs(q))
    if (naBeira < 0.8) t -= 0.55 * (1 - naBeira / 0.8)
    const ao = p.lado === 0 ? p.ao / porVolta : p.ao / passoDoRebite
    const naVolta = (ao - Math.floor(ao) - 0.5) * (p.lado === 0 ? porVolta * raio : passoDoRebite)
    const doRebite = Math.sqrt(naVolta * naVolta + (p.desce - raio) * (p.desce - raio))
    if (doRebite < cabeca + 1.1) {
      const cobre = limitar01((cabeca - doRebite) * escala + 0.5)
      const ex = -naVolta * p.ny + (p.desce - raio) * p.nx
      const ey = naVolta * p.nx + (p.desce - raio) * p.ny
      const daCabeca = 0.35 + (1.5 * (ex * lx + ey * ly)) / cabeca
      t = t - 0.5 + (daCabeca - t + 0.5) * cobre
    }
    porTom(s, tons, t, 1)
    semEstourar(s)
  }
}

/** O bico de metal no alto do telhado: o prato, o cone e a ponta que brilha. */
export function porBico(c: ContextoDoMovel, cena: Cena, tons: TonsDaPedra, x: number, y: number, raio: number): void {
  const [lx, ly] = luzNaCoisa(c.giro, 0)
  const emVolta = (queda: number, tom: number): Textura => {
    const cai = luzDaQueda(queda, 2.7)
    return (_u, _v, px, py, _p, s) => {
      const [dx, dy] = [px - x, py - y]
      const r = Math.sqrt(dx * dx + dy * dy) || 1e-6
      porTom(s, tons, tom + cai((dx * lx + dy * ly) / r), 1)
      semEstourar(s)
    }
  }
  cena.partes.push(
    c.peca(disco(x, y, raio), liso(tons[1]), { bisel: 0, contorno: 0.24, semente: 41, textura: emVolta(0.45, -0.25), projeta: { dist: raio * 0.36, forca: 0.45, suave: 1.6 } }),
    c.peca(disco(x, y, raio * 0.68), liso(tons[1]), { bisel: 0, contorno: 0.2, semente: 42, textura: emVolta(1.5, 0.35), projeta: { dist: 1.4, forca: 0.4, suave: 0.9 } }),
    c.peca(disco(x + lx * raio * 0.1, y + ly * raio * 0.1, raio * 0.2), liso([tons[2][0] * 0.94, tons[2][1] * 0.94, tons[2][2] * 0.94]), { bisel: 0, contorno: 0, semente: 43 }),
  )
}

// ---------- a neve ----------

const ALTO_DA_NEVE: Rgb = [0xe2, 0xe8, 0xec]
const BEIRA_DA_NEVE: Rgb = [0xc6, 0xd2, 0xde]
const SOMBRA_DA_NEVE: Rgb = [0x96, 0xa6, 0xba]

/** Daqui para dentro do monte (px) é tudo neve: o que está embaixo nem precisa ser pintado. */
export const TUDO_NEVE = 3.4

/** Quanto de neve há no ponto, em px a partir da beira do monte (negativo = sem neve). */
export type CampoDaNeve = (x: number, y: number) => number

/** Manchas de neve soltas: `quanta` (px, igual em todo lugar ou ponto a ponto) empurra a beira delas; 0 cobre perto da metade. */
export function neveEmManchas(sem: number, quanta: number | CampoDaNeve, tamanho = 1): CampoDaNeve {
  const [f1, f2] = [0.05 / tamanho, 0.15 / tamanho]
  // Longe da beira do monte a mancha miúda não muda nada: nem se conta.
  const folga = 4.5 * tamanho + TUDO_NEVE
  return (x, y) => {
    const larga = (typeof quanta === 'number' ? quanta : quanta(x, y)) + tamanho * 26 * ruido(x * f1 + sem, y * f1 + 3)
    return larga > folga || larga < -folga ? larga : larga + tamanho * 9 * ruido(x * f2 + 7, y * f2 + sem)
  }
}

/** O vão da grade (px): bem menor que a menor mancha de neve. */
const VAO_DA_GRADE = 2

/** O campo lido numa grade, no quadrado de meia medida `meia`: ele é liso, e a neve pergunta por ele até três vezes por ponto da torre inteira. */
export function emGrade(campo: CampoDaNeve, meia: number): CampoDaNeve {
  const n = Math.ceil((2 * meia) / VAO_DA_GRADE) + 2
  const grade = new Float32Array(n * n)
  for (let k = 0; k < grade.length; k += 1) grade[k] = campo((k % n) * VAO_DA_GRADE - meia, Math.floor(k / n) * VAO_DA_GRADE - meia)
  return (x, y) => {
    const u = (x + meia) / VAO_DA_GRADE
    const v = (y + meia) / VAO_DA_GRADE
    const [i, j] = [Math.floor(u), Math.floor(v)]
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return campo(x, y)
    const k = j * n + i
    const deCima = grade[k] + (grade[k + 1] - grade[k]) * (u - i)
    const deBaixo = grade[k + n] + (grade[k + n + 1] - grade[k + n]) * (u - i)
    return deCima + (deBaixo - deCima) * (v - j)
  }
}

/** Pinta a neve: branca no alto, com a beira clara do lado da luz e azulada do lado da sombra. `m` = o campo naquele ponto. */
export function pintarNeve(s: Float32Array, m: number, campo: CampoDaNeve, x: number, y: number, [lx, ly]: Ponto, escala: number): void {
  const cobre = limitar01(m * escala * 0.6 + 0.5)
  if (cobre <= 0) {
    // A sombrinha que o monte faz rente a ele, do lado de lá da luz.
    if (m > -5 && campo(x + lx * 2.4, y + ly * 2.4) > 0) s[3] -= 0.16
    return
  }
  tingir(s, ALTO_DA_NEVE, cobre)
  // O miolo do monte é um nada mais claro que a beira: é a barriga dele.
  s[3] = s[3] * (1 - cobre) + cobre * (Math.min(m, 14) * 0.004 - 0.034)
  if (m < TUDO_NEVE) {
    const sombra = m - campo(x - lx * 2.6, y - ly * 2.6)
    if (sombra > 0) {
      const k = limitar01(sombra * 0.4) * (1 - m / TUDO_NEVE)
      tingir(s, BEIRA_DA_NEVE, k)
      if (m < 1.5) tingir(s, SOMBRA_DA_NEVE, k * (1 - m / 1.5) * 0.9)
    }
  }
}
