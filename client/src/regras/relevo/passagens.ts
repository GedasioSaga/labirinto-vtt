/**
 * AS PASSAGENS DO RELEVO: rampa, escada talhada e pontes. Só por elas a ficha muda de andar. A escada entra na rocha (60% no
 * topo, 40% para fora) e a ponte liga dois topos por cima do vão, deixando passar por baixo. Pura.
 */
import type { MontanhaDoRelevo, PassagemDoRelevo, PonteDoRelevo } from '../../types/mapa/relevo'
import { comprimento, curto, entre, mistura, type Ponto } from '../cidade/contas'
import type { MalhaDoRelevo, PassagemNaMalha, PonteNaMalha } from './malha'
import { COMPRIDO, FOLGA_EMBAIXO, naFaixa, PONTES } from './medidas'
import { degrausDaMontanha } from './montanha'

/** O chão de que a escada precisa livre no pé e no topo. */
const PATAMAR = 1

export type RecusaDaPassagem = 'curta' | 'espaco' | 'mesmoAndar' | 'agua'
export type RecusaDaPonte = 'curta' | 'semTopo' | 'comprida' | 'desnivel' | 'tapada' | 'semVao'

/** `a` embaixo e `b` em cima. */
export type Lance = Pick<PassagemDoRelevo, 'que' | 'a' | 'b' | 'largura' | 'de' | 'para'>
export interface AndarSemEscada {
  readonly a: Ponto
  readonly b: Ponto
  readonly de: number
  readonly para: number
}
export interface LancesDaLinha {
  readonly lances: Lance[]
  readonly faltou: AndarSemEscada[]
  readonly recusa: RecusaDaPassagem | null
}

const celula = ({ L, A }: MalhaDoRelevo, x: number, y: number): number => {
  const i = Math.floor(x * 2)
  const j = Math.floor(y * 2)
  return i < 0 || j < 0 || i >= L || j >= A ? -1 : j * L + i
}
const chaoLivre = (M: MalhaDoRelevo, q: number): boolean => q >= 0 && M.face[q] === 0 && M.pass[q] === 0 && M.agua[q] === 0
const noAndar = (M: MalhaDoRelevo, [x, y]: Ponto, h: number): boolean => {
  const q = celula(M, x, y)
  return chaoLivre(M, q) && M.H[q] === h
}
/** `[para onde vai, comprimento]`. */
const rumo = (a: Ponto, b: Ponto): readonly [number, number, number] => {
  const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1e-6
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]
}

/**
 * Os lances que uma linha pede: um por andar que ela atravessa. `faltou` são os andares cruzados em que não coube nada: quem
 * puxou precisa saber deles, senão a escada pela metade parece inteira. `apertado` deixa o lance sair do prumo do traço.
 */
export function lancesNaLinha(M: MalhaDoRelevo, p0: Ponto, p1: Ponto, largura: number, que: Lance['que'], apertado = true): LancesDaLinha {
  const [ux, uy, comprida] = rumo(p0, p1)
  if (comprida < 0.5) return { lances: [], faltou: [], recusa: 'curta' }
  const em = (s: number): Ponto => [p0[0] + ux * s, p0[1] + uy * s]
  const no = (s: number): number => celula(M, ...em(s))
  const lances: Lance[] = []
  const faltou: AndarSemEscada[] = []
  let semEspaco = false
  let molhou = false
  let firme: { readonly s: number; readonly h: number } | null = null
  // A ponta que caiu na rocha procura o chão mais perto, um pouco além dela.
  const firmar = (s: number, passo: number): number => {
    for (let k = 0; k <= 5; k += 0.25) if (chaoLivre(M, no(s + passo * k))) return s + passo * k
    return s
  }
  const fim = firmar(comprida, 1)
  for (let s = firmar(0, -1); s <= fim; s += 0.25) {
    const q = no(s)
    if (q < 0) firme = null
    else if (M.agua[q] === 1) molhou = true
    if (!chaoLivre(M, q)) continue
    if (firme !== null && firme.h !== M.H[q]) {
      const [baixo, alto] = M.H[q] > firme.h ? [em(firme.s), em(s)] : [em(s), em(firme.s)]
      const [de, para] = [Math.min(firme.h, M.H[q]), Math.max(firme.h, M.H[q])]
      // Num alto estreito a subida de um lado ocupa o lugar da descida do outro: fica a que o traço encontrou antes.
      const lance = encaixarLance(M, baixo, alto, { de, para, largura, que }, apertado, (l) => !lances.some((o) => encostam(o, l)))
      if (lance !== null) lances.push(lance)
      else {
        faltou.push({ a: baixo, b: alto, de, para })
        semEspaco = true
      }
    }
    firme = { s, h: M.H[q] }
  }
  return { lances, faltou, recusa: lances.length > 0 ? null : !semEspaco ? 'mesmoAndar' : molhou ? 'agua' : 'espaco' }
}

