/**
 * A QUEDA NO ESCURO (26/12/2026): a bala dela caiu fora da vista, e no lugar em que ELA mirou acendem a mesma bola de fogo, a
 * mesma brasa e o mesmo anel da queda à vista, com faíscas e a fumaça iluminada por baixo. Fica por cima do preto: não mostra
 * chão, pedra, marca, parede nem ficha.
 *
 * Segredo: tudo sai do que a tela já tinha antes da queda (o tipo do canhão, a área, o tempo de voo, a força dos efeitos e o
 * ponto da mira dela). Com inimigo, parede ou porta secreta ali, ou sem nada, cada traço é o mesmo
 * (`player/vista/baqueNoEscuro.test.ts`).
 */
import { atrasoDaBala, type Ponto } from '../../regras/canhao'
import { duracaoDaQueda, type TiroNaTela } from './desenhoDoTiro'
import { bolaDeFogo, criarPedacos, desenharAnelDaQueda, desenharFogo, desenharLista, efeito, tamanhoDaQueda, type Jorro, type Pedaco, type Solta } from './estouroDoTiro'
import { escalaDoEfeito, naTela, sementeDe, VOLTA, type Camera } from './tintaDoCanhao'

type Pincel = CanvasRenderingContext2D

/** Quanto dura a fumaça acesa, em s: a base e o que cada tamanho de queda soma (o mesmo da poeira à vista, `efeitos.js:99`). */
const DURA = { base: 1.35, porTamanho: 0.4 } as const
/** O halo em volta da queda: o raio em casas (a base e o que a área soma), em quanto acende, e a força da labareda e da brasa. */
const HALO = { raio: 3.2, porArea: 1.8, acende: 0.04, labareda: 0.5, some: 7, brasa: 0.3, calmo: 0.2 } as const
/** As balas miúdas estouram pequeno: o raio do halo, em casas, e a força. */
const HALO_MIUDO = { raio: 2.4, forca: 0.6 } as const
/** O leque nominal do órgão, em graus: onde os canos apontam, sem o sorteio de cada bala. */
const LEQUE_GRAUS = 20
/** A rajada bate em volta da mira, a isto dela, em casas. */
const EM_VOLTA_CASAS = 0.45
const COR_DA_FAISCA = ['#ffe2a6', '#ffb45e', '#ff8a3c'] as const

export function duracaoNoEscuro(tiro: Pick<TiroNaTela, 'forma' | 'modelo' | 'area'>): number {
  return tiro.modelo === 'jato' ? duracaoDaQueda(tiro.forma) : DURA.base + DURA.porTamanho * tamanhoDaQueda(tiro.area)
}

const ehMiuda = (tiro: TiroNaTela): boolean => tiro.modelo === 'orgao' || tiro.modelo === 'antiaereo'

/** Onde cada bala estouraria, sem o sorteio dela: a mira; no leque, os nove canos; na rajada, em volta. */
function pontosDaMira(tiro: TiroNaTela, mirou: Ponto, grid: number): readonly Ponto[] {
  if (tiro.modelo === 'orgao' && tiro.origem !== undefined) {
    const { origem } = tiro
    const longe = Math.hypot(mirou.x - origem.x, mirou.y - origem.y)
    const rumo = Math.atan2(mirou.y - origem.y, mirou.x - origem.x)
    return Array.from({ length: 9 }, (_, i) => {
      const a = rumo + ((i / 8 - 0.5) * LEQUE_GRAUS * Math.PI) / 180
      return { x: origem.x + Math.cos(a) * longe, y: origem.y + Math.sin(a) * longe }
    })
  }
  if (tiro.modelo !== 'antiaereo') return [mirou]
  return [0, 1, 2].map((i) => ({ x: mirou.x + Math.cos(i * 2.4) * EM_VOLTA_CASAS * grid, y: mirou.y + Math.sin(i * 2.4) * EM_VOLTA_CASAS * grid }))
}

function faiscas(n: number, x: number, y: number, nasce: number, vel: number, r: () => number, solta: Solta): void {
  for (let i = 0; i < n; i++) {
    const a = r() * VOLTA
    const v = vel * (0.35 + r())
    solta({
      tipo: 'faisca', soma: true, cor: COR_DA_FAISCA[i % COR_DA_FAISCA.length], x, y, nasce, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      va: 3 + r() * 6, pesa: 11, freio: 1.1, vida: 0.55 + r() * 0.75, r0: 0.045 + r() * 0.05, r1: 0,
    })
  }
}

/** A fumaça que sobe e, embaixo dela, o fogo que a ilumina. */
function fumacaAcesa(x: number, y: number, nasce: number, k: number, vida: number, jorro: Jorro): void {
  jorro(Math.round(7 + 5 * k), x, y - 0.15 * k, 0, VOLTA, 4.4 * k, { tipo: 'rolo', nasce, vida, r0: 0.6 * k, r1: 1.6 * k, va: 0.75, freio: 3 })
  // A queda grande tem as chamas mais separadas e mais fracas: somadas no mesmo lugar, elas virariam uma mancha amarela.
  const cheia = Math.max(1, k)
  jorro(Math.round(6 + 2 * k), x, y + 0.2 * k, 0, VOLTA, 3 * k * cheia ** 0.25, { tipo: 'acesa', soma: true, brasido: 0.6 / Math.sqrt(cheia), nasce, vida: vida * 0.8, r0: 0.5 * k, r1: k, va: 0.3, freio: 3 })
}

const listas = new Map<string, readonly Pedaco[]>()
const LISTAS_GUARDADAS = 12

