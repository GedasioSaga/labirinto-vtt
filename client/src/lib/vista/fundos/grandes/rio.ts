/**
 * O RIO DE UM MAPA INTEIRO: um rio só, que faz curva e muda de largura, com praia do lado de dentro da curva, uma ilhota, pedras
 * e juncos, entre campo e mata. A correnteza acompanha o leito.
 */
import { alfa, bola, COR, fio, limitar, linha, mancha, mistura, noTom, pedra, pintar, respiro, rgb, sorteio, suave, type Ctx, type Ponto, type Rgb } from '../pincel'
import { misturar, PERTO, pintarBosque, pintarPedras, pintarRelva, pontoAPonto } from './mato'
import { fbm, folgaDoPlano, gradeDoCampo, naCaixa, ruido, sorte, type Caixa, type PlanoPintado } from './plano'

const { PI, sin, cos, floor, abs, exp, max, min, sqrt, tanh } = Math

/** O leito anda de `PASSO` em `PASSO` casas, e entra e sai bem longe da borda. */
const PASSO = 0.6
const ANTES_DA_BORDA = 26
const INCLINA = -0.2
/** Por onde ele cruza o meio do mapa, de cima para baixo. */
const PASSA_EM = 0.44
/** Meio comprimento da ilhota, em casas ao longo do leito. */
const MEIA_ILHOTA = 9.5

interface PontoCru {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly s: number
  readonly meia: number
}

interface PontoDoLeito extends PontoCru {
  readonly dobra: number
}

interface Lugar {
  /** A distância até a beira da água: negativa na água. */
  d: number
  /** O lado de dentro da curva, onde o rio larga areia (0 a 1). */
  dentro: number
  praia: number
  naIlhota: boolean
}

/** Quanto a fase anda no passo que sai de `s`. */
const viradaEm = (s: number): number => (PASSO / (36 + 92 * ruido(s / 76, 3.3, 11))) * PI * 2

/** O rumo do passo que sai de `s`: trecho quase reto, trecho que serpenteia, e um desvio largo por cima. O rio não vira cobra de seno. */
function rumoEm(s: number, fase: number): number {
  const forca = 0.12 + 1.5 * ruido(s / 61, 8.1, 12) ** 1.3
  const solto = forca * sin(fase) + 1.5 * (ruido(s / 88, 5.2, 16) - 0.5) + 0.5 * (ruido(s / 15, 1.7, 13) - 0.5)
  return INCLINA + 1.5 * tanh(solto / 1.5)
}

const meiaEm = (s: number): number => 3.4 + 3.3 * ruido(s / 34, 5.5, 14) + 0.9 * ruido(s / 9, 2.5, 15)

/** A curva dos rios de verdade: o rumo vai e volta como um seno, com passos e força que mudam pelo caminho. */
function tracarLeito(lado: number, folga: number): { leito: readonly PontoDoLeito[]; ilhota: number } {
  // A nascente é a do "Tamanho" 100%. Se o desenho vai mais longe, o rio também volta dali para trás: assim o "Tamanho" não muda o curso num mapa pequeno.
  const nascente = -folgaDoPlano(lado, 100) - ANTES_DA_BORDA
  const faseDaNascente = sorteio(7)() * PI * 2
  const adiante: PontoCru[] = []
  for (let x = nascente, y = 0, fase = faseDaNascente, s = 0; x < lado + folga + ANTES_DA_BORDA && adiante.length < 30000;) {
    fase += viradaEm(s)
    const rumo = rumoEm(s, fase)
    x += cos(rumo) * PASSO
    y += sin(rumo) * PASSO
    s += PASSO
    adiante.push({ x, y, rumo, s, meia: meiaEm(s) })
  }
  const paraTras: PontoCru[] = []
  for (let x = nascente, y = 0, fase = faseDaNascente, s = 0; x > -folga - ANTES_DA_BORDA && paraTras.length < 30000;) {
    const rumo = rumoEm(s - PASSO, fase)
    paraTras.push({ x, y, rumo, s, meia: meiaEm(s) })
    x -= cos(rumo) * PASSO
    y -= sin(rumo) * PASSO
    s -= PASSO
    fase -= viradaEm(s)
  }
  const crus = [...paraTras.reverse(), ...adiante]
  const doMeio = crus.reduce((a, b) => (abs(b.x - lado / 2) < abs(a.x - lado / 2) ? b : a))
  const sobe = lado * PASSA_EM - doMeio.y
  // A ilhota mora no trecho calmo mais perto do terço da direita: ali o rio abre.
  let ilhota = 0
  let nota = Infinity
  for (let i = 12; i < crus.length - 12; i += 1) {
    const q = abs(crus[i + 12].rumo - crus[i - 12].rumo) * 30 + abs(crus[i].x - lado * 0.8) * 0.35
    if (q < nota) { nota = q; ilhota = crus[i].s }
  }
  const leito = crus.map((q, i): PontoDoLeito => {
    const d = (q.s - ilhota) / 13
    return { ...q, y: q.y + sobe, dobra: (crus[min(crus.length - 1, i + 6)].rumo - crus[max(0, i - 6)].rumo) / 7.2, meia: q.meia + 3.2 * exp(-d * d) }
  })
  return { leito, ilhota }
}

