/**
 * A NEVE QUE ASSENTA NA PEDRA, vista de cima (22/12/2026; não é carimbo): a capa do tampo e o fio de neve do pé, da
 * pedra com neve (`pedraNevada.ts`) e do rochedo com neve (`rochedoNevado.ts`).
 *
 * A neve é um campo em px, medido na malha da própria pedra (`_pedrasSoltas.ts`): quantos px o ponto está para dentro
 * da QUINA do tampo e quantos px está fora da beira. Onde o campo passa de zero há neve. Assim a capa para sozinha na
 * quina, como neve de verdade, e a face escura fica à mostra. A beira é empurrada por um ruído esticado num rumo só: sai
 * lisa ao longo dele e em pontas nas duas cabeças, como pincelada.
 *
 * A luz sai do relevo da neve em cinco tons. O que diz que ela é grossa é o fio azul da beira do lado da sombra; sem
 * ele, a capa lia como papel recortado.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { dentroDe, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { tracoQueAfina, type EscadaDaPedra, type PedraPronta } from './_pedrasSoltas'
import type { ContextoDoCarimbo } from './pintura'

/** As cores da neve, da beira que pega luz ao fio da sombra. */
export const BRILHO: Rgb = rgb('#f3f7f9')
export const NEVE: Rgb = rgb('#e4ecf2')
export const MEIA: Rgb = rgb('#d0dbe5')
export const SOMBRA: Rgb = rgb('#bccad6')
export const FIO: Rgb = rgb('#9eb0c4')
export const TONS_DA_NEVE: readonly Rgb[] = [BRILHO, NEVE, MEIA, SOMBRA, FIO]

/** A ardósia fria: mais escura e mais azul que a da pedra sem neve, para a capa clara ter contra o que aparecer. */
export const ARDOSIA_FRIA: EscadaDaPedra = [rgb('#37424e'), rgb('#4d5b6a'), rgb('#697989'), rgb('#8897a5'), rgb('#adbac5')]

// ---------- a pincelada ----------

/** Um valor em cada ponto. */
export type Campo = (x: number, y: number) => number

/** O ruído esticado no rumo `rumo` (radianos), de -0,5 a 0,5: `longa` e `curta` são o tamanho da pincelada, em px. */
export function pincelada(rumo: number, longa: number, curta: number, salto: number): Campo {
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  return (x, y) => {
    const u = x * co + y * si
    const v = y * co - x * si
    return ruido(u / longa + salto, v / curta + salto * 1.7) * 0.72 + ruido(u / (longa * 0.45) + salto * 2.3, v / (curta * 0.45) + salto) * 0.28
  }
}

// ---------- a distância numa malha ----------

/** Mais longe que isto ninguém pergunta, em células. */
const LONGE = 400
/** Os vizinhos já visitados na ida (na volta, os mesmos com o sinal trocado) e quanto cada um dista, em células. */
const QUANTO_DISTA = [1, 1, Math.SQRT2, Math.SQRT2, Math.sqrt(5), Math.sqrt(5), Math.sqrt(5), Math.sqrt(5)] as const

/** A distância de cada célula à linha em que o campo passa por zero, em células: negativa onde ele é positivo. */
function ateABeira(campo: Float32Array, W: number, H: number): Float32Array {
  const d = new Float32Array(W * H).fill(LONGE)
  for (let j = 1; j < H - 1; j += 1) {
    for (let i = 1, o = j * W + 1; i < W - 1; i += 1, o += 1) {
      const tem = campo[o] > 0
      if (campo[o - 1] > 0 === tem && campo[o + 1] > 0 === tem && campo[o - W] > 0 === tem && campo[o + W] > 0 === tem) continue
      // Junto da linha, a fração de célula sai da inclinação do campo: sem ela a beira saía em degraus.
      d[o] = Math.min(1, (2 * Math.abs(campo[o])) / (Math.hypot(campo[o + 1] - campo[o - 1], campo[o + W] - campo[o - W]) || 1e-6))
    }
  }
  const saltos = [-1, -W, -W - 1, -W + 1, -W - 2, -W + 2, -2 * W - 1, -2 * W + 1]
  for (let j = 2; j < H; j += 1) {
    for (let i = 2, o = j * W + 2; i < W - 2; i += 1, o += 1) {
      for (let k = 0; k < 8; k += 1) d[o] = Math.min(d[o], d[o + saltos[k]] + QUANTO_DISTA[k])
    }
  }
  for (let j = H - 3; j >= 0; j -= 1) {
    for (let i = W - 3, o = j * W + W - 3; i >= 2; i -= 1, o -= 1) {
      for (let k = 0; k < 8; k += 1) d[o] = Math.min(d[o], d[o - saltos[k]] + QUANTO_DISTA[k])
    }
  }
  for (let o = 0; o < d.length; o += 1) if (campo[o] > 0) d[o] = -d[o]
  return d
}

