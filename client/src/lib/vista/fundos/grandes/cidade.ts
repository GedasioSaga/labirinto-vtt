/**
 * A CIDADE DE UM MAPA INTEIRO: uma avenida, ruas largas e estreitas que fazem curva, quarteirões todos diferentes com casas de frente
 * para a rua e quintal no meio, uma praça com fonte e feira, uma igreja, armazéns e jardins. Longe do meio ela rareia em hortas e pomares.
 *
 * Onde fica cada rua e cada casa é de `ruas.ts`; aqui se pinta. A cor escolhida é a dos telhados.
 */
import { alfa, bola, caixa, COR, lampiao, linha, mancha, mistura, noTom, pintar, poligono, respiro, rgb, sorteio, suave, tons, type Ctx, type Ponto } from '../pincel'
import { pedirCopas } from './copas'
import { misturar, PERTO, pontoAPonto } from './mato'
import { fbm, folgaDoPlano, naCaixa, sorte, type Caixa, type PlanoPintado } from './plano'
import { CALCADA, campoEm, casasDoQuarteirao, entortar, quarteiraoPerto, repartir, TORCE_ATE, voltar, type Casa, type Quarteirao } from './ruas'
import { pintarTelhado, type JeitoDoTelhado } from './telhados'

const { PI, atan2, ceil, cos, floor, hypot, max, min, sin } = Math

/** A praça mora perto do meio, mas fora do veículo. */
const PRACA_PERTO_DE = [16, -14] as const
const QUARTEIROES_GUARDADOS = 3000
/** Até onde vai a sombra da casa mais alta, com o traço, em casas. */
const SOMBRA_DA_CASA = 2

type Uso = 'casas' | 'armazens' | 'jardim' | 'praca' | 'igreja' | 'horta' | 'pomar' | 'pasto'

interface NoMapa {
  readonly q: Quarteirao
  readonly uso: Uso
  readonly campo: number
  /** O contorno pela beira da rua, e o miolo depois da calçada. */
  readonly fora: readonly Ponto[]
  readonly dentro: readonly Ponto[]
  readonly meio: Ponto
  readonly raio: number
  readonly luzes: readonly Ponto[]
}

const RUA = { base: rgb('#a89e8d'), claro: rgb('#c0b6a3'), som: rgb('#8b8273'), terra: rgb('#c5a177') } as const

