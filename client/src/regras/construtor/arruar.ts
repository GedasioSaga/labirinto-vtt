/**
 * AS RUAS DE DENTRO DE UM BAIRRO. Elas nascem só onde o chão ficou longe demais de uma rua: por isso a que ele puxou vale como
 * qualquer outra, e esticar um canto do bairro só abre rua no pedaço novo. Uma malha de um quadrado diz o que é chão, rua, água
 * ou casa que ele mexeu, e serve para qualquer forma.
 */
import { caixaDosPontos, caixasSeTocam, comprimento, distanciaAoTrecho, distanciaDoRetangulo, enxugar, medirLinha, sorte, type Caixa, type Ponto } from '../cidade/contas'
import { aguaEm } from '../cidade/mar/campo'
import { ZONAS, ehVazia } from './catalogo'
import type { Cidade } from './cidade'
import { alargar, distanciaAoContorno, pontosCurtos } from './indice'
import { cantosDaCasa, contornoDoBairro, linhaDaRua, linhaDoMuro, type ZonaComForma } from './lugares'
import type { ChaoDaRua, EstiloDaCasa, Rua, Zona } from './tipos'

const [FORA, LIVRE, RUA, OBSTACULO, OUTRA] = [0, 1, 2, 3, 4]
/** Quanto a malha vê em volta do bairro: é ali que está a rua do vizinho em que a nova encosta. */
const MARGEM = 16
const LONGE = 60
/** Em volta da rua nova a distância se refaz até aqui, em limites do bairro: mais longe nenhum chão muda de nota. */
const REFAZ_ATE = 1.5
/** Rua menor que isto não leva a lugar nenhum. */
const MENOR_RUA = 9
/** A trava de uma conta que nunca acabaria. */
const TETO_DE_RUAS = 420
/** O quanto a rua de um bairro torto sai da reta. */
const TORTO = 0.45
/** Quanto a rua nova se afasta de muro e de casa que ele mexeu. */
const FOLGA = 0.9
const QUASE_REDONDO = 0.16
/** Menos chão que isto, em quadrados, não é bairro. */
const POUCO_CHAO = 40
/** Passo de quem anda pela malha, até onde, e até onde se procura a rua do vizinho fora do bairro. */
const [PASSO, MAIOR_ANDADA, FORA_DO_BAIRRO] = [0.8, 220, 13]
const RUMOS = 12

/** O que a rua nova tem de próprio. */
export type JeitoDaRuaNova = Pick<Rua, 'largura' | 'chao'> & { readonly grande: boolean }
/** O chão de cada rua nova, por estilo: a principal e as de dentro. */
const CHAO: Readonly<Record<EstiloDaCasa, readonly [principal: ChaoDaRua, deDentro: ChaoDaRua]>> = { medieval: ['paralelepipedo', 'cascalho'], costeiro: ['lajotas', 'lajotas'], imperio: ['lajotas', 'paralelepipedo'], moderno: ['asfalto', 'asfalto'] }
export function chaoDaRua(zona: Pick<Zona, 'estilo' | 'tipo'>, grande: boolean): JeitoDaRuaNova {
  const [principal, deDentro] = CHAO[zona.estilo]
  const moderna = zona.estilo === 'moderno' ? 1.2 : 0
  if (zona.tipo === 'simples' && !grande && zona.estilo === 'medieval') return { largura: 2.2, chao: 'terra-batida', grande: false }
  const larga = zona.tipo === 'comercio' ? 4 : 3.2
  return grande ? { largura: larga + moderna, chao: principal, grande: true } : { largura: 2.6 + moderna, chao: deDentro, grande: false }
}

/** Até onde o quarteirão cresce antes de ganhar uma rua: casa grande e solta pede quarteirão maior. */
export const limiteDoBairro = ({ tipo, tamanho, aperto, quintal }: Pick<Zona, 'tipo' | 'tamanho' | 'aperto' | 'quintal'>): number =>
  ZONAS[tipo].limite * (0.86 + (1 - aperto) * 0.28) * (0.88 + tamanho * 0.24) * (0.9 + quintal * 0.2)

// ---------------------------------------------------------------- a malha

/** O chão do bairro. `d`: distância até a rua mais perto; `beira`: até o que não é chão dele. */
interface ChaoDoBairro {
  readonly x0: number
  readonly y0: number
  readonly L: number
  readonly A: number
  readonly m: Uint8Array
  readonly d: Float32Array
  readonly beira: Float32Array
}
type MalhaDeUm = Omit<ChaoDoBairro, 'd' | 'beira'>

