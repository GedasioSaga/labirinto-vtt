/**
 * A LOCOMOTIVA A DIESEL vista de cima: cabine na frente com o para-brisa, capô comprido e estreito, os ventiladores do teto em fila, o
 * escape e os passadiços dos dois lados. Desenho próprio, sem marca nem pintura de empresa.
 */
import { abaulado, ACO, caixa, comAlfa, disco, encher, FERRO, gastar, grade, mistura, pePor, type Pincel, porBaixo, risco, tons } from './comum'

const CREME = '#e9dcbc'
/** O escape, do meio do carro para a frente, em partes do comprimento: é de onde sai a fumaça. */
export const ESCAPE_DO_DIESEL = 0.02

export function pintarDiesel(g: Pincel, l: number, a: number, cor: string): void {
  const t = tons(cor)
  const ferro = tons(FERRO)
  const [meio, m] = [l / 2, a / 2]
  porBaixo(g, l, a)
  // O estrado: a chapa de fora a fora, com os passadiços em cima.
  caixa(g, -meio, -m, l, a, 0.28)
  encher(g, mistura(t.sombra, FERRO, 0.35), t.fundo, 0.07)
  for (const lado of [-1, 1]) {
    grade(g, -meio + 0.3, lado < 0 ? -m + 0.1 : m - 0.56, l * 0.68, 0.46, '#8d8780')
    // O corrimão, com os pés.
    risco(g, -meio + 0.3, lado * (m - 0.07), meio - 0.35, lado * (m - 0.07), CREME, 0.05)
    for (let x = -meio + 0.35; x < meio - 0.3; x += 0.95) {
      disco(g, x, lado * (m - 0.07), 0.055)
      encher(g, t.fundo)
    }
  }
  // Os degraus das quatro quinas, amarelos para quem sobe.
  for (const x of [-meio + 0.04, meio - 0.24]) {
    for (const y of [-m + 0.1, m - 0.58]) {
      caixa(g, x, y, 0.2, 0.48, 0.04)
      encher(g, '#d8b257', mistura('#d8b257', t.fundo, 0.6), 0.035)
    }
  }
  // O capô comprido, do fundo até a cabine.
  const [de, ate] = [-meio + 0.42, l * 0.17]
  const capo = 0.98
  pePor(g, () => {
    caixa(g, de, -capo, ate - de, capo * 2, 0.12)
    encher(g, abaulado(g, t, capo), t.fundo, 0.06)
  })
  // As portas do motor, em pares, e a faixa clara que corre o capô.
  for (let x = de + 0.55; x < ate - 0.2; x += 0.55) risco(g, x, -capo + 0.05, x, capo - 0.05, comAlfa(t.fundo, 0.3), 0.035)
  for (const lado of [-1, 1]) risco(g, de + 0.06, lado * (capo - 0.17), ate, lado * (capo - 0.17), CREME, 0.1)
  // Os ventiladores do radiador e do freio, em fila no meio do teto.
  for (const x of [-l * 0.4, -l * 0.29, -l * 0.18]) {
    pePor(g, () => {
      disco(g, x, 0, 0.47)
      encher(g, ferro.cor, ferro.fundo, 0.06)
    }, 0.35, 0.1)
    disco(g, x, 0, 0.36)
    encher(g, ferro.fundo)
    for (let k = 0; k < 7; k += 1) {
      const ang = (k / 7) * Math.PI * 2 + x
      risco(g, x, 0, x + Math.cos(ang) * 0.34, Math.sin(ang) * 0.34, comAlfa(ACO, 0.75), 0.075)
    }
    disco(g, x, 0, 0.1)
    encher(g, ACO, ferro.fundo, 0.03)
  }
  // As venezianas atrás do último ventilador.
  for (let i = 0; i < 5; i += 1) risco(g, de + 0.1 + i * 0.075, -0.6, de + 0.1 + i * 0.075, 0.6, comAlfa(t.fundo, 0.55), 0.035)
  // O escape, sujo em volta.
  const escape = l * ESCAPE_DO_DIESEL
  const fuligem = g.createRadialGradient(escape, 0, 0.1, escape, 0, 0.95)
  fuligem.addColorStop(0, 'rgba(48,36,38,.6)')
  fuligem.addColorStop(1, 'rgba(48,36,38,0)')
  g.fillStyle = fuligem
  g.fillRect(escape - 1, -capo, 2, capo * 2)
  caixa(g, escape - 0.34, -0.2, 0.68, 0.4, 0.08)
  encher(g, ferro.sombra, ferro.fundo, 0.05)
  caixa(g, escape - 0.23, -0.1, 0.46, 0.2, 0.05)
  encher(g, '#33282c')
  // A cabine, da largura do carro, com o teto claro.
  const cabine = { de: ate, ate: ate + l * 0.17 }
  pePor(g, () => {
    caixa(g, cabine.de, -m + 0.13, cabine.ate - cabine.de, a - 0.26, 0.14)
    encher(g, abaulado(g, tons(mistura(cor, CREME, 0.62)), m), t.fundo, 0.065)
  })
  // Os vidros: o para-brisa em dois panos e a janela de cada lado.
  for (const lado of [-1, 1]) {
    caixa(g, cabine.ate - 0.3, lado < 0 ? -m + 0.34 : 0.1, 0.24, m - 0.44, 0.05)
    encher(g, '#456272', t.fundo, 0.045)
    risco(g, cabine.ate - 0.24, lado * (m - 0.42), cabine.ate - 0.24, lado * (m - 0.75), 'rgba(226,240,238,.7)', 0.05)
    caixa(g, cabine.de + 0.42, lado < 0 ? -m + 0.17 : m - 0.31, 0.66, 0.14, 0.03)
    encher(g, '#456272', t.fundo, 0.035)
  }
  // A buzina de três bocas, em cima da cabine.
  for (const [i, y] of [-0.16, 0, 0.16].entries()) {
    caixa(g, cabine.de + 0.42, y - 0.045, 0.34 + (i === 1 ? 0.14 : 0), 0.09, 0.03)
    encher(g, '#cda95c', mistura('#cda95c', t.fundo, 0.6), 0.025)
  }
  // O nariz, com as faixas e os faróis.
  const nariz = { de: cabine.ate, ate: meio - 0.42 }
  pePor(g, () => {
    caixa(g, nariz.de, -0.92, nariz.ate - nariz.de, 1.84, 0.2)
    encher(g, abaulado(g, t, 0.92), t.fundo, 0.06)
  })
  g.save()
  caixa(g, nariz.de, -0.92, nariz.ate - nariz.de, 1.84, 0.2)
  g.clip()
  for (const lado of [-1, 1]) for (const k of [0, 1]) risco(g, nariz.de + 0.1 + k * 0.36, 0, nariz.ate + k * 0.36, lado * 0.95, CREME, 0.13)
  g.restore()
  for (const y of [-0.13, 0.13]) {
    disco(g, nariz.ate - 0.13, y, 0.095)
    encher(g, '#fff3cf', mistura('#c79a4b', t.fundo, 0.3), 0.035)
  }
  for (const y of [-m + 0.42, m - 0.42]) {
    disco(g, meio - 0.24, y, 0.1)
    encher(g, '#fff3cf', t.fundo, 0.035)
  }
  gastar(g, l, a, 4101, 0.8)
}
