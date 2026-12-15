/**
 * O BARRIL E OS GARRAFÕES DO DESTILADOR (14/12/2026): o barril aberto de madeira com cintas de ferro, a água e a serpentina
 * de seis voltas lá dentro; os três garrafões de vidro enfileirados, com o roxo cada vez mais claro, e os tubos de latão
 * que levam de um ao outro.
 */
import { hash, type Rgb } from '../../../ruido'
import { cadeia, elipse } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, degrau, enferrujar, pintarTom, puxar } from '../doTubulao/chapa'
import { limitar } from '../doCorpoEmPe/chapaEmPe'
import { iluminar, novaLuzNoCorpo, novoVistoNoCorpo, olharOCorpo, silhuetaDoCorpo, type Perfil, type Ponto3 } from '../doCorpoEmPe/corpo'
import { caboNoAr } from '../doCorpoEmPe/barras'
import { noOlhar } from '../doCorpoEmPe/corpo'
import type { TonsDoMetal } from '../doTubulao/chapa'
import { escalado } from '../doTanqueDeVidro/obra'
import { BEIRA_DO_VIDRO, beiraDoVidro, reflexoDePe } from '../doLaboratorio/vidro'
import { BARRIL, GARRAFOES, NIVEL_DA_AGUA, noLugar, type Destilador } from './obra'

const PERFIL_DO_BARRIL: Perfil = [
  [25, 0],
  [27.5, 14],
  [28.5, 28],
  [27.5, 42],
  [26, 56],
  [23.5, 56],
  [23.5, 51],
]
const BOCA_DO_BARRIL = 23.5
const ALTO_DO_BARRIL = 56
/** As cintas de ferro do barril: de que altura até qual (px). */
const CINTAS_DO_BARRIL = [5, 9.5, 26, 30.5, 48, 52.5] as const
const MADEIRA_ESCURA: Rgb = [0x46, 0x36, 0x3a]
const MADEIRA: Rgb = [0x64, 0x4c, 0x4a]
const MADEIRA_CLARA: Rgb = [0x86, 0x68, 0x5e]
const AGUA: Rgb = [0x3c, 0x4a, 0x56]
const AGUA_CLARA: Rgb = [0x5e, 0x6e, 0x7c]
/** Os três roxos, do mais escuro ao mais claro. A ficha pede #4a2f5e no primeiro: mais escuro que isto o motor trocaria pela cor do piso. */
const ROXOS: readonly Rgb[] = [
  [0x52, 0x36, 0x6a],
  [0x7d, 0x63, 0x90],
  [0xb7, 0xa6, 0xc4],
]
const BORRA_SECA: Rgb = [0x6a, 0x58, 0x78]
const LINHA_DO_LIQUIDO: Rgb = [0xd8, 0xcc, 0xe0]
/**
 * A serpentina: um cano de latão que desce em espiral e fecha como um cone, da beira da boca até perto do eixo. Fechando,
 * cada volta fica por dentro da de cima e as seis aparecem, de cima e na 3/4. `de`/`ate`: o raio da 1ª e da última
 * volta; `cano`: meia grossura; `topo`/`fundo`: a que fundura (px abaixo da água) ela começa e acaba.
 */
const SERPENTINA = { de: 20.5, ate: 6, cano: 0.95, voltas: 6, topo: 3, fundo: 40 } as const
/** Na 3/4 a água encurta o fundo: o que está embaixo aparece mais raso do que está. */
const ENCURTA_NA_AGUA = 0.35
const PERFIL_DO_GARRAFAO: Perfil = [
  [9, 0],
  [12, 3],
  [12.5, 15],
  [10.5, 22],
  [6, 26.5],
  [4, 28],
  [4, 32.5],
  [5, 33],
  [5, 34.5],
  [3.6, 34.5],
]
const ALTO_DO_GARRAFAO = 34.5
const NIVEL_DO_GARRAFAO = 19

function misturar(s: Float32Array, a: Rgb, b: Rgb, t: number): void {
  for (let c = 0; c < 3; c += 1) s[c] = a[c] + (b[c] - a[c]) * t
}

