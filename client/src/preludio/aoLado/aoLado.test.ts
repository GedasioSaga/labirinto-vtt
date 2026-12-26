import { describe, expect, it } from 'vitest'
import type { Lugar } from '../estado/preludio'
import { livrosAoAbrir, livrosAoReabrir, mapaQueSobra } from './medidas'
import { lerMemoria, ondeAbrir, SEM_MEMORIA } from './ondeAbrir'

const INICIO: Lugar = { secao: 'inicio' }
const FLUXO_DA_TRES: Lugar = { secao: 'sessoes', sessaoId: 'tres', aba: 'fluxo' }
const TIPOS = ['personagem', 'lugar', 'item', 'faccao', 'pagina']

describe('o Prelúdio ao lado do mapa', () => {
  it('volta exatamente onde estava, e só muda quando o mestre trocou a sessão do mapa', () => {
    const existe = () => true
    const memoria = { lugar: FLUXO_DA_TRES, sessaoId: 'tres', marcada: 'tres' }
    // Primeira vez de todas: a sessão do mapa.
    expect(ondeAbrir({ agora: INICIO, memoria: SEM_MEMORIA, marcada: null, padrao: 'tres', existe })).toEqual({ secao: 'sessoes', sessaoId: 'tres' })
    // Fechou e abriu: a loja ainda está no lugar, então nada se mexe.
    expect(ondeAbrir({ agora: { secao: 'teia' }, memoria: { ...memoria, lugar: { secao: 'teia' } }, marcada: 'tres', padrao: 'tres', existe })).toBeNull()
    expect(ondeAbrir({ agora: INICIO, memoria: { ...memoria, lugar: INICIO }, marcada: 'tres', padrao: 'tres', existe })).toBeNull()
    // Reabriu o programa: o lugar que ficou guardado neste computador.
    const relida = lerMemoria(JSON.parse(JSON.stringify(memoria)), TIPOS)
    expect(ondeAbrir({ agora: INICIO, memoria: relida, marcada: 'tres', padrao: 'tres', existe })).toEqual(FLUXO_DA_TRES)
    // O mapa agora é de outra sessão: abre nela.
    expect(ondeAbrir({ agora: FLUXO_DA_TRES, memoria, marcada: 'quatro', padrao: 'quatro', existe })).toEqual({ secao: 'sessoes', sessaoId: 'quatro' })
    // O que estava aberto foi apagado: a sessão do mapa, e não uma página vazia.
    expect(ondeAbrir({ agora: INICIO, memoria, marcada: 'tres', padrao: 'tres', existe: () => false })).toEqual({ secao: 'sessoes', sessaoId: 'tres' })
  })

  it('a 1366 de largura os livros saem da frente e o mapa continua jogável; a 1920 o da mesa fica', () => {
    const vao = { paginaEsquerda: 262, paginaDireita: 262 }
    const abertos = { esquerdo: true, direito: true }
    const pequena = { ...vao, janela: 1366, painel: 464 }
    expect(livrosAoAbrir(pequena, abertos)).toEqual({ esquerdo: false, direito: false })
    expect(mapaQueSobra(pequena, livrosAoAbrir(pequena, abertos))).toBeGreaterThanOrEqual(640)
    const grande = { ...vao, janela: 1920, painel: 640 }
    expect(livrosAoAbrir(grande, abertos)).toEqual({ esquerdo: false, direito: true })
    // Reabriu o chat a 1366: cabe. Reabriu os dois: o que ele acabou de abrir fica.
    expect(livrosAoReabrir(pequena, { esquerdo: false, direito: true }, 'direito')).toEqual({ esquerdo: false, direito: true })
    expect(livrosAoReabrir(pequena, abertos, 'esquerdo')).toEqual({ esquerdo: true, direito: false })
  })
})