/** Vira do avesso o que é miúdo demais: a ilha de neve que leria como respingo e o furo que leria como olho. */
function tirarMiudezas(campo: Float32Array, W: number, H: number, ilha: number, furo: number): void {
  const visto = new Uint8Array(W * H)
  const fila = new Int32Array(W * H)
  for (let inicio = 0; inicio < campo.length; inicio += 1) {
    if (visto[inicio] === 1) continue
    const tem = campo[inicio] > 0
    let fim = 1
    fila[0] = inicio
    visto[inicio] = 1
    for (let k = 0; k < fim; k += 1) {
      const o = fila[k]
      const i = o % W
      for (const q of [i > 0 ? o - 1 : -1, i < W - 1 ? o + 1 : -1, o - W, o + W]) {
        if (q < 0 || q >= campo.length || visto[q] === 1 || campo[q] > 0 !== tem) continue
        visto[q] = 1
        fila[fim] = q
        fim += 1
      }
    }
    if (fim < (tem ? ilha : furo)) for (let k = 0; k < fim; k += 1) campo[fila[k]] = tem ? -1 : 1
  }
}

/**
 * Arredonda as pontas: some o que é mais fino que duas vezes `raio` (em células) e o resto fica de ponta redonda, com a
 * reentrância viva. Neve que assentou não faz franja: com ela a capa lia como tinta espirrada.
 */
function arredondar(campo: Float32Array, W: number, H: number, raio: number): Float32Array {
  const miolo = ateABeira(campo, W, H)
  for (let o = 0; o < miolo.length; o += 1) miolo[o] = -miolo[o] - raio
  const gorda = ateABeira(miolo, W, H)
  for (let o = 0; o < gorda.length; o += 1) gorda[o] = raio - gorda[o]
  return gorda
}

// ---------- a neve ----------

export interface PedidoDeNeve {
  readonly pedra: PedraPronta
  /** Quantos px a neve pode sair da pedra. */
  readonly folga: number
  /**
   * A capa: acima de 0 há neve, em px (somar 1 empurra a beira 1 px). `quina` é quantos px o ponto está para dentro da
   * quina do tampo, e `fora`, quantos px está fora da beira da pedra (negativo dentro dela).
   */
  readonly capa: (x: number, y: number, quina: number, fora: number) => number
  /** O raio, em px, das pontas da capa. */
  readonly redonda: number
  /** A neve do pé, na mesma conta. */
  readonly pe: (x: number, y: number, fora: number) => number
  /** A altura da onda da neve no ponto, em px. */
  readonly onda: Campo
  /** Quantos px a beira da capa leva para arredondar, e a do pé. */
  readonly rolo: number
  readonly roloDoPe: number
  /** O estufado da capa inteira: em quantos px da beira ela chega ao alto, e que alto é esse (px). */
  readonly estufa: readonly [larga: number, alta: number]
  /** Quantos px a sombra da pedra corre no chão. */
  readonly sombra: number
  /** Quanto da altura da pedra aparece no relevo da neve que a cobre, em px. */
  readonly daPedra: number
  /** O recorte mais claro por dentro: acima de 0, em px, recebendo quantos px o ponto está para dentro da neve. */
  readonly recorte?: (x: number, y: number, dentro: number) => number
  /** Em px²: a ilha menor que isto some, e o furo menor que isto fecha. */
  readonly ilha: number
  readonly furo: number
}

export interface Neve {
  /** A distância dela é negativa dentro da neve. */
  readonly forma: Forma
  readonly textura: Textura
}

/** O lugar da altura (0 a 1) entre os campos da malha da pedra, e quantos campos são. */
const ALTO = 2
const CAMPOS_DA_PEDRA = 4
/** A altura em que a encosta vira tampo. */
const NA_QUINA = 0.9
/** Entre estas alturas a beira da neve passa do rolo do pé ao da capa. */
const DO_PE_A_CAPA = [0.15, 0.6] as const
/** A altura do rolo, em fração da largura dele. */
const ALTURA_DO_ROLO = 0.8
/** Para onde a sombra do programa cai (`lib/sombra.ts`): a que a pedra faz na neve do pé segue a mesma direção. */
const DA_SOMBRA_X = 0.54
const DA_SOMBRA_Y = 0.84
/** Em quantos passos a neve do pé procura a pedra que a tapa, e quanto a sombra da pedra a escurece. */
const PASSOS_DA_SOMBRA = 5
const SOMBRA_DA_PEDRA = 0.4
/** Quanto o recorte clareia. */
const LUZ_DO_RECORTE = 0.13

