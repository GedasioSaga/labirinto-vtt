import type { DefinicaoDeTextura } from '../embutidas'
import { fbm, hash, luz, luzNaInclinacao, LUZ_NO_PLANO, misturar, mod, passoSuave, rgb, valor, type Rgb } from '../ruido'

/**
 * O QUE OS QUATRO CHÃOS DA CASA DE MÁQUINAS DIVIDEM (29/12/2026, `docs/planos/steampunk/LISTA.md`): as cores do ferro negro e do latão, o
 * rebite, o friso e o relevo com a luz de cima à esquerda. Tudo em casas; o ladrilho tem 8, e o que se repete dentro dele divide 8.
 */

export const CASAS = 8

/** O ferro quase preto, um nada frio, e o gasto dele por onde se anda. */
export const FERRO: Rgb = rgb('#3d3f43')
export const FERRO_GASTO: Rgb = rgb('#595a5b')
/** O latão velho: dourado apagado, gasto claro no alto e escuro no fundo do risco. */
export const LATAO: Rgb = rgb('#806a45')
export const LATAO_GASTO: Rgb = rgb('#a28a5c')
export const LATAO_FUNDO: Rgb = rgb('#4c3e29')

export const naVolta = (t: number): number => t - Math.floor(t)

/** A luz numa ladeira de inclinação (dx, dy): positiva sobe para a direita e para baixo, e por isso recebe a luz. */
export const comRelevo = (cor: Rgb, dx: number, dy: number, forca: number): Rgb => luz(cor, (luzNaInclinacao(dx, dy) - LUZ_NO_PLANO) * forca)

/** O metal de uma peça: a cor dela, a mancha larga, o grão miúdo e o gasto claro. `n` sorteia a peça. */
export function metal(cor: Rgb, gasta: Rgb, uu: number, vv: number, n: number, quanto = 0.4): Rgb {
  const mancha = fbm(uu, vv, 8, 3, 5210)
  const c = luz(cor, (hash(n, 3, 5211) - 0.5) * 0.09 + mancha * 0.07 + (valor(uu * 384, vv * 384, 384, 5212) - 0.5) * 0.035)
  return misturar(c, gasta, passoSuave(0.55, 0.92, fbm(uu, vv, 18, 3, 5213) * 0.5 + 0.5) * quanto)
}

/** O rebite (ou parafuso) de centro a (dx, dy) do ponto: a sombra que ele joga, a cabeça redonda e o brilho dela. */
export function comRebite(c: Rgb, dx: number, dy: number, raio: number, cor: Rgb): Rgb {
  const daSombra = Math.hypot(dx - raio * 0.35, dy - raio * 0.35)
  if (daSombra > raio * 1.6) return c
  const d = Math.hypot(dx, dy)
  const comSombra = luz(c, -0.42 * passoSuave(raio * 1.45, raio * 0.75, daSombra))
  if (d > raio * 1.08) return comSombra
  const ladeira = d < 1e-6 ? 0 : (0.95 * (d / raio) ** 2) / d
  return misturar(comRelevo(cor, -dx * ladeira, -dy * ladeira, 0.62), comSombra, passoSuave(raio * 0.92, raio * 1.08, d))
}

/** A distância, com sinal, de `t` até a linha mais perto de um passo. */
export const ateALinha = (t: number, passo: number): number => mod(t + passo / 2, passo) - passo / 2

export interface CasaDoFriso { readonly meia: number; readonly raioDoParafuso: number; readonly passoDoParafuso: number }

/** O friso de latão deitado sobre a junta: `a` atravessa o friso e `t` corre por ele. Fora dele, só a sombra que ele joga. */
export function comFriso(c: Rgb, a: number, t: number, latao: Rgb, { meia, raioDoParafuso, passoDoParafuso }: CasaDoFriso): Rgb {
  const longe = Math.abs(a)
  if (longe > meia + 0.05) return c
  if (longe > meia) return luz(c, (a > 0 ? -0.4 : -0.16) * passoSuave(meia + 0.05, meia, longe))
  const beira = passoSuave(meia * 0.55, meia, longe) * (a > 0 ? -1.1 : 1.1)
  return comRebite(comRelevo(latao, 0, beira, 0.5), ateALinha(t - passoDoParafuso / 2, passoDoParafuso), a, raioDoParafuso, luz(latao, 0.16))
}

/** As duas formas de um cartão da casa de máquinas. */
export const formaDoChao = (grupo: string, nomeDoCartao: string) => (id: string, nome: string, cor: DefinicaoDeTextura['cor']): DefinicaoDeTextura => ({ id, nome: nomeDoCartao, escala: 64, casas: CASAS, lado: 1024, forma: { grupo, nome }, cor })
