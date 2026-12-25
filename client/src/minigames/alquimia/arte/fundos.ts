import { INGREDIENTES_MAX } from '../../../regras/alquimia/bancadaLivre'
import { RECEITAS, type GestoDoPreparo } from '../../../regras/alquimia/tabela'
import { BICOS, PILAO, sorteador, TIGELA, type Sorteador } from '../sim'
import { mix, alfa, claro, escuro, roda, elipse, radial, linear, type Pincel, W, H, TAU, contexto } from './pincel'

/** OS FUNDOS: a bancada com os pratos e a mesa de cada gesto, desenhados uma vez só e guardados. */

const guardados = new Map<string, HTMLCanvasElement>()

/** A bancada de cada modo da mesa, a mesa em que o frasco nasce, ou a de um gesto. */
export type NomeDoFundo = 'receitas' | 'livre' | 'nascimento' | GestoDoPreparo

/** O fundo da bancada ou de um gesto, já na escala da tela. */
export function fundo(nome: NomeDoFundo, escala: number): HTMLCanvasElement {
  const chave = `${nome}@${escala}`
  const pronto = guardados.get(chave)
  if (pronto !== undefined) return pronto
  const tela = document.createElement('canvas')
  tela.width = W * escala
  tela.height = H * escala
  const c = contexto(tela)
  c.scale(escala, escala)
  FUNDOS[nome](c)
  guardados.set(chave, tela)
  return tela
}

function veios(c: Pincel, x: number, y: number, w: number, h: number, rng: Sorteador, cor: string, n: number): void {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  for (let i = 0; i < n; i += 1) {
    const y0 = y + rng() * h, a = 1 + rng() * 5, f = 0.004 + rng() * 0.008, d = rng() * 6
    c.strokeStyle = alfa(rng() < 0.62 ? escuro(cor, 0.6) : claro(cor, 0.3), 0.05 + rng() * 0.13)
    c.lineWidth = 0.5 + rng() * 1.5
    c.beginPath()
    for (let px = x; px <= x + w; px += 26) c.lineTo(px, y0 + Math.sin(px * f + d) * a)
    c.stroke()
  }
  c.restore()
}

function tabuas(c: Pincel, y0: number, y1: number, n: number, semente: number, cor: string): void {
  const rng = sorteador(semente), h = (y1 - y0) / n
  for (let i = 0; i < n; i += 1) {
    const y = y0 + i * h, tom = mix(cor, rng() < 0.5 ? '#2a1a10' : '#6d4d31', rng() * 0.28)
    c.fillStyle = linear(c, 0, y, 0, y + h, claro(tom, 0.05), tom, escuro(tom, 0.16))
    c.fillRect(0, y, W, h)
    veios(c, 0, y, W, h, rng, tom, 46)
    const nx = 120 + rng() * 720, ny = y + h * (0.3 + rng() * 0.4)
    for (let k = 5; k > 0; k -= 1) {
      c.strokeStyle = alfa(escuro(tom, 0.55), 0.16)
      c.lineWidth = 1.4
      elipse(c, nx, ny, k * 6, k * 2.6, 0.05)
      c.stroke()
    }
    c.fillStyle = 'rgba(12,7,4,.5)'
    c.fillRect(0, y + h - 2, W, 2)
    c.fillStyle = 'rgba(255,220,170,.06)'
    c.fillRect(0, y, W, 1)
  }
}

function luzDeVela(c: Pincel, x: number, y: number): void {
  c.fillStyle = radial(c, x, y, 40, 780, 'rgba(255,198,122,.2)', 'rgba(255,170,90,.05)', 'rgba(0,0,0,0)')
  c.fillRect(0, 0, W, H)
  c.fillStyle = radial(c, W * 0.46, H * 0.46, 260, 680, 'rgba(8,5,3,0)', 'rgba(8,5,3,.62)')
  c.fillRect(0, 0, W, H)
}

function anelDeCopo(c: Pincel, x: number, y: number, r: number): void {
  c.strokeStyle = 'rgba(20,11,6,.2)'
  c.lineWidth = 3
  c.beginPath()
  c.arc(x, y, r, 0.4, 5.6)
  c.stroke()
}