function noChao(q: Destilador, p: { readonly x: number; readonly y: number }): readonly [number, number] {
  const [x, y] = noLugar(q, p.x, p.y, 0)
  return [x, y]
}

/** O barril de madeira: aduelas com frestas escuras e três cintas de ferro. */
export function barril(q: Destilador, olhar: Olhar): PecaNaVista {
  const { k } = q
  const [cx, cy] = noChao(q, BARRIL)
  const perfil = escalado(PERFIL_DO_BARRIL, k)
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(perfil, cx, cy, olhar, visto)
  const luz = novaLuzNoCorpo()
  const giro = (q.quartos * Math.PI) / 2
  return {
    forma: silhuetaDoCorpo(perfil, cx, cy, olhar),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 68200,
      textura: (_u, _v, X, Y, _p, s) => {
        olharAqui(X, Y)
        iluminar(visto, olhar, luz)
        const z = visto.z / k
        const volta = (visto.ang + giro) / (Math.PI * 2) + 1
        const aduela = Math.floor(volta * 16)
        const dentro = volta * 16 - aduela
        const t = limitar(degrau(-0.2, 0.85, luz.direta) + 0.22 * (hash(aduela, 3, 68201) - 0.5) + 0.12 * ruido(volta * 90, z * 0.09), 0, 1)
        if (t < 0.5) misturar(s, MADEIRA_ESCURA, MADEIRA, t * 2)
        else misturar(s, MADEIRA, MADEIRA_CLARA, (t - 0.5) * 2)
        puxar(s, MADEIRA_ESCURA, 0.7 * Math.max(degrau(0.09, 0.02, dentro), degrau(0.91, 0.98, dentro)))
        if (visto.nz < 0.6) {
          for (let i = 0; i < CINTAS_DO_BARRIL.length; i += 2) {
            if (z > CINTAS_DO_BARRIL[i] && z < CINTAS_DO_BARRIL[i + 1]) {
              pintarTom(q.ferro, luz.direta, s)
              enferrujar(s, 0.4 * degrau(-0.1, 0.3, ruido(volta * 40, z * 0.3)), 0.4, luz.direta)
            }
          }
        }
        assentar(s)
      },
    },
  }
}

/** A boca do barril: a água escura e, nela, as voltas da serpentina sumindo no fundo; na 3/4, a madeira de dentro. */
export function aguaDoBarril(q: Destilador, olhar: Olhar): PecaNaVista {
  const { k } = q
  const [cx, cy] = noChao(q, BARRIL)
  const R = BOCA_DO_BARRIL
  const W = NIVEL_DA_AGUA
  return {
    forma: elipse(cx, cy - olhar * ALTO_DO_BARRIL * k, R * k, R * k),
    mat: q.matFerro,
    o: {
      bisel: 0,
      contorno: 0.24,
      metal: 0,
      semente: 68210,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = (X - cx) / k
        let y = (Y - cy) / k
        if (olhar === 1) {
          const meia = Math.sqrt(Math.max(0, R * R - x * x))
          const z = -y - meia
          if (z > W) {
            misturar(s, MADEIRA_ESCURA, MADEIRA, limitar(0.35 + (0.3 * x) / R, 0, 1))
            puxar(s, AGUA, 0.5 * degrau(W + 2.5, W, z))
            assentar(s)
            s[3] = 0
            return
          }
          y += W
        }
        misturar(s, AGUA, AGUA_CLARA, limitar(0.3 * degrau(0.2, -0.9, (x + y) / R) + 0.1 * ruido(x * 0.2, y * 0.2), 0, 1))
        serpentina(s, q, x, y, olhar)
        puxar(s, MADEIRA_ESCURA, 0.5 * degrau(R - 3, R, Math.hypot(x, y)))
        s[3] = 0
      },
    },
  }
}

