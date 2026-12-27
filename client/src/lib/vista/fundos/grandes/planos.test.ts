import { expect, it } from 'vitest'
import { PLANOS } from './planos'

/** O "Tamanho" encolhe o desenho; com o zoom mais longe a tela alcança 400 casas do MAPA, e antes disso nenhum fundo pode aparecer espelhado. */
it('todo fundo pintado passa da borda até onde a tela alcança, no mapa grande e no pequeno com a Altura "Alta"', async () => {
  for (const [fundo, criar] of Object.entries(PLANOS)) for (const [lado, tamanho] of [[88, 46], [200, 100]] as const) {
    const { folga } = await criar(lado, '#8f8577', tamanho)
    expect(((lado + folga * 2) * tamanho) / 100, `${fundo}, lado ${lado}, Tamanho ${tamanho}%`).toBeGreaterThanOrEqual(400)
  }
}, 60_000)
