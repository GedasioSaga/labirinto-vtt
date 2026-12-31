import { describe, expect, it } from 'vitest'
import { CALMA_S, CURTA_S, DURACAO_COMBINADA_S, LUGARES, OPCOES_DE_FABRICA, type OpcoesDaCena } from './dados'
import { ESTILOS, PROGRAMAS } from './estilos/indice'
import { faixaDoTexto } from './motor/composicao'
import { encenar } from './motor/encenar'
import retrato from './motor/passosDoPrototipo.json'
import type { Estilo } from './motor/tipos'
import { PROGRAMAS_BASE, VERTICE_PECA, VERTICE_TELA } from './pintura/base'
import { partitura } from './som/sons'

/**
 * AS CATORZE SÃO AS APROVADAS. `passosDoPrototipo.json` é o resumo do que o protótipo aprovado manda pintar (cada passo, com os números),
 * de cada desenho e de cada som, tirado do código dele. O programa tem de mandar pintar exatamente o mesmo, no mesmo instante.
 */
const TONS = { sombra: [0.1, 0.1, 0.12], luz: [0.8, 0.75, 0.6], vivo: [0.7, 0.4, 0.2], brilho: 0.4 }
const NOME = { nome: 'Vila do Vale Alto', linha: 'onde o rio faz a curva' }
const INSTANTES = [0, 0.11, 0.27, 0.43, 0.61, 0.83, 1]
const FORMATOS = [1.6, 0.63, null]
const PALCOS: [number, number][] = [[1920, 1080], [1366, 768], [780, 1100]]
const VERSOES: Record<'inteira' | 'curta' | 'calma', Partial<OpcoesDaCena>> = { inteira: {}, curta: { curta: true }, calma: { reduzirMovimento: true } }

/** Números com 7 algarismos e campos em ordem: a diferença que não se vê não conta, a que se vê conta. */
function firme(v: unknown): string {
  if (typeof v === 'number') return v === 0 ? '0' : String(Number(v.toPrecision(7)))
  if (Array.isArray(v)) return `[${v.map(firme).join(',')}]`
  if (typeof v === 'object' && v !== null) return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${k}:${firme(x)}`).join(',')}}`
  return JSON.stringify(v ?? null)
}
function resumo(texto: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57]
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
const montar = (e: Estilo, opcoes: Partial<OpcoesDaCena> = {}, proporcao: number | null = 1.6, [W, H] = [1920, 1080]) =>
  encenar(e, { W, H, proporcao, tons: TONS, opcoes: { ...OPCOES_DE_FABRICA, ...NOME, ...opcoes } })
const visto = (c: ReturnType<typeof montar>, x: number): string => {
  const q = c.quadro(x * c.duracaoS)
  return firme([q.passos, q.comuns])
}

describe('as animações de lugar', () => {
  it('mandam pintar e soar o mesmo que o protótipo aprovado, nas 14', () => {
    expect(resumo(firme({ ...PROGRAMAS_BASE, ...PROGRAMAS, VERTICE_PECA, VERTICE_TELA }))).toBe(retrato.desenhos)
    const doPrograma = Object.fromEntries(
      ESTILOS.map((e) => {
        const dela: Record<string, string | string[]> = {}
        for (const [versao, o] of Object.entries(VERSOES)) {
          dela[versao] = FORMATOS.map((proporcao) => {
            const c = montar(e, o, proporcao)
            return resumo(firme([c.duracaoS, c.k.I, c.k.L, c.alvos, c.assados, INSTANTES.map((x) => { const q = c.quadro(x * c.duracaoS); return [q.passos, q.comuns] })]))
          })
          dela[`${versao}Som`] = resumo(firme(partitura(e, o).map(({ nome, t, vez }) => [nome, t, vez])))
        }
        const c = montar(e, { linha: '', duracaoS: 6, forca: 1.7, particulas: 2, camera: 'direita', cor: '#8e2f26', letreiro: 'ouro' }, 3, [1366, 768])
        dela.carregada = resumo(firme(INSTANTES.map((x) => { const q = c.quadro(x * c.duracaoS); return [q.passos, q.comuns] })))
        return [e.info.id, dela]
      }),
    )
    expect(doPrograma).toEqual(retrato.animacoes)
    expect(ESTILOS.map((e) => e.info)).toEqual(LUGARES)
  })

  it('terminam no tempo, param no fim e, com o texto junto, nada fica por cima da imagem nem do nome', () => {
    for (const e of ESTILOS) {
      expect(montar(e).duracaoS).toBeLessThanOrEqual(DURACAO_COMBINADA_S)
      expect(montar(e, { curta: true }).duracaoS).toBe(CURTA_S)
      expect(montar(e, { reduzirMovimento: true }).duracaoS).toBe(CALMA_S)
      for (const palco of PALCOS) {
        for (const proporcao of [0.4, 1, 1.6, 4, null]) {
          const c = montar(e, { comTexto: true }, proporcao, palco)
          const fim = visto(c, 1)
          expect(visto(c, 0.975), `${e.info.id} ainda se mexe no fim`).toBe(fim)
          const [W, H] = palco
          const { onde, parte } = faixaDoTexto(W, H)
          const [largo, alto] = onde === 'direita' ? [W * (1 - parte), H] : [W, H * (1 - parte)]
          const caixas = [c.k.L, proporcao === null ? null : c.k.I].filter((r) => r !== null)
          for (const [x, y, w, h] of caixas) {
            const dentro = x >= -0.5 && y >= -0.5 && x + w <= largo + 0.5 && y + h <= alto + 0.5
            expect(dentro, `${e.info.id} em ${palco.join('x')}, imagem ${proporcao}: invade a faixa do texto`).toBe(true)
          }
        }
      }
    }
  })
})
