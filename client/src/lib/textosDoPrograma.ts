import { appDataDir, join } from '@tauri-apps/api/path'
import { readDir, readTextFile } from '@tauri-apps/plugin-fs'

/**
 * O TEXTO DE TUDO O QUE O PROGRAMA GUARDA (aventuras, mapas, fichas, Meus puzzles, cópias), menos o próprio acervo de
 * itens. É como "Limpar os que não uso" confere se uma peça aparece em algum lugar. Só lê, e um arquivo que não abre
 * interrompe tudo com erro: sem ler todos, ninguém pode dizer que uma peça está sem uso.
 */
const PASTA_DO_ACERVO = 'itens'
/** Quantos arquivos se leem por vez: todos de uma vez segurariam a tela. */
const POR_VEZ = 12

async function jsonsDaPasta(pasta: string, menos: string | null): Promise<string[]> {
  const caminhos: string[] = []
  for (const { name, isDirectory } of await readDir(pasta)) {
    if (name === menos) continue
    const caminho = await join(pasta, name)
    if (isDirectory) caminhos.push(...(await jsonsDaPasta(caminho, null)))
    else if (name.endsWith('.json')) caminhos.push(caminho)
  }
  return caminhos
}

/** `pastaAberta` = a da aventura aberta, que pode morar fora da pasta do programa. */
export async function olharTextosDoPrograma(pastaAberta: string | null, olhar: (texto: string) => void): Promise<void> {
  const raiz = await appDataDir()
  const caminhos = new Set(await jsonsDaPasta(raiz, PASTA_DO_ACERVO))
  if (pastaAberta !== null && !pastaAberta.startsWith(raiz)) for (const caminho of await jsonsDaPasta(pastaAberta, null)) caminhos.add(caminho)
  const todos = [...caminhos]
  for (let i = 0; i < todos.length; i += POR_VEZ) for (const texto of await Promise.all(todos.slice(i, i + POR_VEZ).map((caminho) => readTextFile(caminho)))) olhar(texto)
}
