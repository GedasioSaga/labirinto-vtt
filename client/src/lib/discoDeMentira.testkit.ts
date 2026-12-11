/**
 * DISCO EM MEMÓRIA no lugar do `@tauri-apps/plugin-fs`, para os testes que
 * passam pelo caminho de gravar e abrir do app. É o mesmo disco do
 * `campanhaInteira.idaEVolta.test.ts`, posto num arquivo para ser reusado:
 *
 *   vi.mock('@tauri-apps/plugin-fs', async () => (await import('./discoDeMentira.testkit')).pluginFsDeMentira)
 *
 * Texto, binário e pastas, com o que o app usa de cada operação.
 */
export const disco = (() => {
  const textos = new Map<string, string>()
  const binarios = new Map<string, Uint8Array<ArrayBuffer>>()
  const pastas = new Set<string>()
  const chaves = (): string[] => [...textos.keys(), ...binarios.keys(), ...pastas]
  const existe = (caminho: string): boolean => textos.has(caminho) || binarios.has(caminho) || pastas.has(caminho) || chaves().some((chave) => chave.startsWith(`${caminho}/`))
  const naoExiste = (caminho: string): Error => new Error(`arquivo não existe: ${caminho}`)
  /** Os filhos diretos de `caminho`, como o `readDir` do plugin devolve. */
  const filhos = (caminho: string): { name: string; isDirectory: boolean; isFile: boolean; isSymlink: boolean }[] => {
    const prefixo = `${caminho}/`
    const nomes = new Map<string, boolean>()
    for (const chave of chaves()) {
      if (!chave.startsWith(prefixo)) continue
      const [nome, ...mais] = chave.slice(prefixo.length).split('/')
      nomes.set(nome, (nomes.get(nome) ?? false) || mais.length > 0 || pastas.has(chave))
    }
    return [...nomes].map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory, isSymlink: false }))
  }
  const apagar = (caminho: string): void => {
    for (const chave of [caminho, ...chaves().filter((chave) => chave.startsWith(`${caminho}/`))]) {
      textos.delete(chave)
      binarios.delete(chave)
      pastas.delete(chave)
    }
  }
  const limpar = (): void => {
    textos.clear()
    binarios.clear()
    pastas.clear()
  }
  return { textos, binarios, pastas, existe, naoExiste, filhos, apagar, limpar }
})()

export const pluginFsDeMentira = {
  exists: async (caminho: string) => disco.existe(caminho),
  mkdir: async (caminho: string) => {
    disco.pastas.add(caminho)
  },
  readTextFile: async (caminho: string) => {
    const texto = disco.textos.get(caminho)
    if (texto === undefined) throw disco.naoExiste(caminho)
    return texto
  },
  writeTextFile: async (caminho: string, texto: string) => {
    disco.textos.set(caminho, texto)
  },
  readFile: async (caminho: string) => {
    const dados = disco.binarios.get(caminho)
    if (dados !== undefined) return dados
    const texto = disco.textos.get(caminho)
    if (texto === undefined) throw disco.naoExiste(caminho)
    return new TextEncoder().encode(texto)
  },
  writeFile: async (caminho: string, dados: Uint8Array) => {
    disco.binarios.set(caminho, new Uint8Array(dados))
  },
  rename: async (de: string, para: string) => {
    const texto = disco.textos.get(de)
    if (texto === undefined) throw disco.naoExiste(de)
    disco.textos.set(para, texto)
    disco.textos.delete(de)
  },
  copyFile: async (de: string, para: string) => {
    const texto = disco.textos.get(de)
    const dados = disco.binarios.get(de)
    if (texto !== undefined) disco.textos.set(para, texto)
    else if (dados !== undefined) disco.binarios.set(para, dados)
    else throw disco.naoExiste(de)
  },
  remove: async (caminho: string) => {
    disco.apagar(caminho)
  },
  readDir: async (caminho: string) => {
    if (!disco.existe(caminho)) throw disco.naoExiste(caminho)
    return disco.filhos(caminho)
  },
  stat: async (caminho: string) => {
    if (!disco.existe(caminho)) throw disco.naoExiste(caminho)
    const texto = disco.textos.get(caminho)
    const dados = disco.binarios.get(caminho)
    const arquivo = texto !== undefined || dados !== undefined
    return { size: texto?.length ?? dados?.length ?? 0, isFile: arquivo, isDirectory: !arquivo, isSymlink: false, mtime: null, atime: null, birthtime: null }
  },
}
