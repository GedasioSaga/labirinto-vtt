/**
 * APOIO DO PANO NO AR (22/12/2026, família "Feira e carga da vila" do item 16 do goal): o pano de barraca preso só pelas
 * pontas, visto de cima.
 *
 * O que diz "toldo" e não "tapete" são três coisas, e as três saem do mesmo pano pendurado:
 * - o CONTORNO: as pontas puxadas em bico e os lados entrando em curva, com o chão à vista entre o pano e o poste;
 * - a BARRIGA: o pano é pendurado de verdade numa malha de um px. Nos lados ele fica na altura da corda e, no meio, cede com
 *   o próprio peso; a luz sai da ladeira, a mesma conta do motor. Bacia é o contrário de monte: o lado da luz fica na sombra
 *   e o outro, claro, com uma mancha mole no fundo que atravessa as listras;
 * - a SOMBRA dele no chão, solta e longe, porque ele está uma casa acima.
 *
 * As listras correm entre dois lados do pano, então entortam junto com eles e escorregam um nada em cima de cada dobra:
 * listra reta em pano torto lia como papel de parede recortado.
 *
 * A malha é feita uma vez por imagem, na primeira leitura; depois só se lê dela.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { dentroDe, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from './motor'
import { porNoLugar, type Lugar } from './apoioDosCaixotes'
import { claridade, liso, luzNaCoisa, noTamanho, tingir, traco } from './apoioDosLivrosEPapeis'
import { corda, desfiado, fio, semEstourar } from './apoioDosFardosSacosEVasos'
import { formaGuardada } from './apoioDosTapetes'
import { aoLongo, crescida, curva, preso } from './apoioDaPolvoraCaixaEMochila'

// ---------- a pegada ----------

/** A medida de partida (px do protótipo): 2,2 x 1,6 casas. */
const PEGADA_DO_TOLDO: Ponto = [123.2, 89.6]
/** A altura do pano e do alto dos postes (px): uma casa. */
const ALTO_DO_TOLDO = 56
/** O escuro levantado: o pardo do vão embaixo do pano. */
const ESCURO_DO_TOLDO: Rgb = [0x4b, 0x41, 0x3a]

/** O vão em que o pano é armado: os meios lados (px, na medida de partida) e o ponto por fração deles. */
export interface Vao {
  readonly hw: number
  readonly hh: number
  readonly em: (fx: number, fy: number) => Ponto
}

/** Arma o pano na medida de partida e o leva ao tamanho da pegada: puxada só de um lado, ela afasta os postes e o pano cobre mais chão. */
export function noVao(c: ContextoDoMovel, cena: Cena, desenhar: (cena: Cena, vao: Vao) => void): void {
  const k = Math.min(c.w / PEGADA_DO_TOLDO[0], c.h / PEGADA_DO_TOLDO[1])
  const [hw, hh] = [c.hw / k, c.hh / k]
  noTamanho(c, cena, [hw * 2, hh * 2], (partida) => {
    partida.corDoPiso = ESCURO_DO_TOLDO
    desenhar(partida, { hw, hh, em: (fx, fy) => [fx * hw, fy * hh] })
  })
}

// ---------- os lados ----------

/** Um lado esticado entre duas pontas, na volta do relógio: o quanto ele entra e o quanto baixa no meio (px). */
export interface Lado {
  readonly de: Ponto
  readonly ate: Ponto
  readonly entra: number
  readonly baixa: number
}

/** Acima de 2 o lado é chato no meio e entra a pique junto das pontas: é o que faz o bico. */
const BICO = 2.5
const cede = (t: number): number => 1 - Math.abs(2 * t - 1) ** BICO

interface NoLado {
  /** Os px até o lado (positivo = para dentro do pano) e onde, de 0 a 1, ao longo dele. */
  longe: number
  t: number
}

