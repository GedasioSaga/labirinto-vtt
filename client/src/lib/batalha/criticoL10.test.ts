// @vitest-environment node
/**
 * L10 do laboratório (CRI, docs/design/laboratorio-de-mecanicas/PLANO.md §6, teste 3): o crítico da Marca e do Ataca
 * com. O Olho da Garganta da Sombra marca a garganta: no golpe dela, o alvo crita com o d20 de 1 a 3, e o crítico vale
 * x2. O caminho do motor: a condição traduzida (`traduzirCondicao`) leva o crítico no selo, `criticoDaReacao` o lê, a
 * rolagem o guarda (`rolarReacao` grava `critaAte` e `critico`) e as saídas e o dano final o usam.
 */
import { describe, expect, it } from 'vitest'
import type { CondicaoMontada } from '../condicoes/modelo'
import { lerPecaDaCondicao } from '../condicoes/leitura'
import { traduzirCondicao } from '../condicoes/traducao'
import { criticoDaReacao } from './condicoes'
import { danoFinal, saidaDoPassar, saidasDaRolagem } from './reacao'
import { criarSelo } from './selos'

const SOMBRA = { personagem: 'p_sombra', token: 't_sombra', carta: 'c_sombra' }
const BASTIAO = { personagem: 'p_bastiao', token: 't_bastiao' }
const ONDE = { id: 'selo_garganta', rodada: 1, tokenDaVez: SOMBRA.token, cartaIdDaVez: SOMBRA.carta, personagemDaVez: SOMBRA.personagem }

/** A Garganta Exposta do Olho da Garganta: a marca x1, só de quem pôs, crita com 1 a 3, x2. */
const GARGANTA_EXPOSTA: CondicaoMontada = {
  id: 'cond_garganta',
  nome: 'Garganta Exposta',
  tipo: 'negativa',
  pecas: [{ tipo: 'marca', mult: 1, quem: 'quemPos', sai: true, desvDesv: false, critaAte: 3, critico: 2 }],
  prazo: { modo: 'turnos', n: 2, deNovo: 'renova' },
  saidas: [],
}

/** O Ataca com normal da Fúria Fria: crita com 1 a 4, só no golpe corpo a corpo. */
const FURIA_FRIA: CondicaoMontada = {
  id: 'cond_furia_fria',
  nome: 'Fúria Fria',
  tipo: 'positiva',
  pecas: [{ tipo: 'ataque', faz: 'normal', se: { em: 'corpo' }, critaAte: 4 }],
  prazo: { modo: 'turnos', n: 2, deNovo: 'renova' },
  saidas: [],
}

const DANO_QUE_CHEGA = 100
const MODIFICADOR = 5

describe('L10 (CRI): o crítico da Marca e do Ataca com', () => {
  it('o Olho da Garganta: no golpe da Sombra, o 2 natural crita x2; no de outro, o 2 é só cheio', () => {
    const selo = criarSelo(BASTIAO.token, traduzirCondicao(GARGANTA_EXPOSTA, { quemPos: { personagemId: SOMBRA.personagem } }), ONDE)
    const daSombra = criticoDaReacao([selo], { atacantePersonagemId: SOMBRA.personagem }, [], BASTIAO.personagem)
    const deOutro = criticoDaReacao([selo], { atacantePersonagemId: 'p_outro' }, [], BASTIAO.personagem)
    const rolagem = { d20: 2, modificador: MODIFICADOR, total: 2 + MODIFICADOR, ...daSombra }
    expect([daSombra, deOutro, saidasDaRolagem(rolagem)[0], danoFinal(DANO_QUE_CHEGA, 'critico', rolagem.critico), saidaDoPassar(2, rolagem.critaAte), saidasDaRolagem({ ...rolagem, critaAte: undefined })[0]]).toEqual([
      { critaAte: 3, critico: 2 },
      null,
      'critico',
      200,
      'critico',
      'cheio',
    ])
    // O 4 natural fica fora da faixa; o 1 natural sem crítico de peça segue x1,5.
    expect([saidasDaRolagem({ ...rolagem, d20: 4, total: 4 + MODIFICADOR })[0], danoFinal(DANO_QUE_CHEGA, 'critico')]).toEqual(['cheio', 150])
  })

  it('o Ataca com normal: crita com 1 a 4 só no golpe corpo a corpo, sem mudar a vantagem; e a peça é lida de volta', () => {
    const selo = criarSelo(SOMBRA.token, traduzirCondicao(FURIA_FRIA), ONDE)
    const corpo = criticoDaReacao([], { atacantePersonagemId: SOMBRA.personagem, fatos: { tecnica: null, tiro: false, corpoACorpo: true, etiquetas: [] } }, [selo], BASTIAO.personagem)
    const longe = criticoDaReacao([], { atacantePersonagemId: SOMBRA.personagem, fatos: { tecnica: null, tiro: true, corpoACorpo: false, etiquetas: [] } }, [selo], BASTIAO.personagem)
    // A peça gravada volta igual pela leitura; a faixa fora do teto é torta.
    const lida = lerPecaDaCondicao(FURIA_FRIA.pecas[0])
    const torta = lerPecaDaCondicao({ ...FURIA_FRIA.pecas[0], critaAte: 11 })
    expect([corpo, longe, lida, torta]).toEqual([{ critaAte: 4 }, null, FURIA_FRIA.pecas[0], null])
  })
})
