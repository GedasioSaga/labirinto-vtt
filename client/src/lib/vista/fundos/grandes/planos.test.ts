import { expect, it } from 'vitest'
import type { Ctx } from '../pincel'
import { criarCidade } from './cidade'
import type { Caixa } from './plano'
import { PLANOS } from './planos'

/** O "Tamanho" encolhe o desenho; com o zoom mais longe a tela alcança 400 casas do MAPA, e antes disso nenhum fundo pode aparecer espelhado. */
it('todo fundo pintado passa da borda até onde a tela alcança, no mapa grande e no pequeno com a Altura "Alta"', async () => {
  for (const [fundo, criar] of Object.entries(PLANOS)) for (const [lado, tamanho] of [[88, 46], [200, 100]] as const) {
    const { folga } = await criar(lado, '#8f8577', tamanho)
    expect(((lado + folga * 2) * tamanho) / 100, `${fundo}, lado ${lado}, Tamanho ${tamanho}%`).toBeGreaterThanOrEqual(400)
  }
}, 60_000)

interface TelhadoPintado { readonly cx: number; readonly cy: number; readonly giro: number; readonly m: number; readonly n: number }

/** Um canvas de mentira que só anota telhados: `pintarTelhado` muda a origem, gira, e começa a primeira água pelo canto (-m, -n). */
function telaQueAnota(): { readonly x: Ctx; readonly telhados: TelhadoPintado[] } {
  const telhados: TelhadoPintado[] = []
  let origem: readonly [number, number] | null = null
  let giro: number | null = null
  const partes: Record<string, unknown> = {
    translate: (a: number, b: number) => { origem = [a, b] },
    rotate: (g: number) => { giro = g },
    restore: () => { origem = giro = null },
    moveTo: (a: number, b: number) => {
      if (origem !== null && giro !== null && a < 0 && b < 0) telhados.push({ cx: origem[0], cy: origem[1], giro, m: -a, n: -b })
      origem = null
    },
    createRadialGradient: () => ({ addColorStop: () => undefined }),
  }
  return { x: new Proxy(partes, { get: (alvo, nome) => alvo[String(nome)] ?? (() => undefined) }) as unknown as Ctx, telhados }
}

const telhadoNaCaixa = ({ cx, cy, giro, m, n }: TelhadoPintado, z: Caixa): boolean => {
  for (let i = -8; i <= 8; i += 1) for (let j = -8; j <= 8; j += 1) {
    const [p, q] = [(m * i) / 8, (n * j) / 8]
    const [a, b] = [cx + p * Math.cos(giro) - q * Math.sin(giro), cy + p * Math.sin(giro) + q * Math.cos(giro)]
    if (a > z.x && a < z.x + z.w && b > z.y && b < z.y + z.h) return true
  }
  return false
}

/** Cada bloco é pintado sozinho: o armazém de 26 casas sumia no bloco que só pegava a ponta dele, e sobrava o chão. */
it('na cidade, o telhado que atravessa dois blocos sai pintado nos dois', async () => {
  const { pintarRegiao } = await criarCidade(200, '#b5654a', 100)
  const lado = 256 / 6
  const blocos: { readonly z: Caixa; readonly telhados: readonly TelhadoPintado[] }[] = []
  for (let j = -2; j <= 6; j += 1) for (let i = -2; i <= 6; i += 1) {
    const z = { x: i * lado, y: j * lado, w: lado, h: lado }
    const { x, telhados } = telaQueAnota()
    await pintarRegiao(x, 6, z)
    blocos.push({ z, telhados })
  }
  const chave = (t: TelhadoPintado): string => `${t.cx.toFixed(2)} ${t.cy.toFixed(2)} ${t.m.toFixed(2)}`
  const todos = new Map(blocos.flatMap((b) => b.telhados.map((t) => [chave(t), t] as const)))
  expect(Math.max(...[...todos.values()].map((t) => t.m))).toBeGreaterThan(12)
  const cortados: string[] = []
  for (const { z, telhados } of blocos) {
    const pintados = new Set(telhados.map(chave))
    for (const [nome, t] of todos) if (!pintados.has(nome) && telhadoNaCaixa(t, z)) cortados.push(`telhado ${nome} falta no bloco ${z.x.toFixed(0)}, ${z.y.toFixed(0)}`)
  }
  expect(cortados).toEqual([])
}, 60_000)
