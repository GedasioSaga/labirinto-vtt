/**
 * O DESENHO DOS ENFEITES por cima do telhado de forma, linha a linha como a chaminé (`texturas/meioTermo/chamine.ts`): cada
 * um por distância com sinal, com a própria sombra. O lugar vem de `regras/telhado/enfeites.ts`. Puro.
 */
import type { ModeloDoTeto } from '../../lib/telhado/paletas'
import { LUZ_X, LUZ_Y } from '../../regras/telhado/amostra'
import type { EnfeitesNoTelhado, PecaNoTelhado, PontoDoEnfeite } from '../../regras/telhado/enfeites'
import type { CaixaDoTelhado } from '../../regras/telhado/montar'
import { PALETA_MEIO_TERMO } from '../meioTermo/paleta'
import { hash, limitar01, misturar, rgb, type Rgb } from '../ruido'
import type { ImagemDoTelhado } from '../telhado'
import { materialNaFace } from './materiais'

const cor = (nome: keyof typeof PALETA_MEIO_TERMO): Rgb => rgb(PALETA_MEIO_TERMO[nome].base)
const REBOCO = cor('reboco')
const MADEIRA = cor('madeira')
const MADEIRA_ESCURA = cor('madeiraEscura')
const FERRO = cor('ferro')
const METAL = cor('metal')
const LATAO = cor('latao')
const TERRA = cor('lenha')
const FOLHA = cor('folhaEscura')
const FOLHA_CLARA = cor('folha')
const PANOS: readonly Rgb[] = [cor('branco'), cor('vinho'), cor('telhaAzulClara'), cor('amarelo')]
const VIDRO: Rgb = [92, 120, 130]
const VIDRO_CLARO: Rgb = [176, 200, 204]
/** O vão da janela de dia: escuro e frio, sem ser preto. */
const JANELA: Rgb = [70, 88, 96]
const FORCA_DA_SOMBRA = 0.3
const LUZ_SOMADA = 24

interface Tela {
  readonly p: Uint8ClampedArray
  readonly k: number
}

/** `c` clareada ou escurecida por `luz`, com a mesma conta do telhado. */
const naLuz = (c: Rgb, luz: number): Rgb => [c[0] * (1 + luz) + LUZ_SOMADA * luz, c[1] * (1 + luz) + LUZ_SOMADA * luz, c[2] * (1 + luz) + LUZ_SOMADA * luz]

/** Põe a cor no pixel. Fora do telhado (a torrinha passa da parede) ela também cobre. */
function por({ p }: Tela, o: number, c: Rgb, t: number): void {
  if (t <= 0) return
  const antes = p[o + 3] / 255
  const depois = t + antes * (1 - t)
  for (let i = 0; i < 3; i += 1) p[o + i] = (c[i] * t + p[o + i] * antes * (1 - t)) / depois
  p[o + 3] = depois * 255
}

function escurecer({ p }: Tela, o: number, t: number): void {
  if (t <= 0) return
  const f = 1 - FORCA_DA_SOMBRA * t
  for (let i = 0; i < 3; i += 1) p[o + i] *= f
}

/** Quanto do pixel fica do lado de dentro, com `d` px até a borda (negativo = dentro). */
const cobre = (d: number, k: number): number => limitar01(0.5 - d * k)
const suave = (t: number): number => {
  const x = limitar01(t)
  return x * x * (3 - 2 * x)
}
const doRetangulo = (x: number, y: number, mx: number, my: number): number => {
  const [qx, qy] = [Math.abs(x) - mx, Math.abs(y) - my]
  return qx > 0 && qy > 0 ? Math.sqrt(qx * qx + qy * qy) : Math.max(qx, qy)
}

/** O ponto no eixo da peça: `l` para o lado, `c` no sentido da água; e a luz nesses eixos. */
interface NaPeca {
  readonly l: number
  readonly c: number
  readonly luzL: number
  readonly luzC: number
}

const naPeca = (e: PecaNoTelhado, x: number, y: number): NaPeca => ({
  l: -(x - e.x) * e.dy + (y - e.y) * e.dx,
  c: (x - e.x) * e.dx + (y - e.y) * e.dy,
  luzL: -LUZ_X * e.dy + LUZ_Y * e.dx,
  luzC: LUZ_X * e.dx + LUZ_Y * e.dy,
})

type Desenho = (tela: Tela, o: number, e: PecaNoTelhado, q: NaPeca, material: ModeloDoTeto, base: Rgb) => void

/** O contorno da água-furtada: retângulo com a ponta de cima em bico, onde o telhadinho entra no telhado grande. */
const daLucarna = (e: PecaNoTelhado, l: number, c: number): number => {
  const bico = (Math.abs(l) - (c + e.comp / 2) * 0.85) * 0.76
  return Math.max(doRetangulo(l, c, e.larg / 2, e.comp / 2), bico)
}