function pires(c: Pincel, x: number, y: number): void {
  c.fillStyle = 'rgba(8,4,2,.42)'
  elipse(c, x + 7, y + 11, 72, 69)
  c.fill()
  c.fillStyle = radial(c, x - 24, y - 28, 8, 108, '#cbbb9d', '#a08d70', '#6d5c47')
  roda(c, x, y, 68)
  c.fill()
  c.fillStyle = radial(c, x + 16, y + 20, 6, 78, '#a99779', '#87755b', '#645440')
  roda(c, x, y, 54)
  c.fill()
  c.strokeStyle = 'rgba(255,240,210,.22)'
  c.lineWidth = 1.6
  c.beginPath()
  c.arc(x, y, 66, 3.4, 5.3)
  c.stroke()
}

/** Onde ficam os pratos e o descanso do frasco, nos pontos do palco. */
export interface LugaresDaBancada {
  pires: readonly number[]
  saida: number
  y: number
}

/** A bancada se lê como conta: um prato por ingrediente e, no fim, o descanso do frasco. */
function lugaresPara(pratos: number, y: number): LugaresDaBancada {
  const passo = Math.min(206, 560 / pratos)
  const saida = 604 + ((pratos - 1) * passo) / 2
  return { pires: Array.from({ length: pratos }, (_, i) => saida - 256 - (pratos - 1 - i) * passo), saida, y }
}

/** A mesa de receitas tem os pratos da maior receita. A Livre tem três, mais no alto: embaixo de cada um vão os três gestos. */
export const LUGARES: Readonly<Record<'receitas' | 'livre', LugaresDaBancada>> = {
  receitas: lugaresPara(Math.max(2, ...RECEITAS.map((receita) => receita.ingredientes.length)), 318),
  livre: lugaresPara(INGREDIENTES_MAX, 258),
}

/** `r` = o tamanho dele; o da bancada tem 76. */
function descanso(c: Pincel, x: number, y: number, r = 76): void {
  c.fillStyle = 'rgba(8,4,2,.42)'
  elipse(c, x + 6, y + 9, r + 4, r + 1)
  c.fill()
  c.fillStyle = radial(c, x - r * 0.34, y - r * 0.4, 8, r * 1.58, '#5b3a26', '#432a1c', '#2c1b12')
  roda(c, x, y, r)
  c.fill()
  c.strokeStyle = 'rgba(224,176,110,.5)'
  c.lineWidth = 2
  c.setLineDash([7, 6])
  roda(c, x, y, r - 10)
  c.stroke()
  c.setLineDash([])
}

/** Onde o frasco da mesa Livre nasce (`nascimento.ts`). */
export const DESCANSO_DO_FRASCO = { x: 214, y: 306 }

/** Riscos de giz na tábua: o mais entre os pratos e o igual antes do frasco. */
function giz(c: Pincel, x: number, y: number, igual: boolean): void {
  c.strokeStyle = 'rgba(244,232,208,.55)'
  c.lineWidth = 5
  c.lineCap = 'round'
  c.beginPath()
  if (igual) {
    c.moveTo(x - 15, y - 8)
    c.lineTo(x + 15, y - 9)
    c.moveTo(x - 15, y + 9)
    c.lineTo(x + 14, y + 8)
  }
  else {
    c.moveTo(x - 13, y)
    c.lineTo(x + 13, y - 1)
    c.moveTo(x, y - 13)
    c.lineTo(x + 1, y + 13)
  }
  c.stroke()
}

