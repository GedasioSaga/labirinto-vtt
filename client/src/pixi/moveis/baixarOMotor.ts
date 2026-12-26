import { isTauri } from '@tauri-apps/api/core'

/**
 * O MOTOR DOS MÓVEIS BAIXADO ANTES DO `import()` (25/12/2026). São 3,6 MB que chegam com a jogadora já na mesa, e o Chrome
 * GUARDA a falha de um módulo: se a rede cai no meio, todo `import()` seguinte do mesmo arquivo falha sem nem ir à rede, até
 * a página ser recarregada (medido no Chrome 153). Os móveis ficavam na mancha para sempre.
 *
 * Por isso os arquivos vêm primeiro por `fetch`, que pode ser repetido (`lib/tentarDeNovo.ts`, em quem chama). O `import()`
 * de depois os acha no cache: a sala os manda com validade de um ano (`cache_do_asset`, em `net/server/arquivos.rs`).
 */

/** O build troca o texto pelos nomes dos arquivos (`arquivosDoMotorDosMoveis`, em `vite.config.ts`); em dev não sobra nenhum. */
const ARQUIVOS = '__ARQUIVOS_DO_MOTOR_DOS_MOVEIS__'.split(',').filter((nome) => nome.endsWith('.js'))

let baixando: Promise<void> | null = null

async function baixar(): Promise<void> {
  await Promise.all(
    ARQUIVOS.map(async (nome) => {
      const resposta = await fetch(`${import.meta.env.BASE_URL}${nome}`)
      if (!resposta.ok) throw new Error(`${nome}: ${resposta.status}`)
      // Até o último byte: a queda no meio do arquivo também tem de falhar aqui, e não no `import()`.
      await resposta.arrayBuffer()
    }),
  )
}

/** Deixa os arquivos do motor no cache. Quem pede ao mesmo tempo divide o mesmo download; o que falhou começa do zero. */
export function baixarOMotor(): Promise<void> {
  // No app do mestre os arquivos moram no próprio programa: não há rede para cair.
  if (ARQUIVOS.length === 0 || isTauri()) return Promise.resolve()
  baixando ??= baixar().catch((erro: unknown) => {
    baixando = null
    throw erro
  })
  return baixando
}
