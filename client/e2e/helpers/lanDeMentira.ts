import { expect, type Browser, type BrowserContext, type Page, type WebSocketRoute } from '@playwright/test'
import { mostrarColunaDireita } from './colunaDireita'
import { abrirOMenuInicial } from './menuInicial'
import { segurarOVite } from './vigiaDoVite'

/**
 * A LAN DE MENTIRA (LC-3, parte 1; saiu de `task-jornada-arma-padrao-do-jogador.spec.ts`): o mestre é o app inteiro em
 * modo Tauri, com o disco de mentira que o spec passa; cada jogadora é o `player.html` inteiro, noutro contexto. Só o
 * TRANSPORTE Rust é falsificado: o WebSocket da jogadora vira `net:message` no mestre e o `net_send` do mestre volta ao
 * socket dela. O disco guarda em memória o que o mestre grava (escreve, troca o nome, apaga), para o Livros ler depois
 * o que a mesa gravou. Nenhum setState: o mestre abre a mesa e atribui a ficha por clique, a jogadora entra por clique.
 */

type HandlerTauri = (evento: { event: string; id: number; payload: unknown }) => void

declare global {
  interface Window {
    /** Mestre: entrega um evento do Tauri de mentira aos ouvintes do app (`net:message`). */
    __apEmitirTauri?: (event: string, payload: unknown) => void
    /** Mestre: o `net_send` do app, exposto pelo ajudante, leva o texto ao socket da jogadora. */
    __apParaJogador?: (clientId: string, texto: string) => void
  }
}

/** O que o mestre abre: o disco (caminho → texto), o nome da aventura no "Carregar Mapa existente" e o código da mesa. */
export interface MesaDeMentira {
  arquivos: Record<string, string>
  aventura: string
  codigo: string
  /**
   * O disco guarda o que o app grava (para o Livros ler depois o que a mesa gravou), ou descarta (o disco fica como o
   * spec deu). Descartar é o que a jornada da Arma padrão sempre teve: com a gravação, a conversão dos itens (itens-v2)
   * liga as vagas sem `itemId` a itens novos do tipo Outros (`ligarVagaSemItem`, lib/itens/conversao/ficha.ts) e as armas
   * dela deixam de ser arma (anotado no PLANO do laboratório, LC-3b).
   */
  guardaAsGravacoes: boolean
  /** Arquivos binários do disco (caminho → bytes), só para ler: o áudio de um som da aba Sons. Ausente = nenhum. */
  binarios?: Record<string, number[]>
  /** A aventura traz mesa guardada (`mesa` no adventure.json): o "Abrir mesa online" pergunta, e o mestre retoma. */
  retomar?: boolean
}

export interface RedeDeMentira {
  mestre: Page
  codigo: string
  sockets: Map<string, WebSocketRoute>
  /** Mensagens das jogadoras entregues ao mestre uma de cada vez, na ordem em que chegaram. */
  fila: Promise<void>
  /** Os tipos que as jogadoras mandaram (para o laudo do vermelho). */
  pedidos: string[]
}

