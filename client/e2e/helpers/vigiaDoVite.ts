import type { Page, WebSocketRoute } from '@playwright/test'

/**
 * O VITE SEGURADO (20/12/2026). O e2e roda o app pelo `npm run dev`, e o vite observa `src/` inteiro. Quando outro
 * agente edita um arquivo de `src/` no meio do teste, o vite manda a troca de módulo à página, e quase sempre manda
 * recarregar: a cadeia `regras/` → `stores/` → `mapStore` não tem fronteira de HMR. A página do mestre volta ao menu
 * inicial, sem a mesa. Foi o que derrubou a 2ª rodada cega do jogador-leitor do esgoto: às 07:02:57Z um `sed` em
 * `regras/interior/grupoDaSala.ts`. Reproduzido ao vivo às 07:42:33Z, com o `full-reload` vindo do `baseDaSala.ts`.
 * O app de verdade (o exe) não tem HMR.
 *
 * Aqui o socket do HMR (`/?token=…`, protocolo `vite-hmr`) passa pelo Playwright. O que mexe na página (`update`,
 * `full-reload`, `prune`, `error`) é SEGURADO; o resto segue (`connected`, `ping`, `custom`). O teste joga o código da
 * hora em que a página abriu. Ligado por padrão no mestre e na jogadora da LAN de mentira (`lanDeMentira.ts`) e no
 * mestre de mentira (`mestreDeMentira.ts`). `LAB_ARREIO_VITE=solto` deixa tudo passar, como antes.
 * O socket da LAN de mentira é `/ws` e o da nuvem é `/api/c/<id>/ws`: nenhum casa com o do vite.
 */

/** O que o vite mandou, para quem anota (o registro do arreio do jogador-leitor). */
export type AnotarDoVite = (tipo: 'vite.segurado' | 'vite.solto' | 'vite.fechou', texto: string) => void

export interface OpcoesDoViteSegurado {
  /** Quem quer ver o que o vite mandou; ausente = só segura. */
  anotar?: AnotarDoVite
  /** O vite chega à página (só anota); ausente = `LAB_ARREIO_VITE=solto`. */
  soltar?: boolean
}

/** As mensagens do vite que trocam módulo, recarregam a página ou cobrem a tela com o erro. */
const DO_VITE_QUE_MEXE = new Set(['update', 'full-reload', 'prune', 'error'])

/** As páginas que já passam pelo vigia: a segunda chamada na mesma página não faz nada (a primeira anota). */
const vigiadas = new WeakSet<Page>()

/** `LAB_ARREIO_VITE=solto`: o HMR do vite chega às páginas, como antes de 20/12. */
export function viteSolto(): boolean {
  return process.env.LAB_ARREIO_VITE === 'solto'
}

/** O tipo da mensagem do vite e um resumo (o arquivo que disparou); texto torto volta `null` e segue como veio. */
export function lerOVite(texto: string): { tipo: string; resumo: string } | null {
  try {
    const msg: unknown = JSON.parse(texto)
    if (typeof msg !== 'object' || msg === null) return null
    const tipo = Reflect.get(msg, 'type')
    if (typeof tipo !== 'string') return null
    const caminho = Reflect.get(msg, 'path')
    const quem = Reflect.get(msg, 'triggeredBy')
    const trocas = Reflect.get(msg, 'updates')
    const caminhos = Array.isArray(trocas) ? trocas.map((u: unknown) => (typeof u === 'object' && u !== null ? String(Reflect.get(u, 'path')) : '?')) : []
    const partes = [typeof caminho === 'string' ? caminho : '', typeof quem === 'string' ? `por ${quem}` : '', caminhos.join(', ')].filter((p) => p !== '')
    return { tipo, resumo: `${tipo}${partes.length > 0 ? `: ${partes.join(' ')}` : ''}` }
  } catch {
    return null
  }
}

/**
 * Segura o HMR do vite nesta página. Chame antes do `goto`; vale para os sockets do vite que a página abrir dali em
 * diante. Solto e sem ninguém anotando, não faz nada: a página fala com o vite direto, como antes.
 */
export async function segurarOVite(pagina: Page, quem: string, opcoes: OpcoesDoViteSegurado = {}): Promise<void> {
  const soltar = opcoes.soltar ?? viteSolto()
  const { anotar } = opcoes
  if (vigiadas.has(pagina) || (soltar && anotar === undefined)) return
  vigiadas.add(pagina)
  await pagina.routeWebSocket(
    (url) => url.pathname === '/' && url.searchParams.has('token'),
    (socket: WebSocketRoute) => {
      const servidor = socket.connectToServer()
      servidor.onMessage((bruto) => {
        const lido = lerOVite(typeof bruto === 'string' ? bruto : bruto.toString('utf8'))
        if (lido !== null && DO_VITE_QUE_MEXE.has(lido.tipo)) {
          anotar?.(soltar ? 'vite.solto' : 'vite.segurado', `${quem}: ${lido.resumo}`)
          if (!soltar) return
        }
        socket.send(bruto)
      })
      // O vite que cai e volta faz a página recarregar sozinha (o cliente dele espera o servidor e chama `reload`):
      // segurado, o fechamento do lado do servidor não chega à página; solto, chega como antes.
      servidor.onClose((codigo, motivo) => {
        anotar?.('vite.fechou', `${quem}: o socket do vite fechou (${codigo ?? 'sem código'})`)
        if (soltar) socket.close({ code: codigo, reason: motivo })
      })
    },
  )
}