function malhaDeUm([x0, y0, x1, y1]: Caixa): MalhaDeUm {
  const [ox, oy] = [Math.floor(x0), Math.floor(y0)]
  const [L, A] = [Math.ceil(x1) - ox + 1, Math.ceil(y1) - oy + 1]
  return { x0: ox, y0: oy, L, A, m: new Uint8Array(L * A) }
}
function pintarContorno(M: MalhaDeUm, p: readonly Ponto[], valor: number): void {
  const cx = caixaDosPontos(p)
  const coluna = (x: number): number => x - M.x0 - 0.5
  for (let j = Math.max(0, Math.floor(cx[1] - M.y0)); j <= Math.min(M.A - 1, Math.ceil(cx[3] - M.y0)); j += 1) {
    const y = M.y0 + j + 0.5
    const xs: number[] = []
    for (let i = 0, k = p.length - 1; i < p.length; k = i, i += 1) if (p[i][1] > y !== p[k][1] > y) xs.push(p[k][0] + ((y - p[k][1]) * (p[i][0] - p[k][0])) / (p[i][1] - p[k][1]))
    xs.sort((a, b) => a - b)
    for (let t = 0; t + 1 < xs.length; t += 2) M.m.fill(valor, j * M.L + Math.max(0, Math.ceil(coluna(xs[t]))), j * M.L + Math.max(0, Math.min(M.L, Math.floor(coluna(xs[t + 1])) + 1)))
  }
}
function pintarTraco(M: MalhaDeUm, linha: readonly Ponto[], raio: number, f: (q: number, d: number) => void): void {
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    const cx = caixaDosPontos([a, b], raio)
    for (let j = Math.max(0, Math.floor(cx[1] - M.y0)); j <= Math.min(M.A - 1, Math.ceil(cx[3] - M.y0)); j += 1) {
      for (let i = Math.max(0, Math.floor(cx[0] - M.x0)); i <= Math.min(M.L - 1, Math.ceil(cx[2] - M.x0)); i += 1) {
        const d = distanciaAoTrecho(M.x0 + i + 0.5, M.y0 + j + 0.5, a[0], a[1], b[0], b[1])
        if (d <= raio) f(j * M.L + i, d)
      }
    }
  }
}
function casaDaMalha(M: MalhaDeUm, x: number, y: number): number {
  const [i, j] = [Math.floor(x - M.x0), Math.floor(y - M.y0)]
  return i < 0 || j < 0 || i >= M.L || j >= M.A ? -1 : j * M.L + i
}
function noChao(M: MalhaDeUm, x: number, y: number): number {
  const q = casaDaMalha(M, x, y)
  return q < 0 ? FORA : M.m[q]
}
const lugarDe = (M: MalhaDeUm, q: number): Ponto => [M.x0 + (q % M.L) + 0.5, M.y0 + Math.floor(q / M.L) + 0.5]

function chaoDoBairro(c: Cidade, zona: ZonaComForma): ChaoDoBairro {
  const contorno = contornoDoBairro(zona)
  const caixa = alargar(caixaDosPontos(contorno), MARGEM)
  const M = malhaDeUm(caixa)
  pintarContorno(M, contorno, LIVRE)
  for (const outra of c.bairros.values()) if (outra.zona.id !== zona.id && caixasSeTocam(outra.caixa, caixa) && (outra.zona.ordem ?? 0) > (zona.ordem ?? 0)) pintarContorno(M, outra.contorno, OUTRA)
  for (const a of c.areas.perto(caixa)) pintarContorno(M, a.p, OBSTACULO)
  const campo = c.campo()
  for (let q = 0; q < M.m.length; q += 1) if (M.m[q] !== FORA && aguaEm(campo, ...lugarDe(M, q)) > -1.6) M.m[q] = OBSTACULO
  for (const id of new Set(c.muros.perto(caixa).map((s) => s.id))) {
    const muro = c.exige('muros', id)
    pintarTraco(M, linhaDoMuro(muro), muro.largura / 2 + 1.2, (q) => { M.m[q] = OBSTACULO })
  }
  for (const { casa } of c.casas.perto(caixa)) if (casa.mao || casa.trancada) pintarContorno(M, cantosDaCasa({ ...casa, w: casa.w + 3, d: casa.d + 3 }), OBSTACULO)
  for (const id of new Set(c.ruas.perto(caixa).map((s) => s.id))) riscar(M, c.exige('ruas', id))
  return { ...M, d: espalhar(M, (v) => v === RUA), beira: espalhar(M, (v) => v !== LIVRE && v !== RUA) }
}