/**
 * Quanto da parede da frente se vê: o mapa é visto de cima e um pouco do sul, então a virada para o sul mostra a janela
 * inteira, a de lado metade, e a do fundo só o beiral.
 */
export const frenteDaLucarna = (dy: number): number => (dy > 0.5 ? 7 : dy > -0.5 ? 4 : 2)

const lucarna: Desenho = (tela, o, e, { l, c, luzL, luzC }, material, base) => {
  const { k } = tela
  const dSombra = daLucarna(e, l + luzL * 4, c + luzC * 4)
  escurecer(tela, o, suave(0.5 - dSombra / 2.5))
  const d = daLucarna(e, l, c)
  if (d > 1) return
  // Duas aguinhas: a virada para a luz clareia.
  const luz = (l < 0 ? -luzL : luzL) * 0.3 + materialNaFace(material, false)(e.larg / 2 - Math.abs(l) + 2, c + 300, l < 0 ? luzC : -luzC) * 0.7
  por(tela, o, naLuz(base, luz + (Math.abs(l) < 1 ? 0.2 : Math.abs(l) < 1.9 ? -0.12 : 0) - (d > -1.1 ? 0.22 : 0)), cobre(d, k))
  // A frente, com a janela: é por ela que se sabe que há alguém no sótão.
  const frente = frenteDaLucarna(e.dy)
  const naFrente = e.comp / 2 - c
  if (naFrente > frente + 0.5) return
  const dFrente = doRetangulo(l, c - e.comp / 2 + frente / 2, e.larg / 2 - 1.4, frente / 2)
  por(tela, o, naLuz(misturar(REBOCO, base, 0.3), naFrente > frente - 1 ? -0.34 : -0.08), cobre(dFrente, k))
  const dJanela = doRetangulo(l, c - e.comp / 2 + frente / 2 - 0.2, e.larg / 2 - 3.4, frente / 2 - 1.1)
  por(tela, o, Math.abs(l) < 0.6 ? REBOCO : JANELA, cobre(dJanela, k))
}

const claraboia: Desenho = (tela, o, e, { l, c, luzL, luzC }) => {
  const { k } = tela
  escurecer(tela, o, suave(0.5 - doRetangulo(l + luzL * 2, c + luzC * 2, e.larg / 2, e.comp / 2) / 2))
  const d = doRetangulo(l, c, e.larg / 2, e.comp / 2)
  if (d > 1) return
  por(tela, o, naLuz(METAL, (l * luzL + c * luzC) / e.larg > 0 ? 0.24 : -0.1), cobre(d, k))
  const dVidro = doRetangulo(l, c, e.larg / 2 - 2, e.comp / 2 - 2)
  // O céu risca o vidro na diagonal.
  const risco = Math.abs(((l + c + 200) % 17) - 8.5) < 2.4 ? 1 : 0.18 + 0.3 * limitar01(0.5 - c / e.comp)
  por(tela, o, misturar(VIDRO, VIDRO_CLARO, risco), cobre(dVidro, k))
  por(tela, o, METAL, cobre(Math.max(Math.abs(l) - 0.6, dVidro), k))
}

const escada: Desenho = (tela, o, e, { l, c, luzL, luzC }, _material, base) => {
  const { k } = tela
  escurecer(tela, o, suave(0.5 - doRetangulo(l + luzL * 6, c + luzC * 6, e.larg / 2, e.comp / 2) / 3))
  const d = doRetangulo(l, c, e.larg / 2, e.comp / 2)
  if (d > 1) return
  // A casinha da escada: a tampa clara, a borda no escuro, e o vão com os degraus na frente.
  por(tela, o, naLuz(misturar(REBOCO, base, 0.35), d > -1.3 ? -0.26 : (l * luzL + c * luzC) * 0.006), cobre(d, k))
  const [vl, vc] = [l + e.larg * 0.02, c - e.comp / 2 + e.comp * 0.24]
  const dVao = doRetangulo(vl, vc, e.larg * 0.3, e.comp * 0.24)
  const degrau = Math.floor((vl + e.larg) / 4.4)
  por(tela, o, naLuz(MADEIRA, -0.5 + 0.16 * (degrau % 3)), cobre(dVao, k))
}