/** Mede um ponto contra o lado; a resposta é sempre o mesmo objeto, reescrito a cada conta. */
function medirLado({ de: [ax, ay], ate: [bx, by], entra }: Lado): (x: number, y: number) => NoLado {
  const l = Math.hypot(bx - ax, by - ay) || 1
  const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
  const saida: NoLado = { longe: 0, t: 0 }
  return (x, y) => {
    saida.t = preso(((x - ax) * ux + (y - ay) * uy) / l, 0, 1)
    saida.longe = (y - ay) * ux - (x - ax) * uy - entra * cede(saida.t)
    return saida
  }
}

/** Pontos por lado da beira e o tremido dela (px). */
const PASSOS_DO_LADO = 10
const TREMIDO = 0.8

/** A beira do pano: de ponta a ponta, cada lado entrando em curva. */
export function beiraDosLados(lados: readonly Lado[], sem: number): Ponto[] {
  return lados.flatMap(({ de: [ax, ay], ate: [bx, by], entra }, i) => {
    const l = Math.hypot(bx - ax, by - ay) || 1
    const [nx, ny] = [-(by - ay) / l, (bx - ax) / l]
    return Array.from({ length: PASSOS_DO_LADO }, (_, j): Ponto => {
      const t = j / PASSOS_DO_LADO
      const fora = entra * cede(t) + (j === 0 ? 0 : (hash(i * 20 + j, sem, 1051) - 0.5) * TREMIDO)
      return [ax + (bx - ax) * t + nx * fora, ay + (by - ay) * t + ny * fora]
    })
  })
}

export const contornoDoPano = (pontos: readonly Ponto[]): Forma => formaGuardada(poligono(pontos))

// ---------- a malha ----------

/** Uma dobra que atravessa o pano: por onde ela passa, a fundura e a largura de cada lado (px). */
export interface Dobra {
  readonly pontos: readonly Ponto[]
  readonly funda: number
  readonly larga: number
}

/** As listras correm do lado `de` para o lado `ate` (ou para um ponto, no pano de três pontas); a cor troca em cada fração de `trocas`. */
export interface Listras {
  readonly de: Lado
  readonly ate: Lado | Ponto
  readonly trocas: readonly number[]
}

export interface PanoNoAr {
  readonly beira: Forma
  /** Os lados esticados: neles o pano fica na altura da corda. A beira que não está num lado pende solta. */
  readonly lados: readonly Lado[]
  /** De onde as pregas saem em leque. */
  readonly pontas: readonly Ponto[]
  readonly dobras: readonly Dobra[]
  readonly listras?: Listras
  /** O peso do pano: o quanto a barriga cede. */
  readonly peso: number
  readonly sem: number
}

/** Voltas da conta e o quanto cada ponto passa da média dos vizinhos (é o que a faz assentar depressa). */
const VOLTAS = 90
const PASSA_DA_MEDIA = 1.86
/** A que distância do lado (px) o pano ainda está na altura da corda. */
const NA_CORDA = 1.6
/** As pregas de uma ponta: até onde vão (px), quantas por radiano e o alto delas (px). */
const ALCANCE_DA_PREGA = 36
const PREGAS_POR_RADIANO = 3.4
const ALTO_DA_PREGA = 4.6
/** O peso da ladeira que olha para a luz, o da que dá as costas a ela e o da mancha mole no fundo da barriga. */
const PESO_DA_CLARA = 0.56
const PESO_DA_ESCURA = 1
const PESO_DO_FUNDO = 0.19
/** O peso do alto e baixo miúdo (a crista clareia, o vale da dobra escurece) e o máximo dele. */
const PESO_DO_VALE = 0.09
const VALE_NO_MAXIMO = 0.16
/** O quanto a listra escorrega em cima de uma ladeira (px por px de subida). */
const ESCORREGA = 2.6

interface Malha {
  readonly x0: number
  readonly y0: number
  readonly W: number
  readonly H: number
  readonly luz: Float32Array
  /** De um lado ao outro das listras: a fração (0 a 1) e quantos px há de lado a lado ali. */
  readonly t: Float32Array
  readonly larg: Float32Array
}