/** A volta da serpentina que passa no ponto (a de cima ganha): o cano de latão redondo, mais afogado quanto mais fundo. */
function serpentina(s: Float32Array, q: Destilador, x: number, y: number, olhar: Olhar): void {
  const S = SERPENTINA
  const giros = S.voltas * Math.PI * 2
  for (let volta = 0; volta < S.voltas; volta += 1) {
    const meio = S.topo + ((S.fundo - S.topo) * (volta + 0.5)) / S.voltas
    const yy = y - olhar * meio * ENCURTA_NA_AGUA
    let a = Math.atan2(yy, x)
    a -= Math.floor(a / (Math.PI * 2)) * Math.PI * 2
    const anda = (a + volta * Math.PI * 2) / giros
    const raio = S.de + (S.ate - S.de) * anda
    const rho = Math.hypot(x, yy)
    const n = (rho - raio) / S.cano
    if (Math.abs(n) >= 1) continue
    // O cano é redondo: o alto dele pega a luz de cima, o lado que olha para cima à esquerda brilha.
    const [cx, cy] = rho > 1e-3 ? [x / rho, yy / rho] : [0, 0]
    const deLado = -n * (cx * 0.62 + cy * 0.48)
    const direta = limitar(0.22 + 0.5 * Math.sqrt(1 - n * n) + 0.42 * deLado, 0, 1)
    pintarTom(q.latao, direta, s)
    puxar(s, AGUA, 0.18 + 0.62 * anda)
    puxar(s, MADEIRA_ESCURA, 0.45 * degrau(0.6, 1, Math.abs(n)))
    return
  }
}

/** Arredonda um caminho de poucos pontos (Catmull-Rom): `passos` pontos novos entre cada dois. */
function alisar(pontos: readonly Ponto3[], passos: number): Ponto3[] {
  const fora: Ponto3[] = []
  const n = pontos.length
  for (let i = 0; i < n - 1; i += 1) {
    const [p0, p1, p2, p3] = [pontos[Math.max(0, i - 1)], pontos[i], pontos[i + 1], pontos[Math.min(n - 1, i + 2)]]
    for (let j = 0; j < passos; j += 1) {
      const t = j / passos
      const [t2, t3] = [t * t, t * t * t]
      const em = (c: 0 | 1 | 2): number => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3)
      fora.push([em(0), em(1), em(2)])
    }
  }
  fora.push(pontos[n - 1])
  return fora
}

/**
 * Um cano curvo e liso: o caminho arredondado em muitos pontos e o metal pintado redondo, com a faixa de brilho correndo
 * sem quebra pela volta inteira (a sombra do lado de baixo, a luz do lado de cima à esquerda).
 */
export function canoLiso(pontos: readonly Ponto3[], raio: number, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number, afastada: number, ferrugem: number, fio?: Rgb): PecaNaVista {
  // Cinco passos por trecho bastam: cada trecho é uma cápsula, e as juntas já saem redondas (oito dobrava o custo do cano).
  const naTela = alisar(pontos, 5).map((p) => noOlhar(p, olhar))
  const n = naTela.length
  const X = Float64Array.from(naTela, (p) => p[0])
  const Y = Float64Array.from(naTela, (p) => p[1])
  return {
    forma: cadeia(naTela, raio),
    mat,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente,
      projeta: { dist: afastada, forca: 0.34, suave: 0.9 },
      textura: (_u, _v, px, py, peca, s) => {
        // O ponto do eixo mais perto: o lado do cano em que o pixel está e quanto do raio ele anda.
        let menor = Infinity
        let [ox, oy] = [0, 1]
        for (let i = 1; i < n; i += 1) {
          const [ax, ay, vx, vy] = [X[i - 1], Y[i - 1], X[i] - X[i - 1], Y[i] - Y[i - 1]]
          const t = limitar(((px - ax) * vx + (py - ay) * vy) / Math.max(1e-6, vx * vx + vy * vy), 0, 1)
          const [dx, dy] = [px - ax - vx * t, py - ay - vy * t]
          const d = dx * dx + dy * dy
          if (d < menor) {
            menor = d
            ;[ox, oy] = [dx, dy]
          }
        }
        const [nx, ny] = [ox / raio, oy / raio]
        const fora = Math.min(1, Math.hypot(nx, ny))
        const deLado = -(nx * 0.62 + ny * 0.48)
        const direta = limitar(0.16 + 0.5 * Math.sqrt(1 - fora * fora) + 0.5 * deLado, 0, 1)
        pintarTom(tons, direta, s)
        puxar(s, tons.luz, 0.55 * degrau(0.3, 0.05, Math.hypot(nx + 0.4, ny + 0.31)))
        const velha = degrau(0, 0.34, ruido(px * 0.11 + peca.su, py * 0.11)) * ferrugem
        if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
        // O fio de brilho (o pescoço do balão de cobre): uma linha fina e clara do lado da luz, por cima da ferrugem.
        if (fio !== undefined) puxar(s, fio, 0.8 * degrau(0.2, 0.08, Math.abs(Math.hypot(nx + 0.42, ny + 0.33) - 0.12)))
        assentar(s)
      },
    },
  }
}

