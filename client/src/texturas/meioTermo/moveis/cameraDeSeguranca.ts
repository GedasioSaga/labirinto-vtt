/**
 * CÂMERA DE SEGURANÇA (lote M9 da Cidade viva, 28/12/2026): a chapa presa na parede (o lado de cima da pegada), o braço e o corpo
 * claro apontado para o cômodo, com a aba, a lente escura e a luzinha vermelha.
 *
 * Fica na parede, sem pé no chão. As outras versões (domo no teto, quebrada) moram em `versoes/cameraDeSegurancaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { CINZA_CLARO, GRAFITE } from './apoioDaDelegacia'
import { PLASTICO_CLARO, PLASTICO_ESCURO, porFio, porLed, VERMELHO_LED } from './apoioDosAparelhos'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { bloco, pilhaNoLugar } from './apoioDosBlocos'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, capsula, elipse, type Ponto } from './formas'
import type { Cena, Textura } from './motor'
import { novoFatiador, sombraNoAr, type Fatiador } from './pilhaDeFatias'

const LENTE: Rgb = [0x3c, 0x46, 0x54]

/** A sombra cai na parede e no chão logo abaixo: a câmera é alta. */
export function noAlto(c: ContextoDoMovel, cena: Cena, [mw, mh]: Ponto, desenhar: (f: Fatiador, k: number) => void, corpo: (k: number) => ReturnType<typeof caixa>): void {
  const k = Math.min(c.hw / mw, c.hh / mh)
  cena.corDoPiso = ESCURO_NEUTRO
  const f = novoFatiador(c.peca, cena, c.giro)
  desenhar(f, k)
  f.fechar()
  cena.sombras.push(sombraNoAr(corpo(k), 9 * k, f.q, 0.26, 2.6))
}

/** O corpo da câmera ao comprido em x, a lente na direita. */
function corpoDaCamera(f: Fatiador, k: number, quebrada: boolean): void {
  bloco(f, caixa(-9 * k, -3.6 * k, 6 * k, 3.6 * k, 1.6 * k), 2 * k, 7.4 * k, PLASTICO_CLARO, k, 8620)
  const vidro: Textura = (_u, _v, x, y, _p, s) => {
    const [px, py] = [x / k - 8, y / k]
    if (quebrada && (Math.abs(px + py * 0.7) < 0.35 || Math.abs(px - py * 1.1 + 0.6) < 0.35)) [s[0], s[1], s[2]] = [0xc4, 0xce, 0xd2]
    else if (Math.hypot(px + 0.4, py + 1.2) < 0.9) s[3] += 0.4
  }
  bloco(f, caixa(5.4 * k, -3.1 * k, 9.4 * k, 3.1 * k, 1 * k), 2.4 * k, 6.4 * k, LENTE, k, 8622, vidro)
  // A aba cobre o corpo e deixa a lente de fora.
  bloco(f, caixa(-9.6 * k, -4.4 * k, 7 * k, 4.4 * k, 1.4 * k), 8 * k, 9 * k, CINZA_CLARO, k, 8624, (_u, _v, x, y, _p, s) => {
    if (Math.abs(y / k) > 3.3 && x / k > -8.6) s[3] -= 0.08
  })
  porLed(f, 4.6, 0, 9.2, 1.2, VERMELHO_LED, !quebrada, k, 8626)
}

/** 0,5 x 0,4 casa. */
export function deParede(c: ContextoDoMovel, cena: Cena, quebrada: boolean): void {
  noAlto(c, cena, [14, 11.2], (f, k) => {
    bloco(f, caixa(-8 * k, -11 * k, 3 * k, -8.6 * k, 0.6 * k), 0.4 * k, 9 * k, GRAFITE, k, 8628)
    bloco(f, capsula(-2.6 * k, -9 * k, -3 * k, -1 * k, 1.5 * k), 3 * k, 5 * k, GRAFITE, k, 8630)
    if (quebrada) porFio(f, [[-6, -9], [-11, -5], [-10, 0], [-12.6, 4], [-11.6, 7]], k, 8632, 6, PLASTICO_ESCURO)
    corpoDaCamera(pilhaNoLugar(f, quebrada ? { x: -1 * k, y: 2.4 * k, ang: 0.86 } : { x: 0.6 * k, y: 2 * k, ang: 0.42 }), k, quebrada)
  }, (k) => caixa(-9 * k, -9 * k, 9 * k, 7 * k, 4 * k))
}

/** O domo no teto: o aro claro, a cúpula fumê com o brilho e a lente que se adivinha dentro. */
export function domo(c: ContextoDoMovel, cena: Cena): void {
  noAlto(c, cena, [11.2, 11.2], (f, k) => {
    bloco(f, elipse(0, 0, 10.4 * k, 10.4 * k), 0.4 * k, 3 * k, PLASTICO_CLARO, k, 8640)
    bloco(f, elipse(0, 0, 7.4 * k, 7.4 * k), 3 * k, 5 * k, LENTE, k, 8642, (_u, _v, x, y, _p, s) => {
      const [px, py] = [x / k, y / k]
      const longe = Math.hypot(px, py)
      s[3] += 0.1 * (1 - longe / 7.4)
      if (Math.hypot(px - 1.6, py - 1.4) < 2.6) s[3] -= 0.16
      if (Math.abs(Math.hypot(px + 0.6, py + 0.6) - 5) < 0.6 && px + py < -3.4) s[3] += 0.42
    })
    porLed(f, 7.6, 5, 3.4, 1.1, VERMELHO_LED, true, k, 8644)
  }, (k) => elipse(0, 0, 10 * k, 10 * k))
}

export const montarCameraDeSeguranca: MontarMovel = (c, cena) => deParede(c, cena, false)
