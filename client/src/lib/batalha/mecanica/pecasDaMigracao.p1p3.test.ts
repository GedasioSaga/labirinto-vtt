// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, peças P1 a P3), com fichas inventadas: cada peça
 * nova leva a regra para o MESMO campo da linha que a tabela à mão usa (o motor já sabe jogar), e o leitor recusa o que o
 * motor não faz.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../fichasDaFatiaB.testkit'
import { comDano, SISTEMA_DO_LABORATORIO as SISTEMA, tecnica } from '../../laboratorio/personas.testkit'
import { danoDaTecnica } from '../leituraDaTecnica'
import { mecanicaDoCartao, motivoDaRespostaVetada } from '../mecanicasAMao'
import { reacaoDasPecas } from './leitura'
import { lerMecanica, precisaDaVersao15, type MecanicaV1, type Teste } from './modelo'
import type { PecaPergunta } from './pecas'

const DONO = ficha('Inventada', { espirito: 20 }, { hp: 300, sp: 100, escudo: 0 }, {})
const FORMA = 'cart_forma_inventada'
const COM_FOGO: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [{ texto: 'Pôr fogo?', escolha: true, respostas: [{ nome: 'Não', dano: 0, perfuracao: 0 }, { nome: 'Sim', dano: 5, perfuracao: 0, formula: 'Espírito + 30', naoValeCom: FORMA }] }],
}
const ATORDOA: MecanicaV1['efeitos'][number] = { tipo: 'selo', nome: 'Atordoado', duracao: 1, natureza: 'debuff' }

function montada(nome: string, mudar: (golpe: MecanicaV1) => MecanicaV1) {
  return tecnica(nome, DONO, (golpe) => mudar({ ...golpe, custos: [], dano: comDano(golpe, 10) }))
}

describe('P1: a resposta com fórmula, veto e escolha', () => {
  it('a linha das peças é a da tabela à mão (respostasMudam.dano, respostaVetada, escolha); o host recusa a vetada e a fórmula troca o dano', () => {
    const cartao = montada('Golpe de Fogo', (golpe) => ({ ...golpe, pecas: [COM_FOGO] }))
    const linha = mecanicaDoCartao(cartao)
    const sim = { pecaPergunta1: 'Sim' }
    const dano = danoDaTecnica(cartao, { personagem: DONO, sistema: SISTEMA, arma: null }, sim)
    expect([
      linha?.perguntas?.[0]?.tipo === 'opcoes' ? linha.perguntas[0].escolha : null,
      linha?.respostasMudam?.find((muda) => muda.valor === 'Sim'),
      linha?.respostaVetada?.formaId,
      motivoDaRespostaVetada(cartao, sim, [FORMA]) !== null,
      motivoDaRespostaVetada(cartao, sim, []),
      dano.tipo === 'valor' ? dano.valor : dano.tipo,
    ]).toEqual([true, { chave: 'pecaPergunta1', valor: 'Sim', soma: 5, dano: 'Espírito + 30' }, FORMA, true, null, 50])
  })

  it('a 2ª resposta vetada da técnica é recusada na leitura; sem as opções novas, a versão não sobe', () => {
    const duasVetadas: PecaPergunta = { ...COM_FOGO, perguntas: [{ texto: 'Qual?', respostas: [{ nome: 'A', dano: 0, perfuracao: 0, naoValeCom: FORMA }, { nome: 'B', dano: 0, perfuracao: 0, naoValeCom: FORMA }] }] }
    const lida = lerMecanica({ versao: 15, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, efeitos: [], limite: {}, pecas: [duasVetadas] })
    const semNada: PecaPergunta = { ...COM_FOGO, perguntas: [{ texto: 'Qual?', respostas: [{ nome: 'A', dano: 0, perfuracao: 0 }, { nome: 'B', dano: 1, perfuracao: 0 }] }] }
    expect([lida.tipo === 'invalida' ? lida.motivo.includes('só uma resposta por técnica') : lida.tipo, precisaDaVersao15({ pecas: [semNada] }), precisaDaVersao15({ pecas: [COM_FOGO] })]).toEqual([true, false, true])
  })
})

describe('P2 e P3: o teste no acerto, o dobrar e o sem alvo', () => {
  it('a linha das peças é a da tabela à mão (disputa no acerto com e sem reação, dobraOsDebuffs, semAlvo)', () => {
    const resistencia = (extra: Partial<Extract<Teste, { tipo: 'resistencia' }>>): Teste => ({ tipo: 'resistencia', alvo: { atributo: 'resistencia' }, cd: { fixo: 12 }, sePassar: 'nada', ...extra })
    const comReacao = montada('Com Reação', (golpe) => ({ ...golpe, teste: resistencia({ noAcerto: 'comReacao' }), efeitos: [ATORDOA] }))
    const semReacao = montada('Sem Reação', (golpe) => ({ ...golpe, teste: resistencia({ noAcerto: 'semReacao' }), efeitos: [ATORDOA] }))
    const dobra = montada('Dobra', (golpe) => ({ ...golpe, teste: resistencia({ seFalhar: 'dobraDebuffs' }) }))
    const semAlvo = montada('Sem Alvo', (golpe) => ({ ...golpe, alvo: { ...golpe.alvo, semAlvo: true } }))
    const lerDe = (cartao: typeof comReacao) => mecanicaDoCartao(cartao)
    const pecas = lerMecanica(comReacao.mecanica)
    expect([
      [lerDe(comReacao)?.disputa?.quando, lerDe(comReacao)?.semReacao ?? null, pecas.tipo === 'pecas' ? reacaoDasPecas(pecas.mecanica) : pecas.tipo],
      [lerDe(semReacao)?.disputa?.quando, lerDe(semReacao)?.semReacao ?? null],
      [lerDe(dobra)?.disputa?.quando, lerDe(dobra)?.disputa?.seQuemUsaVence],
      lerDe(semAlvo)?.semAlvo ?? null,
    ]).toEqual([['acerto', null, 'sempre'], ['acerto', true], ['uso', { dobraOsDebuffs: true }], true])
  })

  it('o leitor recusa o que o motor não faz: dobrar no acerto, sem alvo com área ou com teste', () => {
    const base = { versao: 15, acao: 'simples', custos: [], efeitos: [], limite: {} }
    const motivo = (mecanica: Record<string, unknown>): string => {
      const lida = lerMecanica({ ...base, ...mecanica })
      return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
    }
    const alvoUm = { quem: 'escolha', forma: { tipo: 'um' } }
    const teste = { tipo: 'resistencia', alvo: { atributo: 'resistencia' }, cd: { fixo: 12 } }
    expect([
      motivo({ alvo: alvoUm, teste: { ...teste, noAcerto: 'semReacao', seFalhar: 'dobraDebuffs' } }).includes('só no teste ao usar'),
      motivo({ alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 1 }, semAlvo: true }, teste: { tipo: 'reacao' } }).includes('sem área'),
      motivo({ alvo: { ...alvoUm, semAlvo: true }, teste }).includes('sem alvo não há quem teste'),
    ]).toEqual([true, true, true])
  })
})
