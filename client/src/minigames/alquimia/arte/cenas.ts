import { BALAO, BOCA_Y, limitar, PILAO, rampa, TIGELA, type EtapaDeExtrair, type EtapaDeFerver, type EtapaDeMisturar, type EtapaDeMoer } from '../sim'
import { mix, alfa, claro, escuro, roda, elipse, radial, linear, corDaMistura, corPura, type Pincel, W, H, TAU, contexto, corDe } from './pincel'
import { poCamada } from './particulas'

/** AS CENAS: o pilão, o alambique, a lamparina e a tigela, desenhados do estado da etapa. */

const treme = (t: number, q: number): number => Math.sin(t * 83) * q

export function cenaMoer(c: Pincel, e: EtapaDeMoer, ids: readonly string[]): void {
  const { x: px, y: py, raio } = PILAO, m = e.mao, k = 480 / (raio * 2 + 20)
  const corDoPedaco = (i: number): string => corDe(ids[i % ids.length])
  // O pó fica: cada esfregada pinta a camada de baixo.
  if (e.esfrega > 0 && poCamada) {
    const p = contexto(poCamada)
    for (let i = 0; i < 5; i += 1) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * 38
      p.fillStyle = alfa(claro(corDoPedaco(i), Math.random() * 0.4), 0.3)
      roda(p, (m.x + Math.cos(a) * d - px + raio + 10) * k, (m.y + Math.sin(a) * d - py + raio + 10) * k, 2 + Math.random() * 6)
      p.fill()
    }
  }
  if (poCamada) {
    c.save()
    roda(c, px, py, raio + 2)
    c.clip()
    c.drawImage(poCamada, px - raio - 10, py - raio - 10, raio * 2 + 20, raio * 2 + 20)
    c.restore()
  }
  e.pecas.forEach((p, i) => {
    if (p.moida >= 1) return
    const t = 25 * (1 - p.moida * 0.5), cor = corDoPedaco(i)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(p.giro)
    const lascas = p.moida < 0.34 ? [[0, 0, 1]] : p.moida < 0.68 ? [[-9, -4, 0.72], [10, 5, 0.66]] : [[-12, 4, 0.5], [9, -9, 0.5], [6, 11, 0.44]]
    for (const [lx, ly, s] of lascas) {
      const f = [[-1, -0.35], [-0.35, -0.95], [0.6, -0.8], [1, 0], [0.45, 0.85], [-0.6, 0.8]]
      const forma = () => {
        c.beginPath()
        f.forEach(([a, b], j) => c.lineTo(lx + a * t * s, ly + b * t * s * (0.82 + ((i * 3 + j) % 3) * 0.1)))
        c.closePath()
      }
      c.save()
      c.translate(3, 5)
      forma()
      c.fillStyle = 'rgba(15,10,6,.35)'
      c.fill()
      c.restore()
      forma()
      c.fillStyle = linear(c, lx - t, ly - t, lx + t, ly + t, claro(cor, 0.34), cor, escuro(cor, 0.42))
      c.fill()
      c.strokeStyle = alfa(claro(cor, 0.5), 0.5)
      c.lineWidth = 1.3
      c.beginPath()
      c.moveTo(lx - t * s * 0.6, ly - t * s * 0.2)
      c.lineTo(lx + t * s * 0.1, ly - t * s * 0.5)
      c.stroke()
    }
    c.restore()
  })
  for (const o of e.carocos) {
    const q = o.quebrado ? 0 : Math.min(1, o.racha / 0.6) * 2.6
    c.save()
    c.translate(o.x + treme(e.t, q), o.y)
    c.rotate(o.giro)
    if (o.quebrado) {
      c.fillStyle = 'rgba(92,102,40,.42)'
      elipse(c, 0, 0, 32, 25)
      c.fill()
    }
    for (const l of o.quebrado ? [-1, 1] : [0]) {
      c.fillStyle = 'rgba(12,8,5,.45)'
      elipse(c, l * 11 + 3, 5, l ? 9 : 17, 13)
      c.fill()
      c.fillStyle = radial(c, l * 11 - 5, -5, 1, 19, '#7d5a3c', '#3f2818', '#1f130b')
      elipse(c, l * 11, 0, l ? 9 : 17, 13)
      c.fill()
    }
    if (!o.quebrado) {
      c.fillStyle = 'rgba(255,232,196,.5)'
      elipse(c, -6, -5, 4.4, 2, -0.5)
      c.fill()
      if (o.racha > 0.25) {
        c.strokeStyle = '#d8a45c'
        c.lineWidth = 1 + o.racha * 1.8
        c.beginPath()
        c.moveTo(-4, -12)
        c.lineTo(2, -4)
        c.lineTo(-3, 3)
        c.lineTo(4, 12)
        c.stroke()
      }
    }
    c.restore()
  }
  // O pilão: encostado, a sombra some debaixo dele; no ar, ela se afasta.
  const alto = (1 - m.baixo) * 16
  c.fillStyle = `rgba(8,5,3,${0.42 - alto * 0.012})`
  elipse(c, m.x + 6 + alto, m.y + 9 + alto * 1.4, 35, 33)
  c.fill()
  c.save()
  c.translate(m.x, m.y - alto)
  c.lineCap = 'round'
  c.strokeStyle = '#62472d'
  c.lineWidth = 40
  c.beginPath()
  c.moveTo(4, 6)
  c.lineTo(112, 156)
  c.stroke()
  c.strokeStyle = '#967149'
  c.lineWidth = 30
  c.beginPath()
  c.moveTo(1, 4)
  c.lineTo(107, 154)
  c.stroke()
  c.strokeStyle = 'rgba(255,230,186,.24)'
  c.lineWidth = 7
  c.beginPath()
  c.moveTo(-5, 12)
  c.lineTo(98, 156)
  c.stroke()
  c.fillStyle = radial(c, -11, -13, 3, 46, '#cbc4b6', '#8f897d', '#55514a')
  roda(c, 0, 0, 33)
  c.fill()
  c.restore()
}

