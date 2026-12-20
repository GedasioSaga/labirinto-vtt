import { describe, expect, it } from 'vitest'
import { TABELA_DOS_PADROES } from '../../regras/populacao/zonas'
import { PADROES_DA_ZONA, type PadraoDaZona } from '../../types/mapa/epoca'
import { LUGARES_DA_GENTE } from '../../types/mapa/vida'
import { corDaRoupa, desenharBoneco, desenharBonecoSentado } from './desenhoDoBoneco'

/**
 * A ROUPA DO PADRÃO (Cidade viva, parte 6, fatia e): a gente de uma zona veste a paleta do padrão dela (rico, médio,
 * pobre), e a gente sem zona (o mapa antigo) desenha o boneco de antes, traço por traço.
 *
 * O canvas daqui anota cada chamada e cada tinta (o jsdom não tem canvas 2d). O hash de baixo foi tirado do desenho de
 * antes da fatia (commit 4b813ab96), com os 7 lugares, as 40 caras, em pé e sentado.
 */
const HASH_SEM_ZONA = '014f449de5365172b3cab6c071bc38b365b969bee5020f47af254e692e1a537c'

function contextoQueAnota(anotado: string[]): CanvasRenderingContext2D {
  let gradientes = 0
  const gradiente = (nome: string, args: readonly unknown[]): object => {
    gradientes += 1
    const id = `g${gradientes}`
    anotado.push(`${id}=${nome}(${args.join(',')})`)
    return { addColorStop: (o: number, cor: string) => anotado.push(`${id}.stop(${o},${cor})`), toString: () => id }
  }
  const alvo: Record<string, unknown> = {
    createLinearGradient: (...args: unknown[]) => gradiente('linear', args),
    createRadialGradient: (...args: unknown[]) => gradiente('radial', args),
  }
  const anotador = new Proxy(alvo, {
    get: (obj, chave) => {
      if (typeof chave !== 'string') return undefined
      if (chave in obj) return obj[chave]
      return (...args: unknown[]) => anotado.push(`${chave}(${args.join(',')})`)
    },
    set: (_obj, chave, valor) => {
      anotado.push(`${String(chave)}=${String(valor)}`)
      return true
    },
  })
  return anotador as unknown as CanvasRenderingContext2D // cast de teste: o Proxy responde a todo método e anota toda tinta do canvas 2d
}

/** O SHA-256 do texto, como o `rasterDosMoveis.chaves.test.ts`. */
async function hash(texto: string): Promise<string> {
  const resumo = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return [...new Uint8Array(resumo)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function hashDoDesenho(padrao: PadraoDaZona | undefined): Promise<string> {
  const anotado: string[] = []
  const q = contextoQueAnota(anotado)
  for (const lugar of LUGARES_DA_GENTE) {
    for (let cara = 0; cara < 40; cara += 1) {
      anotado.push(`# ${lugar} ${cara}`)
      if (padrao === undefined) desenharBoneco(q, lugar, cara)
      else desenharBoneco(q, lugar, cara, true, padrao)
      anotado.push(`# ${lugar} ${cara} sentado`)
      if (padrao === undefined) desenharBonecoSentado(q, lugar, cara)
      else desenharBonecoSentado(q, lugar, cara, padrao)
    }
  }
  return hash(anotado.join('\n'))
}

describe('a roupa do padrão da zona', () => {
  it('sem zona, o boneco é o de antes, traço por traço (o mapa antigo abre igual)', async () => {
    expect(await hashDoDesenho(undefined)).toBe(HASH_SEM_ZONA)
  })

  it('com zona, a roupa sai da paleta do padrão, e as 3 paletas não se misturam', async () => {
    const usadas = new Map<PadraoDaZona, Set<string>>()
    for (const padrao of PADROES_DA_ZONA) {
      const paleta = TABELA_DOS_PADROES[padrao].roupa.paleta
      const cores = new Set<string>()
      for (const lugar of LUGARES_DA_GENTE) {
        for (let cara = 0; cara < 40; cara += 1) {
          const cor = corDaRoupa(lugar, cara, padrao)
          expect(paleta).toContain(cor)
          cores.add(cor)
        }
      }
      // Todas as cores da paleta aparecem em algum boneco, não só a primeira.
      expect(cores.size).toBe(paleta.length)
      usadas.set(padrao, cores)
    }
    const [rico, medio, pobre] = PADROES_DA_ZONA.map((p) => usadas.get(p) ?? new Set<string>())
    for (const cor of rico ?? []) expect(medio?.has(cor) === true || pobre?.has(cor) === true).toBe(false)
    for (const cor of medio ?? []) expect(pobre?.has(cor)).toBe(false)
    // E o desenho de fato muda com o padrão (a mesma cara, três tintas).
    expect(new Set(await Promise.all(PADROES_DA_ZONA.map((p) => hashDoDesenho(p)))).size).toBe(3)
  })
})