function pedacosNoEscuro(tiro: TiroNaTela, mirou: Ponto, grid: number, calmo: boolean): readonly Pedaco[] {
  const chave = [tiro.id, tiro.modelo, tiro.area, mirou.x, mirou.y, grid, calmo].join()
  const pronta = listas.get(chave)
  if (pronta !== undefined) return pronta
  const { lista, r, solta, jorro } = criarPedacos(sementeDe(tiro.id))
  const vida = DURA.base + DURA.porTamanho * tamanhoDaQueda(tiro.area)
  pontosDaMira(tiro, mirou, grid).forEach((p, i) => {
    const x = p.x / grid
    const y = p.y / grid
    const nasce = atrasoDaBala(tiro.forma, i)
    if (ehMiuda(tiro)) {
      const k = tiro.modelo === 'orgao' ? 0.5 : 1
      if (!calmo) {
        solta({ tipo: 'fogo', soma: true, x, y, nasce, vida: 0.16, r0: 0.5 * k, r1: 0.9 * k })
        faiscas(tiro.modelo === 'orgao' ? 2 : 5, x, y, nasce, 2.2, r, solta)
      }
      jorro(calmo ? 1 : 3, x, y, 0, VOLTA, calmo ? 0 : 1.3, { tipo: 'rolo', nasce, vida: 1, r0: 0.3 * k, r1: 0.7 * k, va: calmo ? 0 : 0.6 })
      return
    }
    const k = tamanhoDaQueda(tiro.area)
    if (calmo) {
      jorro(5, x, y, 0, VOLTA, 0.5 * k, { tipo: 'rolo', nasce, vida, r0: 0.6 * k, r1: k })
      return
    }
    fumacaAcesa(x, y, nasce, k, vida, jorro)
    bolaDeFogo(x, y, nasce, k, solta, jorro)
    faiscas(Math.round(9 * k) + 6, x, y, nasce, 3.4 * Math.sqrt(k), r, solta)
  })
  if (listas.size >= LISTAS_GUARDADAS) listas.delete(listas.keys().next().value ?? '')
  listas.set(chave, lista)
  return lista
}

/** Quanto o halo brilha `s` depois da queda: a labareda que apaga depressa e a brasa que demora. */
function brilhoDoHalo(s: number, dura: number, calmo: boolean): number {
  const u = s / dura
  if (u < 0 || u >= 1) return 0
  if (calmo) return HALO.calmo * (1 - u) * Math.min(1, s / 0.15)
  const treme = 1 + 0.12 * Math.sin(s * 31) * (1 - u)
  return Math.min(1, s / HALO.acende) * (HALO.labareda * Math.exp(-HALO.some * s) + HALO.brasa * (1 - u) ** 1.5 * treme)
}

function desenharHalo(c: Pincel, cam: Camera, ponto: Ponto, raio: number, luz: number): void {
  if (luz <= 0.004) return
  const { x, y } = naTela(cam, ponto)
  c.save()
  c.globalCompositeOperation = 'lighter'
  const g = c.createRadialGradient(x, y, 0, x, y, raio)
  g.addColorStop(0, `rgba(255, 200, 130, ${luz})`)
  g.addColorStop(0.3, `rgba(244, 150, 80, ${luz * 0.62})`)
  g.addColorStop(0.65, `rgba(210, 100, 50, ${luz * 0.2})`)
  g.addColorStop(1, 'rgba(200, 90, 40, 0)')
  c.fillStyle = g
  c.fillRect(x - raio, y - raio, raio * 2, raio * 2)
  c.restore()
}

/** A queda inteira, `s` depois de ela acontecer. O "Clarão e fogo" e a "Fumaça" da ficha mandam cada um na sua parte. */
export function desenharQuedaNoEscuro(c: Pincel, cam: Camera, tiro: TiroNaTela, mirou: Ponto, s: number, grid: number, calmo: boolean): void {
  const dura = duracaoNoEscuro(tiro)
  if (s < 0 || s >= dura) return
  const z = escalaDoEfeito(grid * cam.escala)
  const fogo = efeito(tiro, 'clarao')
  const fumaca = efeito(tiro, 'fumaca')
  const miuda = ehMiuda(tiro) || tiro.modelo === 'jato'
  desenharHalo(c, cam, mirou, (miuda ? HALO_MIUDO.raio : HALO.raio + tiro.area * HALO.porArea) * z, brilhoDoHalo(s, dura, calmo) * (miuda ? HALO_MIUDO.forca : 1) * fogo)
  if (tiro.modelo === 'jato') {
    if (fogo > 0) desenharFogo(c, cam, mirou, s, dura, grid, calmo, fogo)
    return
  }
  desenharLista(c, cam, pedacosNoEscuro(tiro, mirou, grid, calmo), grid * cam.escala, s, fumaca, fogo)
  if (fogo > 0) desenharAnelDaQueda(c, cam, tiro, mirou, s, grid, { calmo })
}

/**
 * As ondas do som, no lugar em que ELA mirou: quando o fogo está desligado na ficha ou o movimento é reduzido, são elas que dizem
 * onde foi. Sempre iguais: nunca dizem onde a bala parou de verdade, nem se havia alguém ou uma parede ali.
 */
export function desenharOndas(c: Pincel, cam: Camera, ponto: Ponto, s: number, calmo: boolean): void {
  const { x, y } = naTela(cam, ponto)
  c.save()
  c.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const u = (s - i * 0.13) / 0.8
    if (u <= 0 || u >= 1) continue
    c.strokeStyle = `rgba(236, 234, 228, ${0.6 * (1 - u)})`
    c.beginPath()
    const r = calmo ? 14 + i * 12 : 8 + u * 54
    for (const a of [-0.5, Math.PI - 0.5]) {
      c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
      c.arc(x, y, r, a, a + 1)
    }
    c.stroke()
  }
  c.restore()
}