/** Um lance ocupa o lugar do outro, ou o chão de que ele precisa no pé e no topo? */
function encostam(m: Lance, n: Lance): boolean {
  const pisa = (f: Lance, o: Lance): boolean => {
    const [ux, uy, l] = rumo(f.a, f.b)
    for (const v of [-f.largura / 2, 0, f.largura / 2]) {
      for (let s = -PATAMAR; s <= l + PATAMAR; s += 0.25) {
        const [r, w, comprido] = naFaixa(o.a, o.b, f.a[0] + ux * s - uy * v, f.a[1] + uy * s + ux * v)
        if (r > -0.25 && r < comprido + 0.25 && Math.abs(w) < o.largura / 2 + 0.25) return true
      }
    }
    return false
  }
  return pisa(m, n) || pisa(n, m)
}

type Jeitinho = readonly [lado: number, giro: number]
/** Quanto a escada pode andar para o lado (em quadrados) e girar (em radianos) quando o traço exato não cabe. */
const JEITINHOS: readonly Jeitinho[] = [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.22], [0, -0.22], [1, 0], [-1, 0], [0, 0.45], [0, -0.45], [1, 0.3], [-1, -0.3], [1, -0.3], [-1, 0.3], [2, 0], [-2, 0]]
/** Num andar apertado a subida vai de viés, encostada na parede, ou nasce ao lado da que chega ali: `[larguras, giro]`. */
const APERTADOS: readonly Jeitinho[] = [[0, 0.8], [0, -0.8], [1.35, 0], [-1.35, 0], [0, 1.05], [0, -1.05], [1.35, 0.6], [-1.35, -0.6], [1.35, -0.6], [-1.35, 0.6], [1.7, 0], [-1.7, 0]]

/** O lance no lugar do traço ou no mais perto dele em que cabe: a mão não acerta o prumo da rocha. */
function encaixarLance(M: MalhaDoRelevo, baixo: Ponto, alto: Ponto, pedido: Omit<Lance, 'a' | 'b'>, apertado: boolean, serve: (l: Lance) => boolean): Lance | null {
  const [ux, uy, l] = rumo(baixo, alto)
  const [mx, my] = [(alto[0] + baixo[0]) / 2, (alto[1] + baixo[1]) / 2]
  const jeitos = apertado ? [...JEITINHOS, ...APERTADOS.map(([vezes, giro]): Jeitinho => [vezes * pedido.largura, giro])] : JEITINHOS
  for (const [lado, giro] of jeitos) {
    const [c, s] = [Math.cos(giro), Math.sin(giro)]
    const [vx, vy] = [ux * c - uy * s, ux * s + uy * c]
    const meio = l / 2 + (lado !== 0 || giro !== 0 ? 0.6 : 0)
    const [x, y] = [mx - uy * lado, my + ux * lado]
    const lance = assentarLance(M, [x - vx * meio, y - vy * meio], [x + vx * meio, y + vy * meio], pedido)
    if (lance !== null && serve(lance)) return lance
  }
  return null
}

/** Do pé (`baixo`) ao topo (`alto`) de uma face: onde a escada começa e acaba, ou `null` se não cabe. */
function assentarLance(M: MalhaDoRelevo, baixo: Ponto, alto: Ponto, pedido: Omit<Lance, 'a' | 'b'>): Lance | null {
  const { de, para, largura, que } = pedido
  const [ux, uy, l] = rumo(baixo, alto)
  const em = (r: number, v: number): Ponto => [baixo[0] + ux * r - uy * v, baixo[1] + uy * r + ux * v]
  const larguras = [-largura / 2, 0, largura / 2]
  let comeca = Infinity
  let acaba = -Infinity
  // A beira pode vir torta: a face é medida nos dois lados e no meio da escada.
  for (const v of larguras) {
    let r = -3
    while (r < l + 3 && noAndar(M, em(r, v), de)) r += 0.125
    if (r === -3) return null
    comeca = Math.min(comeca, r)
    while (r < l + 6 && !noAndar(M, em(r, v), para)) r += 0.125
    if (r >= l + 6) return null
    acaba = Math.max(acaba, r)
  }
  const passa = Math.max(0, (para - de) * COMPRIDO[que] - (acaba - comeca))
  const ra = comeca - passa * 0.4 - 0.15
  const rb = acaba + passa * 0.6 + 0.15
  for (const v of larguras) {
    for (let r = ra - PATAMAR; r < comeca - 0.05; r += 0.25) if (!noAndar(M, em(r, v), de)) return null
    for (let r = rb + PATAMAR; r > acaba + 0.3; r -= 0.25) if (!noAndar(M, em(r, v), para)) return null
  }
  // A mesma prova por que ela passa depois de guardada: assim o que a prévia mostra é o que fica no mapa.
  const [a, b] = [em(ra, 0), em(rb, 0)].map(([x, y]): Ponto => [curto(x), curto(y)])
  const lance = { que, a, b, largura, de, para }
  return conferirPassagem(M, lance) ? lance : null
}

