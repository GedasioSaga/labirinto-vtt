/**
 * VIATURA DE POLÍCIA vista de cima (lote M8 da Cidade viva, 28/12/2026): o sedã claro com a faixa azul nas beiras do capô, do
 * teto e do porta-malas, e a barra de luz de través logo atrás do para-brisa. Sem brasão, sem placa e sem palavra nenhuma.
 *
 * Como lê de longe: carro claro com um traço vermelho e azul no teto. As luzes que piscam por cima da barra são
 * `lib/mobilia/luzesDosModernos.ts`. A frente é a direita. Material: `pintura`. As outras versões (SUV, à paisana) moram em
 * `versoes/viaturaDePoliciaVersoes.ts`; a carroceria, em `daCarroceria/carroceria.ts`.
 */
import type { Rgb } from '../../ruido'
import type { MontarMovel } from './contexto'
import { barraDeLuz, carro, FAIXA_ESCURA, LUZ_AZUL, LUZ_CLARA, LUZ_VERMELHA, noTeto, pintar, PLASTICO, SEDA, corLisa, type Ganchos, type Modelo, type NoVeiculo } from './daCarroceria/carroceria'
import { capsula, elipse, type Ponto } from './formas'

/** 3,2 x 1,6 casas. */
export const PEGADA_DA_VIATURA: Ponto = [89.6, 44.8]
export const AZUL_DA_FAIXA: Rgb = [0x52, 0x68, 0x94]

/** A barra: vermelha de um lado, azul do outro, a tampa clara no meio. */
export function barraDaViatura(v: NoVeiculo): void {
  barraDeLuz(v, v.teto.x1 - 7 * v.k, v.teto.w - 1 * v.k, (y) => (Math.abs(Math.abs(y) - 6.4) < 0.7 ? null : Math.abs(y) < 6 ? LUZ_CLARA : y < 0 ? LUZ_VERMELHA : LUZ_AZUL), 7945, 6.4)
}

/** A antena no fim do teto. */
export function antena(v: NoVeiculo, x: number, y: number): void {
  const { f, k, zTeto: zt } = v
  noTeto(f, elipse(x, y, 1.7 * k, 1.7 * k), zt + 0.4 * k, zt + 1.8 * k, k, () => corLisa(PLASTICO), 7960)
  noTeto(f, capsula(x, y, x - 7 * k, y, 0.45 * k), zt + 1.8 * k, zt + 2.6 * k, k, () => corLisa(PLASTICO), 7962)
}

export const DE_SERVICO: Ganchos = {
  lado: ({ doChao }, s) => {
    if (doChao > 9 && doChao < 15.5) pintar(s, AZUL_DA_FAIXA)
    else if (doChao > 16.6 && doChao < 17.6) pintar(s, FAIXA_ESCURA)
  },
  // A faixa abre em cunha para o nariz e para a traseira.
  capo: ({ fx, daBeira }, s) => {
    const cunha = fx > 0 ? 2.6 + (fx - 0.42) * 13 : 2.6 + (-fx - 0.74) * 22
    if (daBeira < cunha) pintar(s, AZUL_DA_FAIXA)
  },
  teto: ({ daBeira }, s) => {
    if (daBeira > 1.4 && daBeira < 3.6) pintar(s, AZUL_DA_FAIXA)
  },
  porCima: (v) => {
    barraDaViatura(v)
    antena(v, v.teto.x0 + 8 * v.k, 0)
  },
}

export const VIATURA: Modelo = { ...SEDA, pegada: PEGADA_DA_VIATURA, meiaLataria: 34.5, ganchos: DE_SERVICO }

export const montarViaturaDePolicia: MontarMovel = (c, cena) => carro(c, cena, VIATURA)