/** O borrão de raio `r` só com os pontos do pano. */
function borrada(m: Float32Array, dentro: Uint8Array, W: number, H: number, r: number): Float32Array {
  const passada = (de: Float32Array, salto: number): Float32Array => {
    const para = new Float32Array(de)
    for (let j = r; j < H - r; j += 1) {
      for (let k = j * W + r; k < j * W + W - r; k += 1) {
        if (dentro[k] === 0) continue
        let [soma, n] = [0, 0]
        for (let q = k - r * salto; q <= k + r * salto; q += salto) {
          if (dentro[q] === 0) continue
          soma += de[q]
          n += 1
        }
        para[k] = soma / n
      }
    }
    return para
  }
  return passada(passada(m, 1), W)
}

/** O alto das pregas que saem de cada ponta, em leque: nada no bico, cheias a um palmo dele, sumindo no pano. */
function alturaDasPregas(pontas: readonly Ponto[], sem: number, x: number, y: number): number {
  let soma = 0
  pontas.forEach(([px, py], i) => {
    const [dx, dy] = [x - px, y - py]
    const r = Math.hypot(dx, dy)
    if (r >= ALCANCE_DA_PREGA) return
    const some = 1 - r / ALCANCE_DA_PREGA
    soma += (r / (r + 7)) * some * some * ruido(Math.atan2(dy, dx) * PREGAS_POR_RADIANO + i * 19 + sem, r * 0.035 + i * 7)
  })
  return soma * ALTO_DA_PREGA
}

