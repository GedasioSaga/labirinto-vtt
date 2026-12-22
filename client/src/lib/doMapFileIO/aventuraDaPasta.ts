import { join } from '@tauri-apps/api/path'
import { copyFile } from '@tauri-apps/plugin-fs'
import { ADVENTURE_FILE, parseAdventure, type Adventure } from '../adventure'
import { exists, readTextFile } from '../fsDaJanela'
import { gravarPelaPorta } from '../pontos/portaDasGravacoes'

/**
 * O `adventure.json` de uma pasta, como o disco o devolve. `danificada` = está
 * lá e não dá para ler: cortado por uma queda (0 byte inclusive) ou recusado
 * pelo disco. Não é `ausente`: ali havia uma lista de cenas, e quem abre ou
 * salva sem saber disso faz as outras cenas sumirem da aventura.
 */
export type AventuraDaPasta = { estado: 'ausente' } | { estado: 'lida'; adventure: Adventure } | { estado: 'danificada' }

export async function lerAventuraDaPasta(dir: string): Promise<AventuraDaPasta> {
  const path = await join(dir, ADVENTURE_FILE)
  try {
    if (!(await exists(path))) return { estado: 'ausente' }
  } catch {
    // Pasta fora do que o app pode olhar (duas acima de um mapa solto): não é a desta aventura.
    return { estado: 'ausente' }
  }
  try {
    return { estado: 'lida', adventure: parseAdventure(await readTextFile(path)) }
  } catch {
    return { estado: 'danificada' }
  }
}

/**
 * Guarda ao lado, byte a byte, o `adventure.json` que a abertura não conseguiu
 * ler, antes de o Salvar pôr outro no lugar: é a única pista da lista de cenas
 * e das fichas (inteiro, se ele só estava preso na hora de abrir). Falhou,
 * lança, e nada é trocado. O nome é o que o "Voltar no tempo" já ignora
 * (`desktop/src-tauri/src/pontos/escopo.json`).
 */
export async function guardarAventuraDanificada(dir: string, agora: number): Promise<void> {
  const path = await join(dir, ADVENTURE_FILE)
  await gravarPelaPorta(() => copyFile(path, `${path}.danificado-${agora}`))
}