/** Do fio da sombra ao brilho, um degrau de cada vez, com a passagem curta: é o que dá cara de guache, e não de névoa. */
function tomDaNeve(luz: number): Rgb {
  if (luz < 0.1) return misturar(FIO, SOMBRA, passoSuave(-0.1, 0.02, luz))
  if (luz < 0.42) return misturar(SOMBRA, MEIA, passoSuave(0.3, 0.38, luz))
  if (luz < 0.62) return misturar(MEIA, NEVE, passoSuave(0.49, 0.55, luz))
  return misturar(NEVE, BRILHO, passoSuave(0.7, 0.76, luz))
}

/** A cor pronta para cada luz, de `LUZ_MENOR` a 1. */
const DEGRAUS = 240
const LUZ_MENOR = -0.5
const CORES = new Float32Array(DEGRAUS * 3)
for (let i = 0; i < DEGRAUS; i += 1) CORES.set(tomDaNeve(LUZ_MENOR + ((1 - LUZ_MENOR) * i) / DEGRAUS), i * 3)

export function fazerNeve(p: PedidoDeNeve): Neve {
  const { malha } = p.pedra
  const { passo } = malha
  const margem = Math.ceil(p.folga / passo) + 1
  const W = malha.W + margem * 2
  const H = malha.H + margem * 2
  const x0 = malha.x0 - margem * passo
  const y0 = malha.y0 - margem * passo
  const alto = new Float32Array(W * H)
  const naPedra = new Float32Array(W * H).fill(-3 * passo)
  const noTampo = new Float32Array(W * H).fill(-1)
  for (let j = 0; j < malha.H; j += 1) {
    for (let i = 0; i < malha.W; i += 1) {
      const de = j * malha.W + i
      const o = (j + margem) * W + i + margem
      alto[o] = malha.pinta[de * CAMPOS_DA_PEDRA + ALTO]
      naPedra[o] = -malha.longe[de]
      noTampo[o] = alto[o] - NA_QUINA
    }
  }
  const daPedra = ateABeira(naPedra, W, H)
  const doTampo = ateABeira(noTampo, W, H)

  const daCapa = new Float32Array(W * H).fill(-1)
  for (let j = 2; j < H - 2; j += 1) {
    for (let i = 2, o = j * W + 2; i < W - 2; i += 1, o += 1) daCapa[o] = p.capa(x0 + i * passo, y0 + j * passo, -doTampo[o] * passo, daPedra[o] * passo)
  }
  const campo = arredondar(daCapa, W, H, p.redonda / passo)
  for (let j = 2; j < H - 2; j += 1) {
    for (let i = 2, o = j * W + 2; i < W - 2; i += 1, o += 1) campo[o] = Math.max(campo[o], p.pe(x0 + i * passo, y0 + j * passo, daPedra[o] * passo) / passo)
  }
  tirarMiudezas(campo, W, H, p.ilha / (passo * passo), p.furo / (passo * passo))
  const longe = ateABeira(campo, W, H)
  for (let o = 0; o < longe.length; o += 1) longe[o] *= passo

  // O relevo: a pedra embaixo, a onda e a beira arredondada.
  const relevo = new Float32Array(W * H)
  let [i0, j0, i1, j1] = [W, H, 0, 0]
  for (let j = 0, o = 0; j < H; j += 1) {
    for (let i = 0; i < W; i += 1, o += 1) {
      if (longe[o] > 2 * passo) continue
      i0 = Math.min(i0, i)
      j0 = Math.min(j0, j)
      i1 = Math.max(i1, i)
      j1 = Math.max(j1, j)
      const rolo = p.roloDoPe + (p.rolo - p.roloDoPe) * passoSuave(DO_PE_A_CAPA[0], DO_PE_A_CAPA[1], alto[o])
      const daBeira = Math.min(1, Math.max(0, -longe[o] / rolo))
      const doMeio = Math.min(1, Math.max(0, -longe[o] / p.estufa[0]))
      relevo[o] = alto[o] * p.daPedra + p.onda(x0 + i * passo, y0 + j * passo) + rolo * ALTURA_DO_ROLO * Math.sqrt(1 - (1 - daBeira) ** 2) + p.estufa[1] * Math.sqrt(1 - (1 - doMeio) ** 2)
    }
  }
  const luz = new Float32Array(W * H)
  // A sombra do programa é a silhueta empurrada: a neve do pé que cai dentro dela tem de escurecer junto.
  const quePodemTapar = Array.from({ length: PASSOS_DA_SOMBRA }, (_, k) => {
    const s = ((k + 1) / PASSOS_DA_SOMBRA) * (p.sombra / passo)
    return [-Math.round(DA_SOMBRA_X * s), -Math.round(DA_SOMBRA_Y * s)] as const
  })
  for (let j = Math.max(1, j0); j <= Math.min(H - 2, j1); j += 1) {
    for (let i = Math.max(1, i0); i <= Math.min(W - 2, i1); i += 1) {
      const o = j * W + i
      if (longe[o] > passo) continue
      const dx = (relevo[o + 1] - relevo[o - 1]) / (2 * passo)
      const dy = (relevo[o + W] - relevo[o - W]) / (2 * passo)
      let aqui = (dx * 0.62 + dy * 0.48 + 0.62) / Math.sqrt(dx * dx + dy * dy + 1)
      if (alto[o] < 0.5) {
        let tapa = 0
        for (const [di, dj] of quePodemTapar) if (i + di >= 0 && j + dj >= 0) tapa = Math.max(tapa, passoSuave(0, 2.5, -daPedra[o + dj * W + di] * passo))
        aqui -= tapa * SOMBRA_DA_PEDRA * passoSuave(0.5, 0.2, alto[o])
      }
      if (p.recorte !== undefined) aqui += LUZ_DO_RECORTE * passoSuave(-0.6, 0.6, p.recorte(x0 + i * passo, y0 + j * passo, -longe[o]))
      luz[o] = aqui
    }
  }

  const ler = (valores: Float32Array, x: number, y: number): number => {
    const gx = Math.max(0, Math.min(W - 1.001, (x - x0) / passo))
    const gy = Math.max(0, Math.min(H - 1.001, (y - y0) / passo))
    const u = gx % 1
    const v = gy % 1
    const o = (gy - v) * W + (gx - u)
    return (valores[o] * (1 - u) + valores[o + 1] * u) * (1 - v) + (valores[o + W] * (1 - u) + valores[o + W + 1] * u) * v
  }
  return {
    forma: { b: [x0 + i0 * passo, y0 + j0 * passo, x0 + i1 * passo, y0 + j1 * passo], d: (x, y) => ler(longe, x, y) },
    textura: (_u, _v, x, y, peca, s) => {
      const aqui = ler(luz, x, y) + ruido(x * 0.22 + peca.su, y * 0.22 + peca.sv) * 0.07
      const o = Math.min(DEGRAUS - 1, Math.max(0, Math.round(((aqui - LUZ_MENOR) / (1 - LUZ_MENOR)) * DEGRAUS))) * 3
      s[0] = CORES[o]
      s[1] = CORES[o + 1]
      s[2] = CORES[o + 2]
    },
  }
}