export function cenaExtrair(c: Pincel, e: EtapaDeExtrair, ids: readonly string[], calmo: boolean): void {
  const cor = corDaMistura(ids), f = e.frasco, boca = e.numeros.boca, y = BOCA_Y
  for (const p of e.pingos) {
    if (p.fase === 'espera' || p.fase === 'fora') continue
    const visto = rampa(p.cresce, 0.2, 0.36)
    const k = p.turvo ? '#6d6040' : cor
    const tom = mix('#a99a86', k, visto)
    const r = p.fase === 'incha' ? 4 + 10 * p.cresce : 13
    const x = p.x + (p.turvo && visto > 0.5 ? treme(e.t + p.semente, 1.4) : 0)
    const cy = p.fase === 'incha' ? p.y - 2 + r * 0.7 : p.y
    const estica = p.fase === 'incha' ? 1.08 : 1.3
    c.fillStyle = radial(c, x - 4, cy - 4, 1, r * 1.35, claro(tom, p.turvo ? 0.16 : 0.62), tom, escuro(tom, 0.36))
    c.beginPath()
    c.moveTo(x, cy - r * estica * 1.35)
    c.bezierCurveTo(x + r * 0.55, cy - r * 0.6, x + r, cy - r * 0.3, x + r, cy + r * 0.12)
    c.arc(x, cy + r * 0.12, r, 0, Math.PI)
    c.bezierCurveTo(x - r, cy - r * 0.3, x - r * 0.55, cy - r * 0.6, x, cy - r * estica * 1.35)
    c.fill()
    if (p.turvo && visto > 0.4) {
      c.fillStyle = `rgba(28,22,12,${0.85 * visto})`
      for (const [a, b, s] of [[-5, 1, 3.4], [4, 5, 3], [3, -5, 2.4], [-2, 8, 2.2]]) {
        roda(c, x + (a * r) / 13, cy + (b * r) / 13, (s * r) / 13)
        c.fill()
      }
    }
    else if (visto > 0.4) {
      c.fillStyle = 'rgba(255,255,255,.75)'
      elipse(c, x - r * 0.36, cy - r * 0.16, r * 0.18, r * 0.34, 0.4)
      c.fill()
    }
  }
  // O frasco: a boca desenhada é a boca que pega.
  const tomba = calmo ? 0 : limitar(f.vx / 5200, -0.13, 0.13)
  c.save()
  c.translate(f.x, y)
  c.rotate(tomba)
  c.fillStyle = 'rgba(0,0,0,.3)'
  elipse(c, 0, 118, 60, 7)
  c.fill()
  const corpo = () => {
    c.beginPath()
    c.moveTo(-boca, 0)
    c.lineTo(-boca + 7, 20)
    c.lineTo(-17, 40)
    c.bezierCurveTo(-20, 58, -56, 78, -54, 104)
    c.quadraticCurveTo(-52, 116, -40, 116)
    c.lineTo(40, 116)
    c.quadraticCurveTo(52, 116, 54, 104)
    c.bezierCurveTo(56, 78, 20, 58, 17, 40)
    c.lineTo(boca - 7, 20)
    c.lineTo(boca, 0)
    c.closePath()
  }
  corpo()
  c.fillStyle = 'rgba(206,222,220,.13)'
  c.fill()
  c.save()
  corpo()
  c.clip()
  const topo = 116 - 72 * e.feito, liq = corPura(cor, 1 - e.turvos * e.numeros.turva)
  c.rotate(-tomba * 1.7)
  if (e.feito > 0.01 || e.turvos > 0) {
    const alt = Math.min(topo, 110)
    c.fillStyle = linear(c, 0, alt, 0, 118, claro(liq, 0.25), liq, escuro(liq, 0.35))
    c.fillRect(-90, alt, 180, 90)
    c.fillStyle = alfa(claro(liq, 0.6), 0.6)
    c.fillRect(-90, alt, 180, 1.6)
  }
  c.restore()
  corpo()
  c.strokeStyle = 'rgba(222,235,232,.42)'
  c.lineWidth = 2
  c.stroke()
  c.strokeStyle = '#d9b06a'
  c.lineWidth = 5
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(-boca, 0)
  c.lineTo(boca, 0)
  c.stroke()
  c.fillStyle = 'rgba(255,255,255,.22)'
  c.beginPath()
  c.roundRect(-42, 82, 6, 22, 3)
  c.fill()
  c.restore()
}

