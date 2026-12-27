/**
 * OS TRILHOS DE UM MAPA INTEIRO: uma linha dupla só, em curva larga, num descampado. De um lado sai um desvio até um galpão com
 * plataforma e vagões parados; uma estrada cruza a linha numa passagem de tábuas. Em volta, capim seco, moitas e capões ralos.
 */
import { alfa, bola, caixa, COR, lampiao, linha, mancha, mistura, pintar, poligono, respiro, rgb, suave, tabuas, tons, type Ctx, type Ponto, type Rgb } from '../pincel'
import { pisarNaCampina, tonsDaGrama } from './campina'
import { criarCaminho, noRumo } from './caminho'
import { pedirCopas } from './copas'
import { misturar, PERTO, pintarBosque, pintarPedras, pintarRelva, pontoAPonto } from './mato'
import { fbm, folgaDoPlano, naCaixa, ruido, sorte, type Caixa, type PlanoPintado } from './plano'
import { pintarTelhado } from './telhados'
import { BRITA, pintarTrilho, type Trilho } from './trilhoEmCurva'

const { PI, abs, floor, hypot, max, min } = Math

const ENTRE_AS_VIAS = 4.4
const MEIA_ESTRADA = 1.5
/** Onde a estrada cruza a linha, contado do meio do mapa: perto, mas fora do veículo. */
const ESTRADA_EM = -21
/** O desvio sai da segunda via, corre ao lado e volta para ela. */
const DESVIO = { de: 24, abre: 37, fecha: 66, ate: 79, longe: 5.2 } as const
const GALPAO = { s: 50, d: -17.4, w: 17, h: 6.4 } as const
const PLATAFORMA = { de: 41, ate: 60, d: -12.9 } as const
const POSTE_A_CADA = 15
const POSTES_EM = 3.9

const TERRA = { base: rgb('#c9a57a'), luz: rgb('#dcc097'), som: rgb('#ac875d') } as const

/** Uma peça ao lado da linha: a altura dela, a distância e de que ela é feita. */
interface Vagao { readonly s: number; readonly cor: string; readonly carga: 'fechado' | 'carvao' | 'toras' }
const VAGOES: readonly Vagao[] = [{ s: 45, cor: '#8f4a40', carga: 'fechado' }, { s: 51.6, cor: '#5f6f63', carga: 'carvao' }, { s: 58.2, cor: '#7b5f45', carga: 'toras' }]