/** Põe a neve na cena, por cima da pedra, com a sombra curta que a beira dela faz na pedra. */
export function porNeve(c: ContextoDoCarimbo, cena: Cena, neve: Neve, grossa: number, semente: number): void {
  cena.partes.push(c.peca(neve.forma, { classe: 'liso', rgb: NEVE }, { bisel: 0, contorno: 0.1, semente, textura: neve.textura, projeta: { dist: grossa, forca: 0.36, suave: grossa * 0.4 } }))
}

// ---------- os riscos ----------

/** Quanto da beira da neve o risco respeita, em px. */
const LONGE_DA_BEIRA = 2

/** Um risco na neve: o sulco azul que afina e, do lado de baixo, a beira dele que pega luz. */
export function porRisco(c: ContextoDoCarimbo, cena: Cena, neve: Forma, pontos: readonly Ponto[], grosso: number, semente: number): void {
  const dentro: Forma = { b: neve.b, d: (x, y) => neve.d(x, y) + LONGE_DA_BEIRA }
  const beira = pontos.map(([x, y]): Ponto => [x + grosso * 0.9, y + grosso * 0.7])
  cena.partes.push(c.peca(dentroDe(tracoQueAfina(beira, grosso, 0.2), dentro), { classe: 'liso', rgb: BRILHO }, { bisel: 0, contorno: 0, alfa: 0.85, suave: 0.8, semente }))
  cena.partes.push(c.peca(dentroDe(tracoQueAfina(pontos, grosso, 0.2), dentro), { classe: 'liso', rgb: FIO }, { bisel: 0, contorno: 0, suave: 0.6, semente: semente + 1 }))
}