function chama(c: Pincel, x: number, y: number, h: number, larg: number, t: number, cor: string, a: number): void {
  const s = Math.sin(t * 11) * larg * 0.13, s2 = Math.sin(t * 17 + 1) * larg * 0.1
  c.globalAlpha = a
  c.fillStyle = cor
  c.beginPath()
  c.moveTo(x, y)
  c.bezierCurveTo(x - larg, y - h * 0.12, x - larg * 0.72 + s2, y - h * 0.55, x + s, y - h)
  c.bezierCurveTo(x + larg * 0.72 + s2, y - h * 0.55, x + larg, y - h * 0.12, x, y)
  c.fill()
  c.globalAlpha = 1
}

export function cenaFerver(c: Pincel, e: EtapaDeFerver, ids: readonly string[], calmo: boolean): void {
  const final = corDaMistura(ids)
  const x = BALAO.x
  const y = e.balao.y
  const r = 60
  const t = calmo ? 0 : e.t
  const h = 96 * e.chama
  c.fillStyle = radial(c, x, 450, 10, 190 + 90 * e.chama, `rgba(255,170,80,${0.2 * e.chama})`, 'rgba(255,140,60,0)')
  c.fillRect(0, 0, W, H)
  chama(c, x, 492, h, 36 + e.chama * 6, t, e.chama > 1.5 ? '#c8552a' : '#d0702f', 0.85)
  chama(c, x, 492, h * 0.74, 25, t + 0.4, '#eea64a', 0.9)
  chama(c, x, 492, h * 0.42, 14, t + 0.8, '#fbe3a4', 0.95)
  // Pinça e balão andam juntos, presos à régua.
  c.fillStyle = linear(c, 0, y - 80, 0, y - 62, '#a8a194', '#6b655a', '#3f3b34')
  c.beginPath()
  c.roundRect(x + 14, y - 78, 262, 13, 5)
  c.fill()
  c.fillStyle = '#7d5a2c'
  c.beginPath()
  c.roundRect(736, y - 90, 28, 37, 6)
  c.fill()
  c.fillStyle = 'rgba(255,226,170,.3)'
  c.fillRect(740, y - 86, 4, 28)
  const balao = () => {
    c.beginPath()
    c.moveTo(x - 17, y - 116)
    c.lineTo(x - 15, y - 56)
    c.arc(x, y, r, -1.83, -1.31, true)
    c.lineTo(x + 17, y - 116)
    c.closePath()
  }
  balao()
  c.fillStyle = 'rgba(206,222,220,.12)'
  c.fill()
  const cor = corPura(mix('#8fb4bd', final, 0.12 + e.ponto * 0.88), 1 - e.derramou * e.numeros.derrama)
  const topo = y - 10
  c.save()
  balao()
  c.clip()
  c.fillStyle = linear(c, 0, topo, 0, y + r, claro(cor, 0.2), cor, escuro(cor, 0.28))
  c.fillRect(x - 80, topo + Math.sin(t * 6) * e.calor, 160, 100)
  const bolhas = Math.floor(limitar(e.calor, 0, 1.6) * 15)
  for (let i = 0; i < bolhas; i += 1) {
    const v = 0.55 + ((i * 7) % 5) * 0.13, s = (t * v * (0.6 + e.calor) + i * 0.37) % 1
    c.fillStyle = alfa(claro(cor, 0.6), 0.55)
    roda(c, x + Math.sin(i * 2.4) * 44 * (0.5 + s * 0.4), y + r - 8 - s * (r + 2), 2 + ((i * 3) % 4) * (0.5 + s * 0.6))
    c.fill()
  }
  // A espuma sobe pelo gargalo: é ela que avisa.
  if (e.espuma > 0.01) {
    const alto = topo - e.espuma * 108
    const quente = rampa(e.espuma, 0.55, 0.95)
    const ce = mix(claro(cor, 0.62), '#f3dcae', quente)
    c.fillStyle = ce
    c.fillRect(x - 80, alto + 5, 160, topo - alto + 2)
    for (let i = 0; i < 9; i += 1) {
      c.fillStyle = i % 2 ? ce : claro(ce, 0.35)
      roda(c, x - 48 + i * 12, alto + 6 + Math.sin(t * 9 + i * 1.7) * 2.4, 8.5)
      c.fill()
    }
  }
  c.fillStyle = 'rgba(255,255,255,.2)'
  elipse(c, x - 34, y - 14, 6, 19, 0.5)
  c.fill()
  c.restore()
  balao()
  c.strokeStyle = 'rgba(222,235,232,.45)'
  c.lineWidth = 2
  c.stroke()
  c.strokeStyle = 'rgba(228,240,236,.55)'
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(x - 20, y - 117)
  c.lineTo(x + 20, y - 117)
  c.stroke()
  if (e.calor > 0.55 && !calmo)
    for (let i = 0; i < 5; i += 1) {
      const s = (t * 0.5 + i / 5) % 1
      c.fillStyle = `rgba(226,220,206,${0.13 * (1 - s) * Math.min(1, e.calor)})`
      roda(c, x + Math.sin(t * 1.4 + i * 2) * 14 * s, y - 128 - s * 90, 10 + s * 24)
      c.fill()
    }
}

