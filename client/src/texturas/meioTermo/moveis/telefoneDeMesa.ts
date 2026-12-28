/**
 * TELEFONE DE MESA (lote M9 da Cidade viva, 28/12/2026): o aparelho solto, para pôr em qualquer móvel: o monofone no gancho, o
 * visor, as doze teclas e o fio enrolado. É o mesmo modelo do telefone que já vem na mesa da delegacia, agora por inteiro.
 *
 * Material: `pintura` (a caixa). As outras versões (tocando, fora do gancho, de disco) moram em `versoes/telefoneDeMesaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { AMBAR_LED, noAparelho, PLASTICO_ESCURO, porFio, porLed } from './apoioDosAparelhos'
import { PAPEL_BRANCO } from './apoioDaDelegacia'
import { bloco, pilhaNoLugar } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, capsula, elipse, poligono, type Forma, type Ponto } from './formas'
import type { Cena } from './motor'
import type { Fatiador } from './pilhaDeFatias'

/** 0,45 x 0,45 casa: a medida do desenho. A ficha o põe na mesa um pouco maior, para se reconhecer no zoom de 100%. */
export const PEGADA_DO_TELEFONE: Ponto = [12.6, 12.6]
const VISOR: Rgb = [0xa8, 0xb8, 0xa2]
const VISOR_ACESO: Rgb = [0xc6, 0xdc, 0xa8]

/** O monofone deitado ao comprido (em y), com as duas conchas. `z` = a altura da barriga dele. */
export function monofone(f: Fatiador, x: number, y: number, z: number, k: number, semente: number, rgb: Rgb = PLASTICO_ESCURO): void {
  for (const lado of [-1, 1]) bloco(f, elipse(x * k, (y + lado * 7.4) * k, 3.3 * k, 3 * k), (z - 1.6) * k, (z + 1.8) * k, rgb, k, semente)
  bloco(f, capsula(x * k, (y - 7) * k, x * k, (y + 7) * k, 2.1 * k), z * k, (z + 2.8) * k, rgb, k, semente + 2)
}

/** O fio enrolado: um risco que ondula do pé do monofone à caixa. */
export function fioEnrolado(f: Fatiador, de: Ponto, ate: Ponto, k: number, semente: number): void {
  const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]]
  const longe = Math.hypot(dx, dy)
  const voltas = Math.round(longe / 1.7)
  const pontos = Array.from({ length: voltas * 2 + 1 }, (_, i): Ponto => {
    const t = i / (voltas * 2)
    const lado = (i === 0 || i === voltas * 2 ? 0 : i % 2 === 0 ? 1 : -1) * 1
    return [de[0] + dx * t - (dy / longe) * lado, de[1] + dy * t + (dx / longe) * lado]
  })
  porFio(f, pontos, k, semente)
}

export const caixaDoTelefone = (k: number): Forma => poligono([[-10 * k, -11 * k], [11 * k, -11 * k], [12 * k, 11.4 * k], [-11 * k, 11.4 * k]])

/** A caixa com o visor, as teclas e a luz de chamada. */
export function aparelho(f: Fatiador, k: number, caixaDaCor: Rgb, tocando: boolean): void {
  bloco(f, caixaDoTelefone(k), 0.4 * k, 5 * k, caixaDaCor, k, 8500, (_u, _v, x, y, _p, s) => {
    const [px, py] = [x / k, y / k]
    if (px > -1 && px < 9.6 && py > -8.6 && py < -4) {
      [s[0], s[1], s[2]] = tocando ? VISOR_ACESO : VISOR
      if (tocando) s[4] = 0.85
      if (px > 0.4 && px < 6.6 && Math.abs(py + 6.4) < 0.6) s[3] -= 0.3
      return
    }
    const [tx, ty] = [(px + 0.6) / 3.6, (py + 2.2) / 3.2]
    if (tx > 0 && tx < 3 && ty > 0 && ty < 4 && tx % 1 < 0.68 && ty % 1 < 0.66) [s[0], s[1], s[2]] = PAPEL_BRANCO
  })
  porLed(f, 9.6, -10, 5.2, 0.9, AMBAR_LED, tocando, k, 8504)
}

export function telefone(c: ContextoDoMovel, cena: Cena, tocando: boolean): void {
  noAparelho(c, cena, PEGADA_DO_TELEFONE, caixaDoTelefone, 5, (f, k) => {
    fioEnrolado(f, [-10.6, 9], [-10.4, -8], k, 8506)
    aparelho(f, k, c.m.pintura.rgb, tocando)
    // Tocando, o monofone pula no gancho.
    monofone(tocando ? pilhaNoLugar(f, { x: 0.6 * k, y: 0, ang: 0.09 }) : f, -6, 0, tocando ? 8 : 6.4, k, 8510)
  })
}

export const montarTelefoneDeMesa: MontarMovel = (c, cena) => telefone(c, cena, false)
