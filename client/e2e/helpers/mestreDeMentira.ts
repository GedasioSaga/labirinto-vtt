import { expect, type Page } from '@playwright/test'
import { abrirOMenuInicial } from './menuInicial'
import { segurarOVite } from './vigiaDoVite'

declare global {
  interface Window {
    /** O `write_file` do app de mentira: o arquivo fica com o ajudante, que o serve em `MIDIA_NA_PAGINA`. */
    __guardarArquivoDeMentira?: (caminho: string, base64: string) => Promise<void>
  }
}

/** A pasta da mídia no disco de mentira, e o endereço por onde a página a lê. */
const MIDIA_NO_DISCO = 'C:/appdata/midia/'
const MIDIA_NA_PAGINA = '/midia-de-mentira/'

/**
 * O APP DO MESTRE no navegador, em modo Tauri de mentira: `window.isTauri`
 * ligado e um `__TAURI_INTERNALS__` com disco em memória (os arquivos dados)
 * e `net_start_room` respondendo com `codigo`. É o que liga a coluna da
 * direita (Jogo, Chat, Cenas), o "Abrir sala" e a aventura com várias cenas,
 * que no modo navegador puro não aparecem.
 *
 * Mesmo transporte de `task-controle-de-som.spec.ts`, num lugar só para os
 * specs que precisam da tela inteira do mestre (ex. `ui-onde-foi-parar`).
 */
