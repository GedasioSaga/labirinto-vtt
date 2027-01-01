/**
 * O PINTOR DO RELEVO: uma cena entra, um azulejo de 256 x 256 sai em três planos. A 'base' é o chão que fica por baixo do Chão do
 * mapa; o 'chao', o material que o mestre escolheu, por cima das Texturas e do Chão; a 'pedra' é a rocha, a beira clara, as escadas, o mato,
 * a sombra e a névoa, com transparência: escurece o que estiver embaixo, pintado por ele ou não. Um em cima do outro dão a pintura
 * inteira do protótipo aprovado. Onde há rio ou lago a pedra se abre: a água do mapa, que mora embaixo dela, aparece com a sombra do
 * relevo por cima. Tudo em bytes, sem canvas: é o mesmo no worker e na imagem exportada.
 */
import { caixasSeTocam, entre, mistura, sorte, suave, type Caixa } from '../../regras/cidade/contas'
import { alargar, ruido } from '../../regras/caverna/ruido'
import { larguraDaFace, naFaixa, perfil, tortoDaBeira } from '../../regras/relevo/medidas'
import { FOLGA, N, PEDACO, RES, criarCampo, type PedacoComSombra } from './campoDasAlturas'
import type { LanceParaPintar, PonteParaPintar, CenaDoPintor } from './cenaDaPintura'
import { corDoChao, esquecerOChao } from './chao'
import { ALCANCE_DO_ENFEITE, BLOCO_DE_ENFEITES, enfeitesDoBloco, type Enfeite } from './enfeites'
import { ladoEmQuadrados, LADO_DO_AZULEJO as S, materialDaTinta, NA_BASE, NO_CHAO, planoDaTinta, PX, SOMBRA_COMPRIDA, SX, SY, type Rgb } from './medidas'
import { pecaPintada } from './pecas'
import { blocoDaBeira, cel, claridadeDaBeira, claridadeDaFace, claridadeDoTopo, GRAMA, NEVE, PEDRA, TERRA, tingir, usarCorDaPedra } from './rocha'

const OLIVA: Rgb = [1.02, 0.86, 0.62]
/** O ar da pedra solta em chão de vulcão: o cinza arroxeado da rocha vulcânica. */
const QUEIMADA: Rgb = [1, 0.93, 1]
const BRANCO: Rgb = [1, 1, 1]
const NEVE_NA_FACE: Rgb = [214, 224, 234]
const LIMO: Rgb = [92, 104, 58]
const CONTATO: Rgb = [26, 24, 26]
/** Quanto da luz fica em cada canal na sombra cheia: ela puxa para o azul. */
const NA_SOMBRA: Rgb = [0.4, 0.43, 0.48]
const COR_DA_NEVOA: Rgb = [104, 128, 142]
/** O que a sombra azulada devolve ao chão que não é deste pintor. */
const AZUL_DA_SOMBRA: Rgb = [0, 3, 8]
const TAPA_O_CEU = 0.42
/** O escuro de contato chega até aqui do pé da rocha, em quadrados. */
const ATE_ONDE_O_PE_ESCURECE = 4
/** Abaixo disto a distância quase não muda de um ponto da grade ao outro: o ponto está entre duas beiras. O normal é 1 / RES. */
const SEM_RUMO = 0.15
/** O escuro da margem na água, no pé da pedra: até onde some, em quadrados, e quanto escurece. */
const MARGEM_NA_AGUA = { ate: 1.1, forca: 0.42 } as const
const sorteDoDegrau = (n: number): number => sorte(91, n)

/** Os três planos, em RGBA já vezes a opacidade. `null` = não há nada dele neste azulejo. */
export interface AzulejoDoRelevo {
  readonly base: Uint8Array | null
  readonly chao: Uint8Array | null
  readonly pedra: Uint8Array | null
}

export interface PintorDoRelevo {
  /** `sujas` = onde mudou, em quadrados; `null` = tudo. */
  trocarCena: (cena: CenaDoPintor, sujas: readonly Caixa[] | null) => void
  pintarAzulejo: (nivel: number, i: number, j: number) => AzulejoDoRelevo
}

interface Azulejo {
  readonly nivel: number
  readonly passo: number
  readonly x0: number
  readonly y0: number
  readonly lado: number
  readonly lances: readonly LanceParaPintar[]
  readonly vaos: readonly PonteParaPintar[]
}