/** Um garrafão de vidro: cheio do roxo dele quando o destilador ferve, vazio com a borra seca no fundo quando parado. */
export function garrafao(q: Destilador, olhar: Olhar, i: number): PecaNaVista {
  const { k } = q
  const [cx, cy] = noChao(q, GARRAFOES[i])
  const perfil = escalado(PERFIL_DO_GARRAFAO, k)
  const visto = novoVistoNoCorpo()
  const olharAqui = olharOCorpo(perfil, cx, cy, olhar, visto)
  const luz = novaLuzNoCorpo()
  const cheio = q.versao === 'fervendo'
  const cor = ROXOS[i]
  return {
    forma: silhuetaDoCorpo(perfil, cx, cy, olhar),
    mat: q.matLatao,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 68220 + i,
      textura: (_u, _v, X, Y, _p, s) => {
        olharAqui(X, Y)
        iluminar(visto, olhar, luz)
        const z = visto.z / k
        if (olhar === 0) {
          garrafaoDeCima(s, (X - cx) / k, (Y - cy) / k, cor, cheio)
          s[3] = 0
          return
        }
        if (cheio && z < NIVEL_DO_GARRAFAO) {
          const t = 0.82 + 0.28 * degrau(-0.3, 0.8, luz.direta)
          for (let c = 0; c < 3; c += 1) s[c] = cor[c] * t
          s[5] = 0.96
        } else {
          for (let c = 0; c < 3; c += 1) s[c] = BEIRA_DO_VIDRO[c]
          if (!cheio) puxar(s, BORRA_SECA, 0.6 * degrau(4, 1.5, z))
          s[5] = 0.5 + 0.3 * degrau(0.5, 1, Math.abs(Math.sin(visto.ang)))
        }
        if (cheio) puxar(s, LINHA_DO_LIQUIDO, 0.45 * degrau(1.2, 0, Math.abs(z - NIVEL_DO_GARRAFAO)))
        reflexoDePe(s, visto.ang, z / ALTO_DO_GARRAFAO, 0.75)
        beiraDoVidro(s, Math.sin(visto.ang), 0.7)
        s[3] = 0
      },
    },
  }
}

/**
 * O garrafão visto de cima, de fora para dentro: a barriga (a beira escura do vidro), o ombro que desce para o gargalo
 * (claro do lado da luz, com o risco de brilho em curva), o lábio do gargalo, um anel de vidro, e a boca, funda e escura.
 * (rx, ry) em px do protótipo a partir do eixo.
 */
