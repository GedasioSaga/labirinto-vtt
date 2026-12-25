// A MÍDIA DA MESA NAS JORNADAS DA LAN DE MENTIRA (25/12/2026). O disco de mentira (`lanDeMentira.ts`) guarda texto, não bytes, e
// devolve o caminho cru no `convertFileSrc`: nenhuma imagem do Acervo carregaria. Aqui a imagem que o app grava em
// `<appData>/midia/<id>` vem para o lado do teste, e as telas a recebem por URL: o mestre pela ponte de arquivos (como o
// `asset:` do Tauri), a jogadora por `/media/<id>` (como a rota da sala em Rust). Só o encanamento do disco e da rota: nada do
// estado do app é tocado.
import type { Page, Route } from '@playwright/test'

type Corpo = NonNullable<Parameters<Route['fulfill']>[0]>['body']

/** O começo de URL que a ponte de arquivos do mestre ganha: o app junta o id no fim. */
const DO_MESTRE = '__midia__'
const TIPO: Readonly<Record<string, string>> = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', gif: 'image/gif' }

export interface MidiaDeMentira {
  /**
   * Serve a esta tela o que o mestre guardou. No mestre, chame depois de o app abrir: com uma rota ligada, cada arquivo do app
   * passa pelo teste, e a primeira carga fica lenta.
   */
  servir: (pagina: Page) => Promise<void>
}

/**
 * Chame antes de `mestreAbreAMesa`: o script precisa estar na página antes do Tauri de mentira. `noDisco` são as imagens que
 * o mestre já tinha quando a jornada começa.
 */
export async function midiaDeMentira(mestre: Page, noDisco: readonly { id: string; bytes: number[] }[] = []): Promise<MidiaDeMentira> {
  // O Buffer do Node, pelo tipo que o `fulfill` do Playwright pede (o tsconfig das jornadas não traz os tipos do Node).
  const doNode = Reflect.get(globalThis, 'Buffer') as { from: (bytes: number[]) => Corpo }
  const guardadas = new Map<string, Corpo>()
  const guardar = (id: string, bytes: number[]): void => {
    guardadas.set(id, doNode.from(bytes))
  }
  for (const { id, bytes } of noDisco) guardar(id, bytes)
  await mestre.exposeFunction('__guardaMidiaDeMentira', guardar)
  await mestre.addInitScript(({ base, iniciais }: { base: string; iniciais: readonly string[] }) => {
    type Invocar = (cmd: string, args?: unknown, opcoes?: { headers?: Record<string, string> }) => Promise<unknown>
    type Ponte = { invoke: Invocar; convertFileSrc: (caminho: string) => string }
    const marca = '/midia/'
    const noDisco = new Set(iniciais)
    let ponte: Ponte | undefined
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      get: () => ponte,
      set: (original: Ponte) => {
        const caminhoDe = (args: unknown, opcoes?: { headers?: Record<string, string> }): string =>
          decodeURIComponent(opcoes?.headers?.path ?? '') || String(typeof args === 'object' && args !== null ? Reflect.get(args, 'path') : '')
        const idDe = (caminho: string): string => caminho.slice(caminho.indexOf(marca) + marca.length)
        ponte = {
          ...original,
          convertFileSrc: (caminho) => (caminho.includes(marca) ? `${location.origin}/${base}/${idDe(caminho)}` : original.convertFileSrc(caminho)),
          invoke: async (cmd, args, opcoes) => {
            const caminho = caminhoDe(args, opcoes)
            if (cmd === 'plugin:fs|write_file' && caminho.includes(marca) && args instanceof Uint8Array) {
              noDisco.add(idDe(caminho))
              const guardarNoTeste = Reflect.get(window, '__guardaMidiaDeMentira') as (id: string, bytes: number[]) => Promise<void>
              await guardarNoTeste(idDe(caminho), Array.from(args))
              return null
            }
            if (cmd === 'plugin:fs|exists' && caminho.includes(marca) && noDisco.has(idDe(caminho))) return true
            return original.invoke(cmd, args, opcoes)
          },
        }
      },
    })
  }, { base: DO_MESTRE, iniciais: noDisco.map(({ id }) => id) })
  const servir = async (pagina: Page): Promise<void> => {
    await pagina.route(new RegExp(`/(media|${DO_MESTRE})/[^/]+$`), async (pedido) => {
      const id = decodeURIComponent(new URL(pedido.request().url()).pathname.split('/').pop() ?? '')
      const body = guardadas.get(id)
      // O que não está no disco é 404, como no host.
      await (body === undefined ? pedido.fulfill({ status: 404 }) : pedido.fulfill({ status: 200, contentType: TIPO[id.split('.').pop() ?? ''] ?? 'image/png', body }))
    })
  }
  return { servir }
}