function parede(c: Pincel): void {
  const rng = sorteador(41)
  c.fillStyle = linear(c, 0, 0, 0, 548, '#2b241d', '#211b16', '#191410')
  c.fillRect(0, 0, W, 548)
  for (let i = 0; i < 260; i += 1) {
    c.fillStyle = rng() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,226,180,.022)'
    elipse(c, rng() * W, rng() * 548, 14 + rng() * 60, 6 + rng() * 22, rng() * 3)
    c.fill()
  }
  // Prateleira ao fundo, fora de foco: diz que lugar é este sem disputar o olho.
  c.fillStyle = '#17110c'
  c.fillRect(0, 250, 214, 9)
  c.fillRect(746, 250, 214, 9)
  const potes: readonly (readonly [
    number,
    number,
    number,
    string
  ])[] = [[34, 40, 62, '#4a3a33'], [88, 30, 84, '#39443c'], [134, 44, 52, '#4d4030'], [186, 26, 74, '#3a3947'], [774, 28, 78, '#3f4635'], [822, 46, 56, '#4a3834'], [880, 34, 88, '#36404a'], [930, 38, 60, '#4b4132']]
  for (const [x, w, h, cor] of potes) {
    c.fillStyle = cor
    c.beginPath()
    c.roundRect(x - w / 2, 250 - h, w, h, 7)
    c.fill()
    c.fillStyle = 'rgba(0,0,0,.28)'
    c.fillRect(x - w / 2, 250 - h * 0.45, w, h * 0.45)
    c.fillStyle = '#231a13'
    c.fillRect(x - w * 0.3, 243 - h, w * 0.6, 9)
    c.fillStyle = 'rgba(255,225,180,.07)'
    c.fillRect(x - w / 2 + 4, 254 - h, 3, h - 12)
  }
  tabuas(c, 548, 600, 1, 7, '#543a26')
  c.fillStyle = 'rgba(255,214,160,.16)'
  c.fillRect(0, 548, W, 1.5)
  c.fillStyle = linear(c, 0, 549, 0, 600, 'rgba(0,0,0,0)', 'rgba(0,0,0,.4)')
  c.fillRect(0, 549, W, 51)
}

const cobre = (c: Pincel, x0: number, x1: number): CanvasGradient => linear(c, x0, 0, x1, 0, '#4d2717', '#a4603a', '#d99a68', '#a05c37', '#5e3120')

function bancada(c: Pincel, { pires: pratos, saida, y }: LugaresDaBancada): void {
  tabuas(c, 0, H, 4, 11, '#4c3423')
  anelDeCopo(c, 150, 470, 40)
  anelDeCopo(c, 716, 486, 33)
  luzDeVela(c, 200, 60)
  for (const x of pratos) pires(c, x, y)
  pratos.slice(1).forEach((x, i) => giz(c, (x + pratos[i]) / 2, y, false))
  giz(c, (pratos[pratos.length - 1] + 68 + saida - 76) / 2, y, true)
  descanso(c, saida, y)
}

