/**
 * Tipos MÍNIMOS dos módulos do Node que a medida da B2 (`b2-lutas-em-paralelo.spec.ts`) e o site
 * ligado pelo teste (`helpers/siteDoLobby.ts`) usam, no Node do Playwright: o
 * projeto não tem `@types/node` e não se instala dependência sem pedir. Mesmo molde de `recreate/node-shim.d.ts` e de
 * `src/lib/nuvem/node-minimo.d.ts`: só as assinaturas usadas, com os tipos verdadeiros do Node.
 */
declare module 'node:child_process' {
  /** O `stdout` do filho (o `Readable` do Node), só o usado: com `setEncoding('utf8')` cada pedaço chega como texto. */
  export interface SaidaDoFilho {
    setEncoding(codificacao: 'utf8'): void
    on(evento: 'data', ouvinte: (texto: string) => void): void
  }
  /** O `ChildProcess` do Node, só o usado: com o `stdout` em `'pipe'` ele existe (o Node só o deixa `null` sem pipe). */
  export interface ProcessoFilho {
    /** Sem valor quando o processo nem nasceu. */
    pid?: number
    stdout: SaidaDoFilho
    kill(): boolean
  }
  export function spawn(comando: string, args: readonly string[], opcoes: { stdio: ['ignore', 'pipe', 'ignore']; cwd?: string; env?: Record<string, string | undefined> }): ProcessoFilho
}

declare module 'node:os' {
  /** O `os.CpuInfo` do Node, só os tempos (ms desde o boot, por núcleo). */
  export interface TemposDaCpu {
    times: { user: number; nice: number; sys: number; idle: number; irq: number }
  }
  export function cpus(): TemposDaCpu[]
}
