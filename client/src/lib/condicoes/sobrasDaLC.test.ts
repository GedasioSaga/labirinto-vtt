/**
 * LC, a parte de motor e frases (docs/design/laboratorio-de-mecanicas/PLANO.md §6, LC; os números são os do
 * docs/design/condicoes-personalizaveis/PENDENCIAS.md): o "Não pode ser alvo" com o `alvoMas` (1), a nota da condição
 * criada na pílula (2), o "só o nome" que não acende a pastilha do mapa (4), e as frases do cartão (13 e 14).
 */
import { describe, expect, it } from 'vitest'
import { alvoDaMira, motivoDoAlvoNaTecnica } from '../../components/batalha/dadosDoMenu'
import type { PecaDeAtributo } from '../itens/pecasDoItem'
import { textoCurtoDaPecaDeAtributo } from '../batalha/aoAcertarDoItem'
import { lembreteDoSelo, motivoDoNaoAlvoNosSelos, type SeloComARegra } from '../batalha/condicoes'
import { chavesDosSelos } from '../ponteDasCondicoes'
import { frasePrazo, frasesDoCartao, textoDaFrase } from './frasesDaCondicao'
import { PRAZO_PADRAO, type CondicaoMontada, type PecaDaCondicao } from './modelo'

/** Um selo congelado de condição criada com o "Não pode ser alvo" e as sub-opções dadas. */
function invisivelCom(alvoMas?: { area?: false; ajuda?: false }): SeloComARegra {
  return { nome: 'Névoa', regras: { condId: 'cond_nevoa', tipo: 'positiva', deNovo: 'renova', bloqueios: ['naoAlvo'], ...(alvoMas === undefined ? {} : { alvoMas }) } }
}

const AREA = { area: { forma: { tipo: 'raio' as const, casas: 2 }, quem: 'inimigos' as const } }

function comPecas(pecas: PecaDaCondicao[]): CondicaoMontada {
  return { id: 'cond_teste', nome: 'Teste', tipo: 'negativa', pecas, prazo: PRAZO_PADRAO, saidas: [] }
}

describe('LC: o motor das condições criadas', () => {
  it('1: o "Não pode ser alvo" vale na área e na ajuda que a condição desliga (alvoMas), no host e na mira', () => {
    const solto = invisivelCom()
    const semArea = invisivelCom({ area: false })
    // O host (golpe.ts, motivoDoAlvoProibido) lê esta regra: alvo escolhido não pega; a área e a ajuda pegam se não desligadas.
    expect(motivoDoNaoAlvoNosSelos([solto], { area: false, ajuda: false })).toBe('Névoa: não pode ser alvo de golpe')
    expect(motivoDoNaoAlvoNosSelos([solto], { area: true, ajuda: false })).toBeNull()
    expect(motivoDoNaoAlvoNosSelos([semArea], { area: true, ajuda: false })).toBe('Névoa: não pode ser alvo de golpe')
    expect(motivoDoNaoAlvoNosSelos([semArea], { area: false, ajuda: true })).toBeNull()
    expect(motivoDoNaoAlvoNosSelos([invisivelCom({ ajuda: false })], { area: false, ajuda: true })).toBe('Névoa: não pode ser alvo de golpe')
    // A mira em área apaga a linha (e a área não o acende: candidatosDaArea pula quem tem motivo).
    const alvo = alvoDaMira({ tokenId: 'tok_ana', nome: 'Ana', lado: 'outro', selos: [semArea] })
    expect(motivoDoAlvoNaTecnica(AREA, alvo)).toBe('Névoa: não pode ser alvo de golpe')
    expect(motivoDoAlvoNaTecnica(AREA, alvoDaMira({ tokenId: 'tok_ana', nome: 'Ana', lado: 'outro', selos: [solto] }))).toBeNull()
  })

  it('2 e 4: a nota congelada da criada chega à pílula; o "só o nome" não acende a pastilha (o Lento não corta o passo)', () => {
    const comNota: SeloComARegra = { nome: 'Brasa', regras: { condId: 'cond_brasa', tipo: 'negativa', deNovo: 'renova', notas: ['o mestre rola 1d6 de fogo'] } }
    expect(lembreteDoSelo(comNota)).toBe('o mestre rola 1d6 de fogo')
    expect(lembreteDoSelo({ nome: 'Brasa' })).toBeNull()
    const selos = [{ tokenId: 'tok_ana', nome: 'Lento', semRegra: true as const }, { tokenId: 'tok_bia', nome: 'Lento' }]
    expect([...chavesDosSelos(selos).keys()]).toEqual(['tok_bia'])
  })
})

describe('LC: as frases do cartão', () => {
  it('13 e 14: "trava", a Velocidade com o nome dela, o que não vale vira linha e o "renova" do próximo golpe', () => {
    const trava = frasesDoCartao(comPecas([{ tipo: 'bloqueio', itens: { perdeVez: true, naoReage: true, naoMove: true } }]))
    expect(textoDaFrase(trava[0]?.frase ?? [])).toBe('Trava: perde a vez e não pode reagir e não pode se mover.')
    const alcance: PecaDaCondicao = { tipo: 'atributo', atr: 'alcance', faz: 'tira', v: 2, conta: 'fixo', ritmo: 'umaVez' }
    const duas = frasesDoCartao(comPecas([alcance, { ...alcance, v: 1, ritmo: 'cada' }]))
    expect(textoDaFrase(duas[0]?.frase ?? [])).not.toContain('Não vale')
    expect(textoDaFrase(duas[1]?.frase ?? [])).toContain('Não vale: só a primeira peça no Alcance conta.')
    const lento: PecaDeAtributo = { tipo: 'diminui', nome: 'Lento', atributo: 'velocidade', modo: 'fixo', valor: 10, ritmo: 'umaVez', dura: 2, depoisDe: 1, depoisVezes: 'uma', teto: false, tetoValor: 0, volta: 'turnos', voltaEm: 2 }
    expect(textoCurtoDaPecaDeAtributo(lento)).toBe('Lento (perde 10 de Velocidade)')
    expect(textoDaFrase(frasePrazo({ ...PRAZO_PADRAO, modo: 'proximoGolpe', deNovo: 'renova' }))).toContain('se ganhar de novo, o prazo recomeça')
  })
})