const linhaNaMalha = (rua: Rua): readonly Ponto[] => enxugar(linhaDaRua(rua), 0.25)
function riscar(M: MalhaDeUm, rua: Rua): void {
  pintarTraco(M, linhaNaMalha(rua), rua.largura / 2 + 0.2, (q) => { M.m[q] = RUA })
}
/** A rua nova na malha já medida: as distâncias em volta dela se refazem até `ate`. */
function riscarEMedir(M: ChaoDoBairro, rua: Rua, ate: number): void {
  const r = rua.largura / 2
  pintarTraco(M, linhaNaMalha(rua), ate + r, (q, d) => { if (d - r < M.d[q]) M.d[q] = Math.max(0, d - r) })
  riscar(M, rua)
}

/** A distância de cada quadrado até o mais perto que serve, em duas passadas. */
function espalhar({ L, A, m }: MalhaDeUm, serve: (v: number) => boolean): Float32Array {
  const d = new Float32Array(L * A)
  for (let q = 0; q < d.length; q += 1) d[q] = serve(m[q]) ? 0 : LONGE
  const passa = (q: number, v: number, custo: number): void => { if (d[v] + custo < d[q]) d[q] = d[v] + custo }
  const vizinhos = (q: number, sinal: 1 | -1): void => {
    passa(q, q + sinal, 1)
    passa(q, q + sinal * L, 1)
    passa(q, q + sinal * (L + 1), 1.41)
    passa(q, q + sinal * (L - 1), 1.41)
  }
  for (let j = 1; j < A; j += 1) for (let i = 1; i < L - 1; i += 1) vizinhos(j * L + i, -1)
  for (let j = A - 2; j >= 0; j -= 1) for (let i = L - 2; i > 0; i -= 1) vizinhos(j * L + i, 1)
  return d
}

// ---------------------------------------------------------------- abrir as ruas

/** Nada do que ele fez fica embaixo da rua nova, e ela não entra na água. */
function linhaLivre(c: Cidade, linha: readonly Ponto[], meia: number): boolean {
  const campo = c.campo()
  if (linha.some(([x, y]) => aguaEm(campo, x, y) > -1)) return false
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    const caixa = caixaDosPontos([a, b], meia + 1)
    const afastado = (s: { readonly a: Ponto; readonly b: Ponto; readonly r: number }): boolean => distanciaAoTrecho(b[0], b[1], s.a[0], s.a[1], s.b[0], s.b[1]) > s.r + meia + FOLGA
    if (!c.muros.perto(caixa).every(afastado) || !c.obras.perto(caixa).every(afastado)) return false
    if (c.casas.perto(caixa).some((o) => (o.casa.mao || o.casa.trancada) && distanciaDoRetangulo(cantosDaCasa(o.casa), a, b) < meia + FOLGA)) return false
    if (c.areas.perto(caixa).some((o) => distanciaAoContorno(o.p, ...b) < meia)) return false
  }
  return true
}

/** Tenta abrir esta rua; diz se abriu. */
type Abrir = (p: readonly Ponto[], grande: boolean, reta?: boolean) => boolean

/**
 * Abre as ruas que faltam. `por(pontos, jeito)` põe a rua na mesa e devolve o registro. Devolve se acabou: passada a hora `ate`,
 * quem chamou continua no próximo quadro da tela, do ponto em que a malha ficou.
 */