/** A grade, de casa em casa (mais aberta num mapa gigante), com a distância ao leito: o resto só consulta, sem medir ponto a ponto. */
async function medirCampo(lado: number, folga: number, leito: readonly PontoDoLeito[]) {
  const { passo, n } = gradeDoCampo(lado + folga * 2)
  const [q, meia, dobra, s] = [new Float32Array(n * n), new Float32Array(n * n), new Float32Array(n * n), new Float32Array(n * n)]
  const longe2 = (t: number, a: number, b: number) => (leito[t].x - a) ** 2 + (leito[t].y - b) ** 2
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = (i - 1) * passo - folga
      const b = (j - 1) * passo - folga
      let perto = Infinity
      let k = 0
      for (let t = 0; t < leito.length; t += 6) { const d = longe2(t, a, b); if (d < perto) { perto = d; k = t } }
      for (let t = max(0, k - 6); t < min(leito.length, k + 7); t += 1) { const d = longe2(t, a, b); if (d <= perto) { perto = d; k = t } }
      const p = leito[k]
      const lateral = -(a - p.x) * sin(p.rumo) + (b - p.y) * cos(p.rumo)
      const o = j * n + i
      q[o] = (lateral < 0 ? -1 : 1) * sqrt(perto)
      meia[o] = p.meia
      dobra[o] = p.dobra
      s[o] = p.s + (a - p.x) * cos(p.rumo) + (b - p.y) * sin(p.rumo)
    }
    if (j % 8 === 0) await respiro()
  }
  const ler = (v: Float32Array, a: number, b: number): number => {
    const u = limitar((a + folga) / passo + 1, 0, n - 1.001)
    const w = limitar((b + folga) / passo + 1, 0, n - 1.001)
    const i = floor(u)
    const j = floor(w)
    const f = u - i
    const g = w - j
    const o = j * n + i
    return (v[o] * (1 - f) + v[o + 1] * f) * (1 - g) + (v[o + n] * (1 - f) + v[o + n + 1] * f) * g
  }
  return { q: (a: number, b: number) => ler(q, a, b), meia: (a: number, b: number) => ler(meia, a, b), dobra: (a: number, b: number) => ler(dobra, a, b), s: (a: number, b: number) => ler(s, a, b) }
}

/** Fundo escuro no meio, raso claro na beira: a água por distância até a margem. */
const degrausDaAgua = (cor: string): readonly (readonly [number, Rgb])[] =>
  [[0, noTom(cor, 0.13, -0.03)], [0.5, noTom(cor, 0.075)], [1.3, noTom(cor, 0.025)], [2.6, cor], [4.6, noTom(cor, -0.045)], [8, noTom(cor, -0.075)]].map(([d, h]) => [Number(d), rgb(String(h))])

