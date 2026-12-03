import type { CartaoDaFicha } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'

/** Grava a habilidade no catálogo do livro e devolve a frase do que aconteceu (lança com a frase pronta). */
export type GuardarNoCatalogoDoLivro = (cartao: CartaoDaFicha, sistema: SistemaDeRpg) => Promise<string>

let guardarRegistrado: GuardarNoCatalogoDoLivro | null = null

/**
 * "Guardar também no catálogo do livro" mora no disco do mestre (`catalogoNoDisco`, Tauri). A lista da
 * ficha é a mesma no app, no site e no jogador, e o site não pode nem importar o Tauri (guarda de
 * import do `vite.lobby.config.ts`). Por isso só a entrada do app (`src/main.tsx`) registra quem grava;
 * fora dele não há registro e a caixa não aparece.
 */
export function registrarGuardarNoCatalogo(guardar: GuardarNoCatalogoDoLivro): void {
  guardarRegistrado = guardar
}

export function guardarNoCatalogoRegistrado(): GuardarNoCatalogoDoLivro | null {
  return guardarRegistrado
}

/** Os nomes das habilidades que o catálogo do livro `sistemaId` tem (como estão gravados). */
export type NomesNoCatalogoDoLivro = (sistemaId: string) => Promise<readonly string[]>

let nomesRegistrado: NomesNoCatalogoDoLivro | null = null

/**
 * L5i (a) do laboratório (linha 72 do rework das habilidades): o selo "também no catálogo" nas linhas da ficha. Quem lê
 * o catálogo mora no app, como quem grava (o disco do mestre); a entrada do app registra, e fora dele não há selo.
 */
export function registrarNomesNoCatalogo(ler: NomesNoCatalogoDoLivro): void {
  nomesRegistrado = ler
}

export function nomesNoCatalogoRegistrado(): NomesNoCatalogoDoLivro | null {
  return nomesRegistrado
}
