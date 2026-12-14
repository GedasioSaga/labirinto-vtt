import { vi } from 'vitest'
import escopo from '../../../../desktop/src-tauri/src/pontos/escopo.json'

/**
 * O ESCOPO DOS PONTOS para os testes do app: a mesma classificação do Rust
 * (`desktop/src-tauri/src/pontos/escopo.rs`), lida do mesmo `escopo.json`. Serve à
 * trava da campanha (`campanhaInteira.idaEVolta.test.ts`): arquivo que o app grava
 * e ninguém classificou reprova.
 */

export type Classe = 'entra' | 'fora'

function nomeCasa(molde: string, nome: string): boolean {
  const literal = (trecho: string): string => trecho.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${molde.split('*').map(literal).join('.*')}$`).test(nome)
}

/** `*` vale por qualquer trecho de um nome; `**` ocupa um pedaço inteiro e vale por zero ou mais pastas. */
function casa(padrao: readonly string[], partes: readonly string[]): boolean {
  const [molde, ...resto] = padrao
  if (molde === undefined) return partes.length === 0
  if (molde === '**') return Array.from({ length: partes.length + 1 }, (_, pulados) => pulados).some((pulados) => casa(resto, partes.slice(pulados)))
  return partes.length > 0 && nomeCasa(molde, partes[0]) && casa(resto, partes.slice(1))
}

/** O que o ponto faz com o arquivo (`caminho` relativo à pasta de dados, com `/`). `null` = ninguém classificou. */
export function classificar(caminho: string): Classe | null {
  const partes = caminho.split('/')
  const algumCasa = (regras: readonly { padroes: readonly string[] }[]): boolean => regras.some((regra) => regra.padroes.some((padrao) => casa(padrao.split('/'), partes)))
  if (algumCasa(escopo.fora)) return 'fora'
  return algumCasa(escopo.entra) ? 'entra' : null
}

interface FsDoNode {
  readFileSync(caminho: string, codificacao: 'utf8'): string
  readdirSync(caminho: string, opcoes: { recursive: true }): string[]
}

/** Os módulos de `client/src` que importam `appDataDir`: só eles abrem pasta nova na pasta de dados do app. */
export async function quemAbreAPastaDoApp(): Promise<string[]> {
  const { readFileSync, readdirSync } = await vi.importActual<FsDoNode>('node:fs')
  // Pela pasta de trabalho (client/), como em `animacoes/golpe/kirin.test.ts`.
  return readdirSync('src', { recursive: true })
    .map((nome) => nome.replaceAll('\\', '/'))
    .filter((nome) => /\.tsx?$/.test(nome) && !/\.(test|fixture)\.tsx?$/.test(nome))
    .filter((nome) => /\bappDataDir\b[^}]*\}\s*from '@tauri-apps\/api\/path'/.test(readFileSync(`src/${nome}`, 'utf8')))
    .sort()
}
