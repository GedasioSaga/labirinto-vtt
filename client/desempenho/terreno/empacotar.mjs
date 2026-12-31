// Junta um roteiro do `desempenho/terreno/` com o código do app num arquivo só, para rodar em node puro: sem Vite, sem vitest
// e sem navegador. O desenho é o de verdade até a porta da placa de vídeo: quem não existe aqui é o `Application` do Pixi.
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
/** O `src` a medir. `TERRENO_FONTE` aponta outro (o de antes de uma mudança), com o mesmo roteiro. */
const FONTE = process.env.TERRENO_FONTE ?? resolve(AQUI, '..', '..', 'src')

const doVite = {
  name: 'do-vite',
  setup(b) {
    b.onResolve({ filter: /^\.\.\/\.\.\/src\// }, ({ path, importer, resolveDir, kind, pluginData }) =>
      pluginData === 'da-fonte' || !importer.replaceAll('\\', '/').includes('/desempenho/terreno/') ? undefined : b.resolve(resolve(FONTE, path.slice('../../src/'.length)), { resolveDir, kind, importer, pluginData: 'da-fonte' }))
    // `import.meta.glob` é do Vite: aqui nenhuma imagem existe.
    b.onLoad({ filter: /[\\/]client[\\/]src[\\/].*\.tsx?$/ }, async ({ path }) => {
      const texto = await readFile(path, 'utf8')
      if (!texto.includes('import.meta.glob')) return null
      return { contents: `const __semImagens = (..._: unknown[]): never => ({}) as never\n${texto.replace(/import\.meta\.glob\s*(?=[<(])/g, '__semImagens')}`, loader: path.endsWith('x') ? 'tsx' : 'ts' }
    })
    b.onResolve({ filter: /\?(url|raw|inline|worker)$/ }, ({ path }) => ({ path, namespace: 'arquivo' }))
    b.onLoad({ filter: /.*/, namespace: 'arquivo' }, () => ({ contents: 'export default ""', loader: 'js' }))
    b.onResolve({ filter: /^pixi\.js$/ }, ({ importer }) => {
      if (!importer.replaceAll('\\', '/').includes('/client/')) return undefined
      return importer.endsWith('pixiSemPlaca.ts') ? undefined : { path: resolve(AQUI, 'pixiSemPlaca.ts') }
    })
  },
}

export async function empacotar(entrada, saida) {
  await build({
    entryPoints: [resolve(AQUI, entrada)],
    outfile: saida,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    sourcemap: 'inline',
    logLevel: 'error',
    jsx: 'automatic',
    keepNames: false,
    define: { 'import.meta.env': '{"DEV":false,"BASE_URL":"/"}', 'process.env.NODE_ENV': '"production"' },
    loader: { '.png': 'empty', '.webp': 'empty', '.jpg': 'empty', '.svg': 'empty', '.css': 'empty', '.mp3': 'empty', '.ogg': 'empty', '.woff2': 'empty', '.woff': 'empty', '.wasm': 'empty', '.glb': 'empty' },
    plugins: [doVite],
    nodePaths: [resolve(AQUI, '..', '..', '..', 'node_modules')],
  })
  return FONTE
}
