/**
 * TÚNEL COM MARCA DE RODA (29/12/2026, `docs/planos/subsolo/LISTA.md`): a terra batida da galeria (`chaoDeMina.ts`) depois de anos de
 * carrinho passando. Como lê a 25% de zoom: chão pardo escuro com pares de sulcos que correm o túnel inteiro,
 * ora fundos, ora quase apagados.
 *
 * Cada carrinho deixa DOIS sulcos, na bitola dele. Os pares não ficam a distâncias iguais nem marcam sempre com a mesma força, senão o
 * chão lia pano listrado; e nenhum some de vez, senão o sulco lia rachadura. No sulco a terra é funda e lisa (a roda enterrou o pedrisco), a parede de cima fica na sombra, a de baixo pega
 * a luz, e a terra que espirrou faz uma beira gasta dos dois lados.
 *
 * As duas formas: deitado (o túnel corre da esquerda para a direita) e em pé. Trocar os eixos espelha o desenho na diagonal, que é a
 * direção da luz: a sombra continua no lugar certo.
 */
import { empacotar, fbm, luz, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { texturaChaoDeMina } from './chaoDeMina'
import type { DefinicaoDeTextura } from '../embutidas'

/** O ladrilho em casas: as medidas abaixo são em casas. */
const CASAS = 8
/** De um sulco ao outro do mesmo carrinho. */
const BITOLA = 0.74
/** O meio de cada par no ladrilho, com a semente dele. */
const PARES: readonly { readonly meio: number; readonly semente: number }[] = [
  { meio: 0.86, semente: 7811 },
  { meio: 2.62, semente: 7821 },
  { meio: 4.94, semente: 7831 },
  { meio: 6.86, semente: 7841 },
]
/** Meia largura do fundo do sulco, e até onde vai a terra que espirrou para o lado. */
const SULCO = 0.075
const BEIRA = 0.2
/** A força do sulco onde ele é mais raso, de 0 a 1. */
const MAIS_RASO = 0.34
/** O quanto o carrinho ginga para os lados. */
const GINGA = 0.42
const FUNDO: Rgb = rgb('#3b332c')
const PO: Rgb = rgb('#6d6355')

const desempacotar = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255]

/** A terra e os sulcos no ponto (u ao longo do túnel, v atravessado). */
function deitado(u: number, v: number): number {
  let c = desempacotar(texturaChaoDeMina(u, v))
  const y = (v - Math.floor(v)) * CASAS
  for (const { meio, semente } of PARES) {
    if (Math.abs(((y - meio + CASAS * 1.5) % CASAS) - CASAS / 2) > BITOLA) continue
    const ginga = fbm(u, 0.37, 3, 2, semente) * GINGA
    for (const lado of [-1, 1]) {
      // Fora do sulco `d` é a distância até o meio dele: negativa para cima, positiva para baixo.
      const d = ((y - meio - ginga - (lado * BITOLA) / 2 + CASAS * 1.5) % CASAS) - CASAS / 2
      const longe = Math.abs(d)
      if (longe > BEIRA) continue
      const marca = MAIS_RASO + (1 - MAIS_RASO) * passoSuave(-0.3, 0.3, fbm(u, 0.71 + lado * 0.13, 4, 2, semente + 3))
      const largo = SULCO * (1 + fbm(u, 0.19, 24, 2, semente + 5) * 0.4)
      const dentro = passoSuave(largo + 0.028, largo - 0.02, longe) * marca
      const espirro = passoSuave(BEIRA, largo + 0.03, longe) * passoSuave(largo - 0.01, largo + 0.035, longe) * marca
      c = misturar(c, FUNDO, dentro * 0.62)
      c = misturar(c, PO, espirro * 0.3)
      const parede = passoSuave(largo + 0.045, largo, longe) * passoSuave(largo - 0.055, largo - 0.005, longe) * marca
      c = luz(c, parede * (d < 0 ? -0.24 : 0.2))
    }
  }
  return empacotar(c)
}

const NOME = 'Túnel com marca de roda'
const forma = (id: string, nome: string, cor: DefinicaoDeTextura['cor']): DefinicaoDeTextura => ({ id, nome: NOME, escala: 64, casas: CASAS, lado: 1024, forma: { grupo: 'tunel-com-rodas', nome }, cor })

export const textura = forma('tunel-com-rodas', 'Deitado', deitado)
export const emPe = forma('tunel-com-rodas-em-pe', 'Em pé', (u, v) => deitado(v, u))