export function criarPintor(): PintorDoRelevo {
  const campo = criarCampo()
  const enfeites = new Map<number, Enfeite[]>()
  let cena: CenaDoPintor | null = null
  let T: Azulejo = { nivel: 0, passo: 1, x0: 0, y0: 0, lado: 4, lances: [], vaos: [] }

  // Os mesmos rascunhos para todos os azulejos: alocar a cada um seria o trabalho do coletor de lixo.
  /** O plano da pedra: a cor já vezes a opacidade. */
  const cor = new Float32Array(S * S * 3)
  const alfa = new Float32Array(S * S)
  /** Os dois planos de chão: a base e, depois dela, o chão. */
  const planos = [new Float32Array(S * S * 4), new Float32Array(S * S * 4)] as const
  const temPlano = [false, false]
  const zb = new Float32Array(S * S)
  const peso = new Float32Array(S * S)
  const g = new Float32Array(3)
  const r = new Float32Array(3)
  const sdf = new Float32Array(32)
  const pesos = new Float32Array(24)
  /** O que `avaliar` achou no ponto. */
  const e = { h: 0, z: 0, u: -1, fundo: 0, dentro: 9, desnivel: 0, pe: 9, quedaDoPe: 0, gx: 0, gy: 0, rocha: PEDRA, bloco: false, borda: 0, fr: 0, fv: 0, fl: 1, zlado: 0, q: 0, ax: 0, ay: 0 }
  let faixa: LanceParaPintar | null = null
  let p: PedacoComSombra | null = null

  // -------------------------------------------------------------- o ponto do relevo

  function bilinear(v: Float32Array, q: number, ax: number, ay: number): number {
    const a = v[q]
    const c = v[q + N]
    const cima = a + (v[q + 1] - a) * ax
    return cima + (c + (v[q + N + 1] - c) * ax - cima) * ay
  }

  function pedacoEm(x: number, y: number): PedacoComSombra {
    if (p !== null && x >= p.x0 && y >= p.y0 && x < p.x0 + PEDACO && y < p.y0 + PEDACO) return p
    p = campo.comSombra(Math.floor(x / PEDACO), Math.floor(y / PEDACO))
    return p
  }

  /** Tudo o que há de relevo num ponto: andar, altura, face, beira, passagem. Põe em `e` e em `faixa`. */
  function avaliar(x: number, y: number): PedacoComSombra {
    const daqui = pedacoEm(x, y)
    const fx = (x - daqui.x0) * RES + FOLGA
    const fy = (y - daqui.y0) * RES + FOLGA
    const i = Math.floor(fx)
    const j = Math.floor(fy)
    const ax = fx - i
    const ay = fy - j
    const q = j * N + i
    e.q = q
    e.ax = ax
    e.ay = ay
    e.u = -1
    e.dentro = 9
    e.desnivel = 0
    e.pe = 9
    e.bloco = false
    faixa = null
    e.h = daqui.niveis[0]
    e.z = e.h
    const n = daqui.sdf.length
    if (n > 0) {
      let menor = 9
      for (let k = 0; k < n; k += 1) {
        const v = bilinear(daqui.sdf[k], q, ax, ay)
        sdf[k] = v
        menor = Math.min(menor, Math.abs(v))
      }
      if (menor < 6.8) relevar(daqui, x, y, n, menor)
      else {
        let k = 0
        while (k < n && sdf[k] < 0) k += 1
        e.h = daqui.niveis[k]
        e.z = e.h
      }
    }
    for (const f of T.lances) {
      const [s, v, l] = naFaixa(f.a, f.b, x, y)
      if (s < 0 || s > l || Math.abs(v) > f.largura / 2 + 0.75) continue
      const z = mistura(f.za, f.zb, s / l)
      const rente = Math.abs(e.z - z) < 0.45
      // Cada degrau tem a sua largura; a guia de pedra só existe onde há parede ou queda do lado.
      const borda = Math.abs(v) - f.largura / 2 + 0.1 + (f.que === 'escada' ? (sorteDoDegrau(Math.floor((s / l) * Math.max(2, Math.round(l / 0.5))) + (v > 0 ? 50 : 0)) - 0.5) * 0.1 : 0) + ruido(x * 1.3, y * 1.3) * 0.22
      if (borda > (rente ? 0 : 0.36 + ruido(x * 1.7, y * 1.7) * 0.22)) continue
      if (rente && Math.min(s, l - s) < 0.3 + ruido(x * 1.9, y * 1.9) * 0.7) continue
      faixa = f
      e.fr = s
      e.fv = v
      e.fl = l
      e.borda = borda
      e.zlado = e.z
      e.z = z
    }
    return daqui
  }

  function relevar(daqui: PedacoComSombra, x: number, y: number, n: number, menor: number): void {
    const { q, ax, ay } = e
    const vizinho = q + (ax > 0.5 ? 1 : 0) + (ay > 0.5 ? N : 0)
    e.rocha = daqui.rocha[vizinho]
    const parado = daqui.temParada ? campo.chaoParado(x, y) : null
    if (parado !== null) {
      e.h = parado
      e.z = parado
      return
    }
    // A régua some: a beira ondula devagar, treme de perto e incha em cada bloco de pedra.
    let torto = tortoDaBeira(x, y)
    if (menor < 3.2) {
      blocoDaBeira(x, y)
      e.bloco = true
      torto += (cel.f1 - 0.4) * 0.62
    }
    let k = 0
    while (k < n && sdf[k] + torto < 0) k += 1
    const h = daqui.niveis[k]
    e.h = h
    e.z = h
    if (k > 0) {
      if (daqui.rochas !== null) e.rocha = daqui.rochas[k - 1][vizinho]
      e.dentro = -sdf[k - 1] - torto
      // Até onde se cai dali: o primeiro andar de baixo cuja beira não é esta mesma.
      let b = k - 1
      while (b > 0 && -sdf[b - 1] - torto < e.dentro + 0.8) b -= 1
      e.desnivel = h - daqui.niveis[b]
    }
    const beira = daqui.beira === null ? 0 : daqui.beira[q]
    let ativa = -1
    for (let m = k; m < n; m += 1) {
      const v = sdf[m] + torto
      const queda = daqui.niveis[m + 1] - h
      const w = larguraDaFace(queda, beira)
      // A pedra que a parede de uma sala segurou não desce do outro lado, nem escurece o chão de lá.
      if (daqui.temParada && v < w + ATE_ONDE_O_PE_ESCURECE) {
        const rumo = inclinar(daqui.sdf[m])
        if (campo.pedraBarrada(x, y, e.gx, e.gy, rumo < SEM_RUMO ? null : sdf[m])) continue
      }
      if (v >= w) {
        if (v - w < e.pe) {
          e.pe = v - w
          e.quedaDoPe = queda * (1 - suave(4.3, 6.6, v))
        }
        continue
      }
      const u = v / w
      const z = h + queda * (1 - perfil(u, beira, queda))
      if (z <= e.z && ativa >= 0) continue
      e.z = z
      e.u = u
      e.fundo = v
      ativa = m
    }
    if (ativa >= 0) {
      if (daqui.rochas !== null) e.rocha = daqui.rochas[ativa][vizinho]
      inclinar(daqui.sdf[ativa])
    } else if (k > 0) inclinar(daqui.sdf[k - 1])
  }

  /** Para onde a distância cresce (para fora da montanha), com tamanho 1. Devolve quanto ela cresce de um ponto da grade ao outro. */
  function inclinar(v: Float32Array): number {
    const { q, ax, ay } = e
    const [a, b, c, d] = [v[q], v[q + 1], v[q + N], v[q + N + 1]]
    const gx = (b - a) * (1 - ay) + (d - c) * ay
    const gy = (c - a) * (1 - ax) + (d - b) * ax
    const l = Math.sqrt(gx * gx + gy * gy) || 1
    e.gx = gx / l
    e.gy = gy / l
    return l
  }

  // -------------------------------------------------------------- a cor do ponto

  /** O chão no ponto, cada material no plano dele: entram uns nos outros aos poucos, sem régua. */
  function pintarOChao(o: number, { tintas }: PedacoComSombra, x: number, y: number): void {
    const { q, ax, ay } = e
    let soma = 0
    const muitas = tintas.length > 1
    for (let k = 0; k < tintas.length; k += 1) {
      const { peso: v } = tintas[k]
      const w = !muitas || v === null ? 1 : Math.max(0, bilinear(v, q, ax, ay) - 0.12 + ruido(x * 1.4 + k * 31, y * 1.4) * 0.34 + ruido(x * 5 + k * 31, y * 5) * 0.2)
      pesos[k] = muitas ? w ** 5 : 1
      soma += pesos[k]
    }
    // O alto é um pouco mais claro e quente que o fundo: mesmo longe da beira o olho separa os andares.
    const alto = 1 + entre(e.h * 0.011, -0.09, 0.15)
    const luz: Rgb = [alto, alto, mistura(1, alto, 0.6)]
    for (let k = 0; k < tintas.length; k += 1) {
      const w = pesos[k] / (soma || 1)
      const { tinta } = tintas[k]
      if (w < 0.01) continue
      const plano = planoDaTinta(tinta)
      if (plano === 0) {
        // O chão é de outro: o alto põe um fio de luz por cima dele, e o fundo, um fio de sombra.
        const c = o * 3
        const vale = w * (1 - alfa[o])
        if (alto > 1) for (let n = 0; n < 3; n += 1) cor[c + n] += (luz[n] - 1) * 90 * vale
        else alfa[o] += (1 - alto) * vale
        continue
      }
      corDoChao(materialDaTinta(tinta), x, y, T.nivel, T.passo, g)
      const onde = plano === NA_BASE ? 0 : 1
      const px = planos[onde]
      temPlano[onde] = true
      for (let n = 0; n < 3; n += 1) px[o * 4 + n] += g[n] * luz[n] * w
      px[o * 4 + 3] += w
    }
  }

  /** Uma demão no plano da pedra, por cima do que já está nele. */
  function porCima(o: number, a: number, r1: number, g1: number, b1: number): void {
    const c = o * 3
    cor[c] = cor[c] * (1 - a) + r1 * a
    cor[c + 1] = cor[c + 1] * (1 - a) + g1 * a
    cor[c + 2] = cor[c + 2] * (1 - a) + b1 * a
    alfa[o] += (1 - alfa[o]) * a
  }

  /** O pé da rocha: escuro de contato em volta toda e riscos de terra que acompanham a beira. */
  function escurecerOPe(o: number, x: number, y: number): void {
    if (e.pe > ATE_ONDE_O_PE_ESCURECE || e.quedaDoPe <= 0) return
    const forca = Math.min(1, e.quedaDoPe / 2.6)
    const pe = Math.max(0, e.pe + ruido(x * 1.2, y * 1.2) * 0.42)
    let f = 0.62 * Math.exp(-pe / 0.42) + 0.36 * Math.exp(-pe / 1.5)
    for (const linha of [0.5, 1.02, 1.7]) f += ((1 - suave(0.02, 0.09 + T.passo, Math.abs(pe - linha))) * entre(ruido(x * 0.8 + linha * 9, y * 0.8) * 2.2, 0, 1) * 0.34) / (0.6 + linha)
    f = Math.min(0.8, f * forca)
    if (f > 0.004) porCima(o, f, ...CONTATO)
  }

  /** A pedra se abre na água: ali o plano dela só leva a sombra. Devolve quanto do ponto é seco. */
  function quantoSeco({ agua }: PedacoComSombra, x: number, y: number): number {
    if (agua === null) return 1
    return 1 - suave(0.4, 0.56, bilinear(agua, e.q, e.ax, e.ay) + ruido(x * 2.2, y * 2.2) * 0.12)
  }

  function pintarPonto(o: number, x: number, y: number, beiraClara: number): void {
    const daqui = avaliar(x, y)
    const seco = quantoSeco(daqui, x, y)
    if (seco > 0) pintarOSeco(o, daqui, x, y, beiraClara)
    else pintarOChao(o, daqui, x, y)
    if (seco === 1) return
    for (let n = 0; n < 3; n += 1) cor[o * 3 + n] *= seco
    alfa[o] *= seco
    zb[o] = e.z
    peso[o] = 1
    // Só o pé da parede de fora escurece a água: na queda, a cortina de água é que cai por cima.
    if (e.u < 0 && e.quedaDoPe > 0 && e.pe < 9) porCima(o, (1 - seco) * MARGEM_NA_AGUA.forca * Math.exp(-Math.max(0, e.pe) / MARGEM_NA_AGUA.ate), ...CONTATO)
  }

  function pintarOSeco(o: number, daqui: PedacoComSombra, x: number, y: number, beiraClara: number): void {
    zb[o] = e.z
    peso[o] = 1
    if (faixa !== null) {
      pintarPassagem(o, daqui, x, y, faixa)
      return
    }
    if (e.u >= 0) {
      pintarAFace(o, daqui, x, y)
      return
    }
    // A beira de rocha clara do alto, com a grama entrando em línguas pelas frestas.
    let cobre = 1
    let L = 0
    if (beiraClara > 0 && e.dentro < 3 && e.desnivel > 0 && e.bloco) {
      const m = mistura(0.35, 1, Math.min(1, (e.desnivel - 0.4) / 4)) * Math.min(1, 0.4 + beiraClara * 0.6)
      const borda = Math.max(0.3 * m, (1.75 + ruido(x * 0.33 + 5, y * 0.33) * 2.3) * m)
      const lingua = ruido(x * 1.15, y * 1.15 + 60) * 1.15 + ruido(x * 4, y * 4) * 0.36 + (1 - suave(0.02, 0.2, cel.longe)) * 0.5
      cobre = suave(-0.13 - T.passo, 0.15 + T.passo, e.dentro - borda + lingua * m)
      if (cobre < 1) L = claridadeDoTopo(x, y, e.dentro, Math.max(0.4, borda), e.gx, e.gy, T.passo, mistura(48, claridadeDaBeira(e.rocha), beiraClara))
    }
    pintarOChao(o, daqui, x, y)
    escurecerOPe(o, x, y)
    if (cobre >= 1) return
    const naRocha = 1 - 0.3 * suave(0.02, 0.6, cobre)
    tingir(e.rocha, L * naRocha + entre(e.h * 0.35, -2, 4), r)
    porCima(o, 1 - cobre, r[0], r[1], r[2])
  }

  function pintarAFace(o: number, daqui: PedacoComSombra, x: number, y: number): void {
    // O pé não acaba em régua: o chão sobe entre as lascas.
    const some = suave(0.86, 1, e.u + ruido(x * 2.6, y * 2.6) * 0.24)
    if (some > 0) {
      pintarOChao(o, daqui, x, y)
      porCima(o, 0.62, ...CONTATO)
    }
    const L = claridadeDaFace(x, y, e.fundo, e.u, e.gx, e.gy, T.passo)
    const nevada = e.rocha === NEVE
    tingir(nevada ? PEDRA : e.rocha, L, r)
    if (nevada) {
      const neve = suave(37, 45, L + (0.55 - e.u) * 24 + ruido(x * 3, y * 3) * 9) * 0.92
      for (let k = 0; k < 3; k += 1) r[k] = mistura(r[k], NEVE_NA_FACE[k], neve)
    } else if (e.rocha === GRAMA) {
      // Limo nas lascas de cima: a grama do topo escorre pela pedra.
      const limo = suave(0.05, 0.4, ruido(x * 0.9 + 70, y * 0.9) + (0.42 - e.u) * 0.5) * suave(26, 44, L) * 0.34
      for (let k = 0; k < 3; k += 1) r[k] = mistura(r[k], LIMO[k], limo)
    }
    porCima(o, 1 - some, r[0], r[1], r[2])
    peso[o] = mistura(0.22, 1, some)
  }

  /** Rampa de terra batida ou escada talhada na rocha, com pedras de guia onde há queda ou parede do lado. */
  function pintarPassagem(o: number, daqui: PedacoComSombra, x: number, y: number, f: LanceParaPintar): void {
    const { fr, fv, fl, borda: beira } = e
    const meia = f.largura / 2
    const sobe = e.zlado - e.z
    if (beira > 0) {
      blocoDaBeira(x * 2.6, y * 2.6)
      const lado = Math.sign(fv)
      const [ux, uy] = [(f.b[0] - f.a[0]) / fl, (f.b[1] - f.a[1]) / fl]
      tingir(e.rocha === GRAMA ? PEDRA : e.rocha, claridadeDoTopo(x, y, 0.3, 1, -uy * lado, ux * lado, T.passo, sobe > 0.4 ? 50 : 62), r)
      porCima(o, 1, r[0], r[1], r[2])
      peso[o] = 0.7
      return
    }
    // O corte escurece junto da parede que ficou do lado.
    const parede = sobe > 0.25 ? 0.5 * Math.min(1, sobe / 1.4) * (1 - suave(0, 0.6, -beira)) : 0
    if (f.que === 'rampa') {
      pintarOChao(o, daqui, x, y)
      corDoChao(TERRA, x, y, T.nivel, T.passo, r)
      // Nas duas pontas a terra some no chão; no meio ela é funda, com dois sulcos de roda.
      const terra = suave(-0.2, 0.9, Math.min(fr, fl - fr) + ruido(x * 1.5, y * 1.5) * 1.3) * suave(-0.05, 0.25, -beira + ruido(x * 3, y * 3) * 0.2)
      const luz = 1.05 + ruido(x * 0.9, y * 0.9) * 0.2 - 0.13 * (1 - suave(0.04, 0.3, Math.abs(Math.abs(fv) - meia * 0.45 + ruido(fr * 0.5, 3) * 0.4)))
      porCima(o, terra, r[0] * luz, r[1] * luz, r[2] * luz)
      if (parede > 0) porCima(o, parede, 0, 0, 0)
      peso[o] = 0.8
      return
    }
    const n = Math.max(2, Math.round(fl / 0.5))
    const d = (fr / fl) * n + ruido(fv * 0.9 + 9, fr * 0.3) * 0.24 + ruido(fv * 3.1, fr * 0.8) * 0.14
    const degrau = Math.floor(d)
    const t = d - degrau
    // Lajes de pedra: cada degrau tem duas ou três, de tons diferentes. A quina é clara, o fundo fica embaixo do degrau
    // seguinte, e a escada inteira escurece para baixo, como a parede em que foi talhada.
    const [j1, j2] = [(sorteDoDegrau(degrau) - 0.75) * meia * 1.3, (sorteDoDegrau(degrau + 40) - 0.1) * meia * 1.1]
    const junta = 1 - suave(0.02, 0.07 + T.passo, Math.min(Math.abs(fv - j1), Math.abs(fv - j2)) + ruido(x * 4, y * 4) * 0.05)
    const laje = sorteDoDegrau(degrau * 3 + (fv > j1 ? 1 : 0) + (fv > j2 ? 1 : 0) + 200) - 0.5
    const L = mistura(82, 66, t) - 34 * suave(0.7, 0.95, t) - 17 * (1 - fr / fl) + 7 * suave(meia, 0, Math.abs(fv)) + laje * 17 + ruido(x * 6, y * 6) * 9 + ruido(x * 1.6, y * 1.6) * 10 - 24 * junta
    tingir(e.rocha, L * (1 - parede), r)
    porCima(o, 1, r[0], r[1], r[2])
    peso[o] = 0.62
  }

  // -------------------------------------------------------------- mato e pedras

  function enfeitesPerto(daCena: CenaDoPintor, [x0, y0, x1, y1]: Caixa): Enfeite[] {
    const lista: Enfeite[] = []
    for (let j = Math.max(0, Math.floor(y0 / BLOCO_DE_ENFEITES)); j * BLOCO_DE_ENFEITES < Math.min(y1, daCena.A / 2); j += 1) {
      for (let i = Math.max(0, Math.floor(x0 / BLOCO_DE_ENFEITES)); i * BLOCO_DE_ENFEITES < Math.min(x1, daCena.L / 2); i += 1) {
        const chave = i * 4096 + j
        let bloco = enfeites.get(chave)
        if (bloco === undefined) {
          bloco = enfeitesDoBloco(daCena, i, j)
          enfeites.set(chave, bloco)
        }
        for (const o of bloco) if (o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1) lista.push(o)
      }
    }
    return lista.sort((a, b) => a.alto - b.alto || a.y - b.y || a.x - b.x)
  }

  /** Chama `f` nos pixels do azulejo dentro da caixa, com o lugar deles no mapa. */
  function cadaPixel([x0, y0, x1, y1]: Caixa, f: (o: number, x: number, y: number) => void): void {
    const px0 = Math.max(0, Math.floor((x0 - T.x0) / T.passo))
    const px1 = Math.min(S - 1, Math.ceil((x1 - T.x0) / T.passo))
    const py0 = Math.max(0, Math.floor((y0 - T.y0) / T.passo))
    const py1 = Math.min(S - 1, Math.ceil((y1 - T.y0) / T.passo))
    for (let py = py0; py <= py1; py += 1) for (let px = px0; px <= px1; px += 1) f(py * S + px, T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo)
  }

  /** A sombra redonda de uma copa ou de uma pedra, no chão do andar dela. */
  function sombraDoEnfeite({ x, y, z, raio, alto }: Enfeite, sombra: number): void {
    const longe = alto * SOMBRA_COMPRIDA * 0.55
    const cx = x + SX * longe
    const cy = y + SY * longe
    const ate = raio * 1.08 + 0.12
    cadaPixel([cx - ate, cy - ate, cx + ate, cy + ate], (o, px, py) => {
      if (Math.abs(zb[o] - z) > 0.9) return
      const f = (1 - suave(raio * 0.72, ate, Math.hypot(px - cx, py - cy))) * 0.46 * sombra
      if (f > 0) porCima(o, f, ...AZUL_DA_SOMBRA)
    })
  }

  function desenharEnfeite({ nome, x, y, z, tam, giro, luz, calma }: Enfeite): void {
    const peca = pecaPintada(nome)
    const inteira = peca.mips[0]
    const alcance = (Math.hypot(Math.max(-peca.x, peca.x + inteira.L), Math.max(-peca.y, peca.y + inteira.A)) / PX) * tam
    const co = Math.cos(giro) / tam
    const si = Math.sin(giro) / tam
    const m = entre(Math.round(Math.log2((2 ** T.nivel / tam) * 0.9)), 0, peca.mips.length - 1)
    const { L, A, px } = peca.mips[m]
    const k = 1 / 2 ** m
    const [t, r1, g1, b1] = calma > 0 ? [1 - calma, ...(calma === 1 ? QUEIMADA : OLIVA)] : [1, ...BRANCO]
    cadaPixel([x - alcance, y - alcance, x + alcance, y + alcance], (o, wx, wy) => {
      const dx = (wx - x) * PX
      const dy = (wy - y) * PX
      const u = (dx * co + dy * si - peca.x) * k - 0.5
      const v = (dy * co - dx * si - peca.y) * k - 0.5
      if (u < -1 || v < -1 || u >= L || v >= A) return
      const iu = Math.floor(u)
      const iv = Math.floor(v)
      const [fu, fv] = [u - iu, v - iv]
      let [a, b, c, opaca] = [0, 0, 0, 0]
      for (let n = 0; n < 4; n += 1) {
        const [xx, yy] = [iu + (n & 1), iv + (n >> 1)]
        if (xx < 0 || yy < 0 || xx >= L || yy >= A) continue
        const w = ((n & 1) === 1 ? fu : 1 - fu) * (n >> 1 === 1 ? fv : 1 - fv)
        const s = (yy * L + xx) * 4
        a += px[s] * w
        b += px[s + 1] * w
        c += px[s + 2] * w
        opaca += px[s + 3] * w
      }
      if (opaca <= 0.003) return
      const s = o * 3
      // As copas do programa puxam para o azul; um pouco de cinza e de amarelo as põe no mesmo ar da pedra e da grama.
      const l = (a * 0.3 + b * 0.59 + c * 0.11) * calma
      cor[s] = cor[s] * (1 - opaca) + (a * t + l) * luz * r1
      cor[s + 1] = cor[s + 1] * (1 - opaca) + (b * t + l) * luz * g1
      cor[s + 2] = cor[s + 2] * (1 - opaca) + (c * t + l) * luz * b1
      alfa[o] += (1 - alfa[o]) * opaca
      if (opaca > 0.5) {
        zb[o] = Math.max(zb[o], z)
        peso[o] = 0.85
      }
    })
  }

  // -------------------------------------------------------------- a luz

  /** A névoa deita no fundo: some no alto, cobre o que fica longe dele. Em fiapos, não em chapa. */
  function nevoaEm(x: number, y: number, z: number, forca: number, alto: number): number {
    const fundo = Math.max(0, alto - 2.5 - z)
    const fiapo = 1 + ruido(x * 0.11, y * 0.16) * 0.9 + ruido(x * 0.33 + 8, y * 0.42) * 0.45
    return entre(forca * (1 - Math.exp((-fundo / 6.5) * fiapo)) * 1.12, 0, 0.94)
  }

  /** A sombra, os fundos e a névoa: na pedra vão na cor; no chão de baixo, como uma demão transparente. Devolve se sobrou alguma coisa. */
  function iluminar({ cara, nevoaDe }: CenaDoPintor): boolean {
    let tem = false
    for (let o = 0, py = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, o += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const z = zb[o]
        const daqui = pedacoEm(x, y)
        const fx = (x - daqui.x0) * RES + FOLGA
        const fy = (y - daqui.y0) * RES + FOLGA
        const i = Math.floor(fx)
        const j = Math.floor(fy)
        const k = j * N + i
        let f = bilinear(daqui.sombra, k, fx - i, fy - j)
        for (const v of T.vaos) {
          const ate = SOMBRA_COMPRIDA * (mistura(v.za, v.zb, 0.5) - z)
          if (ate < 0.4) continue
          const [s, t, l] = naFaixa(v.a, v.b, x - SX * ate, y - SY * ate)
          const mole = 0.1 + ate * 0.05
          f = Math.max(f, suave(-mole, mole, Math.min(s, l - s, v.largura / 2 - Math.abs(t))) * (v.que === 'corda' ? 0.55 : 0.85))
        }
        f *= peso[o] * cara.sombra
        const tapado = 1 - bilinear(daqui.fundo, k, fx - i, fy - j) * TAPA_O_CEU * peso[o] * cara.sombra
        const c = o * 3
        const resta = 1 - alfa[o]
        for (let n = 0; n < 3; n += 1) cor[c + n] = cor[c + n] * mistura(1, NA_SOMBRA[n], f) * tapado + resta * AZUL_DA_SOMBRA[n] * f
        alfa[o] += resta * (1 - mistura(1, NA_SOMBRA[0], f) * tapado)
        if (cara.nevoa > 0) {
          const n = nevoaEm(x, y, z, cara.nevoa, nevoaDe)
          // Nuvem, não chapa: a cor dela também clareia e escurece devagar. A parede some no escuro e o chão, na nuvem.
          const nuvem = mistura(0.5, 1, suave(0.22, 0.9, peso[o])) + ruido(x * 0.07 + 30, y * 0.1) * 0.5 + ruido(x * 0.22, y * 0.3 + 4) * 0.22
          porCima(o, n, COR_DA_NEVOA[0] * nuvem, COR_DA_NEVOA[1] * nuvem, COR_DA_NEVOA[2] * nuvem)
        }
        if (alfa[o] > 0.003 || cor[c] > 0.5) tem = true
      }
    }
    return tem
  }

  // -------------------------------------------------------------- os planos em bytes

  /** O azulejo não acaba onde o mapa acaba: dali para fora não há chão. */
  function noMapa(daCena: CenaDoPintor): readonly [number, number] {
    const ate = (celulas: number, comeco: number): number => entre(Math.round((celulas / 2 - comeco) / T.passo), 0, S)
    return [ate(daCena.L, T.x0), ate(daCena.A, T.y0)]
  }

  function emBytes(daCena: CenaDoPintor, ler: (o: number, bytes: Uint8Array) => void): Uint8Array {
    const [ateI, ateJ] = noMapa(daCena)
    const bytes = new Uint8Array(S * S * 4)
    for (let j = 0; j < ateJ; j += 1) for (let i = 0; i < ateI; i += 1) ler(j * S + i, bytes)
    return bytes
  }

  const daPedra = (o: number, bytes: Uint8Array): void => {
    for (let n = 0; n < 3; n += 1) bytes[o * 4 + n] = Math.min(255, cor[o * 3 + n] + 0.5)
    bytes[o * 4 + 3] = Math.min(255, Math.round(alfa[o] * 255))
  }
  const doPlano = (px: Float32Array) => (o: number, bytes: Uint8Array): void => {
    for (let n = 0; n < 3; n += 1) bytes[o * 4 + n] = Math.min(255, px[o * 4 + n] + 0.5)
    bytes[o * 4 + 3] = Math.min(255, Math.round(px[o * 4 + 3] * 255))
  }

  const perto = ({ a, b }: Pick<LanceParaPintar, 'a' | 'b'>, folga: number, x0: number, y0: number, lado: number): boolean =>
    Math.max(a[0], b[0]) > x0 - folga && Math.min(a[0], b[0]) < x0 + lado + folga && Math.max(a[1], b[1]) > y0 - folga && Math.min(a[1], b[1]) < y0 + lado + folga

  /** Nem altura, nem sombra, nem tinta: o azulejo inteiro é o chão de sempre do mapa. */
  function vazio(): boolean {
    for (let cj = Math.floor(T.y0 / PEDACO); cj * PEDACO < T.y0 + T.lado; cj += 1) {
      for (let ci = Math.floor(T.x0 / PEDACO); ci * PEDACO < T.x0 + T.lado; ci += 1) {
        const daqui = campo.comSombra(ci, cj)
        if (daqui.zmin !== 0 || daqui.zmax !== 0 || daqui.tintas.some(({ tinta }) => tinta !== 0) || daqui.sombra.some((v) => v > 0) || daqui.fundo.some((v) => v > 0)) return false
      }
    }
    return true
  }

  /** A árvore que o mestre pôs em chão plano não tem altura nem sombra de pedra, e o azulejo dela não é vazio. */
  const semPlantaDaMao = (daCena: CenaDoPintor): boolean => daCena.plantas === undefined || enfeitesPerto(daCena, alargar([T.x0, T.y0, T.x0 + T.lado, T.y0 + T.lado], ALCANCE_DO_ENFEITE)).length === 0

  return {
    trocarCena(nova, sujas) {
      const outraCara = cena === null || JSON.stringify(cena.cara) !== JSON.stringify(nova.cara)
      cena = nova
      campo.trocar(nova, sujas)
      usarCorDaPedra(nova.cara.corDaPedra)
      p = null
      if (sujas === null || outraCara) {
        enfeites.clear()
        return
      }
      for (const chave of enfeites.keys()) {
        const [x, y] = [Math.floor(chave / 4096) * BLOCO_DE_ENFEITES, (chave % 4096) * BLOCO_DE_ENFEITES]
        const caixa = alargar([x, y, x + BLOCO_DE_ENFEITES, y + BLOCO_DE_ENFEITES], ALCANCE_DO_ENFEITE)
        if (sujas.some((s) => caixasSeTocam(s, caixa))) enfeites.delete(chave)
      }
    },
    pintarAzulejo(nivel, i, j) {
      if (cena === null) return { base: null, chao: null, pedra: null }
      const lado = ladoEmQuadrados(nivel)
      const [x0, y0] = [i * lado, j * lado]
      T = { nivel, passo: lado / S, x0, y0, lado, lances: cena.lances.filter((f) => perto(f, 3, x0, y0, lado)), vaos: cena.pontes.filter((f) => perto(f, 26, x0, y0, lado)) }
      p = null
      esquecerOChao()
      if (T.lances.length === 0 && T.vaos.length === 0 && (cena.cara.nevoa === 0 || cena.nevoaDe <= 2.5) && vazio() && semPlantaDaMao(cena)) return { base: null, chao: null, pedra: null }
      for (const v of [cor, alfa, ...planos]) v.fill(0)
      temPlano.fill(false)
      const { beiraClara, sombra } = cena.cara
      for (let py = 0, o = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, o += 1) pintarPonto(o, x0 + (px + 0.5) * T.passo, y0 + (py + 0.5) * T.passo, beiraClara)
      const daqui = enfeitesPerto(cena, alargar([x0, y0, x0 + lado, y0 + lado], ALCANCE_DO_ENFEITE))
      for (const o of daqui) if (o.alto > 0) sombraDoEnfeite(o, sombra)
      for (const o of daqui) desenharEnfeite(o)
      const temPedra = iluminar(cena)
      return {
        base: temPlano[NA_BASE - 1] ? emBytes(cena, doPlano(planos[NA_BASE - 1])) : null,
        chao: temPlano[NO_CHAO - 1] ? emBytes(cena, doPlano(planos[NO_CHAO - 1])) : null,
        pedra: temPedra ? emBytes(cena, daPedra) : null,
      }
    },
  }
}
