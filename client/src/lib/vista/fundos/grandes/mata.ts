/**
 * A MATA DE UM MAPA INTEIRO: copa fechada em dois andares, com trechos claros, escuros e um pinheiral, uma trilha só, em curva larga,
 * e clareiras de tamanhos bem diferentes. A cor escolhida é a das copas; o resto sai dela.
 */
import { alfa, bola, COR, linha, mancha, mistura, noTom, pedra, respiro, rgb, suave, tons, type Ctx, type Ponto, type Rgb } from '../pincel'
import { criarCaminho } from './caminho'
import { pedirCopas, type Tinta } from './copas'
import { misturar, PERTO, pintarPedras, pintarRelva, pontoAPonto } from './mato'
import { fbm, folgaDoPlano, naCaixa, ruido, sorte, type Caixa, type PlanoPintado } from './plano'

const { PI, abs, cos, floor, hypot, max, min, sin } = Math

const MEIA_TRILHA = 1.05
/** Uma clareira em cada quadrado deste lado, em casas, quando a sorte deixa. */
const CASAS_POR_CLAREIRA = 58
/** A clareira de sempre, contada do meio do mapa: perto da trilha, e à vista também num mapa pequeno. */
const DO_MEIO = { x: 6, y: -10.5, r: 5.4 } as const
/** Clareira com mais que isto de raio tem uma lagoa. */
const COM_LAGOA = 7.6
const PASSO_DO_ANDAR = 1.75
const PASSO_DAS_VELHAS = 6.2

const AGUA = { raso: rgb('#8fc3bd'), fundo: rgb('#4a8c96'), beira: rgb('#a9925f') } as const

interface Clareira {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly achata: number
  readonly giro: number
  readonly semente: number
}

/** Cinco verdes tirados do que o mestre escolheu: numa mata de outono, cinco tons de outono. */
function tintasDaMata(cor: string): readonly Tinta[] {
  const com = (copa: string, claro: string): Tinta => ({ cor: copa, claro })
  const [escura, amarela, oliva] = [noTom(cor, -0.075, 0.02, 10), mistura(cor, '#93a548', 0.42), mistura(noTom(cor, 0.03), '#a3a052', 0.62)]
  return [com(cor, noTom(cor, 0.075, 0, -8)), com(escura, noTom(escura, 0.075)), com(amarela, mistura(noTom(amarela, 0.09), '#c2cc6e', 0.25)), com(oliva, mistura(noTom(oliva, 0.08), '#d2c878', 0.25)), com(noTom(cor, -0.065, 0, 13), noTom(cor, 0.02))]
}

