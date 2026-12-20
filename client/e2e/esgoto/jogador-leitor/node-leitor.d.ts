/**
 * Tipos MÍNIMOS do Node que o arreio do jogador-leitor usa, no Node do Playwright: o projeto não tem `@types/node` e
 * não se instala dependência sem pedir. Mesmo molde de `../node-esgoto.d.ts` e de `recreate/node-shim.d.ts`: só as
 * assinaturas usadas, com os tipos verdadeiros do Node, somadas às que já existem.
 */
declare module 'node:fs' {
  export function appendFileSync(path: string, data: string): void
  /** A sonda do vite segurado (`arreio.spec.ts`, teste iv) sai do disco no fim. */
  export function unlinkSync(path: string): void
}

declare module 'node:path' {
  export function basename(path: string, suffix?: string): string
}

declare module 'node:http' {
  /** O `IncomingMessage` do Node, só o usado: o corpo chega em pedaços de bytes. */
  export interface PedidoHttp {
    method?: string
    on(evento: 'data', ouvinte: (pedaco: Uint8Array) => void): void
    on(evento: 'end', ouvinte: () => void): void
  }
  /** O `ServerResponse` do Node, só o usado. */
  export interface RespostaHttp {
    writeHead(status: number, cabecalhos?: Record<string, string>): void
    end(corpo?: string): void
  }
  /** O `Server` do Node, só o usado. */
  export interface ServidorHttp {
    listen(porta: number, host: string, pronto?: () => void): void
    close(fim?: () => void): void
    on(evento: 'error', ouvinte: (erro: Error) => void): void
  }
  export function createServer(tratar: (pedido: PedidoHttp, resposta: RespostaHttp) => void): ServidorHttp
}
