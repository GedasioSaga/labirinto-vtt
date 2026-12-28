/** OS TRENS PARADOS NA IMAGEM EXPORTADA (28/12/2026): os carros de `lib/trensDaImagem.ts`, sem fumaça e sem balanço, já pintados. */
import type { Container } from 'pixi.js'
import type { CarroDaImagem } from '../../lib/trensDaImagem'
import { criarDesenhoDosVagoes, type VagaoNoDesenho } from './desenhoDosVagoes'
import { NO_TUNEL } from './trensNoMapa'

export interface TrensNaImagem {
  readonly camada: Container
  destruir: () => void
}

const noDesenho = ({ trem, carro: { vagao, x, y, ang, comprimento, largura }, parte }: CarroDaImagem): VagaoNoDesenho => ({
  chave: `${trem.id}|${vagao.id}`,
  tipo: vagao.tipo,
  cor: vagao.cor,
  carga: vagao.carga,
  x,
  y,
  ang,
  comprimento,
  largura,
  parte,
  alfaDoTunel: NO_TUNEL,
  andou: 0,
  v: 0,
  fumaca: 0,
  balanco: 0,
})

/** Espera as pinturas: a imagem sai de uma vez só, sem um segundo quadro para completá-la. `null` = nenhum carro nela. */
export function trensNaImagem(carros: readonly CarroDaImagem[], grid: number, paraJogadores: boolean): Promise<TrensNaImagem | null> {
  if (carros.length === 0) return Promise.resolve(null)
  // Na dos jogadores o pedaço que não sai não deixa nem sombra: sem alfa do túnel, o resto do carro não é desenhado.
  const vagoes = carros.map((c) => (paraJogadores ? { ...noDesenho(c), alfaDoTunel: undefined } : noDesenho(c)))
  return new Promise((pronto) => {
    const desenho = criarDesenhoDosVagoes(() => mostrar())
    function mostrar(): void {
      desenho.mostrar(vagoes, grid, 0, true)
      if (desenho.pronto()) pronto({ camada: desenho.carros, destruir })
    }
    function destruir(): void {
      desenho.destruir()
      desenho.carros.destroy({ children: true })
      desenho.fumacas.destroy({ children: true })
    }
    mostrar()
  })
}