/** Pendura o pano e tira a luz dele. */
function pendurado({ beira, lados, pontas, dobras, listras, peso, sem }: PanoNoAr, luz: Ponto): Malha {
  const [x0, y0] = [Math.floor(beira.b[0]) - 4, Math.floor(beira.b[1]) - 4]
  const [W, H] = [Math.ceil(beira.b[2]) + 5 - x0, Math.ceil(beira.b[3]) + 5 - y0]
  const dentro = new Uint8Array(W * H)
  const presa = new Uint8Array(W * H)
  const h = new Float32Array(W * H)
  const medidas = lados.map((lado) => ({ medir: medirLado(lado), baixa: lado.baixa }))
  for (let j = 1; j < H - 1; j += 1) {
    for (let i = 1; i < W - 1; i += 1) {
      const [x, y] = [x0 + i, y0 + j]
      if (beira.d(x, y) > 0) continue
      const k = j * W + i
      dentro[k] = 1
      let perto = Infinity
      for (const { medir, baixa } of medidas) {
        const { longe, t } = medir(x, y)
        if (longe >= perto) continue
        perto = longe
        h[k] = -baixa * (1 - (2 * t - 1) ** 2)
      }
      if (perto < NA_CORDA) presa[k] = 1
    }
  }
  for (let v = 0; v < VOLTAS; v += 1) {
    for (let k = W; k < W * (H - 1); k += 1) {
      if (dentro[k] === 0 || presa[k] === 1) continue
      // Na beira solta não há vizinho de fora: o pano ali só segue o que está do lado de dentro.
      const eu = h[k]
      const soma = (dentro[k - 1] === 1 ? h[k - 1] : eu) + (dentro[k + 1] === 1 ? h[k + 1] : eu) + (dentro[k - W] === 1 ? h[k - W] : eu) + (dentro[k + W] === 1 ? h[k + W] : eu)
      h[k] = eu + PASSA_DA_MEDIA * ((soma - peso) / 4 - eu)
    }
  }
  let fundo = 0
  for (let k = 0; k < h.length; k += 1) fundo = Math.min(fundo, h[k])
  const mole = new Float32Array(h)
  const noVinco = dobras.map((q) => {
    const l = q.pontos.slice(1).reduce((soma, [x, y], i) => soma + Math.hypot(x - q.pontos[i][0], y - q.pontos[i][1]), 0)
    return { medir: aoLongo(q.pontos), l, funda: q.funda, larga: q.larga }
  })
  for (let k = 0; k < h.length; k += 1) {
    if (dentro[k] === 0) continue
    const [x, y] = [x0 + (k % W), y0 + Math.floor(k / W)]
    h[k] += alturaDasPregas(pontas, sem, x, y) + ruido(x * 0.07 + sem, y * 0.07) * 1.1
    for (const { medir, l, funda, larga } of noVinco) {
      const { ao, d } = medir(x, y)
      const s = ao / l
      if (s <= 0 || s >= 1) continue
      // Um lado da dobra cai a pique e o outro sobe devagar: com os dois iguais ela lia como risco de lápis.
      h[k] -= funda * Math.sin(Math.PI * s) ** 0.6 * Math.exp(-Math.abs(d) / (d > 0 ? larga * 1.7 : larga * 0.7))
    }
  }
  const alto = borrada(h, dentro, W, H, 1)
  const longe = borrada(alto, dentro, W, H, 3)
  const clara = new Float32Array(W * H)
  const t = new Float32Array(W * H)
  const larg = new Float32Array(W * H).fill(1)
  const deCa = listras === undefined ? undefined : medirLado(listras.de)
  const deLa = listras === undefined ? undefined : ateOOutroLado(listras)
  for (let j = 1; j < H - 1; j += 1) {
    for (let i = 1; i < W - 1; i += 1) {
      const k = j * W + i
      const em = (q: number): number => (dentro[q] === 1 ? alto[q] : alto[k])
      const eDentro = dentro[k] === 1
      const gx = eDentro ? (em(k + 1) - em(k - 1)) / (dentro[k + 1] + dentro[k - 1] === 2 ? 2 : 1) : 0
      const gy = eDentro ? (em(k + W) - em(k - W)) / (dentro[k + W] + dentro[k - W] === 2 ? 2 : 1) : 0
      if (eDentro) {
        const c = claridade(luz, gx, gy)
        const noFundo = fundo === 0 ? 0 : preso(mole[k] / fundo, 0, 1)
        clara[k] = c * (c > 0 ? PESO_DA_CLARA : PESO_DA_ESCURA) - PESO_DO_FUNDO * noFundo * noFundo + preso((alto[k] - longe[k]) * PESO_DO_VALE, -VALE_NO_MAXIMO, VALE_NO_MAXIMO)
      }
      if (deCa === undefined || deLa === undefined) continue
      const [x, y] = [x0 + i + gx * ESCORREGA, y0 + j + gy * ESCORREGA]
      const daqui = Math.max(0, deCa(x, y).longe)
      const dali = Math.max(0, deLa(x, y))
      larg[k] = Math.max(1, daqui + dali)
      t[k] = daqui / larg[k]
    }
  }
  const pronta = borrada(clara, dentro, W, H, 1)
  // Dois px para fora da beira, para a leitura entre quatro vizinhos não puxar o zero do chão.
  for (let volta = 0; volta < 2; volta += 1) {
    const cheio = Uint8Array.from(dentro)
    for (let k = W + 1; k < W * (H - 1) - 1; k += 1) {
      if (cheio[k] === 1) continue
      let [soma, n] = [0, 0]
      for (const v of [k - 1, k + 1, k - W, k + W]) {
        if (cheio[v] === 0) continue
        soma += pronta[v]
        n += 1
      }
      if (n === 0) continue
      pronta[k] = soma / n
      dentro[k] = 1
    }
  }
  return { x0, y0, W, H, luz: pronta, t, larg }
}

/** Os px até onde as listras acabam: o lado de lá, ou a ponta de lá, no pano de três pontas. */
function ateOOutroLado({ de, ate }: Listras): (x: number, y: number) => number {
  if ('entra' in ate) {
    const medir = medirLado(ate)
    return (x, y) => medir(x, y).longe
  }
  const reto = medirLado({ ...de, entra: 0 })
  const total = reto(ate[0], ate[1]).longe
  return (x, y) => total - reto(x, y).longe
}