/** O mestre abre a aventura do disco de mentira e a mesa online (aba Grupo), por cliques. */
export async function mestreAbreAMesa(mestre: Page, mesa: MesaDeMentira): Promise<RedeDeMentira> {
  const rede: RedeDeMentira = { mestre, codigo: mesa.codigo, sockets: new Map(), fila: Promise.resolve(), pedidos: [] }
  await mestre.exposeFunction('__apParaJogador', (clientId: string, texto: string) => {
    rede.sockets.get(clientId)?.send(texto)
  })
  await mestre.addInitScript(
    ({ arquivos, binarios, codigo, guardaAsGravacoes }: { arquivos: Record<string, string>; binarios: Record<string, number[]>; codigo: string; guardaAsGravacoes: boolean }) => {
      // Só o editor: o popup da Visão de jogador é outra página e não leva o disco.
      if (location.pathname.indexOf('visao-jogador') !== -1) return
      performance.setResourceTimingBufferSize(10_000)
      const textos: Record<string, string> = { ...arquivos }
      const pastas = new Set<string>()
      const semBarraFinal = (p: string): string => p.replace(/[/]+$/, '')
      const todos = (): string[] => Object.keys(textos).concat(Object.keys(binarios), Array.from(pastas))
      const existe = (caminho: string): boolean => {
        const c = semBarraFinal(caminho)
        return todos().some((p) => p === c || p.indexOf(`${c}/`) === 0)
      }
      const callbacks = new Map<number, HandlerTauri>()
      const ouvintes = new Map<number, { event: string; handler: HandlerTauri }>()
      let proximoId = 1
      window.__apEmitirTauri = (event, payload) => {
        for (const [id, ouvinte] of ouvintes) if (ouvinte.event === event) ouvinte.handler({ event, id, payload })
      }
      Reflect.set(window, '__TAURI_EVENT_PLUGIN_INTERNALS__', { unregisterListener: (_event: string, id: number) => ouvintes.delete(id) })
      Reflect.set(window, 'isTauri', true)
      Reflect.set(window, '__TAURI_INTERNALS__', {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
        convertFileSrc: (caminho: string) => String(caminho),
        transformCallback: (cb: HandlerTauri) => {
          const id = proximoId
          proximoId += 1
          callbacks.set(id, cb)
          return id
        },
        invoke: async (cmd: string, args?: unknown, opcoes?: { headers?: Record<string, string> }) => {
          const campo = (nome: string): unknown => (typeof args === 'object' && args !== null ? Reflect.get(args, nome) : undefined)
          switch (cmd) {
            case 'net_start_room':
              return { code: codigo, urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
            case 'net_send':
              window.__apParaJogador?.(String(campo('clientId')), JSON.stringify(campo('msg')))
              return null
            case 'plugin:event|listen': {
              const id = Number(campo('handler'))
              const cb = callbacks.get(id)
              if (cb) ouvintes.set(id, { event: String(campo('event')), handler: cb })
              return id
            }
            case 'plugin:event|unlisten':
              ouvintes.delete(Number(campo('eventId')))
              return null
            case 'plugin:path|resolve_directory':
              return 'C:/appdata'
            case 'plugin:path|join': {
              const partes = campo('paths')
              return Array.isArray(partes) ? partes.map(String).join('/') : ''
            }
            case 'plugin:path|dirname': {
              const p = String(campo('path'))
              return p.slice(0, Math.max(0, p.lastIndexOf('/')))
            }
            case 'plugin:fs|exists':
              return existe(String(campo('path')))
            case 'plugin:fs|mkdir':
              if (guardaAsGravacoes) pastas.add(semBarraFinal(String(campo('path'))))
              return null
            // A gravação segura do app: escreve no temporário e troca o nome (lib/mapFileIO.ts, writeTextFileSafely).
            case 'plugin:fs|write_text_file':
              if (guardaAsGravacoes && args instanceof Uint8Array) textos[decodeURIComponent(opcoes?.headers?.path ?? '')] = new TextDecoder().decode(args)
              return null
            case 'plugin:fs|rename': {
              if (!guardaAsGravacoes) return null
              const de = String(campo('oldPath'))
              if (!(de in textos)) throw new Error(`arquivo não existe: ${de}`)
              textos[String(campo('newPath'))] = textos[de]
              delete textos[de]
              return null
            }
            case 'plugin:fs|remove':
              if (guardaAsGravacoes) delete textos[String(campo('path'))]
              return null
            case 'plugin:fs|read_text_file': {
              const caminho = String(campo('path'))
              if (!(caminho in textos)) throw new Error(`arquivo não existe: ${caminho}`)
              return Array.from(new TextEncoder().encode(textos[caminho]))
            }
            case 'plugin:fs|read_file': {
              const caminho = String(campo('path'))
              if (!(caminho in binarios)) throw new Error(`arquivo não existe: ${caminho}`)
              return binarios[caminho]
            }
            // Só o disco com áudio responde o `stat` (a biblioteca de sons confere o tamanho antes de ler); sem
            // binários, segue como sempre foi (nada), para não mudar o caminho das outras jornadas.
            case 'plugin:fs|stat': {
              if (Object.keys(binarios).length === 0) return null
              const caminho = semBarraFinal(String(campo('path')))
              const bytes = binarios[caminho]
              const texto = textos[caminho]
              const tamanho = bytes !== undefined ? bytes.length : texto !== undefined ? new TextEncoder().encode(texto).length : null
              if (tamanho === null && !existe(caminho)) throw new Error(`não existe: ${caminho}`)
              return { isFile: tamanho !== null, isDirectory: tamanho === null, isSymlink: false, size: tamanho ?? 0, mtime: null, atime: null, birthtime: null, readonly: false }
            }
            case 'plugin:fs|read_dir': {
              const prefixo = `${semBarraFinal(String(campo('path')))}/`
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
            case 'abrir_janela_batalha': {
              // A Mesa da batalha "em outra janela" (05/12, mira travada na Mesa): a janela à parte do Tauri vira um popup do
              // navegador, no mesmo endereço e no mesmo canal da sessão (como em task-jornada-esquecidos-alcance.spec.ts).
              const janela = window.open(`/batalha.html?sessao=${encodeURIComponent(String(campo('sessao')))}`, 'labirinto-batalha', 'popup,width=1200,height=800')
              return janela !== null
            }
            default:
              // Parar a sala, expulsar: nada disso muda o que as jornadas leem.
              return null
          }
        },
      })
    },
    { arquivos: mesa.arquivos, binarios: mesa.binarios ?? {}, codigo: mesa.codigo, guardaAsGravacoes: mesa.guardaAsGravacoes },
  )

  // O HMR do vite segurado (`vigiaDoVite.ts`): a edição de outro agente em `src/` não recarrega a mesa no meio do teste.
  await segurarOVite(mestre, 'mestre')
  // A queda intermitente do preparo (15 s sem "Carregar Mapa existente") sai com print e diário da página: menuInicial.ts.
  await abrirOMenuInicial(mestre)
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(mesa.aventura) }).click()
  await mestre.waitForSelector('canvas')
  await mostrarColunaDireita(mestre)
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.getByRole('button', { name: 'Abrir mesa online' }).click()
  if (mesa.retomar === true) await mestre.getByRole('button', { name: 'Retomar a mesa' }).click()
  await expect(mestre.getByText(mesa.codigo).first()).toBeVisible()
  return rede
}

