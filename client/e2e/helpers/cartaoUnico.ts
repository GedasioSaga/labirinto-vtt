// O CARTÃO ÚNICO DAS JORNADAS DA F2 (docs/design/transformacoes/PLANO.md, pendências 4, 5 e 23): a ficha de jogador com
// uma técnica de texto e uma forma de texto (as duas com linhas "Rótulo: valor", sem peças) ao lado do Urso montado do
// laboratório. Textos inventados para o teste (nada copiado de ficha da mesa).
import { expect, type Locator } from '@playwright/test'
import { kaelFera } from '../../src/lib/laboratorio/personas.testkit'
import { ABA_DAS_TECNICAS } from '../../src/lib/batalha/leituraDaFicha'
import { ABA_DAS_TRANSFORMACOES } from '../../src/lib/livros/catalogo'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../../src/lib/personagem'

export const TECNICA_DE_TEXTO = 'Corte Largo'
export const FORMA_DE_TEXTO = 'Pele de Ferro'
export const FORMA_MONTADA = 'Urso'

/** A técnica escrita à mão: Ação, Custo e Dano em texto, sem peças (o cartão mostra as linhas). */
const CORTE_LARGO: CartaoDaFicha = { ...novoCartao(TECNICA_DE_TEXTO), id: 'f2_tec_corte_largo', campos: { acao: 'Padrão', custo: '20 SP', dano: '30 + Força' } }

/** A forma escrita à mão: Ação, Custo, Duração e Dano recebido em texto, sem peças. */
const PELE_DE_FERRO: CartaoDaFicha = {
  ...novoCartao(FORMA_DE_TEXTO),
  id: 'f2_forma_pele_de_ferro',
  campos: { acao: 'Livre', custo: '10 SP por turno', duracao: 'Até desligar', danoRecebido: '-30%' },
}

/** O Kael Fera do laboratório (o Urso montado) como ficha de jogador, com a técnica e a forma de texto. */
export function fichaDoCartaoUnico(): Personagem {
  const base = kaelFera.ficha
  const tecnicas = base.abas[ABA_DAS_TECNICAS] ?? []
  const formas = base.abas[ABA_DAS_TRANSFORMACOES] ?? []
  return { ...base, tipo: 'jogador', abas: { ...base.abas, [ABA_DAS_TECNICAS]: [...tecnicas, CORTE_LARGO], [ABA_DAS_TRANSFORMACOES]: [...formas, PELE_DE_FERRO] } }
}

/** O cartão lido pelo nome exato (o título do cartão). */
export function cartaoLido(onde: Locator, nome: string): Locator {
  return onde.locator('li.lb-cartao').filter({ has: onde.page().getByRole('heading', { name: nome, exact: true }) })
}

/** O x, na tela, onde começa o valor de cada linha "Rótulo: valor" do cartão (o `dd`), na ordem. */
async function xDosValores(cartao: Locator): Promise<number[]> {
  const valores = await cartao.locator('.lb-cartao__linha dd').all()
  const xs: number[] = []
  for (const valor of valores) {
    const caixa = await valor.boundingBox()
    if (caixa === null) throw new Error('um valor do cartão não está na tela')
    xs.push(caixa.x)
  }
  return xs
}

/**
 * Pendência 4: a coluna dos rótulos é fixa. O valor de cada linha "Rótulo: valor" começa no mesmo x nos dois cartões
 * de texto (a técnica e a forma), embora os rótulos tenham larguras diferentes ("Ação:" e "Dano recebido:").
 */
export async function esperaAColunaFixa(onde: Locator): Promise<void> {
  const tecnica = cartaoLido(onde, TECNICA_DE_TEXTO)
  const forma = cartaoLido(onde, FORMA_DE_TEXTO)
  await expect(tecnica.locator('.lb-cartao__linha')).toHaveCount(3)
  await expect(forma.locator('.lb-cartao__linha')).toHaveCount(4)
  const xs = [...(await xDosValores(tecnica)), ...(await xDosValores(forma))]
  const menor = Math.min(...xs)
  const maior = Math.max(...xs)
  expect(maior - menor, `o valor das linhas começa entre x=${menor} e x=${maior} (técnica e forma de texto)`).toBeLessThan(1)
}