/** A passagem guardada ainda liga os mesmos dois andares? */
export function conferirPassagem(M: MalhaDoRelevo, f: Lance): boolean {
  const [ux, uy, l] = rumo(f.a, f.b)
  const meia = f.largura / 2 - 0.1
  for (const v of [-meia, 0, meia]) {
    for (const r of [0.3, 0.7]) {
      if (!noAndar(M, [f.a[0] - ux * r - uy * v, f.a[1] - uy * r + ux * v], f.de)) return false
      if (!noAndar(M, [f.b[0] + ux * r - uy * v, f.b[1] + uy * r + ux * v], f.para)) return false
    }
  }
  for (let r = 0; r <= l; r += 0.25) {
    const q = celula(M, f.a[0] + ux * r, f.a[1] + uy * r)
    if (q < 0 || M.pass[q] !== 0 || M.agua[q] === 1 || M.H[q] < f.de || M.H[q] > f.para) return false
  }
  return true
}

export function marcarPassagem(M: MalhaDoRelevo, f: Omit<PassagemNaMalha, 'za' | 'zb'> & ({ readonly za: number; readonly zb: number } | Pick<Lance, 'de' | 'para'>)): void {
  const [za, zb] = 'za' in f ? [f.za, f.zb] : [f.de, f.para]
  const l = comprimento(f.b[0] - f.a[0], f.b[1] - f.a[1])
  const alcance = l / 2 + f.largura
  const [cx, cy] = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2]
  const { id, que, a, b, largura, daMontanha } = f
  M.passagens.push({ ...(id === undefined ? {} : { id }), que, a, b, largura, za, zb, ...(daMontanha === true ? { daMontanha } : {}) })
  const numero = M.passagens.length
  for (let j = Math.max(0, Math.floor((cy - alcance) * 2)); j <= Math.min(M.A - 1, (cy + alcance) * 2); j += 1) {
    for (let i = Math.max(0, Math.floor((cx - alcance) * 2)); i <= Math.min(M.L - 1, (cx + alcance) * 2); i += 1) {
      const [r, v] = naFaixa(a, b, (i + 0.5) / 2, (j + 0.5) / 2)
      if (r < 0 || r > l || Math.abs(v) > largura / 2 + 0.05) continue
      const q = j * M.L + i
      M.pass[q] = numero
      M.face[q] = 0
      M.Z[q] = mistura(za, zb, r / l)
    }
  }
}

/** Uma escada entre cada par de andares seguidos, em lados alternados da frente da montanha. `numero`: a dona das células dela. */
export function acharEscadasDaMontanha(M: MalhaDoRelevo, m: MontanhaDoRelevo, base: number, numero: number): Lance[] {
  const achadas: Lance[] = []
  degrausDaMontanha(m).meios.forEach((meio, n) => {
    const lado = n % 2 === 1 ? -1 : 1
    for (const vira of [0.62, 0.35, 0.9, 0.1, -0.35, 1.2, -0.7, 1.6, -1.1, 2.1, -1.6, 2.7]) {
      const a = Math.PI / 2 + lado * vira
      const [dx, dy] = [Math.cos(a), Math.sin(a)]
      const longe: Ponto = [meio.x + dx * (meio.raio * 1.7 + 5), meio.y + dy * (meio.raio * 1.7 + 5)]
      const perto: Ponto = [meio.x + dx * meio.raio * 0.25, meio.y + dy * meio.raio * 0.25]
      // Aqui há doze rumos para tentar: a escada da montanha não precisa ir de viés.
      const { lances } = lancesNaLinha(M, longe, perto, 2, 'escada', false)
      // O alto tem de ser dela: um morro encostado, da mesma altura, não leva a lugar nenhum.
      const boa = lances.find((p) => p.de === base + meio.baixo && p.para === base + meio.altura && M.dona[celula(M, ...p.b)] === numero && achadas.every((o) => comprimento(o.a[0] - p.a[0], o.a[1] - p.a[1]) > 3))
      if (boa === undefined) continue
      achadas.push(boa)
      return
    }
  })
  return achadas
}