export async function criarRio(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  const folga = folgaDoPlano(lado, tamanho)
  const { leito, ilhota } = tracarLeito(lado, folga)
  const campo = await medirCampo(lado, folga, leito)
  const AGUA = degrausDaAgua(cor)
  const TOM = {
    luz: rgb(COR.gramaLuz), base: rgb(COR.grama), som: rgb(COR.gramaSom), seca: rgb('#b9c585'), palha: rgb('#cbbf84'), viva: rgb('#7db873'), sob: rgb('#5c9160'),
    areia: rgb('#dcc394'), areiaSom: rgb('#c0a06c'), molhada: rgb('#96805a'), barranco: rgb('#7f9f62'), espuma: rgb('#e8f4f0'),
  }
  const saida: Lugar = { d: 0, dentro: 0, praia: 0, naIlhota: false }

  /** Devolve sempre o mesmo objeto: é lido e largado, milhões de vezes. */
  const lugar = (a: number, b: number, miudo = false): Lugar => {
    const q = campo.q(a, b)
    const meia = campo.meia(a, b)
    // Some no meio do leito: ali os dois lados se encontram, e a conta não pode dar salto.
    const dentro = limitar(campo.dobra(a, b) * (q < 0 ? -1 : 1) * 13, 0, 1) * suave(0.1, 0.85, abs(q) / meia)
    let d = abs(q) - meia + dentro * 1.5 + (fbm(a / 3.4, b / 3.4, 2, 21) - 0.5) * 1.7
    if (miudo) d += (ruido(a * 1.7, b * 1.7, 24) - 0.5) * 0.26
    saida.naIlhota = false
    // Para além das pontas e dos lados dela a conta segue, pela distância: parar em 1 cortava o fundo da água em linha reta.
    if (abs(q) < 12) {
      const s = (campo.s(a, b) - ilhota) / MEIA_ILHOTA
      if (abs(s) < 2) {
        const t = limitar(s, -1, 1)
        const seco = 2.3 * sqrt(1 - t * t) - sqrt((q - 0.3 * sin(t * 4)) ** 2 + ((s - t) * MEIA_ILHOTA) ** 2) + (fbm(a / 2.2, b / 2.2, 2, 26) - 0.5) * 1.1
        if (seco > d) { d = seco; saida.naIlhota = true }
      }
    }
    saida.d = d
    saida.dentro = dentro
    saida.praia = saida.naIlhota ? 0.8 : 0.75 + dentro * 2.5 + ruido(a / 5, b / 5, 22) * 0.6
    return saida
  }
  /** Manchas grandes, de tamanhos bem diferentes. */
  const mata = (a: number, b: number) => suave(0.5, 0.6, fbm(a / 52 + 3, b / 52 + 1, 3, 31) * 0.72 + fbm(a / 17, b / 17, 3, 34) * 0.28 + 0.02)
  const seco = (a: number, b: number) => suave(0.48, 0.72, fbm(a / 38 + 40, b / 38 + 12, 3, 37))
  const flores = (a: number, b: number) => suave(0.6, 0.72, fbm(a / 15 + 7, b / 15 + 31, 3, 41))

  const tom = [0, 0, 0]
  const chao = (miudo: boolean) => (a: number, b: number, sai: number[]): void => {
    const { d, praia, dentro } = lugar(a, b, miudo)
    if (d < 0) {
      const f = -d * (1 - dentro * 0.35)
      let k = 0
      while (k < AGUA.length - 2 && AGUA[k + 1][0] < f) k += 1
      const t = limitar((f - AGUA[k][0]) / (AGUA[k + 1][0] - AGUA[k][0]), 0, 1)
      misturar(AGUA[k][1], AGUA[k + 1][1], t * t * (3 - 2 * t), sai)
      const v = (fbm(a / 7, b / 7, 3, 51) - 0.5) * 26
      for (let i = 0; i < 3; i += 1) sai[i] += v
      // A espuma fina onde a água encosta.
      if (d > -0.16) misturar([sai[0], sai[1], sai[2]], TOM.espuma, 0.5 * suave(-0.16, -0.05, d), sai)
      return
    }
    const g = fbm(a / 9, b / 9, 4, 52)
    const secura = seco(a, b)
    const longe = suave(2, 13, d)
    misturar(TOM.base, g > 0.5 ? TOM.luz : TOM.som, suave(0, 0.26, abs(g - 0.5)) * 0.95, tom)
    const por = (cor: Readonly<Rgb>, t: number) => { for (let i = 0; i < 3; i += 1) tom[i] += (cor[i] - tom[i]) * t }
    por(TOM.seca, secura * longe * 0.85)
    por(TOM.palha, suave(0.6, 1, secura) * suave(0.5, 0.7, fbm(a / 6 + 9, b / 6, 2, 53)) * longe * 0.5)
    por(TOM.viva, (1 - longe) * 0.5)
    por(TOM.sob, mata(a, b) * 0.8)
    if (d < praia + 0.7) {
      const t = d / praia
      const areia: Rgb = [0, 0, 0]
      if (t < 1) {
        misturar(TOM.areiaSom, TOM.areia, suave(0.1, 0.55, t + (fbm(a / 1.6, b / 1.6, 2, 54) - 0.5) * 0.5), areia)
        misturar(TOM.molhada, areia, suave(0.02, 0.22, d), sai)
        return
      }
      // O degrau de terra onde a grama começa.
      misturar(TOM.barranco, [tom[0], tom[1], tom[2]], suave(0, 0.7, d - praia), areia)
      misturar(areia, TOM.areiaSom, d - praia < 0.12 ? 0.6 : 0, sai)
      return
    }
    sai[0] = tom[0]
    sai[1] = tom[1]
    sai[2] = tom[2]
  }

  /** Um ponto ao lado do leito, a `o` casas do meio dele. */
  const aoLado = (p: PontoDoLeito, o: number): [number, number] => [p.x - sin(p.rumo) * o, p.y + cos(p.rumo) * o]

  function pedrinhas(x: Ctx, z: Caixa): void {
    const CORES = ['#9c8a68', '#cdb78c', '#8c8272', '#e6d3a6'] as const
    for (let j = floor(z.y * 4); j < (z.y + z.h) * 4; j += 1) for (let i = floor(z.x * 4); i < (z.x + z.w) * 4; i += 1) {
      if (sorte(i, j, 12) < 0.55) continue
      const a = (i + sorte(i, j, 13)) / 4
      const b = (j + sorte(i, j, 14)) / 4
      const l = lugar(a, b, true)
      if (l.d < 0.05 || l.d > l.praia - 0.05) continue
      x.fillStyle = CORES[floor(sorte(i, j, 15) * 4)] ?? CORES[0]
      x.beginPath()
      x.ellipse(a, b, 0.035 + sorte(i, j, 16) * 0.05, 0.03 + sorte(i, j, 17) * 0.03, sorte(i, j, 18) * 3, 0, PI * 2)
      x.fill()
    }
  }

  /** A correnteza: fios que acompanham as curvas do leito. */
  async function correnteza(x: Ctx, res: number, z: Caixa): Promise<void> {
    const claro = mistura(noTom(cor, 0.3), '#ffffff', 0.35)
    for (let i = 0; i < leito.length * 2.6; i += 1) {
      const k0 = floor(sorte(i, 1, 20) * (leito.length - 14))
      if (!naCaixa(leito[k0].x, leito[k0].y, 16, z)) continue
      const faixa = (sorte(i, 2, 21) - 0.5) * 1.72
      const n = 3 + floor(sorte(i, 3, 22) * 9)
      const pontos: Ponto[] = []
      for (let k = 0; k <= n; k += 1) {
        const q = leito[min(leito.length - 1, k0 + k)]
        const [a, b] = aoLado(q, faixa * q.meia + 0.14 * sin(k * 0.7 + i))
        if (lugar(a, b).d > -0.45) break
        pontos.push([a, b])
      }
      if (pontos.length > n) fio(x, pontos, alfa(claro, 0.13 + sorte(i, 4, 23) * 0.3), res > PERTO ? 0.03 + sorte(i, 5, 24) * 0.05 : 0.1)
      if (i % 40 === 0) await respiro()
    }
  }

  /** Pedras no rio, com a água abrindo no sentido da corrente. */
  function pedrasNoRio(x: Ctx, res: number, z: Caixa): void {
    for (let i = 0; i < leito.length; i += 9) {
      const p = leito[i]
      if (sorte(i, 7, 25) < 0.45 || !naCaixa(p.x, p.y, 12, z)) continue
      const [a, b] = aoLado(p, (sorte(i, 8, 26) - 0.5) * 1.5 * p.meia)
      const q = 0.24 + sorte(i, 9, 27) ** 2 * 0.62
      if (lugar(a, b).d > -0.7) continue
      x.save()
      x.translate(a, b)
      x.rotate(p.rumo)
      for (const s of [-1, 1]) fio(x, [[-q * 1.35, s * q * 0.12], [-q * 1.05, s * q * 0.95], [q * 0.4, s * q * 1.35], [q * 2.2, s * q * 1.5], [q * 3.6, s * q * 1.25]], alfa('#f2fbfb', 0.5), 0.05)
      x.restore()
      mancha(x, a + q * 0.3, b + q * 0.4, q * 1.6, q * 1.2, noTom(cor, -0.16), 0.6)
      pedra(x, res, a, b, q, '#a9a69a', 860 + i)
    }
  }

  function nenufar(x: Ctx, res: number, i: number, k: number, a: number, b: number): void {
    const q = 0.24 + sorte(i, k, 33) * 0.2
    const vira = sorte(i, k, 34) * 6
    mancha(x, a + 0.08, b + 0.12, q * 1.2, q, noTom(cor, -0.18), 0.6)
    x.beginPath()
    x.moveTo(a, b)
    x.arc(a, b, q, vira, vira + PI * 1.8)
    x.closePath()
    pintar(x, res, '#6fae62', { traco: 0.035 })
    if (sorte(i, k, 35) <= 0.7) return
    for (let t = 0; t < 5; t += 1) {
      bola(x, a + cos(t * 1.26) * 0.09, b + sin(t * 1.26) * 0.09, 0.065)
      x.fillStyle = t % 2 === 0 ? '#f6dbe6' : '#eeb9d0'
      x.fill()
    }
  }

  function touceira(x: Ctx, i: number, k: number, a: number, b: number): void {
    for (let t = 0; t < 9; t += 1) {
      const e = a + (sorte(t, i + k, 36) - 0.5) * 1.1
      const g = b + (sorte(t, i - k, 37) - 0.5) * 0.5
      const vai = (sorte(t + k, i, 38) - 0.35) * 0.5
      linha(x, [[e, g], [e + vai * 0.5, g - 0.35], [e + vai, g - 0.6 - sorte(t, k + i, 39) * 0.3]], sorte(t, i * 2 + k, 40) > 0.4 ? '#5c8f4e' : '#86b56a', 0.06)
      if (t % 4 === 0) linha(x, [[e + vai, g - 0.55], [e + vai * 1.1, g - 0.85]], '#8a5f3c', 0.11)
    }
  }

  /** Juncos e nenúfares: juntos, num trecho e noutro da beira, nunca em fila. */
  function beira(x: Ctx, res: number, z: Caixa): void {
    for (let i = 0; i < leito.length; i += 3) {
      const p = leito[i]
      if (ruido(i / 13, 4.4, 71) < 0.62 || !naCaixa(p.x, p.y, 14, z)) continue
      const lado = ruido(i / 40, 9.4, 72) > 0.5 ? 1 : -1
      for (let k = 0; k < 5; k += 1) {
        if (sorte(i, k, 28) < 0.5) continue
        // Anda da água para a terra até achar a beira.
        let o = p.meia - 3
        while (o < p.meia + 3 && lugar(...aoLado(p, o * lado)).d < 0) o += 0.15
        const junco = sorte(i, k, 29) > 0.4
        const [a0, b0] = aoLado(p, (o + (junco ? (sorte(i, k, 30) - 0.7) * 0.7 : -0.7 - sorte(i, k, 30) * 1.1)) * lado)
        const a = a0 + (sorte(k, i, 31) - 0.5) * 1.6
        const b = b0 + (sorte(k, i, 32) - 0.5) * 0.8
        if (junco) touceira(x, i, k, a, b)
        else if (lugar(a, b).d <= -0.35) nenufar(x, res, i, k, a, b)
      }
    }
  }

  return {
    folga,
    async pintarRegiao(x, res, z) {
      const perto = res > PERTO
      await pontoAPonto(x, z, perto ? min(10, res) : res * 0.5, chao(perto))
      // Só a faixa da beira pede o ponto fino: a margem fica nítida e o resto sai barato.
      const q = perto ? 2.5 : 10
      for (let j = 0; j < z.h; j += q) for (let i = 0; i < z.w; i += q) {
        const l = lugar(z.x + i + q / 2, z.y + j + q / 2)
        if (perto ? l.d > -2.2 && l.d < l.praia + 2.6 : l.d < 11) await pontoAPonto(x, { x: z.x + i, y: z.y + j, w: q, h: q }, perto ? min(30, res) : res, chao(perto))
      }
      await pintarRelva(x, res, z, flores, (a, b) => { const l = lugar(a, b); return l.d >= l.praia + 0.4 && mata(a, b) <= 0.7 })
      if (perto) pedrinhas(x, z)
      await respiro()
      await correnteza(x, res, z)
      pedrasNoRio(x, res, z)
      await respiro()
      beira(x, res, z)
      await respiro()
      pintarPedras(x, res, z, 0.14, '#aaa79a', (a, b) => { const l = lugar(a, b); return l.d >= l.praia + 0.5 })
      await pintarBosque(x, res, z, { mata, cabe: (a, b, r) => { const l = lugar(a, b); return l.d >= (l.naIlhota ? 0.8 : l.praia + r * 0.55) } })
    },
  }
}
