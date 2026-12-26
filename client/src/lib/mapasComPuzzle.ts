import { isTauri } from '@tauri-apps/api/core'
import { join } from '@tauri-apps/api/path'
import { exists, readDir, readTextFile, stat } from '@tauri-apps/plugin-fs'
import type { MapaDosPuzzles } from '../puzzles/acervo/ondeEsta'
import { parseAdventure } from './adventure'
import { deserializeMap } from './mapFile'
import { defaultMapsDir, scenePath } from './mapFileIO'

/**
 * OS OUTROS MAPAS QUE TÊM PUZZLE, para a aba Puzzles dizer em que mapa cada um está. Só lê. A maioria dos mapas não tem
 * nenhum: o arquivo só vira mapa quando o texto dele fala de puzzle, e o que não mudou desde a última leitura vem da
 * memória. Mapa quebrado fica de fora em silêncio aqui: quem o denuncia é a tela "Carregar mapa".
 */
interface Lido {
  mtime: number
  achado: Omit<MapaDosPuzzles, 'aqui' | 'naMesa'> | null
}

const lidos = new Map<string, Lido>()
/** Um puzzle posto num lugar, ou uma peça de puzzle no chão, num baú ou à venda. */
const FALA_DE_PUZZLE = /"jogo"\s*:\s*"puzzle"|"item_(peca|placa|lamina|deslizante|espelho|fusivel)_|"barco-material-/

async function mtimeDe(caminho: string): Promise<number> {
  return (await stat(caminho)).mtime?.getTime() ?? 0
}

async function lerUm(caminho: string, nome: string | null): Promise<Lido['achado']> {
  const mtime = await mtimeDe(caminho)
  const antes = lidos.get(caminho)
  if (antes !== undefined && antes.mtime === mtime && mtime !== 0) return antes.achado
  const texto = await readTextFile(caminho)
  const map = FALA_DE_PUZZLE.test(texto) ? deserializeMap(texto) : null
  const achado = map === null ? null : { id: map.id, nome: nome ?? map.name, map }
  lidos.set(caminho, { mtime, achado })
  return achado
}

/** Os mapas de uma pasta de `maps/`: as cenas da aventura, ou o mapa solto. */
async function arquivosDaPasta(pasta: string): Promise<{ caminho: string; nome: string | null }[]> {
  const daAventura = await join(pasta, 'adventure.json')
  if (await exists(daAventura)) {
    const { scenes } = parseAdventure(await readTextFile(daAventura))
    return Promise.all(scenes.map(async (cena) => ({ caminho: await scenePath(pasta, cena.file), nome: cena.name })))
  }
  const solto = await join(pasta, 'map.json')
  return (await exists(solto)) ? [{ caminho: solto, nome: null }] : []
}

/** `pastaAberta` = a da aventura aberta agora: os mapas dela a tela já tem, mais novos que os do disco. */
export async function lerMapasComPuzzle(pastaAberta: string | null, idsAbertos: ReadonlySet<string>): Promise<MapaDosPuzzles[]> {
  if (!isTauri()) return []
  const raiz = await defaultMapsDir()
  if (!(await exists(raiz))) return []
  const achados: MapaDosPuzzles[] = []
  for (const { name, isDirectory } of await readDir(raiz)) {
    const pasta = await join(raiz, name)
    if (!isDirectory || pasta === pastaAberta) continue
    try {
      // Um arquivo por vez: ler e montar todos juntos seguraria a tela enquanto a aba abre.
      for (const { caminho, nome } of await arquivosDaPasta(pasta)) {
        const achado = await lerUm(caminho, nome)
        if (achado !== null && !idsAbertos.has(achado.id)) achados.push({ ...achado, aqui: false, naMesa: false })
      }
    } catch {
      continue
    }
  }
  return achados
}