const tanque: Desenho = (tela, o, e, { l, c, luzL, luzC }) => {
  const { k } = tela
  const r = Math.min(e.larg, e.comp) / 2
  escurecer(tela, o, suave(0.5 - (Math.hypot(l + luzL * 5, c + luzC * 5) - r) / 3))
  const d = Math.hypot(l, c) - r
  if (d > 1) return
  const vira = (l * luzL + c * luzC) / r
  por(tela, o, naLuz(METAL, d > -1.6 ? -0.2 + vira * 0.2 : 0.16 * vira + (Math.abs(d + 4) < 0.6 ? -0.14 : 0.06)), cobre(d, k))
  // A tampa e o registro.
  por(tela, o, naLuz(METAL, 0.24), cobre(Math.hypot(l - r * 0.3, c) - r * 0.24, k))
  por(tela, o, FERRO, cobre(doRetangulo(l + r * 0.2, c, r * 0.62, 0.7), k))
}

const varal: Desenho = (tela, o, e, { l, c, luzL, luzC }) => {
  const { k } = tela
  for (const lado of [-1, 1]) {
    const naLinha = lado * e.comp * 0.24
    const quantos = Math.max(2, Math.floor(e.larg / 14))
    const vao = e.larg / quantos
    const i = Math.floor((l + e.larg / 2) / vao)
    // Cada pano de um tamanho, pendurado na corda e um pouco de lado.
    const sorte = hash(i, lado, 811)
    const [meia, queda] = [vao * (0.3 + 0.14 * sorte), 5 + 5 * sorte]
    const lx = l + e.larg / 2 - (i + 0.5) * vao
    if (i >= 0 && i < quantos && sorte > 0.12) {
      escurecer(tela, o, suave(0.5 - doRetangulo(lx + luzL * 4, c - naLinha - queda / 2 + luzC * 4, meia, queda / 2) / 2))
      const dPano = doRetangulo(lx, c - naLinha - queda / 2, meia, queda / 2)
      por(tela, o, naLuz(PANOS[Math.floor(sorte * 40 + i) % PANOS.length], c - naLinha < 1.2 ? 0.1 : -0.04), cobre(dPano, k))
    }
    por(tela, o, naLuz(MADEIRA_ESCURA, 0.1), cobre(doRetangulo(l, c - naLinha, e.larg / 2, 0.45), k))
    por(tela, o, MADEIRA_ESCURA, cobre(Math.hypot(Math.abs(l) - e.larg / 2, c - naLinha) - 1.9, k))
  }
}

const horta: Desenho = (tela, o, e, { l, c, luzL, luzC }) => {
  const { k } = tela
  for (const lado of [-1, 1]) {
    const cc = c - lado * e.comp * 0.27
    const [ml, mc] = [e.larg / 2, e.comp * 0.2]
    escurecer(tela, o, suave(0.5 - doRetangulo(l + luzL * 3, cc + luzC * 3, ml, mc) / 2.5))
    const d = doRetangulo(l, cc, ml, mc)
    if (d > 1) continue
    por(tela, o, naLuz(MADEIRA, d > -0.8 ? -0.2 : 0.1), cobre(d, k))
    por(tela, o, TERRA, cobre(doRetangulo(l, cc, ml - 1.9, mc - 1.9), k))
    // Um pé a cada 7 px: folha clara do lado da luz.
    const vao = 7
    const i = Math.round(l / vao)
    if (Math.abs(i * vao) > ml - 4) continue
    const [fl, r] = [l - i * vao, 2.5 + hash(i, lado, 733)]
    const dPe = Math.hypot(fl, cc) - r
    por(tela, o, fl * luzL + cc * luzC > 0.3 ? FOLHA_CLARA : FOLHA, cobre(dPe, k))
    if (hash(i, lado, 739) > 0.6) por(tela, o, PANOS[1], cobre(Math.hypot(fl - 0.8, cc + 0.6) - 0.95, k))
  }
}

const DESENHOS: Readonly<Record<PecaNoTelhado['tipo'], Desenho>> = { lucarna, claraboia, escada, tanque, varal, horta }
/** A sombra e a face passam disto do corpo da peça. */
const FOLGA_DA_PECA_PX = 9
/** O telhadinho da torrinha passa da parede dela. */
const ABA_DA_TORRINHA = 1.12