// ---------- a pintura ----------

export interface Remendo {
  readonly pontos: readonly Ponto[]
  readonly cor: Rgb
  readonly sem: number
}

export interface CaraDoPano {
  readonly cor: Rgb
  /** A cor das listras de dentro. */
  readonly listra?: Rgb
  /** As emendas entre dois panos costurados. */
  readonly emendas?: readonly (readonly Ponto[])[]
  readonly remendos?: readonly Remendo[]
}

/** Pano de feira não é novo: o sol e o pó puxam a cor para cá, em manchas largas. */
const DESBOTADO: Rgb = [0xc2, 0xb2, 0x94]
const LINHA_DO_REMENDO: Rgb = [0x5c, 0x48, 0x38]
/** A que distância da beira corre a costura da bainha (px). */
const BAINHA = 2.3
/** A sombra do pano esfria e não passa daqui. */
const PISO_DA_SOMBRA = 0.46
const ESFRIA = 0.12
/** O ponto grande do remendo: de quantos em quantos px e o quanto ele passa para cada lado da beira. */
const PASSO_DO_PONTO = 3.1

/** O quanto o ponto é da segunda cor (0 a 1), com a beira de um pixel entre uma listra e a outra. */
function naListra(t: number, larg: number, trocas: readonly number[], escala: number): { cor: number; emenda: number } {
  let [quantas, perto] = [0, Infinity]
  for (const troca of trocas) {
    if (t > troca) quantas += 1
    perto = Math.min(perto, Math.abs(t - troca))
  }
  const px = perto * larg
  const cheio = Math.min(1, px * escala + 0.5)
  return { cor: quantas % 2 === 1 ? cheio : 1 - cheio, emenda: px }
}

/** Põe o pano na cena: a sombra solta no chão e o pano com as listras, as costuras e a luz da malha. */
export function porPano(c: ContextoDoMovel, cena: Cena, q: PanoNoAr, cara: CaraDoPano): void {
  const { beira, listras, sem } = q
  const luz = luzNaCoisa(c.giro, 0)
  let feita: Malha | undefined
  const trama = fio(sem)
  // Só o lado que foi costurado tem bainha: numa beira rasgada ela lia como contorno.
  const daBainha = q.lados.map(medirLado)
  const emendas = (cara.emendas ?? []).map((pontos) => aoLongo(pontos))
  const remendos = (cara.remendos ?? []).map((r) => ({ ...r, forma: formaGuardada(poligono(r.pontos)), medir: aoLongo(r.pontos, true) }))
  cena.sombras.push({ forma: beira, z: ALTO_DO_TOLDO, solta: true, suave: 3.4, forca: 0.31 })
  cena.partes.push(
    c.peca(beira, liso(cara.cor), {
      tabua: 0,
      bisel: 0.5,
      contorno: 0.14,
      semente: sem,
      textura: (_u, _v, x, y, _p, s, escala) => {
        const m = (feita ??= pendurado(q, luz))
        const [gx, gy] = [preso(x - m.x0, 0, m.W - 1.001), preso(y - m.y0, 0, m.H - 1.001)]
        const [i, j] = [Math.floor(gx), Math.floor(gy)]
        const [fu, fv] = [gx - i, gy - j]
        const k = j * m.W + i
        const ler = (g: Float32Array): number => (g[k] * (1 - fu) + g[k + 1] * fu) * (1 - fv) + (g[k + m.W] * (1 - fu) + g[k + m.W + 1] * fu) * fv
        const d = -beira.d(x, y)
        let l = ler(m.luz)
        if (listras !== undefined && cara.listra !== undefined) {
          const { cor, emenda } = naListra(ler(m.t), ler(m.larg), listras.trocas, escala)
          tingir(s, cara.listra, cor)
          l -= 0.09 * traco(emenda, 0.35, escala)
        }
        tingir(s, DESBOTADO, 0.16 * preso(ruido(x * 0.055 + sem * 1.3, y * 0.055) * 2.4 + 0.3, 0, 1))
        for (const medir of emendas) {
          const fioDaEmenda = Math.abs(medir(x, y).d)
          l += 0.05 * traco(fioDaEmenda - 1, 0.5, escala) - 0.15 * traco(fioDaEmenda, 0.4, escala)
        }
        trama(x, y, s, escala)
        for (const r of remendos) {
          const dr = r.forma.d(x, y)
          if (dr > 1.6) continue
          if (dr < 0.5) {
            tingir(s, r.cor, preso(0.5 - dr * escala, 0, 1))
            l += 0.02 - 0.16 * traco(dr + 0.2, 0.45, escala) + ruido(x * 1.2 + r.sem, y * 0.13) * 0.05
          }
          const { ao, d: atravessa } = r.medir(x, y)
          const noPonto = Math.abs(ao / PASSO_DO_PONTO - Math.round(ao / PASSO_DO_PONTO)) * PASSO_DO_PONTO
          tingir(s, LINHA_DO_REMENDO, 0.8 * traco(noPonto, 0.4, escala) * preso((1.5 - Math.abs(atravessa + 0.3)) * escala + 0.5, 0, 1))
        }
        // A bainha: a beira virada para dentro é mais clara, com a costura escura onde ela acaba.
        if (d < BAINHA * 3) {
          let doLado = Infinity
          for (const medir of daBainha) doLado = Math.min(doLado, medir(x, y).longe)
          if (doLado < BAINHA) l += 0.02
          l -= 0.13 * traco(doLado - BAINHA, 0.36, escala)
        }
        l += s[3]
        // O chanfro da beira já clareia o lado da luz: o pano cru estourava em branco ali.
        if (d < 1.4) l = Math.min(l, -0.02)
        if (l >= 0) {
          s[3] = l
          semEstourar(s)
          return
        }
        const escuro = PISO_DA_SOMBRA * (1 - Math.exp(l / PISO_DA_SOMBRA))
        s[3] = -escuro
        s[0] *= 1 - escuro * ESFRIA
        s[2] *= 1 + escuro * ESFRIA
      },
    }),
  )
}