export function cenaMisturar(c: Pincel, e: EtapaDeMisturar, ids: readonly string[], calmo: boolean): void {
  const { x, y, raio } = TIGELA
  const mex = ids.map(corDe)
  const a = mex[0]
  const b = mex[1] ?? a
  /** A terceira planta, na mesa Livre: sem ela as linhas ficam com a cor da mistura. */
  const outra = mex[2]
  const forca = Math.abs(e.giro)
  const cor = corPura(mix(a, corDaMistura(ids), 0.15 + e.cheio * 0.85), limitar(1 - (e.grumos + e.talho + e.perda), 0, 1))
  const R = raio * (0.66 + 0.29 * Math.sqrt(e.cheio))
  const abalo = e.chia ? treme(e.t, calmo ? 0 : 1.6) : 0
  const fx = x + abalo, funil = limitar(forca, 0, 1.6)
  c.fillStyle = radial(c, fx - 40, y - 50, 10, R * 1.5, claro(cor, 0.22), cor, escuro(cor, 0.32))
  roda(c, fx, y, R)
  c.fill()
  // O redemoinho: quanto mais força, mais fundo o olho e mais fechadas as linhas.
  c.save()
  roda(c, fx, y, R)
  c.clip()
  c.lineCap = 'round'
  const sinal = e.giro < 0 ? -1 : 1
  for (let i = 0; i < 9; i += 1) {
    c.strokeStyle = alfa(i % 3 === 0 ? claro(b, 0.45) : i % 3 === 1 ? claro(outra ?? cor, 0.4) : escuro(cor, 0.35), 0.16 + Math.min(0.34, funil * 0.3))
    c.lineWidth = i % 3 === 0 ? 5 : 2.6
    c.beginPath()
    for (let s = 0; s <= 1.001; s += 0.05) {
      const q = R * (0.13 + 0.87 * s), g = e.fase + (i / 9) * TAU - sinal * s * (0.5 + funil * 2.3)
      c.lineTo(fx + Math.cos(g) * q, y + Math.sin(g) * q)
    }
    c.stroke()
  }
  if (funil > 0.06) {
    c.fillStyle = radial(c, fx, y, 0, 22 + funil * 36, alfa(escuro(cor, 0.72), Math.min(0.9, funil * 0.8)), alfa(escuro(cor, 0.5), 0))
    roda(c, fx, y, 22 + funil * 36)
    c.fill()
  }
  const ng = Math.min(26, Math.round(e.grumos * 60))
  for (let i = 0; i < ng; i += 1) {
    const g = i * 2.4 + e.fase * 0.7, q = R * (0.3 + 0.6 * ((i * 0.37) % 1))
    c.fillStyle = alfa(escuro(cor, 0.5), 0.8)
    elipse(c, fx + Math.cos(g) * q, y + Math.sin(g) * q, 5 + (i % 3) * 2, 4 + (i % 2) * 2, g)
    c.fill()
  }
  const ferve = e.chia ? 1 : e.avisa
  if (ferve > 0) {
    const n = Math.round(10 + ferve * 34)
    for (let i = 0; i < n; i += 1) {
      const g = i * 2.4
      const q = R * (1 - 0.32 * ((i * 0.618) % 1) * (e.chia ? 2.2 : 1))
      const s = 3 + ((i * 5 + Math.floor(e.t * 24)) % 5) * (0.6 + ferve * 0.9)
      c.fillStyle = `rgba(255,244,216,${0.34 + 0.36 * ferve})`
      roda(c, fx + Math.cos(g) * q, y + Math.sin(g) * q, s)
      c.fill()
    }
  }
  c.restore()
  if (ferve > 0) {
    c.strokeStyle = `rgba(243,186,102,${0.28 + ferve * 0.5})`
    c.lineWidth = 5
    roda(c, x, y, raio + 14)
    c.stroke()
  }
  // O jarro despeja pela direita; o fio some quando a mão solta.
  const inclina = e.despeja, jx = 766, jy = 190
  if (e.despeja > 0.08 && e.cheio < 1) {
    c.strokeStyle = alfa(claro(b, 0.2), 0.92)
    c.lineWidth = 2 + e.despeja * 6
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(jx - 52, jy + 6)
    c.quadraticCurveTo(jx - 116, jy + 8, x + R * 0.6, y - R * 0.34)
    c.stroke()
  }
  c.save()
  c.translate(jx, jy)
  c.rotate(-0.24 - inclina * 0.42)
  c.fillStyle = 'rgba(8,4,2,.36)'
  elipse(c, 12, 20, 60, 42)
  c.fill()
  c.fillStyle = radial(c, -16, -20, 5, 82, '#d3dad6', '#93a09c', '#566260')
  c.beginPath()
  c.moveTo(-58, -9)
  c.quadraticCurveTo(-34, -40, 10, -40)
  c.arc(12, 0, 40, -1.6, 1.6)
  c.quadraticCurveTo(-34, 40, -58, 9)
  c.closePath()
  c.fill()
  c.fillStyle = radial(c, 4, 4, 2, 34, claro(b, 0.2), b, escuro(b, 0.35))
  elipse(c, 8, 0, 30 * (1 - e.cheio * 0.55), 30 * (1 - e.cheio * 0.55))
  c.fill()
  c.restore()
  const o = e.colher
  c.fillStyle = 'rgba(8,4,2,.3)'
  elipse(c, o.x + 6, o.y + 8, 22, 17)
  c.fill()
  c.strokeStyle = '#6a4a2c'
  c.lineWidth = 17
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(o.x, o.y)
  c.lineTo(o.x - 116, o.y + 178)
  c.stroke()
  c.strokeStyle = '#a07a4c'
  c.lineWidth = 11
  c.beginPath()
  c.moveTo(o.x - 2, o.y - 1)
  c.lineTo(o.x - 119, o.y + 176)
  c.stroke()
  c.fillStyle = radial(c, o.x - 6, o.y - 7, 2, 28, '#c79c64', '#8d673c', '#5c4026')
  elipse(c, o.x, o.y, 22, 17, -0.95)
  c.fill()
}