function garrafaoDeCima(s: Float32Array, rx: number, ry: number, cor: Rgb, cheio: boolean): void {
  const r = Math.hypot(rx, ry)
  const lado = r > 1e-3 ? -(rx * 0.62 + ry * 0.48) / r : 0
  const dentro = cheio ? cor : BORRA_SECA
  if (r > 4.9) {
    // O ombro: inclinado, pega a luz em cima à esquerda e afunda embaixo à direita; na barriga a parede fica de pé, escura.
    const ombro = degrau(12.4, 9.6, r)
    const t = 0.62 + 0.3 * ombro + 0.26 * lado * ombro
    for (let c = 0; c < 3; c += 1) s[c] = dentro[c] * t
    if (!cheio) puxar(s, BEIRA_DO_VIDRO, 0.55)
    puxar(s, LINHA_DO_LIQUIDO, 0.6 * degrau(1.3, 0.2, Math.abs(r - 7.6)) * degrau(0.35, 0.8, lado))
    beiraDoVidro(s, r / 12.5, 0.75)
    s[5] = cheio ? 0.94 : 0.62
    return
  }
  if (r > 3.5) {
    // O lábio do gargalo: um anel de vidro grosso, claro de um lado e escuro do outro.
    for (let c = 0; c < 3; c += 1) s[c] = BEIRA_DO_VIDRO[c]
    puxar(s, LINHA_DO_LIQUIDO, 0.5 * degrau(0.1, 0.8, lado))
    puxar(s, dentro, 0.35 * degrau(0.1, -0.7, lado))
    s[5] = 0.8
    return
  }
  // A boca: o gargalo visto por dentro, fundo e escuro, com um fio do líquido lá embaixo.
  for (let c = 0; c < 3; c += 1) s[c] = dentro[c] * 0.42
  puxar(s, dentro, 0.3 * degrau(2.4, 0.6, r))
  s[5] = 0.96
}

/** Os tubos de latão: da saída da serpentina, no pé do barril, ao primeiro garrafão, e de um garrafão ao outro. */
/** A altura do coletor: deitado nas três bocas (os garrafões têm 34,5 de alto), com a grossura dele por cima. */
const ALTO_DO_COLETOR = 38.4
/** Onde a bica sai do barril: na parede da frente, embaixo da cinta do meio (a parte do barril que aparece por trás dos garrafões). */
const SAIDA_DA_BICA = { x: 33, y: 3.6, z: 42 } as const

/**
 * A bica e o coletor: a bica sai da parede da frente do barril e desce reta até o coletor, um cano reto deitado nas
 * três bocas, com uma bica curta entrando em cada uma. Antes um tubo fino saía do meio do barril e ia de boca em boca
 * dobrando em W (3/4) e em Z (de cima), solto no ar.
 */
export function tubos(q: Destilador, olhar: Olhar): PecaNaVista[] {
  const p = (x: number, y: number, z: number): Ponto3 => noLugar(q, x, y, z)
  const [a, , c] = GARRAFOES
  const coletorEm = (x: number): number => a.y + ((c.y - a.y) * (x - a.x)) / (c.x - a.x)
  const juntaX = 36
  const opcoes = (semente: number, afastada: number) => ({ semente, claro: 0.8, afastada: afastada * q.k, ferrugem: 0.4 })
  const bica = caboNoAr([p(SAIDA_DA_BICA.x, SAIDA_DA_BICA.y, SAIDA_DA_BICA.z), p(juntaX, coletorEm(juntaX), ALTO_DO_COLETOR + 0.4)], 2.4 * q.kd, olhar, q.latao, q.matLatao, opcoes(68240, 2.2))
  const coletor = caboNoAr([p(a.x - 5, coletorEm(a.x - 5), ALTO_DO_COLETOR), p(c.x + 5, coletorEm(c.x + 5), ALTO_DO_COLETOR)], 2.2 * q.kd, olhar, q.latao, q.matLatao, opcoes(68241, 1))
  // As bicas curtas: do coletor para dentro de cada boca (de cima ficam embaixo do coletor e não aparecem).
  const curtas = olhar === 1 ? GARRAFOES.map((g, i) => caboNoAr([p(g.x, coletorEm(g.x), ALTO_DO_COLETOR), p(g.x, g.y, 33.6)], 1.5 * q.kd, olhar, q.latao, q.matLatao, opcoes(68242 + i, 0.6))) : []
  return [...curtas, coletor, bica]
}