// ---------- o poste e a amarra ----------

/** O raio do alto do poste (px). */
const RAIO_DO_POSTE = 3.3
const LATAO: Rgb = [0xb8, 0x95, 0x52]
const CANHAMO: Rgb = [0xb4, 0x92, 0x5e]
const CREME: Rgb = [0xee, 0xe0, 0xbe]
const NO_CHAO: Lugar = { x: 0, y: 0, ang: 0 }

/** O alto redondo de um poste fino: a casca na sombra e o corte claro, com dois anéis fora do centro. A sombra vai do pé até ele. */
export function porPoste(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, madeira: MaterialDaPeca, sem: number): void {
  const r = RAIO_DO_POSTE
  const fino = elipse(x, y, r * 0.86, r * 0.86)
  cena.sombras.push({ forma: fino, z: ALTO_DO_TOLDO, suave: 1.5, forca: 0.24 }, contato(fino, 0.3))
  const [mx, my] = [x + (hash(sem, 1, 1055) - 0.5) * 1.4, y + (hash(sem, 2, 1055) - 0.5) * 1.4]
  cena.partes.push(c.peca(elipse(x, y, r, r), liso(madeira.rgb), { bisel: 1.2, contorno: 0.24, tom: 0.92, semente: sem, projeta: { dist: 2.2, forca: 0.4, suave: 0.9 } }))
  cena.partes.push(
    c.peca(elipse(x, y, r * 0.72, r * 0.72), liso(misturar(madeira.rgb, CREME, 0.56)), {
      bisel: 0,
      contorno: 0.1,
      semente: sem,
      textura: (_u, _v, px, py, _p, s, escala) => {
        const longe = Math.hypot(px - mx, py - my)
        s[3] -= 0.26 * traco(longe - 0.4, 0.4, escala) + 0.2 * traco(longe - 1.5, 0.3, escala)
      },
    }),
  )
}