export async function criarMata(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  const folga = folgaDoPlano(lado, tamanho)
  const meio = lado / 2
  const trilha = await criarCaminho(lado, folga, { semente: 5.7, reto: 8, curvas: [[1, 62], [0.5, 19]] })
  const copas = await pedirCopas(tintasDaMata(cor), ['redonda', 'larga', 'moita', 'pinheiro'])

  const clareirasPerto = (z: Caixa, margem: number): readonly Clareira[] => {
    const saida: Clareira[] = []
    const q = CASAS_POR_CLAREIRA
    for (let j = floor((z.y - meio - margem) / q) - 1; j <= (z.y + z.h - meio + margem) / q + 1; j += 1) for (let i = floor((z.x - meio - margem) / q) - 1; i <= (z.x + z.w - meio + margem) / q + 1; i += 1) {
      const doMeio = i === 0 && j === -1
      if (!doMeio && sorte(i, j, 300) < 0.34) continue
      const r = doMeio ? DO_MEIO.r : 3.4 + sorte(i, j, 301) ** 1.7 * 11.5
      const [x, y] = doMeio ? [meio + DO_MEIO.x, meio + DO_MEIO.y] : [meio + (i + 0.16 + sorte(i, j, 302) * 0.68) * q, meio + (j + 0.16 + sorte(i, j, 303) * 0.68) * q]
      if (!naCaixa(x, y, r * 1.7 + margem, z)) continue
      saida.push({ x, y, r, achata: 0.62 + sorte(i, j, 304) * 0.36, giro: sorte(i, j, 305) * PI, semente: 40 + abs(i * 31 + j * 57) })
    }
    return saida
  }
  /** Quanto falta para a beira da clareira mais perto: negativo dentro dela. */
  const ateAClareira = (lista: readonly Clareira[], a: number, b: number): number => {
    let d = Infinity
    for (const { x, y, r, achata, giro } of lista) {
      const [i, j] = [a - x, b - y]
      if (abs(i) > r * 1.8 + 4 || abs(j) > r * 1.8 + 4) continue
      const [u, v] = [i * cos(giro) + j * sin(giro), (-i * sin(giro) + j * cos(giro)) / achata]
      d = min(d, hypot(u, v) - r)
    }
    return d === Infinity ? 9 : d + (fbm(a / 5.2, b / 5.2, 3, 306) - 0.5) * 6.4
  }
  /** A lagoa das clareiras maiores. */
  const ateALagoa = (lista: readonly Clareira[], a: number, b: number): number => {
    let d = Infinity
    for (const { x, y, r, achata, giro } of lista) if (r > COM_LAGOA) d = min(d, hypot((a - x) * cos(giro) + (b - y) * sin(giro), (-(a - x) * sin(giro) + (b - y) * cos(giro)) / achata) - r * 0.5)
    return d > 12 ? d : d + (fbm(a / 3.6, b / 3.6, 3, 351) - 0.5) * 3
  }
  const ateATrilha = (a: number, b: number): number => {
    const p = trilha.perto(a, b)
    return abs(p.d) - MEIA_TRILHA * (0.8 + 0.5 * ruido(p.s / 9, 3, 307)) - (fbm(a / 1.4, b / 1.4, 2, 308) - 0.5) * 0.7 - (ruido(a * 3.1, b * 3.1, 309) - 0.5) * 0.2
  }

  const folhas = mistura(noTom(cor, -0.17), '#3a3327', 0.38)
  const TOM = {
    chao: rgb(folhas), fundo: rgb(noTom(folhas, -0.05)), folha: rgb(mistura(folhas, '#8a6a42', 0.34)), musgo: rgb(noTom(cor, -0.11, -0.04, -8)),
    relva: rgb(mistura(noTom(cor, 0.07, -0.05), '#a9c77c', 0.5)), relvaLuz: rgb(mistura(noTom(cor, 0.12, -0.05), '#c6d692', 0.6)), relvaSom: rgb(noTom(cor, -0.01, -0.06, -8)),
    terra: rgb('#cc9f6d'), terraLuz: rgb('#dfbd8d'), terraSom: rgb('#a97f56'), beira: rgb('#7f6a44'),
  } as const
  const por = (sai: number[], c: Readonly<Rgb>, t: number): void => { for (let i = 0; i < 3; i += 1) sai[i] += (c[i] - sai[i]) * t }
  const deTerra = [0, 0, 0]
  const chao = (lista: readonly Clareira[]) => (a: number, b: number, sai: number[]): void => {
    const g = fbm(a / 3.4, b / 3.4, 3, 310)
    misturar(TOM.chao, g > 0.5 ? TOM.folha : TOM.fundo, suave(0, 0.3, abs(g - 0.5)), sai)
    por(sai, TOM.musgo, suave(0.5, 0.68, fbm(a / 7 + 3, b / 7, 3, 311)) * 0.8)
    const c = ateAClareira(lista, a, b)
    if (c < 2.6) {
      const relva = fbm(a / 6, b / 6, 3, 312)
      const t = suave(2.6, -0.6, c)
      por(sai, relva > 0.5 ? TOM.relvaLuz : TOM.relvaSom, t * (0.55 + 0.45 * suave(0, 0.3, abs(relva - 0.5))))
      por(sai, TOM.relva, t * 0.5)
    }
    const lagoa = ateALagoa(lista, a, b)
    if (lagoa < 0) {
      misturar(AGUA.raso, AGUA.fundo, suave(0.1, 1.9, -lagoa), sai)
      const v = (fbm(a / 3, b / 3, 2, 352) - 0.5) * 16
      for (let i = 0; i < 3; i += 1) sai[i] += v
      return
    }
    if (lagoa < 0.5) por(sai, AGUA.beira, suave(0.5, 0.05, lagoa) * 0.85)
    const e = ateATrilha(a, b)
    if (e > 0.9) return
    por(sai, TOM.relvaSom, suave(0.9, 0.1, e) * 0.5)
    if (e > 0.2) return
    const t = fbm(a / 2.4, b / 2.4, 3, 313)
    misturar(TOM.terra, t > 0.5 ? TOM.terraLuz : TOM.terraSom, suave(0, 0.3, abs(t - 0.5)) * 0.85, deTerra)
    if (e > -0.3) por(deTerra, TOM.beira, suave(-0.3, 0.05, e) * 0.6)
    const verde = suave(-0.04, 0.2, e)
    for (let i = 0; i < 3; i += 1) sai[i] = deTerra[i] + (sai[i] - deTerra[i]) * verde
  }

  /** Folhas caídas, em cima da terra da trilha e do chão entre as copas. */
  function folhasCaidas(x: Ctx, z: Caixa): void {
    const CORES = ['#b98a4e', '#93683a', '#d2a95f', noTom(cor, 0.06, -0.08), noTom(cor, -0.04)] as const
    for (let j = floor(z.y * 2); j < (z.y + z.h) * 2; j += 1) for (let i = floor(z.x * 2); i < (z.x + z.w) * 2; i += 1) {
      if (sorte(i, j, 314) < 0.62) continue
      x.fillStyle = CORES[floor(sorte(i, j, 315) * 5)] ?? CORES[0]
      x.beginPath()
      x.ellipse((i + sorte(i, j, 316)) / 2, (j + sorte(i, j, 317)) / 2, 0.075, 0.04, sorte(i, j, 318) * 3, 0, PI * 2)
      x.fill()
    }
  }

  /** Um tufo de folhas compridas, com a nervura clara. */
  function samambaia(x: Ctx, a: number, b: number, r: number, i: number, j: number): void {
    const [folha, luz] = [noTom(cor, -0.01, 0.02, -10), noTom(cor, 0.11, 0, -18)]
    mancha(x, a + 0.08, b + 0.12, r * 1.1, r, '#1b2620', 0.4)
    for (let k = 0; k < 9; k += 1) {
      const v = (k / 9) * PI * 2 + sorte(i, j, 319) * 2
      const c = r * (0.75 + sorte(i + k, j, 320) * 0.4)
      const [dx, dy] = [cos(v), sin(v)]
      const ponta: Ponto = [a + dx * c, b + dy * c]
      x.beginPath()
      x.moveTo(a, b)
      x.quadraticCurveTo(a + dx * c * 0.45 - dy * r * 0.17, b + dy * c * 0.45 + dx * r * 0.17, ponta[0], ponta[1])
      x.quadraticCurveTo(a + dx * c * 0.45 + dy * r * 0.17, b + dy * c * 0.45 - dx * r * 0.17, a, b)
      x.fillStyle = k % 2 === 0 ? folha : mistura(folha, luz, 0.4)
      x.fill()
      x.strokeStyle = alfa(tons(folha).traco, 0.7)
      x.lineWidth = 0.025
      x.stroke()
      linha(x, [[a, b], [a + dx * c * 0.85, b + dy * c * 0.85]], alfa(luz, 0.8), 0.03)
    }
  }

  function troncoCaido(x: Ctx, a: number, b: number, comp: number, giro: number): void {
    const [dx, dy] = [cos(giro) * comp, sin(giro) * comp]
    const t = tons(COR.lenha)
    linha(x, [[a - dx + 0.14, b - dy + 0.24], [a + dx + 0.14, b + dy + 0.24]], 'rgba(30,26,22,.34)', 0.66)
    linha(x, [[a - dx, b - dy], [a + dx, b + dy]], t.traco, 0.62)
    linha(x, [[a - dx, b - dy - 0.03], [a + dx, b + dy - 0.03]], COR.lenha, 0.5)
    linha(x, [[a - dx * 0.9 - 0.04, b - dy * 0.9 - 0.13], [a + dx * 0.9 - 0.04, b + dy * 0.9 - 0.13]], alfa(t.luz, 0.6), 0.11)
    bola(x, a + dx, b + dy, 0.27)
    x.fillStyle = tons(COR.carvalho).luz
    x.fill()
    x.strokeStyle = t.traco
    x.lineWidth = 0.05
    x.stroke()
    bola(x, a + dx, b + dy, 0.13)
    x.stroke()
  }

  /** O que cada clareira tem dentro: pedras juntas e, em algumas, um tronco caído. */
  function mobiliar(x: Ctx, res: number, z: Caixa, lista: readonly Clareira[]): void {
    for (const c of lista) {
      if (!naCaixa(c.x, c.y, c.r + 3, z)) continue
      if (c.r > COM_LAGOA) continue
      const doMeio = c.x === meio + DO_MEIO.x
      const n = c.semente
      if (doMeio || sorte(n, 1, 321) > 0.62) troncoCaido(x, c.x + (sorte(n, 2, 322) - 0.3) * c.r * 0.5, c.y + (sorte(n, 3, 323) - 0.5) * c.r * 0.5, 1.1 + sorte(n, 4, 324) * 0.7, sorte(n, 5, 325) * 3)
      if (!doMeio && sorte(n, 7, 353) < 0.35) continue
      for (let k = 0; k < 2 + floor(sorte(n, 6, 326) * 4); k += 1) {
        pedra(x, res, c.x - c.r * 0.35 + (sorte(n, k, 327) - 0.5) * 2.4, c.y - c.r * 0.2 + (sorte(k, n, 328) - 0.5) * 1.8, 0.28 + sorte(n + k, k, 329) * 0.5, '#a9a69a', 700 + n * 5 + k)
      }
    }
  }

  /** Que tinta tem a copa daqui: trechos largos claros, escuros e dourados, com uma ou outra diferente no meio. */
  const tintaEm = (a: number, b: number, solta: number): number => {
    const v = fbm(a / 50 + 4, b / 50 + 9, 3, 330) + (solta - 0.5) * 0.24
    return v < 0.43 ? 1 : v < 0.56 ? 0 : v < 0.63 ? 2 : 3
  }
  const pinheiral = (a: number, b: number): number => suave(0.57, 0.7, fbm(a / 46 + 12, b / 46 + 47, 3, 331))

  async function andarDeBaixo(x: Ctx, res: number, z: Caixa, lista: readonly Clareira[]): Promise<void> {
    const p = PASSO_DO_ANDAR
    for (let j = floor(z.y / p) - 3; j < (z.y + z.h) / p + 3; j += 1) {
      for (let i = floor(z.x / p) - 3; i < (z.x + z.w) / p + 3; i += 1) {
        const a = (i + 0.5 + (sorte(i, j, 332) - 0.5) * 0.95) * p
        const b = (j + 0.5 + (sorte(i, j, 333) - 0.5) * 0.95) * p
        const g = sorte(i, j, 334)
        const r = 0.95 + g ** 1.5 * 0.85
        const c = ateAClareira(lista, a, b)
        if (c < r * 0.7 || ateATrilha(a, b) < r * 0.72) {
          // A beira tem moita e samambaia; a clareira, uma ou outra árvore nova.
          const k = sorte(i, j, 335)
          if (ateATrilha(a, b) < 0.5 || ateALagoa(lista, a, b) < 0.5 || k > (c < -1.5 ? 0.05 : 0.2)) continue
          if (k > 0.1 && res > PERTO) samambaia(x, a, b, 0.5 + g * 0.3, i, j)
          else copas.por(x, res, tintaEm(a, b, g), 'moita', g, a, b, 0.6 + g * 0.35)
          continue
        }
        if (sorte(i, j, 336) < 0.05) continue
        if (pinheiral(a, b) > sorte(i, j, 337)) copas.por(x, res, 4, 'pinheiro', g, a, b, r * 1.12)
        else copas.por(x, res, tintaEm(a, b, sorte(i, j, 338)), 'redonda', g, a, b, r)
      }
      if (j % 3 === 0) await respiro()
    }
  }

  /** As árvores velhas, por cima das outras: poucas, largas, nunca em fila. */
  async function asVelhas(x: Ctx, res: number, z: Caixa, lista: readonly Clareira[]): Promise<void> {
    const p = PASSO_DAS_VELHAS
    for (let j = floor(z.y / p) - 2; j < (z.y + z.h) / p + 2; j += 1) {
      for (let i = floor(z.x / p) - 2; i < (z.x + z.w) / p + 2; i += 1) {
        const a = (i + sorte(i, j, 340)) * p
        const b = (j + sorte(i, j, 341)) * p
        const r = 1.75 + sorte(i, j, 342) ** 1.4 * 1.15
        if (sorte(i, j, 343) < 0.36 || pinheiral(a, b) > 0.4 || ateAClareira(lista, a, b) < r * 0.8 || ateATrilha(a, b) < r * 0.75) continue
        copas.por(x, res, tintaEm(a, b, sorte(i, j, 344)), 'larga', sorte(i, j, 345), a, b, r)
      }
      await respiro()
    }
  }

  return {
    folga,
    async pintarRegiao(x, res, z) {
      const perto = res > PERTO
      const lista = clareirasPerto(z, 8)
      const doChao = chao(lista)
      await pontoAPonto(x, z, min(10, res * 0.55), doChao)
      const q = perto ? 2.5 : 8
      for (let j = 0; j < z.h; j += q) for (let i = 0; i < z.w; i += q) {
        const a = z.x + i + q / 2
        const b = z.y + j + q / 2
        if (abs(ateATrilha(a, b) + 0.4) < q * 0.75 + 1) await pontoAPonto(x, { x: z.x + i, y: z.y + j, w: q, h: q }, perto ? min(26, res) : res, doChao)
      }
      if (perto) folhasCaidas(x, z)
      const naClareira = (a: number, b: number): boolean => ateAClareira(lista, a, b) < 0.4 && ateATrilha(a, b) > 0.4 && ateALagoa(lista, a, b) > 0.3
      await pintarRelva(x, res, z, (a, b) => suave(0.5, 0.66, fbm(a / 9 + 7, b / 9 + 31, 2, 346)), naClareira)
      pintarPedras(x, res, z, 0.3, '#a9a69a', (a, b) => ateATrilha(a, b) > 0.5 && ateATrilha(a, b) < 1.6)
      mobiliar(x, res, z, lista)
      await respiro()
      await andarDeBaixo(x, res, z, lista)
      await asVelhas(x, res, z, lista)
      // O sol que vaza por cima, em manchas largas.
      for (let j = floor(z.y / 21) - 1; j <= (z.y + z.h) / 21 + 1; j += 1) for (let i = floor(z.x / 21) - 1; i <= (z.x + z.w) / 21 + 1; i += 1) {
        const [a, b, r] = [(i + sorte(i, j, 347)) * 21, (j + sorte(i, j, 348)) * 21, max(6, sorte(i, j, 349) * 15)]
        if (sorte(i, j, 350) > 0.45 && naCaixa(a, b, r, z)) mancha(x, a, b, r, r * 0.75, '#fff3b0', 0.13)
        else if (naCaixa(a, b, r, z)) mancha(x, a, b, r, r * 0.8, '#16302c', 0.13)
      }
    },
  }
}