export async function criarTrilhos(lado: number, cor: string, tamanho: number): Promise<PlanoPintado> {
  const folga = folgaDoPlano(lado, tamanho)
  const linhaDoTrem = await criarCaminho(lado, folga, { semente: 2.3, reto: 16, curvas: [[0.8, 110], [0.2, 35]] })
  const cruza = linhaDoTrem.em(ESTRADA_EM)
  const estrada = await criarCaminho(lado, folga, { semente: 9.2, passa: [cruza.x - lado / 2, cruza.y - lado / 2], rumo: cruza.rumo + PI * 0.53, reto: 7, curvas: [[0.8, 58], [0.4, 21]] })
  const copas = await pedirCopas([{ cor: '#5f9c55', claro: '#83bb6a' }, { cor: '#80995a', claro: '#a5b873' }], ['redonda', 'moita'])
  // Num chão pardo a palha de fábrica puxa para o rosa: aqui ela sai da própria cor.
  const seca = { ...tonsDaGrama(cor), seca: rgb(mistura(cor, '#cdbf86', 0.6)), palha: rgb(mistura(cor, '#dccd92', 0.7)) }
  const verde = tonsDaGrama(mistura(cor, '#82b066', 0.72))
  const desvio = (s: number): number => -ENTRE_AS_VIAS - DESVIO.longe * suave(DESVIO.de, DESVIO.abre, s) * (1 - suave(DESVIO.fecha, DESVIO.ate, s))
  const leito = mistura('#a39b8c', cor, 0.12)
  const vias: readonly Trilho[] = [
    { d: desvio, de: DESVIO.de, ate: DESVIO.ate, leito, pedras: BRITA, semente: 430 },
    { d: -ENTRE_AS_VIAS, leito, pedras: BRITA, semente: 410 }, { d: 0, leito, pedras: BRITA, semente: 420 },
  ]

  /** Quanto falta para sair do chão da linha (vias, desvio e pátio): negativo em cima dela. */
  const ateALinha = (a: number, b: number): number => {
    const { s, d } = linhaDoTrem.perto(a, b)
    const via = max(-ENTRE_AS_VIAS - d, d) - 2.6
    const noDesvio = s > DESVIO.de && s < DESVIO.ate ? max(desvio(s) - d, d) - 2.6 : Infinity
    const patio = hypot(max(0, abs(s - GALPAO.s) - GALPAO.w * 0.42), max(0, abs(d - GALPAO.d + 0.6) - 1.6)) - 4.6
    return min(via, noDesvio, patio) - (fbm(a / 2.6, b / 2.6, 3, 401) - 0.5) * 2.2
  }
  const ateAEstrada = (a: number, b: number): number => {
    const p = estrada.perto(a, b)
    return abs(p.d) - MEIA_ESTRADA - (ruido(p.s / 7, 3, 402) - 0.5) * 0.5 - (fbm(a / 1.3, b / 1.3, 2, 403) - 0.5) * 0.6 - (ruido(a * 3.1, b * 3.1, 404) - 0.5) * 0.22
  }
  const mata = (a: number, b: number): number => {
    const v = fbm(a / 40 + 21, b / 40 + 3, 3, 405) * 0.66 + fbm(a / 13, b / 13, 3, 406) * 0.34
    return v < 0.58 ? 0 : suave(0.58, 0.68, v) * 0.7 * suave(9, 26, abs(linhaDoTrem.perto(a, b).d))
  }
  const seco = (a: number, b: number): number => suave(0.4, 0.66, fbm(a / 34 + 40, b / 34 + 12, 3, 407))
  const noSeco = pisarNaCampina(seca, { seco, mata })
  const noVerde = pisarNaCampina(verde, { seco: () => 0, mata })
  /** Onde o capim ainda é verde: baixadas largas, de beira macia. */
  const baixada = (a: number, b: number): number => suave(0.46, 0.62, fbm(a / 42 + 8, b / 42 + 61, 4, 408))
  const outro = [0, 0, 0]
  const chao = (a: number, b: number, sai: number[]): void => {
    const v = baixada(a, b)
    if (v < 1) noSeco(a, b, sai)
    if (v > 0) { noVerde(a, b, outro); misturar(v < 1 ? [sai[0], sai[1], sai[2]] : [0, 0, 0], outro as Rgb, v, sai) }
    const e = min(ateAEstrada(a, b), ateALinha(a, b))
    if (e > 0.6) return
    const g = fbm(a / 2.6, b / 2.6, 3, 409)
    misturar(TERRA.base, g > 0.5 ? TERRA.luz : TERRA.som, suave(0, 0.3, abs(g - 0.5)) * 0.8, outro)
    const d = abs(estrada.perto(a, b).d)
    if (d < MEIA_ESTRADA) for (let i = 0; i < 3; i += 1) outro[i] += (TERRA.som[i] - outro[i]) * suave(0.4, 0.05, abs(d - 0.72)) * 0.55
    const t = suave(0.35, -0.12, e)
    for (let i = 0; i < 3; i += 1) sai[i] += (outro[i] - sai[i]) * t
  }

  const noLugar = (x: Ctx, s: number, d: number, fn: () => void): void => {
    const [a, b] = linhaDoTrem.aoLado(s, d)
    x.save()
    x.translate(a, b)
    x.rotate(noRumo(linhaDoTrem.em(s).rumo))
    fn()
    x.restore()
  }

  /** As tábuas por onde a estrada passa entre as barras. */
  function passagem(x: Ctx): void {
    x.save()
    x.translate(cruza.x, cruza.y)
    x.rotate(cruza.rumo)
    for (const d of [0, -ENTRE_AS_VIAS]) {
      const vai = d / Math.tan(estrada.em(0).rumo - cruza.rumo)
      tabuas(x, vai - 1.75, d - 1.9, 3.5, 3.8, COR.madeira, 0.31, 440 + floor(-d))
      x.strokeStyle = tons(COR.madeira).traco
      x.lineWidth = 0.08
      x.strokeRect(vai - 1.75, d - 1.9, 3.5, 3.8)
      for (const t of [-1.05, 1.05]) { x.fillStyle = '#4e4744'; x.fillRect(vai - 1.75, d + t - 0.14, 3.5, 0.28); x.fillStyle = '#cfd0c9'; x.fillRect(vai - 1.75, d + t - 0.08, 3.5, 0.09) }
    }
    x.restore()
  }

  /** Os postes do telégrafo e os três fios. */
  function postes(x: Ctx, res: number, z: Caixa): void {
    for (const [de, ate] of linhaDoTrem.trechos(z, 8)) {
      for (const d of [-0.42, 0, 0.42]) linha(x, linhaDoTrem.paralela(floor(de / 2) * 2, ate, POSTES_EM + d, 1), 'rgba(52,44,42,.4)', max(0.035, 0.22 / res), 'butt')
      for (let i = floor(de / POSTE_A_CADA); i * POSTE_A_CADA < ate; i += 1) {
        const s = (i + 0.5) * POSTE_A_CADA
        const [a, b] = linhaDoTrem.aoLado(s, POSTES_EM)
        if (!naCaixa(a, b, 3, z) || abs(ateAEstrada(a, b)) < 0.8) continue
        x.fillStyle = 'rgba(30,30,34,.26)'
        poligono(x, [[a - 0.08, b], [a + 1.05, b + 1.62], [a + 1.24, b + 1.52], [a + 0.12, b - 0.08]])
        x.fill()
        noLugar(x, s, POSTES_EM, () => {
          x.fillStyle = tons(COR.nogueira).traco
          x.fillRect(-0.12, -0.72, 0.24, 1.44)
          x.fillStyle = COR.nogueira
          x.fillRect(-0.08, -0.68, 0.16, 1.36)
        })
        bola(x, a, b, 0.18)
        pintar(x, res, COR.madeira, { traco: 0.05 })
      }
    }
  }

  function vagao(x: Ctx, res: number, v: Vagao): void {
    const meio = desvio(v.s)
    noLugar(x, v.s, meio, () => {
      const t = tons(v.cor)
      x.fillStyle = 'rgba(30,24,28,.3)'
      x.fillRect(-2.65, -1.05, 5.7, 3.05)
      for (const l of [-2.95, 2.75]) { x.fillStyle = '#4a4543'; x.fillRect(l, -0.16, 0.24, 0.32) }
      caixa(x, -2.8, -1.4, 5.6, 2.8, 0.14)
      pintar(x, res, v.cor, { traco: 0.09 })
      if (v.carga === 'fechado') {
        x.fillStyle = alfa(t.luz, 0.55)
        x.fillRect(-2.74, -1.34, 5.48, 1.3)
        x.fillStyle = alfa(t.traco, 0.4)
        for (let i = -5; i <= 5; i += 1) x.fillRect(i * 0.5 - 0.02, -1.34, 0.045, 2.68)
        linha(x, [[-2.74, 0], [2.74, 0]], t.traco, 0.16, 'butt')
        linha(x, [[-2.74, -0.03], [2.74, -0.03]], t.luz, 0.08, 'butt')
        return
      }
      caixa(x, -2.55, -1.15, 5.1, 2.3, 0.08)
      x.fillStyle = mistura(v.cor, '#221a1c', 0.55)
      x.fill()
      if (v.carga === 'toras') {
        for (let i = 0; i < 5; i += 1) { linha(x, [[-2.3, -0.88 + i * 0.44], [2.3 - (i % 2) * 0.3, -0.88 + i * 0.44]], tons(COR.lenha).traco, 0.44); linha(x, [[-2.3, -0.92 + i * 0.44], [2.3 - (i % 2) * 0.3, -0.92 + i * 0.44]], i % 2 === 0 ? COR.lenha : COR.carvalho, 0.33) }
        return
      }
      for (let i = 0; i < 90; i += 1) {
        const [a, b, r] = [(sorte(i, 1, 441) - 0.5) * 4.6, (sorte(i, 2, 442) - 0.5) * 1.9, 0.12 + sorte(i, 3, 443) * 0.16]
        bola(x, a, b, r)
        x.fillStyle = sorte(i, 4, 444) > 0.6 ? '#5a5a60' : '#3a3a42'
        x.fill()
      }
    })
  }

  /** A plataforma de tábuas, com caixotes e barris, e o galpão atrás dela. */
  function estacao(x: Ctx, res: number): void {
    const giro = noRumo(linhaDoTrem.em(GALPAO.s).rumo)
    noLugar(x, (PLATAFORMA.de + PLATAFORMA.ate) / 2, PLATAFORMA.d, () => {
      const w = PLATAFORMA.ate - PLATAFORMA.de
      x.fillStyle = 'rgba(34,24,30,.32)'
      x.fillRect(-w / 2 + 0.25, -0.9, w, 2.6)
      tabuas(x, -w / 2, -1.3, w, 2.6, COR.madeiraClara, 0.36, 451, true)
      x.strokeStyle = tons(COR.madeira).traco
      x.lineWidth = 0.1
      x.strokeRect(-w / 2, -1.3, w, 2.6)
      for (const [a, b, q] of [[-7.4, -0.5, 0.95], [-6.3, -0.62, 0.8], [2.2, -0.5, 0.9], [7.6, -0.4, 1]] as const) {
        caixa(x, a - q / 2, b - q / 2, q, q, 0.05)
        pintar(x, res, COR.carvalho, { traco: 0.06, sombra: 0.16 })
        linha(x, [[a - q * 0.4, b - q * 0.4], [a + q * 0.4, b + q * 0.4]], alfa(tons(COR.carvalho).traco, 0.6), 0.06, 'butt')
      }
      for (const [a, b, t] of [[3.4, -0.6, '#8a5a44'], [4.1, -0.3, COR.madeira], [-3.8, -0.6, '#58707a']] as const) {
        bola(x, a, b, 0.36)
        pintar(x, res, t, { traco: 0.06, sombra: 0.16 })
        bola(x, a, b, 0.24)
        x.strokeStyle = alfa(tons(t).traco, 0.5)
        x.lineWidth = 0.04
        x.stroke()
      }
    })
    const [gx, gy] = linhaDoTrem.aoLado(GALPAO.s, GALPAO.d)
    pintarTelhado(x, res, { cx: gx, cy: gy, w: GALPAO.w, h: GALPAO.h, giro, cor: '#8a6a58', semente: 452, jeito: 'duasAguas', alto: 1.9 })
    const [ex, ey] = linhaDoTrem.aoLado(GALPAO.s - GALPAO.w / 2 - 2.6, GALPAO.d + 0.7)
    pintarTelhado(x, res, { cx: ex, cy: ey, w: 5, h: 4.4, giro, cor: COR.telhaMadeira, semente: 453, jeito: 'quatroAguas', alto: 1.3, chamine: true })
    // A caixa d'água, com o cano que chega à via.
    const [tx, ty] = linhaDoTrem.aoLado(33.5, -13.6)
    linha(x, [[tx, ty], linhaDoTrem.aoLado(33.5, desvio(33.5) - 1.6)], '#4e4a48', 0.34)
    pintarTelhado(x, res, { cx: tx, cy: ty, w: 4.4, h: 4.4, giro: 0, cor: COR.telhaAzulClara, semente: 454, jeito: 'cone', alto: 2.4 })
  }

  /** A guarita da passagem, os dormentes empilhados e o trilho de reserva. */
  function miudezas(x: Ctx, res: number): void {
    const [cx, cy] = linhaDoTrem.aoLado(-13.2, 7.4)
    pintarTelhado(x, res, { cx, cy, w: 3.4, h: 3, giro: noRumo(linhaDoTrem.em(-13.2).rumo), cor: COR.telhaTerracota, semente: 455, jeito: 'quatroAguas', alto: 1, chamine: true })
    for (const [s, d] of [[9.5, 7.2], [12.3, 7.5]] as const) noLugar(x, s, d, () => {
      x.fillStyle = 'rgba(34,24,30,.3)'
      x.fillRect(-0.95, -1.05, 2.3, 2.7)
      for (let k = 0; k < 7; k += 1) {
        const t = mistura(COR.lenha, COR.carvalho, sorte(k, floor(s), 456))
        x.fillStyle = t
        x.fillRect(-1.05 + k * 0.3, -1.2, 0.27, 2.5)
        x.fillStyle = alfa(tons(t).luz, 0.5)
        x.fillRect(-1.05 + k * 0.3, -1.2, 0.08, 2.5)
      }
    })
    noLugar(x, 19, 7, () => {
      for (const d of [0, 0.36, 0.72]) { linha(x, [[-3.4, d + 0.08], [3.4, d + 0.08]], 'rgba(34,24,30,.3)', 0.26, 'butt'); linha(x, [[-3.4, d], [3.4, d]], '#6a6562', 0.19, 'butt'); linha(x, [[-3.4, d - 0.03], [3.4, d - 0.03]], '#bfc0ba', 0.07, 'butt') }
    })
  }

  const SINAIS = [{ s: -26.6, d: 3, cor: '#c9553f', luz: '#ff7a5c' }, { s: 22.4, d: -7.4, cor: '#5fa066', luz: '#8af0a0' }] as const
  function sinais(x: Ctx, res: number, z: Caixa): void {
    for (const t of SINAIS) {
      const [a, b] = linhaDoTrem.aoLado(t.s, t.d)
      if (!naCaixa(a, b, 2, z)) continue
      lampiao(x, res, a, b)
      bola(x, a, b, 0.15)
      x.fillStyle = t.cor
      x.fill()
    }
  }

  const livre = (a: number, b: number, margem: number): boolean => ateAEstrada(a, b) > margem && ateALinha(a, b) > margem
  /** O pedaço da guarita, dos dormentes empilhados e dos trilhos de reserva. */
  const noQuintal = (a: number, b: number): boolean => {
    const { s, d } = linhaDoTrem.perto(a, b)
    return s > -17 && s < 25 && d > 3 && d < 10.5
  }
  const perto = (s: number, d: number, margem: number, z: Caixa): boolean => naCaixa(...linhaDoTrem.aoLado(s, d), margem, z)
  const LUZES: readonly (readonly [number, number, number, string])[] = [
    [-13.2, 5.2, 3.6, '#ffb45c'], [GALPAO.s - 4, GALPAO.d + 4.2, 4.6, '#ffb45c'], [GALPAO.s + 6, GALPAO.d + 4.2, 4.6, '#ffb45c'], ...SINAIS.map((t) => [t.s, t.d, 1.9, t.luz] as const),
  ]

  return {
    folga,
    async pintarRegiao(x, res, z) {
      const dePerto = res > PERTO
      await pontoAPonto(x, z, min(10, res * 0.55), chao)
      const q = dePerto ? 2.5 : 8
      for (let j = 0; j < z.h; j += q) for (let i = 0; i < z.w; i += q) {
        const [a, b] = [z.x + i + q / 2, z.y + j + q / 2]
        if (abs(ateAEstrada(a, b) + 0.4) < q * 0.75 + 1) await pontoAPonto(x, { x: z.x + i, y: z.y + j, w: q, h: q }, dePerto ? min(26, res) : res, chao)
      }
      await pintarRelva(x, res, z, (a, b) => suave(0.6, 0.72, fbm(a / 14 + 7, b / 14 + 31, 3, 411)) * baixada(a, b), (a, b) => livre(a, b, 0.4) && mata(a, b) < 0.6)
      pintarPedras(x, res, z, 0.14, '#aaa392', (a, b) => livre(a, b, 0.6))
      for (const via of vias) { pintarTrilho(x, res, z, linhaDoTrem, via); await respiro() }
      if (naCaixa(cruza.x, cruza.y, 10, z)) passagem(x)
      if (perto(8, 6, 26, z)) miudezas(x, res)
      if (perto(GALPAO.s, GALPAO.d, 24, z)) { estacao(x, res); await respiro(); for (const v of VAGOES) vagao(x, res, v) }
      await respiro()
      // Moitas soltas, juntas em trechos: o capim alto que ninguém corta.
      for (let j = floor(z.y / 3) - 1; j <= (z.y + z.h) / 3 + 1; j += 1) for (let i = floor(z.x / 3) - 1; i <= (z.x + z.w) / 3 + 1; i += 1) {
        const [a, b] = [(i + sorte(i, j, 412)) * 3, (j + sorte(i, j, 413)) * 3]
        if (sorte(i, j, 414) < 0.34 * suave(0.5, 0.66, fbm(a / 17 + 2, b / 17, 2, 415)) && livre(a, b, 0.7) && !noQuintal(a, b)) copas.por(x, res, baixada(a, b) > 0.5 ? 0 : 1, 'moita', sorte(i, j, 416), a, b, 0.5 + sorte(i, j, 417) * 0.5)
      }
      await pintarBosque(x, res, z, { mata, cabe: (a, b, r) => livre(a, b, r * 0.9 + 0.4) && !noQuintal(a, b) })
      sinais(x, res, z)
      postes(x, res, z)
    },
    acender(x, z, quanto) {
      x.save()
      x.globalCompositeOperation = 'screen'
      for (const [s, d, r, tinta] of LUZES) {
        const [a, b] = linhaDoTrem.aoLado(s, d)
        if (!naCaixa(a, b, r, z)) continue
        mancha(x, a, b, r, r * 0.86, tinta, 0.4 * quanto, 0.3)
        mancha(x, a, b, r * 0.24, r * 0.2, '#ffe6b0', 0.7 * quanto, 0.4)
      }
      x.restore()
    },
  }
}