export interface Amarra {
  /** O bico do pano, o poste em que ele está amarrado e o pano em que o reforço é costurado. */
  readonly bico: Ponto
  readonly poste: Ponto
  readonly beira: Forma
  readonly reforco: Rgb
  /** Para que lado a ponta que sobra da corda cai (rad). */
  readonly sobra: number
  readonly sem: number
}

/** O bico amarrado: o reforço costurado, o ilhós, a corda até o poste com duas voltas nele e a ponta que sobra. */
export function porAmarraDoBico(c: ContextoDoMovel, cena: Cena, { bico: [bx, by], poste: [px, py], beira, reforco, sobra, sem }: Amarra): void {
  const por = porNoLugar(c, cena, NO_CHAO)
  const l = Math.hypot(bx - px, by - py) || 1
  const [ux, uy] = [(bx - px) / l, (by - py) / l]
  const em = (ao: number, deLado: number): Ponto => [bx + ux * ao - uy * deLado, by + uy * ao + ux * deLado]
  // O reforço é uma meia-lua que o bico corta: cresce para dentro do pano.
  const lua = dentroDe(elipse(...em(-2.4, 0), 12.6, 12.6), crescida(beira, -0.5))
  por(lua, liso(reforco), {
    tabua: 0,
    bisel: 0.6,
    contorno: 0.16,
    semente: sem,
    projeta: { dist: 0.6, forca: 0.24, suave: 0.6 },
    textura: (_u, _v, x, y, _p, s, escala) => {
      s[3] += ruido(x * 0.5 + sem, y * 0.5) * 0.12 - 0.04
      const longe = Math.hypot(x - em(-2.4, 0)[0], y - em(-2.4, 0)[1])
      const ponto = Math.atan2(y - by, x - bx) * 9
      if (Math.abs(ponto - Math.round(ponto)) < 0.32) s[3] -= 0.24 * traco(longe - 11.2, 0.36, escala)
    },
  })
  const [ix, iy] = em(5.2, 0)
  por(elipse(ix, iy, 1.75, 1.75), { classe: 'metal', rgb: LATAO }, { bisel: 0.8, contorno: 0.28, metal: 0.14, tom: 0.9, semente: sem + 1 })
  por(elipse(ix, iy, 0.85, 0.85), liso(ESCURO_DO_TOLDO), { bisel: 0, contorno: 0 })
  const r = RAIO_DO_POSTE + 0.5
  const rumo = Math.atan2(by - py, bx - px)
  const naVolta = (a: number): Ponto => [px + Math.cos(rumo + a) * r, py + Math.sin(rumo + a) * r]
  corda(c, por, NO_CHAO, [[ix, iy], naVolta(0.5)], 0.8, { cor: CANHAMO, semente: sem + 2 })
  corda(c, por, NO_CHAO, [[ix, iy], naVolta(-0.5)], 0.8, { cor: CANHAMO, semente: sem + 3 })
  corda(c, por, NO_CHAO, Array.from({ length: 13 }, (_, i) => naVolta(0.5 + (i / 12) * (Math.PI * 2 - 1))), 0.95, { cor: CANHAMO, semente: sem + 4 })
  const [cx, cy] = [px + Math.cos(sobra) * r, py + Math.sin(sobra) * r]
  const torce = hash(sem, 3, 1055) < 0.5 ? 0.5 : -0.5
  const ponta = curva([[cx, cy], [cx + Math.cos(sobra + torce) * 2.8, cy + Math.sin(sobra + torce) * 2.8], [cx + Math.cos(sobra) * 5.4, cy + Math.sin(sobra) * 5.4]], 3)
  corda(c, por, NO_CHAO, ponta, 0.62, { cor: CANHAMO, semente: sem + 5 })
  desfiado(por, ponta[ponta.length - 1][0], ponta[ponta.length - 1][1], sobra, 1.8, CANHAMO)
}