export async function criarCidade(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  const folga = folgaDoPlano(lado, tamanho)
  const centro = lado / 2
  const copas = await pedirCopas([{ cor: '#5f9c55', claro: '#83bb6a' }, { cor: COR.folhaEscura, claro: COR.folha }, { cor: '#80995a', claro: '#a5b873' }], ['redonda', 'larga', 'moita'])
  const praca = quarteiraoPerto(...PRACA_PERTO_DE)
  const igreja = quarteiraoPerto(praca.u1 + 6, (praca.v0 + praca.v1) / 2, praca)
  // Cada bairro puxa para um tom, sempre a partir da cor dos telhados: sorteado casa a casa, viraria confete.
  const TELHAS = [cor, noTom(cor, 0.05, -0.04, 7), noTom(cor, -0.06, 0, -5), mistura(cor, COR.telhaMadeira, 0.55), mistura(cor, COR.telhaAzulClara, 0.7), mistura(cor, COR.telhaVerde, 0.55)] as const

  const noMapa = (u: number, v: number): Ponto => { const [a, b] = voltar(u, v); return [a + centro, b + centro] }
  const contorno = (u0: number, v0: number, u1: number, v1: number): readonly Ponto[] => {
    const pts: Ponto[] = []
    const lado4 = (de: Ponto, ate: Ponto): void => {
      const n = max(1, ceil(hypot(ate[0] - de[0], ate[1] - de[1]) / 3))
      for (let k = 0; k < n; k += 1) pts.push(noMapa(de[0] + ((ate[0] - de[0]) * k) / n, de[1] + ((ate[1] - de[1]) * k) / n))
    }
    lado4([u0, v0], [u1, v0])
    lado4([u1, v0], [u1, v1])
    lado4([u1, v1], [u0, v1])
    lado4([u0, v1], [u0, v0])
    return pts
  }
  const usoDe = (q: Quarteirao, campo: number): Uso => {
    if (q.semente === praca.semente) return 'praca'
    if (q.semente === igreja.semente) return 'igreja'
    const g = sorte(q.semente % 65521, 1, 820)
    if (sorte(q.semente % 65521, 2, 821) < campo) return g < 0.4 ? 'horta' : g < 0.68 ? 'pomar' : 'pasto'
    const curto = min(q.u1 - q.u0, q.v1 - q.v0)
    return g < 0.075 && curto > 9 ? 'armazens' : g < 0.15 ? 'jardim' : 'casas'
  }
  /** Os lampiões ficam na calçada das ruas largas, da avenida e da praça. */
  const luzesDe = (q: Quarteirao, uso: Uso, campo: number): readonly Ponto[] => {
    const saida: Ponto[] = []
    if (campo > 0.4) return saida
    for (const [l, meia] of q.ruas.entries()) {
      if (meia < 1.5 && uso !== 'praca') continue
      const deitada = l === 1 || l === 3
      const [de, ate] = deitada ? [q.u0, q.u1] : [q.v0, q.v1]
      const n = max(1, floor((ate - de) / 9))
      for (let k = 0; k < n; k += 1) {
        const s = de + ((k + 0.5 + (sorte(q.semente % 65521, k + l * 9, 822) - 0.5) * 0.3) / n) * (ate - de)
        const fora = [q.u0 + 0.3, q.v0 + 0.3, q.u1 - 0.3, q.v1 - 0.3][l]
        saida.push(deitada ? noMapa(s, fora) : noMapa(fora, s))
      }
    }
    return saida
  }

  const guardados = new Map<number, NoMapa>()
  function porNoMapa(q: Quarteirao): NoMapa {
    const guardado = guardados.get(q.semente)
    if (guardado !== undefined) return guardado
    const meio = noMapa((q.u0 + q.u1) / 2, (q.v0 + q.v1) / 2)
    const campo = campoEm(meio[0] - centro, meio[1] - centro)
    const uso = usoDe(q, campo)
    const fora = contorno(q.u0, q.v0, q.u1, q.v1)
    const c = CALCADA
    const novo: NoMapa = { q, uso, campo, fora, dentro: contorno(q.u0 + c, q.v0 + c, q.u1 - c, q.v1 - c), meio, raio: max(...fora.map(([a, b]) => hypot(a - meio[0], b - meio[1]))), luzes: luzesDe(q, uso, campo) }
    if (guardados.size > QUARTEIROES_GUARDADOS) guardados.clear()
    guardados.set(q.semente, novo)
    return novo
  }
  const daCaixa = (z: Caixa, margem: number): readonly NoMapa[] => {
    const m = TORCE_ATE + margem
    return repartir({ x: z.x - centro - m, y: z.y - centro - m, w: z.w + m * 2, h: z.h + m * 2 }).map(porNoMapa).filter((n) => naCaixa(n.meio[0], n.meio[1], n.raio + margem, z)).sort((p, q) => p.meio[1] + p.meio[0] * 0.5 - q.meio[1] - q.meio[0] * 0.5)
  }

  /** O calçamento: pedra por pedra de perto, só a mancha de longe; na saída da cidade, terra. */
  const chaoDaRua = (comPedra: boolean) => (a: number, b: number, sai: number[]): void => {
    const [p, q] = [a - centro, b - centro]
    const g = fbm(a / 5, b / 5, 3, 823)
    misturar(RUA.base, g > 0.5 ? RUA.claro : RUA.som, suave(0, 0.3, Math.abs(g - 0.5)) * 0.6, sai)
    const terra = campoEm(p, q)
    if (comPedra && terra < 0.9) {
      const [u, v] = entortar(p, q)
      const fiada = floor(v / 0.42)
      const pedra = u / 0.62 + (fiada % 2) * 0.5
      const [dx, dy] = [pedra - floor(pedra), v / 0.42 - fiada]
      const fresta = min(dx * 0.62, (1 - dx) * 0.62, dy * 0.42, (1 - dy) * 0.42)
      const claro = (0.9 + sorte(floor(pedra), fiada, 824) * 0.2) * (0.78 + 0.22 * suave(0.01, 0.075, fresta)) * (1.04 - dy * 0.07)
      const quanto = 1 - terra
      for (let i = 0; i < 3; i += 1) sai[i] *= 1 + (claro - 1) * quanto
    }
    if (terra > 0) for (let i = 0; i < 3; i += 1) sai[i] += (RUA.terra[i] * (0.9 + g * 0.2) - sai[i]) * terra
  }

  const GRAMAS = [COR.gramaSom, COR.grama, mistura(COR.grama, '#b9c585', 0.4)] as const
  const gramaDe = (n: NoMapa): string => GRAMAS[floor(sorte(n.q.semente % 65521, 3, 825) * 3)] ?? COR.gramaSom

  /** O chão de um quarteirão: a calçada com o meio-fio, e o que há no miolo. */
  function base(x: Ctx, res: number, n: NoMapa): void {
    const perto = res > PERTO
    if (n.uso === 'horta' || n.uso === 'pomar' || n.uso === 'pasto') return campo(x, res, n)
    const pedra = n.campo > 0.55 ? mistura(COR.pracaSom, '#c5a177', 0.5) : COR.praca
    poligono(x, n.fora)
    x.strokeStyle = 'rgba(52,42,40,.42)'
    x.lineWidth = 0.34
    x.lineJoin = 'round'
    x.stroke()
    x.fillStyle = pedra
    x.fill()
    x.strokeStyle = tons(COR.pedra).luz
    x.lineWidth = max(0.12, 0.5 / res)
    x.stroke()
    if (perto) {
      // As lajes da calçada: uma junta a cada casa e pouco.
      const { u0, v0, u1, v1 } = n.q
      x.strokeStyle = alfa(tons(COR.pracaSom).traco, 0.35)
      x.lineWidth = 0.035
      x.beginPath()
      const junta = (de: Ponto, ate: Ponto): void => { x.moveTo(...noMapa(...de)); x.lineTo(...noMapa(...ate)) }
      for (let u = u0 + 1; u < u1 - 0.5; u += 1.15) { junta([u, v0], [u, v0 + CALCADA]); junta([u, v1 - CALCADA], [u, v1]) }
      for (let v = v0 + 1; v < v1 - 0.5; v += 1.15) { junta([u0, v], [u0 + CALCADA, v]); junta([u1 - CALCADA, v], [u1, v]) }
      x.stroke()
    }
    if (n.uso === 'praca') return
    poligono(x, n.dentro)
    x.fillStyle = n.uso === 'armazens' ? mistura(COR.pracaSom, '#b08e68', 0.5) : gramaDe(n)
    x.fill()
    x.save()
    x.clip()
    const r = sorteio(n.q.semente)
    for (let k = 0; k < 7; k += 1) mancha(x, n.meio[0] + (r() - 0.5) * n.raio * 1.5, n.meio[1] + (r() - 0.5) * n.raio * 1.5, 1.2 + r() * 3.4, 1 + r() * 2.6, r() > 0.5 ? tons(gramaDe(n)).luz : tons(gramaDe(n)).som, 0.3)
    if (n.uso === 'casas') for (let k = 0; k < 3; k += 1) mancha(x, n.meio[0] + (r() - 0.5) * n.raio, n.meio[1] + (r() - 0.5) * n.raio, 1.4 + r() * 1.6, 1 + r(), '#c9a57a', 0.6, 0.6)
    x.restore()
  }

  /** Os quarteirões de fora da cidade: horta em canteiros, pomar e pasto. */
  function campo(x: Ctx, res: number, n: NoMapa): void {
    const s = n.q.semente % 65521
    const { u0, v0, u1, v1 } = n.q
    const chao = n.uso === 'horta' ? (sorte(s, 4, 826) > 0.5 ? '#bf9a6c' : '#cdb57c') : gramaDe(n)
    poligono(x, n.fora)
    x.strokeStyle = alfa('#6f7f4c', 0.55)
    x.lineWidth = 0.7
    x.lineJoin = 'round'
    x.stroke()
    x.fillStyle = chao
    x.fill()
    if (n.uso !== 'horta') return
    const [risco, claro] = sorte(s, 5, 827) > 0.4 ? ['#78ab61', '#98c67f'] : ['#a2774e', '#d1a97d']
    const deitado = u1 - u0 > v1 - v0
    const [de, ate, p, q] = deitado ? [v0, v1, u0, u1] : [u0, u1, v0, v1]
    for (let k = de + 1; k < ate - 0.6; k += res > 4 ? 1.1 : 1.9) {
      const pts = Array.from({ length: 6 }, (_, i): Ponto => { const m = p + 0.8 + ((q - p - 1.6) * i) / 5; return deitado ? noMapa(m, k) : noMapa(k, m) })
      linha(x, pts, risco, 0.5, 'butt')
      linha(x, pts.map(([a, b]): Ponto => [a - 0.05, b - 0.1]), alfa(claro, 0.8), 0.22, 'butt')
    }
  }

  function casa(x: Ctx, res: number, z: Caixa, n: NoMapa, c: Casa, jeito?: JeitoDoTelhado, tinta?: string): void {
    const [um, vm] = [c.u + c.w / 2, c.v + c.h / 2]
    const [cx, cy] = noMapa(um, vm)
    const [e, d] = [noMapa(c.u, vm), noMapa(c.u + c.w, vm)]
    const [t, p] = [noMapa(um, c.v), noMapa(um, c.v + c.h)]
    const [w, h] = [hypot(d[0] - e[0], d[1] - e[1]), hypot(p[0] - t[0], p[1] - t[1])]
    // Do meio até a ponta, com a sombra: um armazém tem 13 casas daí até a beira, e o bloco que só pega a ponta também o pinta.
    if (!naCaixa(cx, cy, hypot(w, h) / 2 + SOMBRA_DA_CASA, z)) return
    const s = (m: number): number => sorte(n.q.semente % 65521, c.n, m)
    const bairro = fbm(cx / 45 + 3, cy / 45 + 8, 2, 828)
    const doBairro = bairro < 0.4 ? 2 : bairro < 0.52 ? 0 : bairro < 0.62 ? 3 : 4
    const outra = s(829)
    const telha = tinta ?? TELHAS[outra < 0.56 ? doBairro : outra < 0.72 ? 0 : outra < 0.86 ? 1 : outra < 0.95 ? 3 : 5] ?? cor
    const feitio = jeito ?? (s(830) < 0.52 ? 'duasAguas' : s(830) < 0.9 ? 'quatroAguas' : 'terraco')
    pintarTelhado(x, res, { cx, cy, w, h, giro: atan2(d[1] - e[1], d[0] - e[0]), cor: noTom(telha, (s(831) - 0.5) * 0.07), semente: floor(s(832) * 90000), jeito: feitio, alto: 1 + s(833) * 0.7, chamine: res > PERTO && s(834) > 0.5 })
  }

  function arvoresSoltas(x: Ctx, res: number, n: NoMapa, quantas: number, aperta: number, r0: number, r1: number): void {
    const { u0, v0, u1, v1, semente } = n.q
    for (let k = 0; k < quantas; k += 1) {
      const s = (m: number): number => sorte(semente % 65521, k, m)
      const [a, b] = noMapa((u0 + u1) / 2 + (s(835) - 0.5) * (u1 - u0 - aperta), (v0 + v1) / 2 + (s(836) - 0.5) * (v1 - v0 - aperta))
      copas.por(x, res, floor(s(837) * 3), s(838) > 0.75 ? 'moita' : 'redonda', s(839), a, b, r0 + s(840) * (r1 - r0))
    }
  }

  function fonte(x: Ctx, a: number, b: number, r: number): void {
    mancha(x, a + 0.4, b + 0.5, r * 1.3, r * 1.25, '#3b322e', 0.4, 0.7)
    for (const [q, tinta] of [[1, tons(COR.pedra).traco], [0.95, COR.pedra], [0.78, tons(COR.pedra).som], [0.74, '#5f9db4']] as const) { bola(x, a, b, r * q); x.fillStyle = tinta; x.fill() }
    mancha(x, a - r * 0.2, b - r * 0.22, r * 0.5, r * 0.42, '#d8f0f4', 0.6)
    x.strokeStyle = 'rgba(232,248,250,.65)'
    x.lineWidth = 0.05
    for (const q of [0.6, 0.45]) { bola(x, a, b, r * q); x.stroke() }
    for (const [q, tinta] of [[0.26, tons(COR.pedra).traco], [0.22, COR.pedra], [0.11, '#d8f0f4']] as const) { bola(x, a, b, r * q); x.fillStyle = tinta; x.fill() }
  }

  /** Uma barraca de feira listrada, com o que ela vende ao lado. */
  function barraca(x: Ctx, res: number, a: number, b: number, giro: number, tinta: string, n: number): void {
    x.save()
    x.translate(a, b)
    x.rotate(giro)
    caixa(x, -1.15, -0.65, 2.3, 1.3, 0.1)
    pintar(x, res, tinta, { traco: 0.07, sombra: 0.22 })
    x.fillStyle = alfa(COR.reboco, 0.9)
    for (let i = 0; i < 4; i += 1) x.fillRect(-1 + i * 0.56, -0.61, 0.28, 1.22)
    x.fillStyle = 'rgba(40,26,30,.18)'
    x.fillRect(-1.12, 0.1, 2.24, 0.52)
    for (const [p, q] of [[1.6, -0.3], [1.66, 0.34]] as const) {
      bola(x, p, q, 0.27)
      pintar(x, res, COR.madeira, { traco: 0.05, sombra: 0.1 })
      bola(x, p, q, 0.17)
      x.fillStyle = [COR.ocre, '#7fa862', '#b85f52'][floor(sorte(n, floor(q * 9 + 5), 841) * 3)] ?? COR.ocre
      x.fill()
    }
    x.restore()
  }

  function aPraca(x: Ctx, res: number, n: NoMapa): void {
    const { u0, v0, u1, v1 } = n.q
    const [um, vm, mu, mv] = [(u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2, (v1 - v0) / 2]
    const [a, b] = n.meio
    // O desenho do piso: anéis de pedra em volta da fonte e raios até a beira.
    poligono(x, n.dentro)
    x.save()
    x.clip()
    for (let k = 7; k > 0; k -= 1) { bola(x, a, b, k * 1.25 + 1.2); x.fillStyle = k % 2 === 0 ? mistura(COR.praca, '#fff4da', 0.35) : mistura(COR.praca, COR.pracaSom, 0.75); x.fill() }
    for (let k = 0; k < 16; k += 1) linha(x, [[a, b], [a + cos((k / 16) * PI * 2) * 24, b + sin((k / 16) * PI * 2) * 24]], alfa(tons(COR.pracaSom).traco, 0.3), 0.07, 'butt')
    x.restore()
    fonte(x, a, b, 2)
    for (const [i, [p, q]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [-1, 0], [1, 0.05]] as const).entries()) {
      const [c, d] = noMapa(um + p * (mu - 1.9), vm + q * (mv - 1.9))
      bola(x, c, d, 1.25)
      x.fillStyle = tons(COR.pedra).som
      x.fill()
      bola(x, c, d, 1.08)
      x.fillStyle = COR.gramaSom
      x.fill()
      copas.por(x, res, i % 3, 'redonda', sorte(i, 4, 842), c, d, 1.25 + sorte(i, 5, 843) * 0.35)
    }
    const TINTAS = [COR.vinho, COR.telhaAzul, COR.ocre, '#5f8a5a'] as const
    const quantas = max(1, floor((mu * 2 - 5) / 3.6))
    for (let k = 0; k < quantas; k += 1) barraca(x, res, ...noMapa(um + ((k + 0.5) / quantas - 0.5) * (mu * 2 - 5.4), vm + mv - 1.7 - (k % 2) * 0.5), (sorte(k, 6, 844) - 0.5) * 0.2, TINTAS[k % 4], k)
  }

  /** A igreja: a nave, os braços e a torre, num adro de grama com árvores. */
  function aIgreja(x: Ctx, res: number, n: NoMapa): void {
    const { u0, v0, u1, v1 } = n.q
    const deitada = u1 - u0 >= v1 - v0
    const [comp, larg] = deitada ? [u1 - u0, v1 - v0] : [v1 - v0, u1 - u0]
    const [nave, meia] = [min(15, comp - 4.5), min(6.4, larg - 4)]
    const [e, f] = [noMapa(u0 + 1, (v0 + v1) / 2), noMapa(u1 - 1, (v0 + v1) / 2)]
    const giro = atan2(f[1] - e[1], f[0] - e[0]) + (deitada ? 0 : PI / 2)
    const no = (p: number, q: number): Ponto => [n.meio[0] + cos(giro) * p - sin(giro) * q, n.meio[1] + sin(giro) * p + cos(giro) * q]
    linha(x, [no(-comp / 2, 0), no(0, 0)], COR.praca, 2, 'butt')
    arvoresSoltas(x, res, n, 9, 2.4, 0.7, 1.2)
    const telha = mistura(cor, COR.telhaMadeira, 0.45)
    const por = (p: number, q: number, w: number, h: number, jeito: JeitoDoTelhado, tinta: string, alto: number): void => { const [cx, cy] = no(p, q); pintarTelhado(x, res, { cx, cy, w, h, giro, cor: tinta, semente: 8800 + floor(p * 10), jeito, alto }) }
    por(nave * 0.24, 0, 4.4, min(larg - 1.8, meia + 4.6), 'duasAguas', telha, 1.7)
    por(0, 0, nave, meia, 'duasAguas', telha, 2.1)
    por(nave / 2 + 0.7, 0, meia * 0.72, meia * 0.72, 'cone', telha, 1.6)
    const torre = min(4.6, meia * 0.8)
    por(-nave / 2 + torre * 0.36, 0, torre + 0.7, torre + 0.7, 'terraco', COR.pedra, 3.4)
    por(-nave / 2 + torre * 0.36, 0, torre, torre, 'quatroAguas', COR.telhaAzul, 0)
    const [tx, ty] = no(-nave / 2 + torre * 0.36, 0)
    linha(x, [[tx, ty - 0.62], [tx, ty + 0.62]], COR.latao, 0.17, 'butt')
    linha(x, [[tx - 0.42, ty - 0.2], [tx + 0.42, ty - 0.2]], COR.latao, 0.17, 'butt')
  }

  function armazens(x: Ctx, res: number, z: Caixa, n: NoMapa): void {
    const { u0, v0, u1, v1, semente } = n.q
    const deitado = u1 - u0 >= v1 - v0
    const [de, ate] = deitado ? [u0 + 1.2, u1 - 1.2] : [v0 + 1.2, v1 - 1.2]
    const quantos = max(1, floor((ate - de) / 8.5))
    const passo = (ate - de) / quantos
    for (let k = 0; k < quantos; k += 1) {
      const [p, w] = [de + k * passo + 0.35, passo - 0.9]
      const c: Casa = deitado ? { u: p, v: v0 + 1.2, w, h: v1 - v0 - 3.6, frente: 3, n: k } : { u: u0 + 1.2, v: p, w: u1 - u0 - 3.6, h: w, frente: 2, n: k }
      casa(x, res, z, n, c, 'duasAguas', mistura(COR.telhaMadeira, cor, sorte(semente % 65521, k, 845) * 0.5))
    }
    const r = sorteio(semente + 1)
    for (let k = 0; k < 9; k += 1) {
      const p = de + r() * (ate - de)
      const [a, b] = deitado ? noMapa(p, v1 - 1.7) : noMapa(u1 - 1.7, p)
      const q = 0.5 + r() * 0.4
      if (k % 3 === 0) { bola(x, a, b, q * 0.55); pintar(x, res, r() > 0.5 ? COR.madeira : '#58707a', { traco: 0.06, sombra: 0.14 }) } else { caixa(x, a - q / 2, b - q / 2, q, q, 0.05); pintar(x, res, COR.carvalho, { traco: 0.06, sombra: 0.14 }) }
    }
  }

  function jardim(x: Ctx, res: number, n: NoMapa): void {
    const { u0, v0, u1, v1, semente } = n.q
    const pontos = (v: (t: number) => number, deitado: boolean): Ponto[] => Array.from({ length: 13 }, (_, k): Ponto => { const t = k / 12; return deitado ? noMapa(u0 + 0.4 + (u1 - u0 - 0.8) * t, v(t)) : noMapa(v(t), v0 + 0.4 + (v1 - v0 - 0.8) * t) })
    const onda = (de: number, ate: number, f: number) => (t: number): number => (de + ate) / 2 + (ate - de) * 0.2 * sin(t * PI * 2 + f)
    const f = sorte(semente % 65521, 7, 846) * 6
    for (const [tinta, larg] of [[alfa('#8d7a55', 0.5), 1.5], ['#dcc79c', 1.2]] as const) { linha(x, pontos(onda(v0, v1, f), true), tinta, larg); linha(x, pontos(onda(u0, u1, f + 2), false), tinta, larg) }
    if (min(u1 - u0, v1 - v0) > 9) {
      const [a, b] = noMapa(u0 + (u1 - u0) * 0.72, v0 + (v1 - v0) * 0.27)
      mancha(x, a, b, 2.4, 1.9, '#6d8a56', 0.6, 0.8)
      for (const [rx, ry, tinta] of [[1.95, 1.4, '#93c3c6'], [1.6, 1.08, '#64a3b6']] as const) { x.beginPath(); x.ellipse(a, b, rx, ry, f, 0, PI * 2); x.fillStyle = tinta; x.fill() }
    }
    const area = (u1 - u0) * (v1 - v0)
    arvoresSoltas(x, res, n, floor(area / 13), 2, 0.75, 1.5)
  }

  function mobiliar(x: Ctx, res: number, z: Caixa, n: NoMapa): void {
    const { u0, v0, u1, v1 } = n.q
    const area = (u1 - u0) * (v1 - v0)
    if (n.uso === 'casas') {
      arvoresSoltas(x, res, n, floor(area / 38) + 1, 13, 0.6, 1.15)
      for (const c of casasDoQuarteirao(n.q)) casa(x, res, z, n, c)
    } else if (n.uso === 'armazens') armazens(x, res, z, n)
    else if (n.uso === 'jardim') jardim(x, res, n)
    else if (n.uso === 'praca') aPraca(x, res, n)
    else if (n.uso === 'igreja') aIgreja(x, res, n)
    else if (n.uso === 'pasto') arvoresSoltas(x, res, n, floor(area / 45), 2, 0.8, 1.7)
    else if (n.uso === 'pomar') {
      for (let v = v0 + 1.6; v < v1 - 1; v += 2.7) for (let u = u0 + 1.6; u < u1 - 1; u += 2.7) {
        const g = sorte(floor(u * 3), floor(v * 3), 847)
        if (g > 0.1) copas.por(x, res, n.q.semente % 3, 'redonda', g, ...noMapa(u + (g - 0.5) * 0.7, v + (sorte(floor(v * 3), floor(u * 3), 848) - 0.5) * 0.7), 0.85 + g * 0.3)
      }
    } else if (sorte(n.q.semente % 65521, 8, 849) > 0.6) casa(x, res, z, n, { u: u0 + 1.4, v: v0 + 1.4, w: 5.4, h: 4.2, frente: 1, n: 3 })
  }

  return {
    folga,
    async pintarRegiao(x, res, z) {
      const perto = res > PERTO
      await pontoAPonto(x, z, res > 20 ? 20 : perto ? min(12, res) : res * 0.4, chaoDaRua(perto))
      const lista = daCaixa(z, 6)
      for (const n of lista) { base(x, res, n); await respiro() }
      for (const n of lista) { mobiliar(x, res, z, n); await respiro() }
      if (res > 4) for (const n of lista) for (const [a, b] of n.luzes) if (naCaixa(a, b, 2, z)) lampiao(x, res, a, b)
    },
    acender(x, z, quanto) {
      x.save()
      x.globalCompositeOperation = 'screen'
      for (const n of daCaixa(z, 6)) for (const [a, b] of n.luzes) {
        if (!naCaixa(a, b, 5, z)) continue
        mancha(x, a, b, 4.2, 3.7, '#ffb45c', 0.42 * quanto, 0.3)
        mancha(x, a, b, 0.9, 0.75, '#ffe6b0', 0.75 * quanto, 0.4)
      }
      x.restore()
    },
  }
}