/** Aba Grupo, card do jogador, "Atribuir <ficha>". */
export async function mestreAtribui(mestre: Page, jogador: string, nomeDoToken: string): Promise<void> {
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  const card = mestre.locator('#lb-rail-panel-room .lb-field').filter({ hasText: `${jogador} —` })
  await card.getByRole('button', { name: `Atribuir ${nomeDoToken}` }).click()
  await expect(card.getByRole('button', { name: `Remover ${nomeDoToken}` }), `${jogador} deveria ficar com ${nomeDoToken}`).toBeVisible()
}

const contextosDeJogador: BrowserContext[] = []

/** Fecha os contextos das jogadoras (o `afterEach` de quem usa `jogadoraEntra`). */
export async function fecharAsJogadoras(): Promise<void> {
  await Promise.all(contextosDeJogador.splice(0).map((contexto) => contexto.close()))
}

export interface JogadoraQueEntra {
  clientId: string
  nome: string
  viewport: { width: number; height: number }
  /** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
  espera: number
  /** A tela dela tem toque (tablet): `hasTouch`, para o dedo de `helpers/dedoNaTela.ts`. Ausente = só mouse. */
  toque?: boolean
  /** Roda na página dela antes do `goto` (o registro do som, `helpers/somDoDado.ts`). Ausente = nada. */
  antesDeAbrir?: (page: Page) => Promise<void>
  /** Ela volta a um assento da mesa guardada: entra direto na mesa, com a ficha, sem a sala de espera. */
  retomaAssento?: boolean
}

/** O socket desta página fala com o mestre pela rede de mentira. */
async function ligarAoMestre(page: Page, rede: RedeDeMentira, clientId: string): Promise<void> {
  await page.routeWebSocket(
    (url) => url.pathname === '/ws',
    (ws) => {
      rede.sockets.set(clientId, ws)
      ws.onMessage((bruto) => {
        const texto = typeof bruto === 'string' ? bruto : bruto.toString('utf8')
        const lida: unknown = JSON.parse(texto)
        rede.pedidos.push(typeof lida === 'object' && lida !== null ? String(Reflect.get(lida, 'type')) : '?')
        rede.fila = rede.fila
          .then(() =>
            rede.mestre.evaluate(({ c, t }) => {
              const msg: unknown = JSON.parse(t)
              window.__apEmitirTauri?.('net:message', { clientId: c, msg })
            }, { c: clientId, t: texto }),
          )
          .catch(() => undefined)
      })
    },
  )
}

export interface TvQueEntra {
  clientId: string
  /** O que o mestre lê em "Tela da mesa": traz o código da sala e a chave da tela. */
  endereco: string
  viewport: { width: number; height: number }
}

/** A TV abre o endereço dela e entra sozinha. Fecha com `fecharAsJogadoras`. */
export async function tvEntra(browser: Browser, baseURL: string, rede: RedeDeMentira, tv: TvQueEntra): Promise<Page> {
  const contexto = await browser.newContext({ baseURL, viewport: tv.viewport })
  contextosDeJogador.push(contexto)
  const page = await contexto.newPage()
  await ligarAoMestre(page, rede, tv.clientId)
  await segurarOVite(page, 'tv')
  await page.goto(`/player.html${new URL(tv.endereco).search}`)
  return page
}

/** A jogadora abre o `player.html`, digita o código e o nome e entra; o socket dela fala com o mestre pela rede de mentira. */
export async function jogadoraEntra(browser: Browser, baseURL: string, rede: RedeDeMentira, jogadora: JogadoraQueEntra): Promise<Page> {
  const contexto = await browser.newContext({ baseURL, viewport: jogadora.viewport, hasTouch: jogadora.toque === true })
  contextosDeJogador.push(contexto)
  const page = await contexto.newPage()
  await ligarAoMestre(page, rede, jogadora.clientId)
  if (jogadora.antesDeAbrir !== undefined) await jogadora.antesDeAbrir(page)
  // Depois do `antesDeAbrir`: quem já segurou o vite ali (e anota) fica com a página (`vigiaDoVite.ts`).
  await segurarOVite(page, 'jogadora')
  await page.goto('/player.html')
  const codigo = page.getByLabel('Código da mesa online')
  await codigo.click()
  await codigo.pressSequentially(rede.codigo, { delay: 20 })
  const campoNome = page.getByLabel('Seu nome')
  await campoNome.click()
  await campoNome.pressSequentially(jogadora.nome, { delay: 20 })
  await page.getByRole('button', { name: 'Entrar' }).click()
  if (jogadora.retomaAssento === true) await expect(page.locator('canvas[data-camera]').first()).toBeVisible({ timeout: jogadora.espera })
  else await expect(page.getByRole('status')).toHaveText(/Aguardando o mestre/, { timeout: jogadora.espera })
  return page
}