// ---------------------------------------------------------------- pontes

type Ponte = Pick<PonteDoRelevo, 'que' | 'a' | 'b' | 'largura'>

/** Encosta as pontas nos dois topos: a ponte começa um passo para dentro da beira. */
export function encaixarPonte(M: MalhaDoRelevo, p0: Ponto, p1: Ponto, que: PonteDoRelevo['que'], largura: number = PONTES[que].largura): Ponte | RecusaDaPonte {
  const l = comprimento(p1[0] - p0[0], p1[1] - p0[1])
  if (l < 1.5) return 'curta'
  const topo = (de: Ponto, para: Ponto): Ponto | null => {
    const [ux, uy] = [(para[0] - de[0]) / l, (para[1] - de[1]) / l]
    const no = (s: number): number => celula(M, de[0] + ux * s, de[1] + uy * s)
    let s = 0
    if (!chaoLivre(M, no(0))) {
      while (s > -5 && !chaoLivre(M, no(s))) s -= 0.25
      if (!chaoLivre(M, no(s))) return null
    }
    const h = M.H[no(s)]
    while (s < l - 1 && chaoLivre(M, no(s + 0.25)) && M.H[no(s + 0.25)] === h) s += 0.25
    return [curto(de[0] + ux * (s - 0.6)), curto(de[1] + uy * (s - 0.6))]
  }
  const a = topo(p0, p1)
  const b = topo(p1, p0)
  if (a === null || b === null) return 'semTopo'
  const ponte = { que, a, b, largura }
  const conta = conferirPonte(M, ponte)
  return typeof conta === 'string' ? conta : ponte
}

/** As duas pontas em chão de andar, o vão mais baixo que elas, e o tamanho e o desnível que aquela ponte aguenta. */
export function conferirPonte(M: MalhaDoRelevo, f: Ponte): { readonly za: number; readonly zb: number } | RecusaDaPonte {
  const limite = PONTES[f.que]
  const [ux, uy, l] = rumo(f.a, f.b)
  if (l > limite.vao) return 'comprida'
  const [qa, qb] = [celula(M, ...f.a), celula(M, ...f.b)]
  if (!chaoLivre(M, qa) || !chaoLivre(M, qb)) return 'semTopo'
  const [za, zb] = [M.H[qa], M.H[qb]]
  if (Math.abs(za - zb) > limite.desnivel) return 'desnivel'
  let vao = 0
  for (let s = 0.5; s < l - 0.5; s += 0.25) {
    const q = celula(M, f.a[0] + ux * s, f.a[1] + uy * s)
    const z = mistura(za, zb, s / l)
    if (q < 0 || M.Z[q] > z + 0.6) return 'tapada'
    // A água é vão mesmo rente à ponte: é por cima dela que se quer passar.
    if (M.Z[q] < z - 0.9 || M.agua[q] === 1) vao += 0.25
  }
  return vao < 1 ? 'semVao' : { za, zb }
}

export function marcarPonte(M: MalhaDoRelevo, f: PonteNaMalha): void {
  M.pontes.push(f)
  const [ux, uy, l] = rumo(f.a, f.b)
  for (let s = 0; s <= l; s += 0.25) {
    for (let v = -f.largura / 2; v <= f.largura / 2; v += 0.25) {
      const q = celula(M, f.a[0] + ux * s - uy * v, f.a[1] + uy * s + ux * v)
      if (q < 0) continue
      const falta = mistura(f.za, f.zb, s / l) - M.Z[q]
      if (falta > 0.6 && falta < FOLGA_EMBAIXO) M.sob[q] = 1
    }
  }
}

/** Altura do piso da ponte num ponto, ou `null` fora dela. */
export function pisoDaPonte(p: PonteNaMalha, x: number, y: number, folga = 0): number | null {
  const [s, v, l] = naFaixa(p.a, p.b, x, y)
  return s < -folga || s > l + folga || Math.abs(v) > p.largura / 2 + folga ? null : mistura(p.za, p.zb, entre(s / l, 0, 1))
}