const FUNDOS: Readonly<Record<NomeDoFundo, (c: Pincel) => void>> = {
  receitas: (c) => bancada(c, LUGARES.receitas),
  livre: (c) => bancada(c, LUGARES.livre),
  nascimento(c) {
    const { x, y } = DESCANSO_DO_FRASCO
    tabuas(c, 0, H, 4, 11, '#4c3423')
    luzDeVela(c, x, 120)
    descanso(c, x, y, 158)
    // A sombra em que se lê o nome, à direita.
    c.fillStyle = linear(c, 330, 0, 620, 0, 'rgba(17,12,8,0)', 'rgba(17,12,8,.72)', 'rgba(17,12,8,.86)')
    c.fillRect(330, 0, W - 330, H)
  },
  moer(c: Pincel) {
    const { x, y, raio } = PILAO, rng = sorteador(5)
    tabuas(c, 0, H, 4, 23, '#483121')
    luzDeVela(c, 230, 40)
    c.fillStyle = 'rgba(8,4,2,.5)'
    elipse(c, x + 16, y + 24, raio + 46, raio + 42)
    c.fill()
    c.fillStyle = radial(c, x - 110, y - 130, 20, raio * 2.1, '#b5afa3', '#827d73', '#4f4b45')
    roda(c, x, y, raio + 40)
    c.fill()
    c.fillStyle = radial(c, x + 70, y + 84, 20, raio * 1.55, '#8d887d', '#6a665d', '#403d38')
    roda(c, x, y, raio + 6)
    c.fill()
    c.save()
    roda(c, x, y, raio + 40)
    c.clip()
    for (let i = 0; i < 900; i += 1) {
      const a = rng() * TAU, d = Math.sqrt(rng()) * (raio + 40)
      c.fillStyle = rng() < 0.55 ? 'rgba(24,20,16,.2)' : 'rgba(244,236,220,.12)'
      roda(c, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.5 + rng() * 1.5)
      c.fill()
    }
    for (let i = 0; i < 40; i += 1) {
      c.strokeStyle = 'rgba(28,24,20,.09)'
      c.lineWidth = 1
      const r = 30 + rng() * raio * 0.9, a = rng() * TAU
      c.beginPath()
      c.arc(x, y, r, a, a + 0.5 + rng())
      c.stroke()
    }
    c.restore()
    c.strokeStyle = 'rgba(255,245,222,.26)'
    c.lineWidth = 3
    c.beginPath()
    c.arc(x, y, raio + 37, 3.5, 5.2)
    c.stroke()
    c.strokeStyle = 'rgba(20,15,10,.34)'
    c.lineWidth = 7
    c.beginPath()
    c.arc(x, y, raio + 5, 3.2, 5.6)
    c.stroke()
  },
  extrair(c: Pincel) {
    parede(c)
    luzDeVela(c, 260, 60)
    // O alambique: caldeira de cobre e o cano com os três bicos.
    c.fillStyle = cobre(c, 392, 568)
    c.beginPath()
    c.moveTo(410, 96)
    c.bezierCurveTo(396, 20, 440, -30, 480, -34)
    c.bezierCurveTo(520, -30, 564, 20, 550, 96)
    c.closePath()
    c.fill()
    c.fillStyle = 'rgba(40,18,9,.35)'
    c.fillRect(408, 84, 144, 6)
    c.fillStyle = linear(c, 0, 96, 0, 142, '#dba271', '#b06d44', '#6e3d25', '#4a2617')
    c.beginPath()
    c.roundRect(262, 98, 436, 42, 21)
    c.fill()
    c.fillStyle = 'rgba(255,232,196,.34)'
    c.beginPath()
    c.roundRect(280, 105, 400, 5, 3)
    c.fill()
    for (const x of BICOS) {
      c.fillStyle = cobre(c, x - 17, x + 17)
      c.beginPath()
      c.moveTo(x - 17, 134)
      c.lineTo(x + 17, 134)
      c.lineTo(x + 8, 192)
      c.lineTo(x + 9, 202)
      c.lineTo(x - 9, 202)
      c.lineTo(x - 8, 192)
      c.closePath()
      c.fill()
      c.fillStyle = '#c08a4e'
      c.beginPath()
      c.roundRect(x - 21, 128, 42, 10, 4)
      c.fill()
      c.fillStyle = 'rgba(255,236,200,.4)'
      c.fillRect(x - 17, 130, 30, 2)
    }
  },
  ferver(c: Pincel) {
    parede(c)
    luzDeVela(c, 480, 420)
    // A lamparina de latão.
    c.fillStyle = 'rgba(0,0,0,.4)'
    elipse(c, 486, 556, 92, 10)
    c.fill()
    c.fillStyle = linear(c, 402, 0, 558, 0, '#5e4218', '#c08c3f', '#eac27a', '#a97a34', '#553b16')
    c.beginPath()
    c.moveTo(408, 552)
    c.quadraticCurveTo(398, 512, 450, 508)
    c.lineTo(510, 508)
    c.quadraticCurveTo(562, 512, 552, 552)
    c.closePath()
    c.fill()
    c.fillStyle = '#80602a'
    c.fillRect(462, 496, 36, 14)
    c.fillStyle = '#3a2c1c'
    c.fillRect(471, 486, 18, 12)
    // A régua da pinça.
    c.fillStyle = linear(c, 742, 0, 758, 0, '#4a4640', '#8d877b', '#4a4640')
    c.fillRect(742, 96, 16, 452)
    c.fillStyle = '#5b5549'
    c.beginPath()
    c.roundRect(712, 536, 76, 14, 5)
    c.fill()
  },
  misturar(c: Pincel) {
    const { x, y, raio } = TIGELA
    tabuas(c, 0, H, 4, 37, '#4a3324')
    luzDeVela(c, 220, 50)
    anelDeCopo(c, 150, 130, 44)
    c.fillStyle = 'rgba(8,4,2,.5)'
    elipse(c, x + 15, y + 22, raio + 34, raio + 30)
    c.fill()
    c.fillStyle = radial(c, x - 110, y - 120, 16, raio * 2, '#d8a06f', '#a5643c', '#5a2f1c')
    roda(c, x, y, raio + 26)
    c.fill()
    c.fillStyle = radial(c, x + 60, y + 74, 20, raio * 1.5, '#8a5334', '#5e3521', '#371d12')
    roda(c, x, y, raio + 4)
    c.fill()
    c.strokeStyle = 'rgba(255,232,196,.42)'
    c.lineWidth = 3
    c.beginPath()
    c.arc(x, y, raio + 23, 3.5, 5.3)
    c.stroke()
  },
}
