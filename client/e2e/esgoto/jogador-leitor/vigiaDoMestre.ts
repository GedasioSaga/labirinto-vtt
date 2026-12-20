/**
 * O VIGIA DO MESTRE do jogador-leitor. Na 2ª rodada cega (20/12) a mesa "caiu" no 9º gesto e o arreio não guardou o
 * porquê. A causa achada depois, pelo relógio dos outros agentes: às 07:02:57.4Z um `sed -i` reescreveu
 * `src/regras/interior/grupoDaSala.ts`. O vite do arreio (o mesmo `npm run dev` que observa `src/` inteiro) mandou
 * a troca de módulo à página do mestre. A cadeia `grupoDaSala → arrumacaoSala → arranjo → aplicar →
 * stores/mapa/fatiaDoInterior → mapStore` não tem fronteira de HMR, então a página recarregou e voltou ao começo, sem
 * a mesa. O app de verdade (o exe) não tem HMR: era o arreio que estava exposto ao código que outro agente editava.
 *
 * Duas coisas moram aqui:
 *   1. `segurarOVite`: o socket do vite passa pelo Playwright. As mensagens que mexem na página (`update`,
 *      `full-reload`, `prune`, `error`) são SEGURADAS e anotadas; o resto segue. A sessão joga o código da hora em que
 *      abriu, como o mapa congelado (`LAB_ARREIO_PASTA`).
 *   2. `vigiar`: tudo o que a página diz de si (quebra, fecha, erro, console de erro e de aviso, navegação, pedido que
 *      falhou, tarefa longa), anotado com a hora, para cada linha do registro levar o que aconteceu desde a anterior.
 */
import type { Page, WebSocketRoute } from '@playwright/test'

export interface EventoDoMestre {
  /** Hora ISO (a mesma régua do registro e do relógio dos outros agentes). */
  em: string
  tipo: string
  texto: string
}

/** O que a página mostra agora, lido de dentro dela. */
export interface TelaDoMestre {
  canal: boolean
  canvas: boolean
  /** A marca do documento (muda a cada recarga); null = sem o vigia na página. */
  carga: number | null
  rota: string
  dialogos: string[]
  texto: string
}

/** Quantos eventos cabem numa linha do registro; o resto só é contado (`perdidos`). */
const TETO_DE_EVENTOS = 40
const TETO_DO_TEXTO = 240

/** As mensagens do vite que trocam módulo, recarregam a página ou cobrem a tela com o erro. */
const DO_VITE_QUE_MEXE = new Set(['update', 'full-reload', 'prune', 'error'])

/** Os pedidos que falham por desenho (a página cancela imagem e som que já não quer): não dizem nada da queda. */
const FALHA_SEM_IMPORTANCIA = /net::ERR_ABORTED/

const corte = (texto: string): string => (texto.length > TETO_DO_TEXTO ? `${texto.slice(0, TETO_DO_TEXTO)}…` : texto)

export class VigiaDoMestre {
  private eventos: EventoDoMestre[] = []
  private perdidos = 0
  private mesaAberta = false
  /** A página do mestre recarregou depois de a mesa abrir: o app volta ao começo, a mesa se perde. */
  recarga: string | null = null
  /** O navegador quebrou ou fechou a página do mestre. */
  quebra: string | null = null

  anotar(tipo: string, texto: string): void {
    if (this.eventos.length >= TETO_DE_EVENTOS) {
      this.perdidos += 1
      return
    }
    this.eventos.push({ em: new Date().toISOString(), tipo, texto: corte(texto) })
  }

  /** Daqui em diante, documento novo na página do mestre é recarga (antes era a própria abertura). */
  mesaAbriu(): void {
    this.mesaAberta = true
  }

  /** A página do mestre carregou um documento: depois da mesa aberta, é a recarga que a derruba. */
  carregou(url: string): void {
    if (!this.mesaAberta) return
    // Só o que o vite MANDOU (troca de módulo, recarga): o socket que fecha na recarga é consequência, não causa.
    const ultimoDoVite = [...this.eventos].reverse().find((e) => e.tipo === 'vite.segurado' || e.tipo === 'vite.solto')
    this.recarga ??= `documento novo em ${url}${ultimoDoVite === undefined ? '' : `; antes, do vite: ${ultimoDoVite.texto}`}`
  }

  /** Os eventos desde a última linha do registro (e quantos passaram do teto). */
  tirar(): { eventos: EventoDoMestre[]; perdidos: number } {
    const saida = { eventos: this.eventos, perdidos: this.perdidos }
    this.eventos = []
    this.perdidos = 0
    return saida
  }
}

