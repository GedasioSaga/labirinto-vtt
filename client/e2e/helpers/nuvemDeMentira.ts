import type { Page, WebSocketRoute } from '@playwright/test'

/**
 * A NUVEM DE MENTIRA DO SITE DO LOBBY (LC-3, parte 2): o site de verdade (`client/lobby-site`, a fonte real de
 * `lobby-site/dados/fonteReal.ts`) falando com um servidor falso montado NA REDE do navegador, sem tocar o Worker nem o
 * login Google: o `GET /api/eu` responde a conta e as mesas dela (o Access já teria passado), o `GET /api/versao` não
 * responde nada (o site segue a conferência do `ola`) e o WebSocket `/api/c/:id/ws` fala o protocolo do DO
 * (`lib/nuvem/tipos.ts`): ao `ola`, o `estado` com as fichas; a cada `ops`, um `ack` por op, com a rev andando; ao
 * `ping`, o `pong`. As ops que chegam ficam guardadas para o spec conferir o que o site mandou.
 *
 * Só serve o vite do site (`vite.lobby.config.ts`): as rotas do site são caminhos (`/c/:campanhaId/f/:fichaId`) que o
 * vite do app não leva ao `lobby-site/index.html`.
 */

export interface MembroDeMentira {
  contaId: string
  nome: string
  papel: 'mestre' | 'jogador'
}

export interface FichaDeMentira {
  /** A ficha como o app a grava (`Personagem`): o site a lê pelo `personagemDoArquivo`. */
  doc: Record<string, unknown>
  ehMinha: boolean
  nomeDoDono: string | null
}

export interface MesaNaNuvem {
  campanhaId: string
  nomeDaCampanha: string
  email: string
  eu: MembroDeMentira
  membros: MembroDeMentira[]
  fichas: FichaDeMentira[]
}

export interface NuvemDeMentira {
  /** Cada op que o site mandou (o objeto do lote, como chegou). */
  ops: unknown[]
}

/** Lê o campo de um objeto que veio do fio (texto JSON do site). */
function campo(bruto: unknown, nome: string): unknown {
  return typeof bruto === 'object' && bruto !== null ? Reflect.get(bruto, nome) : undefined
}

/** Monta a nuvem de mentira na página (antes do `goto`). */
export async function montarNuvemDeMentira(page: Page, mesa: MesaNaNuvem): Promise<NuvemDeMentira> {
  const nuvem: NuvemDeMentira = { ops: [] }
  let rev = 1
  await page.route('**/api/eu', (rota) =>
    rota.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ email: mesa.email, campanhas: [{ campanhaId: mesa.campanhaId, nome: mesa.nomeDaCampanha, papel: mesa.eu.papel }] }) }),
  )
  await page.route('**/api/versao', (rota) => rota.fulfill({ status: 404, body: '' }))
  const responder = (ws: WebSocketRoute, texto: string): void => {
    if (texto === 'ping') {
      ws.send('pong')
      return
    }
    const lida: unknown = JSON.parse(texto)
    const tipo = campo(lida, 't')
    if (tipo === 'ola') {
      const fichas = mesa.fichas.map((ficha) => ({ doc: ficha.doc, visivel: 'mesa', rev: 1, ehMinha: ficha.ehMinha, nomeDoDono: ficha.nomeDoDono }))
      ws.send(JSON.stringify({ t: 'estado', rev, fichas, membros: mesa.membros, eu: mesa.eu }))
      return
    }
    if (tipo === 'ops') {
      const lote = campo(lida, 'lote')
      if (!Array.isArray(lote)) return
      const brutas: readonly unknown[] = lote
      for (const op of brutas) {
        nuvem.ops.push(op)
        rev += 1
        ws.send(JSON.stringify({ t: 'ack', opId: campo(op, 'opId'), rev }))
      }
    }
  }
  await page.routeWebSocket(new RegExp(`/api/c/${mesa.campanhaId}/ws$`), (ws) => {
    ws.onMessage((bruto) => responder(ws, typeof bruto === 'string' ? bruto : bruto.toString('utf8')))
  })
  return nuvem
}
