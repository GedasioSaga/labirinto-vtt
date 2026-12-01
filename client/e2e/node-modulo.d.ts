/**
 * Tipo MÍNIMO de `node:module` para a medida do som do empurrão (`estatuas-no-mapa-deslize.spec.ts`, no Node do
 * Playwright), que lê as contas de `scripts/som/medidas.cjs` (CommonJS) por `createRequire`. O projeto não tem
 * `@types/node`: mesmo molde de `node-minimo.d.ts`, só a assinatura usada.
 */
declare module 'node:module' {
  export function createRequire(caminho: string): (id: string) => unknown
}