export function arruar(c: Cidade, zona: ZonaComForma, por: (p: readonly Ponto[], jeito: JeitoDaRuaNova & { readonly reta: boolean }) => Rua, ate = Infinity): boolean {
  if (zona.tracado === 'nenhum' || ehVazia(zona)) return true
  const M = chaoDoBairro(c, zona)
  let chao = 0
  let jaTemRua = false
  for (let q = 0; q < M.m.length; q += 1) {
    if (M.m[q] === LIVRE) chao += 1
    else if (M.m[q] === RUA && M.beira[q] > 1) jaTemRua = true
  }
  if (chao < POUCO_CHAO) return true
  const limite = limiteDoBairro(zona)
  let k = 0
  const sorteio = (): number => {
    k += 1
    return sorte(zona.semente, 83, k)
  }
  let abriu = 0
  const abrir: Abrir = (p, grande, reta = false) => {
    const pontos = pontosCurtos(p)
    const jeito = { ...chaoDaRua(zona, grande), reta }
    if (medirLinha(pontos).total < MENOR_RUA * 0.7 || !linhaLivre(c, linhaDaRua({ p: pontos, reta }), jeito.largura / 2)) return false
    riscarEMedir(M, por(pontos, jeito), limite * REFAZ_ATE)
    abriu += 1
    return true
  }
  if (!jaTemRua && zona.tracado === 'grade') abrirEmGrade(M, contornoDoBairro(zona), limite, abrir)
  if (!jaTemRua && zona.tracado === 'anel') abrirEmAnel(M, contornoDoBairro(zona), limite, abrir)
  const desiste: number[] = []
  for (let volta = 0; volta < TETO_DE_RUAS; volta += 1) {
    // Sem fôlego, para, mas só depois de abrir uma: num PC lento a conta de entrada já gasta o quadro, e o bairro nunca encheria.
    if (abriu > 0 && performance.now() > ate) return false
    const pior = piorLugar(M, limite, desiste)
    if (pior === null) break
    const p = melhorRua(M, pior, zona, limite, sorteio, !jaTemRua && abriu === 0)
    if (p === null || !abrir(p.linha, p.grande, zona.tracado === 'grade')) desiste.push(pior.q)
  }
  return true
}

interface PiorLugar {
  readonly q: number
  readonly x: number
  readonly y: number
}
/** O chão que mais precisa de rua: longe da que existe, e com fundo para uma casa entre a rua nova e a beira. */
function piorLugar(M: ChaoDoBairro, limite: number, desiste: readonly number[]): PiorLugar | null {
  let [melhor, maior] = [-1, -Infinity]
  const perto = limite * 0.7
  // De dois em dois quadrados: nenhum limite é tão pequeno que caiba entre um e outro.
  for (let j = 1; j < M.A; j += 2) {
    for (let q = j * M.L + 1; q < (j + 1) * M.L; q += 2) {
      if (M.m[q] !== LIVRE || M.d[q] <= limite) continue
      const nota = Math.min(M.d[q], limite * 1.45) + Math.min(M.beira[q], limite * 0.8) * 1.15
      if (nota <= maior) continue
      if (desiste.some((v) => Math.abs((v % M.L) - (q % M.L)) < perto && Math.abs(Math.floor(v / M.L) - Math.floor(q / M.L)) < perto)) continue
      maior = nota
      melhor = q
    }
  }
  if (melhor < 0) return null
  const [x, y] = lugarDe(M, melhor)
  return { q: melhor, x, y }
}

interface Andada {
  readonly ate: number
  readonly bateu: number
}
/** Anda do ponto até bater. Fora do bairro ainda anda um pouco, para achar a rua do vizinho. */
function andar(M: MalhaDeUm, x: number, y: number, dx: number, dy: number): Andada {
  let ultimo = 0
  for (let s = PASSO; s < MAIOR_ANDADA; s += PASSO) {
    const v = noChao(M, x + dx * s, y + dy * s)
    if (v === LIVRE) {
      ultimo = s
      continue
    }
    if (v === RUA) return { ate: s + 0.6, bateu: RUA }
    if (v !== FORA) return { ate: Math.max(0, ultimo - 1.2), bateu: v }
    for (let f = s; f < s + FORA_DO_BAIRRO; f += PASSO) {
      const w = noChao(M, x + dx * f, y + dy * f)
      if (w === RUA) return { ate: f + 0.6, bateu: RUA }
      if (w === OBSTACULO || w === OUTRA) break
    }
    return { ate: Math.max(0, ultimo - 0.4), bateu: FORA }
  }
  return { ate: ultimo, bateu: FORA }
}

