/**
 * Tipos MÍNIMOS do Node que o montador do esgoto grande usa, no Node do Playwright. O projeto não tem
 * `@types/node`; este arquivo só soma assinaturas às de `recreate/node-shim.d.ts` (mesmo molde), com os
 * tipos verdadeiros do Node.
 */
declare module 'node:fs' {
  export function readFileSync(path: string, encoding: 'utf8'): string
}

declare module 'node:path' {
  export function dirname(path: string): string
}

declare module 'node:url' {
  export function fileURLToPath(url: string): string
}