export async function abrirAventuraDeMentira(
  page: Page,
  arquivos: Record<string, string>,
  nomeDaAventura: string,
  codigo: string,
  /** Endereço do app (ex. `/?obra=meio-termo` para a obra do Meio-Termo). */
  endereco = '/',
): Promise<void> {
  // As imagens que o app grava na mídia (desde e944a154a, 23/12/2026, ele desenha as dos itens da Alquimia ao abrir) voltam
  // para a tela: a ponte de arquivos do Tauri dá um endereço que a página lê, e o caminho cru do disco ela recusa. O que
  // ninguém gravou responde 404, e o erro aparece no console como apareceria no app.
  const gravados = new Map<string, string>()
  await page.exposeFunction('__guardarArquivoDeMentira', (caminho: string, base64: string) => {
    gravados.set(caminho, base64)
  })
  await page.route(`**${MIDIA_NA_PAGINA}*`, (rota) => {
    const base64 = gravados.get(MIDIA_NO_DISCO + new URL(rota.request().url()).pathname.slice(MIDIA_NA_PAGINA.length))
    return base64 === undefined ? rota.fulfill({ status: 404 }) : rota.fulfill({ body: Buffer.from(base64, 'base64'), contentType: 'image/png' })
  })
  await page.addInitScript(
    ({ arquivos, codigo, midiaNoDisco, midiaNaPagina }: { arquivos: Record<string, string>; codigo: string; midiaNoDisco: string; midiaNaPagina: string }) => {
      const textos: Record<string, string> = { ...arquivos }
      const pastas = new Set<string>()
      const semBarraFinal = (p: string): string => p.replace(/[/]+$/, '')
      const todos = (): string[] => Object.keys(textos).concat(Array.from(pastas))
      const campos = (valor: unknown): Record<string, unknown> => (typeof valor === 'object' && valor !== null ? Object.fromEntries(Object.entries(valor)) : {})
      let proximoId = 0
      const janela = window as unknown as Record<string, unknown>
      // Os ouvintes de evento (`net:message`, `net:peer`) guardados, para o spec fazer jogador entrar e cair.
      type Ouvinte = (evento: { event: string; id: number; payload: unknown }) => void
      const callbacks = new Map<number, Ouvinte>()
      const ouvintes = new Map<number, { event: string; handler: Ouvinte }>()
      janela.__emitTauri = (event: string, payload: unknown) => {
        for (const [id, ouvinte] of ouvintes) if (ouvinte.event === event) ouvinte.handler({ event, id, payload })
      }
      janela.isTauri = true
      // O Tauri real injeta esta ponte, e o `_unlisten` do @tauri-apps/api a chama ao desligar um ouvinte (fechar a sala);
      // sem ela, o desligar vira "Cannot read properties of undefined (reading 'unregisterListener')" (o lanDeMentira já a tinha).
      janela.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: (_event: string, id: number) => ouvintes.delete(id) }
      janela.__TAURI_INTERNALS__ = {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
        convertFileSrc: (caminho: string) => String(caminho).replace(midiaNoDisco, midiaNaPagina),
        transformCallback: (cb: Ouvinte) => {
          proximoId += 1
          callbacks.set(proximoId, cb)
          return proximoId
        },
        invoke: async (cmd: string, args: unknown, options?: { headers?: Record<string, string> }) => {
          const a = campos(args)
          switch (cmd) {
            case 'net_start_room':
              return { code: codigo, urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
            case 'plugin:event|listen': {
              const id = Number(a.handler)
              const cb = callbacks.get(id)
              if (cb !== undefined) ouvintes.set(id, { event: String(a.event), handler: cb })
              return id
            }
            case 'plugin:event|unlisten':
              ouvintes.delete(Number(a.eventId))
              return null
            case 'plugin:path|resolve_directory':
              return 'C:/appdata'
            case 'plugin:path|join':
              return Array.isArray(a.paths) ? a.paths.map(String).join('/') : ''
            case 'plugin:path|dirname': {
              const p = String(a.path)
              return p.slice(0, Math.max(0, p.lastIndexOf('/')))
            }
            case 'plugin:fs|exists': {
              const c = semBarraFinal(String(a.path))
              return todos().some((p) => p === c || p.indexOf(`${c}/`) === 0)
            }
            case 'plugin:fs|mkdir':
              pastas.add(semBarraFinal(String(a.path)))
              return null
            case 'plugin:fs|write_text_file':
              if (args instanceof Uint8Array) textos[decodeURIComponent(options?.headers?.path ?? '')] = new TextDecoder().decode(args)
              return null
            case 'plugin:fs|write_file':
              if (args instanceof Uint8Array) await window.__guardarArquivoDeMentira?.(decodeURIComponent(options?.headers?.path ?? ''), btoa(Array.from(args, (b) => String.fromCharCode(b)).join('')))
              return null
            case 'plugin:fs|read_text_file': {
              const caminho = String(a.path)
              if (!(caminho in textos)) throw new Error(`arquivo não existe: ${caminho}`)
              return Array.from(new TextEncoder().encode(textos[caminho]))
            }
            // Só o disco com a biblioteca de sons (`<appData>/sons/sons.json`) responde o `stat`: ela confere o tamanho
            // antes de ler. Sem ela, segue como sempre foi (nada), para não mudar o caminho das outras jornadas.
            case 'plugin:fs|stat': {
              if (!Object.keys(textos).some((p) => p.endsWith('/sons/sons.json'))) return null
              const caminho = semBarraFinal(String(a.path))
              const texto = textos[caminho]
              if (texto === undefined && !todos().some((p) => p === caminho || p.indexOf(`${caminho}/`) === 0)) throw new Error(`não existe: ${caminho}`)
              const tamanho = texto === undefined ? 0 : new TextEncoder().encode(texto).length
              return { isFile: texto !== undefined, isDirectory: texto === undefined, isSymlink: false, size: tamanho, mtime: null, atime: null, birthtime: null, readonly: false }
            }
            case 'plugin:fs|read_dir': {
              const prefixo = `${semBarraFinal(String(a.path))}/`
              const filhos = new Map<string, boolean>()
              for (const p of todos()) {
                if (p.indexOf(prefixo) !== 0) continue
                const resto = p.slice(prefixo.length)
                if (resto.length === 0) continue
                const corte = resto.indexOf('/')
                const nome = corte === -1 ? resto : resto.slice(0, corte)
                filhos.set(nome, (filhos.get(nome) ?? false) || corte !== -1 || pastas.has(p))
              }
              return Array.from(filhos.entries()).map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory, isSymlink: false }))
            }
            default:
              return null
          }
        },
      }
    },
    { arquivos, codigo, midiaNoDisco: MIDIA_NO_DISCO, midiaNaPagina: MIDIA_NA_PAGINA },
  )
  // O HMR do vite segurado (`vigiaDoVite.ts`): a edição de outro agente em `src/` não recarrega o app no meio do teste.
  await segurarOVite(page, 'mestre')
  // A queda intermitente do preparo (sem "Carregar Mapa existente") sai com print e diário da página: menuInicial.ts.
  await abrirOMenuInicial(page, endereco)
  await page.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await page.getByRole('button', { name: new RegExp(nomeDaAventura) }).click()
  await page.waitForSelector('canvas')
  await expect(page.getByRole('heading', { name: 'Labirinto', level: 1 })).toBeVisible()
}