/** A torrinha: um cone próprio no canto, com a sombra dele no telhado de baixo. */
function torrinhaNoPonto(tela: Tela, o: number, t: NonNullable<EnfeitesNoTelhado['torrinha']>, x: number, y: number, material: ModeloDoTeto, base: Rgb): void {
  const r = t.raio * ABA_DA_TORRINHA
  const [px, py] = [x - t.x, y - t.y]
  if (tela.p[o + 3] > 0) escurecer(tela, o, suave(0.5 - (Math.hypot(px + LUZ_X * 8, py + LUZ_Y * 8) - r) / 4))
  const longe = Math.sqrt(px * px + py * py)
  if (longe > r + 1) return
  const vira = longe < 0.01 ? 0 : (px * LUZ_X + py * LUZ_Y) / longe
  const pecas = 2 * Math.max(3, Math.round((Math.PI * r) / 11 / (longe < r / 2 ? 2 : 1)))
  const u = (Math.atan2(py, px) / (2 * Math.PI)) * pecas * 13
  const aoLongo = longe < 0.01 ? 0 : (px * LUZ_Y - py * LUZ_X) / longe
  const luz = vira * 0.26 + materialNaFace(material, false)((r - longe) * 1.2, u, aoLongo) - 0.3 * suave(1 - (r - longe) / 2.4)
  por(tela, o, naLuz(base, luz), cobre(longe - r, tela.k))
}

/** A ponta que fecha o cone e a pirâmide: uma bola de latão na base e outra em cima dela. */
function pontaNoPonto(tela: Tela, o: number, c: PontoDoEnfeite, x: number, y: number): void {
  const [px, py] = [x - c.x, y - c.y]
  escurecer(tela, o, suave(0.5 - (Math.hypot(px + LUZ_X * 4, py + LUZ_Y * 4) - 2.6) / 2.4) * 1.2)
  const longe = Math.hypot(px, py)
  const vira = (px * LUZ_X + py * LUZ_Y) / 4
  por(tela, o, naLuz(LATAO, -0.16 + vira * 0.3), cobre(longe - 4, tela.k))
  por(tela, o, naLuz(LATAO, 0.2 + vira * 0.3), cobre(longe - 2.2, tela.k))
}

/** O pé do cata-vento; a seta gira por cima dele (`pixi/telhados/vivosDoTelhado.ts`). */
function peDoCataVento(tela: Tela, o: number, c: PontoDoEnfeite, x: number, y: number): void {
  escurecer(tela, o, suave(0.5 - (Math.hypot(x - c.x + LUZ_X * 2, y - c.y + LUZ_Y * 2) - 2) / 2))
  por(tela, o, FERRO, cobre(Math.hypot(x - c.x, y - c.y) - 2.4, tela.k))
}

/** Até onde a imagem precisa ir: o telhado e a torrinha, que passa da parede. */
export function alcanceDosEnfeites(caixa: CaixaDoTelhado, { torrinha }: EnfeitesNoTelhado): CaixaDoTelhado {
  if (torrinha === null) return caixa
  const r = torrinha.raio * ABA_DA_TORRINHA + 1
  return { x0: Math.min(caixa.x0, torrinha.x - r), y0: Math.min(caixa.y0, torrinha.y - r), x1: Math.max(caixa.x1, torrinha.x + r), y1: Math.max(caixa.y1, torrinha.y + r) }
}

/** Pinta o que cai na linha `py`, por cima do telhado já pintado nela. */
export function pintarEnfeitesNaLinha(imagem: ImagemDoTelhado, py: number, enfeites: EnfeitesNoTelhado, material: ModeloDoTeto, base: Rgb): void {
  const { pixels: p, largura, origemX, origemY, escala: k } = imagem
  const tela: Tela = { p, k }
  const y = origemY + (py + 0.5) / k
  const naFaixa = (cx: number, cy: number, r: number, soNoTelhado: boolean, pintar: (o: number, x: number) => void): void => {
    if (Math.abs(y - cy) > r) return
    const px1 = Math.min(largura - 1, Math.ceil((cx + r - origemX) * k))
    for (let px = Math.max(0, Math.floor((cx - r - origemX) * k)); px <= px1; px += 1) {
      const o = (py * largura + px) * 4
      if (!soNoTelhado || p[o + 3] > 0) pintar(o, origemX + (px + 0.5) / k)
    }
  }
  for (const e of enfeites.pecas) naFaixa(e.x, e.y, Math.hypot(e.larg, e.comp) / 2 + FOLGA_DA_PECA_PX, true, (o, x) => DESENHOS[e.tipo](tela, o, e, naPeca(e, x, y), material, base))
  const { torrinha, cataVento } = enfeites
  if (torrinha !== null) naFaixa(torrinha.x, torrinha.y, torrinha.raio * ABA_DA_TORRINHA + 14, false, (o, x) => torrinhaNoPonto(tela, o, torrinha, x, y, material, base))
  const pontas = torrinha === null ? enfeites.pontas : [...enfeites.pontas, torrinha]
  for (const c of pontas) naFaixa(c.x, c.y, 11, true, (o, x) => pontaNoPonto(tela, o, c, x, y))
  if (cataVento !== null) naFaixa(cataVento.x, cataVento.y, 7, true, (o, x) => peDoCataVento(tela, o, cataVento, x, y))
}
