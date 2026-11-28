import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PastilhaDeCondicao } from '../../components/PastilhaDeCondicao'
import { camposDoDesenho, DESENHO_ORDEM, desenhoDaCondicao, lerCondicaoPropria, simboloDaCondicaoPropria, type DesenhoDeCondicao } from '../condicoesProprias'
import { buscarDesenhos, TODOS_OS_DESENHOS } from './categorias'

const COR = '#7fb8f0'

/**
 * A impressão do símbolo de cada um dos 24 de antes, tirada do HEAD antes do catálogo grande (FNV-1a de 32 bits
 * do `simboloDaCondicaoPropria` em JSON): a condição de antes tem de abrir com o mesmo traço, ponto por ponto.
 */
const DE_ANTES: Readonly<Record<string, string>> = {
  chama: 'dd988ba1',
  gota: '7ce47df4',
  raio: '01710fca',
  floco: '81d3fb82',
  coracao: '44b6882e',
  escudo: '84a725f6',
  cruz: '3610afc6',
  olho: '633bb042',
  alvo: '34d02153',
  rede: '38047348',
  sobe: '98dd16bd',
  desce: '5c5d7d50',
  estrela: '45052bed',
  xis: 'b9208144',
  caveira: 'f68b1dad',
  raiz: '1a674320',
  ampulheta: '5efeee34',
  calado: 'e9f95ef7',
  espiral: '0dffeca2',
  olhoRiscado: 'f6c26a34',
  lua: 'fa37642a',
  bomba: '39d33a6f',
  onda: '63c4c0be',
  fantasma: 'e0b5269b',
}

function impressao(texto: string): string {
  let hash = 0x811c9dc5
  for (let indice = 0; indice < texto.length; indice += 1) {
    hash ^= texto.charCodeAt(indice)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function simboloDe(desenho: DesenhoDeCondicao) {
  return simboloDaCondicaoPropria({ cor: COR, ...camposDoDesenho(desenho) })
}

describe('catálogo de desenhos da pastilha', () => {
  it('tem os 24 de antes e mais de 150 ao todo, sem id repetido, e cada um desenha dentro da pastilha', () => {
    expect(new Set(TODOS_OS_DESENHOS).size).toBe(TODOS_OS_DESENHOS.length)
    expect(TODOS_OS_DESENHOS.length).toBeGreaterThanOrEqual(150)
    expect(TODOS_OS_DESENHOS).toEqual(expect.arrayContaining([...DESENHO_ORDEM]))
    for (const desenho of TODOS_OS_DESENHOS) {
      const simbolo = simboloDe(desenho)
      const pontos = [...simbolo.strokes.flatMap((traco) => traco.points), ...(simbolo.solids ?? []).flat(), ...(simbolo.dots ?? [])]
      expect(pontos.length, desenho).toBeGreaterThan(0)
      const fora = pontos.filter((ponto) => !(Number.isFinite(ponto.x) && Number.isFinite(ponto.y) && Math.abs(ponto.x) <= 1.3 && Math.abs(ponto.y) <= 1.3))
      expect(fora, desenho).toEqual([])
      expect(renderToStaticMarkup(createElement(PastilhaDeCondicao, { symbol: simbolo, tamanho: 16 })), desenho).toContain('<svg')
    }
    expect(buscarDesenhos('fogo')).toEqual(expect.arrayContaining(['chama', 'fogueira']))
    expect(buscarDesenhos('  CORAÇÃO ')[0]).toBe('coracao')
    expect(buscarDesenhos('zzzz')).toEqual([])
  })

  it('a condição de antes abre com o mesmo traço, e a do catálogo guarda o desenho com a reserva no símbolo', () => {
    for (const antigo of DESENHO_ORDEM) expect(impressao(JSON.stringify(simboloDe(antigo))), antigo).toBe(DE_ANTES[antigo])

    const deAntes = lerCondicaoPropria({ id: 'cond_1', nome: 'Em chamas', cor: '#ff8a5c', simbolo: 'chama' })
    expect(deAntes).not.toBeNull()
    expect(deAntes?.desenho).toBeUndefined()
    expect(deAntes && desenhoDaCondicao(deAntes)).toBe('chama')

    const doCatalogo = lerCondicaoPropria({ id: 'cond_2', nome: 'Afundando', cor: '#7fb8f0', ...camposDoDesenho('ancora') })
    expect(doCatalogo).toMatchObject({ simbolo: 'rede', desenho: 'ancora' })
    expect(doCatalogo && desenhoDaCondicao(doCatalogo)).toBe('ancora')

    const deOutraVersao = lerCondicaoPropria({ id: 'cond_3', nome: 'Estranha', cor: '#7fb8f0', simbolo: 'onda', desenho: 'desenho-que-nao-existe' })
    expect(deOutraVersao?.desenho).toBeUndefined()
  })
})
