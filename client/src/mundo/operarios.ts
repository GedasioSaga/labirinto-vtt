/** OS TRABALHADORES: um ergue o mundo, os outros pintam. Aqui fica só a conversa com eles; ninguém mais fala com o worker. */
import antiga from './letras/antiga.woff2?url'
import antigaItalica from './letras/antigaItalica.woff2?url'
import atlas from './letras/atlas.woff2?url'
import atlasItalica from './letras/atlasItalica.woff2?url'
import reta from './letras/reta.woff2?url'
import titulo from './letras/titulo.woff2?url'
import type { NomeDaTarefa, Pedido, Resposta, Tarefas } from './trabalho'

/** Cada pintor guarda uma cópia do mundo e a pintura do chão: mais de quatro só gasta memória. */
const PINTORES = { menos: 2, mais: 4 }

export interface Operario {
  /** Quantos pedidos esperam por ele. */
  readonly ocupado: number
  pedir<T extends NomeDaTarefa>(tarefa: T, manda: Tarefas[T]['manda'], leva?: Transferable[]): Promise<Tarefas[T]['volta']>
  fechar(): void
}
type Volta = Tarefas[NomeDaTarefa]['volta']

function abrirOperario(): Operario {
  const fio = new Worker(new URL('./mundo.worker.ts', import.meta.url), { type: 'module' })
  const espera = new Map<number, { pronto: (volta: Volta) => void; falhou: (erro: Error) => void }>()
  let ultimo = 0
  fio.addEventListener('message', ({ data }: MessageEvent<Resposta>) => {
    const p = espera.get(data.id)
    espera.delete(data.id)
    if (data.erro === undefined) p?.pronto(data.volta)
    else p?.falhou(new Error(data.erro))
  })
  fio.addEventListener('error', (e) => {
    for (const p of espera.values()) p.falhou(new Error(e.message || 'o trabalhador do mapa não abriu'))
    espera.clear()
  })
  return {
    get ocupado() { return espera.size },
    pedir<T extends NomeDaTarefa>(tarefa: T, manda: Tarefas[T]['manda'], leva: Transferable[] = []): Promise<Tarefas[T]['volta']> {
      const pedido: Pedido = { id: ++ultimo, tarefa, manda }
      return new Promise<Tarefas[T]['volta']>((pronto, falhou) => {
        espera.set(pedido.id, { pronto: (volta) => pronto(volta as Tarefas[T]['volta']), falhou }) // a resposta leva o número do pedido, e o worker responde cada tarefa com a volta dela (`Tarefas`)
        fio.postMessage(pedido, leva)
      })
    },
    fechar: () => { fio.terminate(); espera.clear() },
  }
}

let daConta: Operario | null = null
/** Quem ergue o mundo: um só por página, aberto na primeira vez. */
export const operarioDaConta = (): Operario => (daConta ??= abrirOperario())

/** Um trabalhador para um pedido só: some quando responde, com tudo o que guardou. */
export async function pedirUmaVez<T extends NomeDaTarefa>(tarefa: T, manda: Tarefas[T]['manda']): Promise<Tarefas[T]['volta']> {
  const so = abrirOperario()
  try { return await so.pedir(tarefa, manda) } finally { so.fechar() }
}

export interface Pintores { lista: readonly Operario[]; carregando: Promise<unknown>; fechar(): void }
export function abrirPintores(): Pintores {
  const quantos = Math.min(PINTORES.mais, Math.max(PINTORES.menos, Math.round((navigator.hardwareConcurrency || 4) * 0.4)))
  const lista = Array.from({ length: quantos }, abrirOperario)
  const enderecos = Object.fromEntries(Object.entries({ antiga, antigaItalica, atlas, atlasItalica, reta, titulo }).map(([nome, url]) => [nome, new URL(url, document.baseURI).href]))
  return { lista, carregando: Promise.all(lista.map((p) => p.pedir('letras', { enderecos }))), fechar: () => { for (const p of lista) p.fechar() } }
}