interface RumoDaRua {
  readonly nota: number
  readonly dx: number
  readonly dy: number
  readonly vai: Andada
  readonly volta: Andada
  readonly total: number
}
/** A nota de quem não bate em rua nenhuma, numa ponta só ou nas duas. */
const NOTA_DA_LIGACAO = [-3, 4, 5]
function melhorRua(M: ChaoDoBairro, { x, y }: PiorLugar, zona: ZonaComForma, limite: number, sorteio: () => number, semRua: boolean): { readonly linha: readonly Ponto[]; readonly grande: boolean } | null {
  const naGrade = zona.tracado === 'grade'
  const torto = naGrade ? 0 : TORTO
  const base = semRua || naGrade ? eixo(contornoDoBairro(zona)) : rumoDaRua(M, x, y) + (sorteio() - 0.5) * torto * 0.5
  const aRua = (px: number, py: number): number => M.d[Math.max(0, casaDaMalha(M, px, py))]
  let melhor: RumoDaRua | null = null
  // Na grade só servem os dois rumos dela; torta, qualquer um de doze.
  for (let k = 0; k < RUMOS; k += naGrade ? RUMOS / 2 : 1) {
    const a = base + (k / RUMOS) * Math.PI
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const [vai, volta] = [andar(M, x, y, dx, dy), andar(M, x, y, -dx, -dy)]
    const total = vai.ate + volta.ate
    if (total < MENOR_RUA) continue
    let nota = total / 30 + (k === 0 ? 0.8 : 0)
    if (!semRua) {
      nota = NOTA_DA_LIGACAO[(vai.bateu === RUA ? 1 : 0) + (volta.bateu === RUA ? 1 : 0)]
      let soma = 0
      for (let s = -volta.ate + 2; s < vai.ate - 2; s += 2) soma += Math.min(limite, aRua(x + dx * s, y + dy * s))
      nota += (soma / Math.max(1, (total - 4) / 2) / limite) * 5
      // Bater quase reto na outra rua; de lado, sobra uma cunha onde casa nenhuma cabe.
      if (vai.bateu === RUA) nota += Math.min(1, aRua(x + dx * (vai.ate - 5), y + dy * (vai.ate - 5)) / 4) * 1.6
      if (volta.bateu === RUA) nota += Math.min(1, aRua(x - dx * (volta.ate - 5), y - dy * (volta.ate - 5)) / 4) * 1.6
      nota -= Math.max(0, total - 90) / 25 + (total < 16 ? 1.5 : 0) + (Math.min(k, RUMOS - k) % (RUMOS / 2) !== 0 ? 0.55 : 0)
    }
    nota += sorteio() * 0.4
    if (melhor === null || nota > melhor.nota) melhor = { nota, dx, dy, vai, volta, total }
  }
  if (melhor === null || melhor.nota < -2) return null
  const { dx, dy, vai, volta, total } = melhor
  const [A, B]: readonly Ponto[] = [[x - dx * volta.ate, y - dy * volta.ate], [x + dx * vai.ate, y + dy * vai.ate]]
  return { linha: torto > 0 ? entortar(M, A, B, torto, sorteio) : [A, B], grande: semRua || total > 62 }
}

/** Para onde vai a rua mais perto daqui: a nova nasce paralela ou de través com ela. */
function rumoDaRua(M: ChaoDoBairro, x: number, y: number): number {
  const e = 1.5
  const em = (px: number, py: number): number => {
    const q = casaDaMalha(M, px, py)
    return q < 0 ? 0 : M.d[q]
  }
  return Math.atan2(em(x, y + e) - em(x, y - e), em(x + e, y) - em(x - e, y))
}

function entortar(M: MalhaDeUm, A: Ponto, B: Ponto, torto: number, sorteio: () => number): readonly Ponto[] {
  const l = comprimento(B[0] - A[0], B[1] - A[1])
  const [nx, ny] = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l]
  const n = l > 46 ? 2 : 1
  for (let forca = torto * Math.min(7, l * 0.15); forca > 0.3; forca *= 0.5) {
    const sinal = sorteio() < 0.5 ? -1 : 1
    const meio = Array.from({ length: n }, (_, k): Ponto => {
      const t = (k + 1) / (n + 1)
      const f = forca * (k > 0 ? -0.8 : 1) * sinal * (0.6 + sorteio() * 0.4)
      return [A[0] + (B[0] - A[0]) * t + nx * f, A[1] + (B[1] - A[1]) * t + ny * f]
    })
    const p = [A, ...meio, B]
    if (linhaDaRua({ p }).slice(2, -2).every(([x, y]) => noChao(M, x, y) === LIVRE)) return p
  }
  return [A, B]
}

const noBairro = (M: MalhaDeUm, [x, y]: Ponto): boolean => {
  const v = noChao(M, x, y)
  return v === LIVRE || v === RUA
}
/** Uma linha qualquer, cortada no que é chão do bairro. */
function pedacosNoChao(M: MalhaDeUm, linha: readonly Ponto[], menor: number): Ponto[][] {
  const pedacos: Ponto[][] = []
  let atual: Ponto[] = []
  const fechar = (): void => {
    if (atual.length > 1 && medirLinha(atual).total >= menor) pedacos.push(atual)
    atual = []
  }
  for (const p of linha) {
    if (noBairro(M, p)) atual.push(p)
    else fechar()
  }
  fechar()
  return pedacos
}

