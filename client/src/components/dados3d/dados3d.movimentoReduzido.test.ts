import { describe, expect, it, vi } from 'vitest'

/**
 * MOVIMENTO REDUZIDO NA CAIXA DOS DADOS 3D (13/12/2026). A página do jogador não
 * tem a regra global de 1 ms do mestre: cada peça responde por si. A caixa do
 * rolador parava no lugar, mas continuava declarando `transform 150ms` (parada)
 * e `opacity 200ms` (à vista, acima do teto de 160 ms do app). O
 * `e2e/task-movimento-reduzido.spec.ts` mede na tela; aqui a regra no disco, nos
 * dois estados, que a varredura da tela parada não enxerga.
 */

const REDUZIDO = '@media (prefers-reduced-motion: reduce)'
/** O mesmo teto do spec (`TETO_DO_FADE_MS`). */
const TETO_DO_FADE_MS = 160
const ESTADOS = ['.dados3d-rolagens', ".dados3d-rolagens[data-visivel='1']"] as const

async function lerCss(): Promise<string> {
  const { readFileSync } = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
  const { fileURLToPath } = await vi.importActual<{ fileURLToPath(url: string): string }>('node:url')
  const { dirname, join } = await vi.importActual<{ dirname(caminho: string): string; join(...partes: string[]): string }>('node:path')
  return readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'dados3d.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
}

/** O miolo do bloco de movimento reduzido (o arquivo tem um só). */
function blocoReduzido(css: string): string {
  expect(css.split(REDUZIDO), 'o dados3d.css tem um bloco de movimento reduzido').toHaveLength(2)
  const inicio = css.indexOf('{', css.indexOf(REDUZIDO)) + 1
  let fim = inicio
  for (let profundidade = 1; profundidade > 0 && fim < css.length; fim += 1) {
    if (css[fim] === '{') profundidade += 1
    else if (css[fim] === '}') profundidade -= 1
  }
  return css.slice(inicio, fim - 1)
}

/** O último valor de `propriedade` nas regras cujo seletor (ou um da lista) é `seletor`. */
function valorDe(regras: string, seletor: string, propriedade: string): string | undefined {
  let valor: string | undefined
  for (const [, seletores, corpo] of regras.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!seletores.split(',').some((s) => s.trim() === seletor)) continue
    for (const declaracao of corpo.split(';')) {
      const doisPontos = declaracao.indexOf(':')
      if (declaracao.slice(0, doisPontos).trim() === propriedade) valor = declaracao.slice(doisPontos + 1).replace(/\s+/g, ' ').trim()
    }
  }
  return valor
}

/** "opacity 150ms var(--x), visibility 0s linear 150ms" em propriedade → duração em ms (a primeira medida é a duração). */
function duracoes(transicao: string): Map<string, number> {
  return new Map(
    transicao.split(',').map((parte): [string, number] => {
      const [propriedade] = parte.trim().split(' ')
      const medida = /\s([\d.]+)(ms|s)\b/.exec(parte)
      if (medida === null) throw new Error(`transição sem duração: "${parte}"`)
      return [propriedade, Number(medida[1]) * (medida[2] === 's' ? 1000 : 1)]
    }),
  )
}

describe('a caixa do rolador com movimento reduzido', () => {
  it.each(ESTADOS)('%s só esmaece, dentro do teto, e não sai do lugar', async (seletor) => {
    const reduzido = blocoReduzido(await lerCss())
    expect(valorDe(reduzido, seletor, 'transform')).toBe('translate(-50%, 0)')
    const transicao = valorDe(reduzido, seletor, 'transition')
    expect(transicao, 'sem transição própria vale a de sempre, com transform').toBeDefined()
    const porPropriedade = duracoes(transicao ?? '')
    expect([...porPropriedade.keys()].sort()).toEqual(['opacity', 'visibility'])
    expect(porPropriedade.get('opacity')).toBeGreaterThan(0)
    expect(porPropriedade.get('opacity')).toBeLessThanOrEqual(TETO_DO_FADE_MS)
    expect(porPropriedade.get('visibility')).toBe(0)
  })

  it('escondida, ela só deixa de existir para a tela depois do fade; à vista, aparece na hora', async () => {
    const reduzido = blocoReduzido(await lerCss())
    expect(valorDe(reduzido, ESTADOS[0], 'transition')).toMatch(/visibility 0s linear 150ms$/)
    expect(valorDe(reduzido, ESTADOS[1], 'transition')).toMatch(/visibility 0s$/)
  })
})
