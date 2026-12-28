// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

/**
 * A TABELA DA MISTURA NÃO VAI NA PÁGINA (docs/design/alquimia/DESENHO.md): quem abre o código da página do jogador não acha o que cada
 * planta faz. Anda por todos os imports a partir da entrada dela, os adiados também, e nenhum chega em `regras/alquimia/livre/`.
 * Vale o mesmo para o keno e o bingo (docs/planos/keno-2026-12-27.md): quem sorteia, a chance e as noites de cada nível são só do mestre.
 */

/** `import type` e `import { type A }` somem na compilação; o resto do `from` e o `import()` vão no pacote. */
const DE_VALOR = /(?:^|\n)\s*(?:import|export)(?!\s+type\b|\s*\{\s*type\b[^,}]*(?:,\s*type\b[^,}]*)*,?\s*\})[^'"]*?from\s*['"](\.[^'"]+)['"]|import\s*\(\s*['"](\.[^'"]+)['"]|(?:^|\n)\s*import\s*['"](\.[^'"]+)['"]/g

/** O projeto não tem os tipos do Node: vêm pelo `importActual`, como nos testes de CSS. */
async function andarilho(): Promise<(entrada: string) => Map<string, string>> {
  const { existsSync, readFileSync } = await vi.importActual<{ existsSync(caminho: string): boolean; readFileSync(caminho: string, codificacao: 'utf8'): string }>('node:fs')
  const { fileURLToPath, pathToFileURL, URL: Endereco } = await vi.importActual<{ fileURLToPath(url: string): string; pathToFileURL(caminho: string): URL; URL: typeof URL }>('node:url')
  const SRC = fileURLToPath(new Endereco('../../../', import.meta.url).href).split('\\').join('/')
  // `pathToFileURL`, e não `file:///` na mão: no Linux do GitHub o caminho já começa com barra, cada volta somava mais uma e não acabava.
  const arquivoDe = (de: string, caminho: string): string | null => {
    const base = fileURLToPath(new Endereco(caminho, pathToFileURL(de)).href).split('\\').join('/')
    return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find((um) => existsSync(um)) ?? null
  }
  return (entrada) => {
    const veioDe = new Map([[`${SRC}${entrada}`, '']])
    for (const arquivo of veioDe.keys()) {
      for (const [, a, b, c] of readFileSync(arquivo, 'utf8').matchAll(DE_VALOR)) {
        const proximo = arquivoDe(arquivo, a ?? b ?? c)
        if (proximo !== null && !veioDe.has(proximo)) veioDe.set(proximo, arquivo)
      }
    }
    return veioDe
  }
}

const SO_DO_MESTRE = ['/regras/alquimia/livre/', '/regras/cassino/keno/sorteio.ts', '/regras/cassino/keno/noites.ts', '/regras/cassino/bingo/casa.ts', '/regras/cassino/pachinko/casa.ts', '/regras/cassino/pachinko/noites.ts']
const ehSecreto = (arquivo: string): boolean => SO_DO_MESTRE.some((parte) => arquivo.includes(parte))

describe('o segredo da mistura livre', () => {
  it('a página do jogador não importa a tabela, e o app do mestre importa', async () => {
    const alcanca = await andarilho()
    const daPagina = alcanca('player/main.tsx')
    expect(daPagina.size).toBeGreaterThan(300)
    expect([...daPagina.keys()].some((arquivo) => arquivo.endsWith('Caderno.tsx'))).toBe(true)
    expect([...daPagina].filter(([arquivo]) => ehSecreto(arquivo))).toEqual([])
    expect([...alcanca('App.tsx').keys()].some(ehSecreto)).toBe(true)
  }, 60_000)
})