/** Lê o JSON do vite; texto torto volta como `null` (e segue para a página como veio). */
function tipoDoVite(texto: string): { tipo: string; resumo: string } | null {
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
 * O socket do HMR do vite (`/?token=…`, protocolo `vite-hmr`) passa pelo Playwright: segura o que mexe na página e
 * deixa passar o resto (`connected`, `ping`, `custom`). Antes do `goto`. O socket da LAN de mentira é `/ws` e não casa.
 */
export async function segurarOVite(pagina: Page, vigia: VigiaDoMestre, quem: string, soltar: boolean): Promise<void> {
  await pagina.routeWebSocket(
    (url) => url.pathname === '/' && url.searchParams.has('token'),
    (socket: WebSocketRoute) => {
      const servidor = socket.connectToServer()
      servidor.onMessage((bruto) => {
        const texto = typeof bruto === 'string' ? bruto : bruto.toString('utf8')
        const lido = tipoDoVite(texto)
        if (lido !== null && DO_VITE_QUE_MEXE.has(lido.tipo)) {
          vigia.anotar(soltar ? 'vite.solto' : 'vite.segurado', `${quem}: ${lido.resumo}`)
          if (!soltar) return
        }
        socket.send(bruto)
      })
      // O vite que cai e volta faz a página recarregar sozinha (o cliente dele espera o servidor e chama `reload`):
      // o fechamento do lado do servidor não chega à página.
      servidor.onClose((codigo) => vigia.anotar('vite.fechou', `${quem}: o socket do vite fechou (${codigo ?? 'sem código'})`))
    },
  )
}

/** Marca o documento e mede as tarefas longas (> 50 ms) da página; roda de novo a cada documento novo. */
function marcarODocumento(): void {
  const estado = { carga: Date.now() + Math.random(), maior: 0, quantas: 0 }
  Reflect.set(window, '__arreioVigia', estado)
  try {
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) {
        estado.quantas += 1
        if (e.duration > estado.maior) estado.maior = e.duration
      }
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    // Navegador sem `longtask`: a medida sai null no registro.
  }
}

/** Liga o vigia na página do mestre, antes do `goto`. `soltarOVite`: o HMR chega à página (só para reproduzir a queda). */
export async function vigiar(pagina: Page, vigia: VigiaDoMestre, soltarOVite: boolean): Promise<void> {
  await pagina.addInitScript(marcarODocumento)
  await segurarOVite(pagina, vigia, 'mestre', soltarOVite)
  pagina.on('crash', () => {
    vigia.anotar('crash', 'o navegador quebrou a página do mestre')
    vigia.quebra ??= 'o navegador quebrou a página do mestre (crash)'
  })
  pagina.on('close', () => {
    vigia.anotar('close', 'a página do mestre fechou')
    vigia.quebra ??= 'a página do mestre fechou'
  })
  pagina.on('pageerror', (erro) => vigia.anotar('pageerror', `${erro.name}: ${erro.message}`))
  pagina.on('console', (msg) => {
    const tipo = msg.type()
    if (tipo === 'error' || tipo === 'warning' || msg.text().startsWith('[vite]')) vigia.anotar(`console.${tipo}`, msg.text())
  })
  pagina.on('framenavigated', (quadro) => {
    if (quadro === pagina.mainFrame()) vigia.anotar('navegou', quadro.url())
  })
  pagina.on('load', () => vigia.carregou(pagina.url()))
  pagina.on('requestfailed', (pedido) => {
    const falha = pedido.failure()?.errorText ?? 'sem motivo'
    if (!FALHA_SEM_IMPORTANCIA.test(falha)) vigia.anotar('requestfailed', `${pedido.method()} ${pedido.url()} ${falha}`)
  })
}

/** O que está na tela do mestre agora (roda dentro da página). */
export function lerATela(): TelaDoMestre {
  const marca: unknown = Reflect.get(window, '__arreioVigia')
  const carga = typeof marca === 'object' && marca !== null ? Reflect.get(marca, 'carga') : null
  const dialogos = Array.from(document.querySelectorAll('[role="dialog"], [role="alertdialog"], dialog[open]')).map((d) => {
    const nome = d.getAttribute('aria-label') ?? d.querySelector('h1, h2, h3')?.textContent ?? ''
    return nome.replace(/\s+/g, ' ').trim().slice(0, 80)
  })
  return {
    canal: typeof window.__apEmitirTauri === 'function',
    canvas: document.querySelector('canvas') !== null,
    carga: typeof carga === 'number' ? carga : null,
    rota: `${location.pathname}${location.hash}`,
    dialogos,
    texto: (document.body?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
  }
}

/** A maior tarefa longa desde a última leitura (ms), e zera; null = sem a medida. Roda dentro da página. */
export function tirarATarefaLonga(): number | null {
  const marca: unknown = Reflect.get(window, '__arreioVigia')
  if (typeof marca !== 'object' || marca === null) return null
  const maior = Reflect.get(marca, 'maior')
  Reflect.set(marca, 'maior', 0)
  return typeof maior === 'number' ? Math.round(maior) : null
}

/** A tela do mestre em uma linha, para o registro e o console. */
export function descreverATela(tela: TelaDoMestre): string {
  const dialogo = tela.dialogos.filter((d) => d !== '')
  return `${tela.rota}${dialogo.length > 0 ? `, diálogo «${dialogo.join('», «')}»` : ''}${tela.canvas ? '' : ', sem o mapa'}${tela.canal ? '' : ', sem o canal'}; texto: "${tela.texto}"`
}