function abrirEmGrade(M: MalhaDeUm, contorno: readonly Ponto[], limite: number, abrir: Abrir): void {
  const a = eixo(contorno)
  const [co, si] = [Math.cos(a), Math.sin(a)]
  const [cx, cy] = [M.x0 + M.L / 2, M.y0 + M.A / 2]
  const R = comprimento(M.L, M.A) / 2
  const fileiras: readonly (readonly [passo: number, u: Ponto, v: Ponto])[] = [[limite * 1.72, [co, si], [-si, co]], [limite * 3.4, [-si, co], [co, si]]]
  for (const [passo, u, v] of fileiras) {
    for (let k = -Math.ceil(R / passo); k <= Math.ceil(R / passo); k += 1) {
      const s = (k + 0.5) * passo
      const linha = Array.from({ length: Math.ceil(R * 2) }, (_, i): Ponto => [cx + v[0] * s + u[0] * (i - R), cy + v[1] * s + u[1] * (i - R)])
      for (const p of pedacosNoChao(M, linha, limite * 1.1)) abrir([p[0], p[p.length - 1]], Math.abs(k + 0.5) < 1, true)
    }
  }
}

const RAIOS_DO_ANEL = 5
function abrirEmAnel(M: ChaoDoBairro, contorno: readonly Ponto[], limite: number, abrir: Abrir): void {
  let meio = -1
  for (let q = 0; q < M.m.length; q += 1) if (M.m[q] === LIVRE && (meio < 0 || M.beira[q] > M.beira[meio])) meio = q
  if (meio < 0) return
  const [x, y] = lugarDe(M, meio)
  const [passo, maior, primeiro] = [limite * 1.85, comprimento(M.L, M.A), Math.max(8, limite * 0.8)]
  for (let r = primeiro, k = 0; r < maior; r += passo, k += 1) {
    const n = Math.max(12, Math.round(r / 1.6))
    const volta = Array.from({ length: n + 1 }, (_, i): Ponto => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r])
    const dentro = volta.map((p) => noBairro(M, p))
    if (!dentro.some(Boolean)) {
      if (r > M.beira[meio] * 2.5) break
      continue
    }
    if (dentro.every(Boolean)) {
      const p = enxugar(volta, 0.35)
      abrir([...p.slice(0, -1), p[0]], k === 0)
      continue
    }
    const comeca = dentro.findIndex((v) => !v)
    for (const p of pedacosNoChao(M, [...volta.slice(comeca, -1), ...volta.slice(0, comeca + 1)], limite * 1.1)) abrir(enxugar(p, 0.35), false)
  }
  for (let k = 0; k < RAIOS_DO_ANEL; k += 1) {
    const a = eixo(contorno) + (k / RAIOS_DO_ANEL) * Math.PI * 2 + 0.3
    const raio = Array.from({ length: Math.ceil(maior) }, (_, i): Ponto => [x + Math.cos(a) * (primeiro + i), y + Math.sin(a) * (primeiro + i)])
    const p = pedacosNoChao(M, raio, limite).find((_, i) => i === 0)
    if (p !== undefined && comprimento(p[0][0] - x, p[0][1] - y) < primeiro + 2) abrir([p[0], p[p.length - 1]], k % 2 === 0, true)
  }
}

export function meioDoContorno(p: readonly Ponto[]): Ponto {
  let [x, y, s] = [0, 0, 0]
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    const f = p[j][0] * p[i][1] - p[i][0] * p[j][1]
    x += (p[j][0] + p[i][0]) * f
    y += (p[j][1] + p[i][1]) * f
    s += f
  }
  return Math.abs(s) < 1e-6 ? p[0] : [x / (3 * s), y / (3 * s)]
}
/** Para onde o contorno é comprido, em radianos. */
function eixo(p: readonly Ponto[]): number {
  const [cx, cy] = meioDoContorno(p)
  let [dif, xy, tudo] = [0, 0, 0]
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    const l = comprimento(p[i][0] - p[j][0], p[i][1] - p[j][1])
    const [dx, dy] = [(p[i][0] + p[j][0]) / 2 - cx, (p[i][1] + p[j][1]) / 2 - cy]
    dif += (dx * dx - dy * dy) * l
    xy += dx * dy * l
    tudo += (dx * dx + dy * dy) * l
  }
  // Quase redondo não aponta para lado nenhum: a grade fica reta com o mapa.
  return comprimento(dif, 2 * xy) < tudo * QUASE_REDONDO ? 0 : 0.5 * Math.atan2(2 * xy, dif)
}
