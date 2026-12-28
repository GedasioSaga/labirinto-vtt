/** O VAGÃO-TANQUE visto de cima: o cilindro deitado, com as duas calotas, a tampa no meio e o passadiço dos dois lados dela. */
import { abaulado, ACO, caixa, comAlfa, disco, encher, FERRO, gastar, grade, mistura, pePor, type Pincel, porBaixo, risco, tons } from './comum'

export function pintarTanque(g: Pincel, l: number, a: number, cor: string): void {
  const t = tons(cor)
  const ferro = tons(FERRO)
  const [meio, m] = [l / 2, a / 2]
  porBaixo(g, l, a)
  // O estrado que sobra nas pontas, com a grade de quem engata.
  caixa(g, -meio, -m + 0.12, l, a - 0.24, 0.1)
  encher(g, ferro.sombra, ferro.fundo, 0.06)
  for (const lado of [-1, 1]) grade(g, lado < 0 ? -meio + 0.08 : meio - 0.5, -m + 0.28, 0.42, a - 0.56)
  // O tanque.
  const [x0, comprido, r] = [-meio + 0.42, l - 0.84, m - 0.03]
  const tanque = (): void => caixa(g, x0, -r, comprido, r * 2, r * 0.62)
  pePor(g, () => {
    tanque()
    encher(g, abaulado(g, t, r), t.fundo, 0.07)
  }, 0.55, 0.22)
  g.save()
  tanque()
  g.clip()
  // As calotas escurecem para as pontas.
  for (const lado of [-1, 1]) {
    const d = g.createLinearGradient(lado * (comprido / 2), 0, lado * (comprido / 2 - 1.1), 0)
    d.addColorStop(0, comAlfa(t.fundo, 0.75))
    d.addColorStop(1, comAlfa(t.fundo, 0))
    g.fillStyle = d
    g.fillRect(lado < 0 ? -comprido / 2 : comprido / 2 - 1.1, -r, 1.1, r * 2)
  }
  // As cintas que prendem o tanque no estrado, e as soldas entre as chapas.
  for (const x of [-comprido * 0.33, comprido * 0.33]) {
    risco(g, x, -r, x, r, comAlfa(t.fundo, 0.7), 0.19)
    risco(g, x, -r, x, r, mistura(t.luz, ACO, 0.4), 0.1)
  }
  for (const x of [-comprido * 0.17, comprido * 0.17]) risco(g, x, -r, x, r, comAlfa(t.fundo, 0.32), 0.05)
  // A faixa clara de perigo, uma de cada lado da tampa.
  for (const x of [-1.22, 1.06]) {
    g.fillStyle = '#efe3c6'
    g.fillRect(x, -r, 0.16, r * 2)
  }
  g.restore()
  // O passadiço em volta da tampa, com os corrimãos.
  grade(g, -1.75, -0.24, 3.5, 0.48)
  for (const lado of [-1, 1]) {
    grade(g, -0.62, lado < 0 ? -r + 0.12 : 0.55, 1.24, r - 0.67)
    risco(g, -0.62, lado * (r - 0.14), 0.62, lado * (r - 0.14), '#efe3c6', 0.055)
  }
  // A tampa, com os parafusos e a válvula.
  pePor(g, () => {
    disco(g, 0, 0, 0.5)
    encher(g, t.cor, t.fundo, 0.06)
  }, 0.5, 0.14)
  disco(g, 0, 0, 0.36)
  encher(g, t.luz, comAlfa(t.fundo, 0.5), 0.035)
  for (let k = 0; k < 8; k += 1) {
    disco(g, Math.cos((k / 8) * 6.283) * 0.43, Math.sin((k / 8) * 6.283) * 0.43, 0.035)
    encher(g, t.fundo)
  }
  disco(g, 0, 0, 0.13)
  encher(g, '#c9a45a', mistura('#c9a45a', t.fundo, 0.6), 0.04)
  gastar(g, l, a, 4401, 0.7)
}
