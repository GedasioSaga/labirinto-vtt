// @vitest-environment node
/**
 * Transformações, etapa M3 (docs/design/transformacoes/PLANO.md): o Escudo da forma pelo atributo (D3), a invocação presa à
 * forma (D4) e a forma que liga sozinha com a Passiva por baixo (D6). Os casos do robô moram em
 * lib/treino/roboDasTransformacoes.test.ts ((e) e (f)).
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { comCartoesNovos, comOCartaoGravado, semOCartao } from '../../components/habilidades/listaDaFicha'
import { formaMontada, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { ABA_DAS_TRANSFORMACOES } from '../livros/catalogo'
import { cartoesDaAba, novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { copiaDoCartao } from '../trazerDeOutraFicha'
import { ABA_DAS_TECNICAS } from './leituraDaFicha'
import { pecasDoCartao } from './mecanica/leitura'
import { ficha } from './fichasDaFatiaB.testkit'
import { pedirInvocadoDoAtaque, tempoDoInvocadoAcabou } from './invocacao'
import { precisaDaVersao15 } from './mecanica/modelo'
import { mecanicaDoModeloNovo } from './mecanica/modelos'
import { lerPecas, pecasParaGuardar, PECA_DE_PARTIDA, type PecaInvocacao } from './mecanica/pecas'
import { escudoDaFormaAoLigar } from './transformacao'
import { turnosVazios, type TurnosDaCena } from './turnos'

const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 40, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

describe('M3, D3: o Escudo da forma pela Resistência da ficha', () => {
  it('a peça com escudoDe lê, regrava igual, pede a 15 e, ao ligar, o Escudo vale a Resistência (40)', () => {
    const crua = { ...PECA_DE_PARTIDA.transformacao, escudoDe: 'resistencia', acabaQuando: { escudoZerou: true } }
    const lidas = lerPecas([crua])
    if (!lidas.ok) throw new Error(lidas.motivo)
    const [peca] = lidas.pecas
    const dono = ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})
    const guardada = JSON.stringify(pecasParaGuardar(lidas.pecas))
    const outraVez = lerPecas(JSON.parse(guardada))
    if (!outraVez.ok) throw new Error(outraVez.motivo)
    expect([guardada.includes('"escudoDe":"resistencia"'), JSON.stringify(pecasParaGuardar(outraVez.pecas)) === guardada, precisaDaVersao15({ pecas: lidas.pecas }), peca?.tipo === 'transformacao' ? escudoDaFormaAoLigar(peca, dono) : null]).toEqual([true, true, true, 40])
  })

  it('o Escudo fixo e o escudoDe juntos a leitura recusa; a forma de antes (sem os dois) segue sem Escudo', () => {
    const juntos = lerPecas([{ ...PECA_DE_PARTIDA.transformacao, escudo: 10, escudoDe: 'resistencia' }])
    const dono = ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})
    expect([juntos.ok, escudoDaFormaAoLigar(PECA_DE_PARTIDA.transformacao, dono)]).toEqual([false, undefined])
  })
})

/** A Caçada do Alexei montada pelo Salvar: a forma e o Lobo "enquanto a forma", um a cada ataque, no máximo 3. */
function aCacada(dono: Personagem, lobo: Partial<PecaInvocacao> = {}): CartaoDaFicha {
  const base = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
  const forma = { ...PECA_DE_PARTIDA.transformacao, dura: 2, acoes: 1, mods: [], naoErra: false, fadiga: false }
  const invocacao: PecaInvocacao = { ...PECA_DE_PARTIDA.invocacao, nome: 'Lobo', vida: 40, dano: 20, casas: 3, max: 3, dura: 'forma', porAtaque: true, ...lobo }
  const montado = cartaoComAMecanica(novoCartao('A Caçada'), { ...base, uso: 'manter', acao: 'livre', custos: [], limite: {}, pecas: [forma, invocacao] }, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error('o editor recusou A Caçada')
  return montado
}

describe('M3, D4: a invocação presa à forma', () => {
  it('cada ataque chama 1 Lobo até o máximo (3): o 4º ataque não chama; sem o "a cada ataque", nenhum', () => {
    const dono = ficha('Alexei', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})
    const chamar = (forma: CartaoDaFicha): number => {
      let turnos: TurnosDaCena = turnosVazios()
      let chamados = 0
      for (let ataque = 1; ataque <= 4; ataque++) {
        const pendente = pedirInvocadoDoAtaque({ personagem: dono, sistema: SISTEMA_DO_LABORATORIO, turnos, autor: { tipo: 'mestre' }, donoTokenId: 'tok_alexei' }, forma, { pendente: () => `p${ataque}`, linha: `l${ataque}` })
        if (pendente === null) continue
        chamados++
        turnos = { ...turnos, invocacoes: [...(turnos.invocacoes ?? []), pendente] }
      }
      return chamados
    }
    expect([chamar(aCacada(dono)), chamar(aCacada(dono, { porAtaque: undefined }))]).toEqual([3, 0])
  })

  it('o Lobo "enquanto a forma" acaba quando a forma dele não está mais ligada no dono', () => {
    const lobo = { dura: 'forma' as const, cartaoId: 'cartao_cacada', donoPersonagemId: 'alexei' } // as const: fixa o literal da duração
    // Rodada 2 (motor-3): ligada = na ficha do dono (os cartões ligados dele), não a última forma da carta.
    expect([tempoDoInvocadoAcabou(lobo, turnosVazios(), false, ['cartao_cacada']), tempoDoInvocadoAcabou(lobo, turnosVazios(), false, [])]).toEqual([false, true])
  })
})

/** As Passivas da ficha que a forma `formaId` mantém por baixo (D6), com o gatilho delas. */
function passivasDaForma(personagem: Personagem, formaId: string): { quando: string; efeito: unknown }[] {
  return cartoesDaAba(personagem, ABA_DAS_TECNICAS).flatMap((cartao) => {
    const gatilho = pecasDoCartao(cartao)?.pecas?.find((peca) => peca.tipo === 'gatilho')
    return gatilho?.tipo === 'gatilho' && gatilho.daForma?.id === formaId ? [{ quando: gatilho.quando, efeito: gatilho.efeitos[0] }] : []
  })
}

describe('M3, D6: a forma que liga sozinha mantém a Passiva por baixo', () => {
  const dono = ficha('Ryoko', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})
  const lugar = { abaId: ABA_DAS_TRANSFORMACOES, paiId: null }
  const comAForma = (forma: CartaoDaFicha): Personagem => ({ ...dono, abas: { ...dono.abas, [ABA_DAS_TRANSFORMACOES]: [forma] } })

  it('o Salvar da forma com "liga sozinha" cria 1 Passiva (vida abaixo de 30%, liga a forma); salvar de novo não duplica', () => {
    const despertar = formaMontada('Despertar', dono, { ligaSozinha: { quando: 'vidaAbaixo', n: 30, vezes: 'umaPorBatalha', pergunta: false } })
    const uma = comOCartaoGravado(comAForma(despertar), lugar, despertar)
    const duas = comOCartaoGravado(uma, lugar, despertar)
    expect([passivasDaForma(uma, despertar.id), passivasDaForma(duas, despertar.id).length]).toEqual([[{ quando: 'vidaAbaixo', efeito: { tipo: 'foraDaVez', acao: { tecnica: 'Despertar' }, deGraca: true } }], 1])
  })

  it('tirar o "liga sozinha" no Salvar, ou remover a forma, apaga a Passiva dela', () => {
    const despertar = formaMontada('Despertar', dono, { ligaSozinha: { quando: 'vidaAbaixo', n: 30, vezes: 'umaPorBatalha', pergunta: false } })
    const comPassiva = comOCartaoGravado(comAForma(despertar), lugar, despertar)
    const semGatilho = comOCartaoGravado(comPassiva, lugar, { ...formaMontada('Despertar', dono, {}), id: despertar.id })
    const removida = semOCartao(comPassiva, lugar, despertar.id)?.personagem ?? comPassiva
    expect([passivasDaForma(comPassiva, despertar.id).length, passivasDaForma(semGatilho, despertar.id).length, passivasDaForma(removida, despertar.id).length]).toEqual([1, 0, 0])
  })

  it('M3b-2 (pendência 11): a Passiva trazida de outra ficha sem a forma do mesmo id perde o vínculo ao entrar; com a forma, fica', () => {
    const despertar = formaMontada('Despertar', dono, { ligaSozinha: { quando: 'vidaAbaixo', n: 30, vezes: 'umaPorBatalha', pergunta: false } })
    const daRyoko = comOCartaoGravado(comAForma(despertar), lugar, despertar)
    const passiva = cartoesDaAba(daRyoko, ABA_DAS_TECNICAS)[0]
    if (passiva === undefined) throw new Error('o Salvar não criou a Passiva')
    const outra = ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {})
    const naOutra = comCartoesNovos(outra, ABA_DAS_TECNICAS, [copiaDoCartao(passiva)])
    const naMesma = comCartoesNovos(comAForma(despertar), ABA_DAS_TECNICAS, [passiva])
    const gatilhoDe = (personagem: Personagem) => pecasDoCartao(cartoesDaAba(personagem, ABA_DAS_TECNICAS)[0] ?? novoCartao(''))?.pecas?.find((peca) => peca.tipo === 'gatilho')
    const daOutra = gatilhoDe(naOutra)
    const daMesma = gatilhoDe(naMesma)
    expect([daOutra?.tipo === 'gatilho' && daOutra.daForma === undefined, daOutra?.tipo === 'gatilho' && daOutra.quando, daMesma?.tipo === 'gatilho' && daMesma.daForma?.id === despertar.id]).toEqual([true, 'vidaAbaixo', true])
  })

  it('Rodada 2, dados-1: a forma de nome com mais de 24 letras grava uma Passiva que se lê; salvar de novo não duplica; remover a tira', () => {
    const longa = formaMontada('Despertar do Dragão Negro', dono, { ligaSozinha: { quando: 'vidaAbaixo', n: 30, vezes: 'umaPorBatalha', pergunta: false } })
    const uma = comOCartaoGravado(comAForma(longa), lugar, longa)
    const duas = comOCartaoGravado(uma, lugar, longa)
    const removida = semOCartao(duas, lugar, longa.id)?.personagem ?? duas
    expect([passivasDaForma(duas, longa.id), cartoesDaAba(duas, ABA_DAS_TECNICAS).length, cartoesDaAba(removida, ABA_DAS_TECNICAS).length]).toEqual([[{ quando: 'vidaAbaixo', efeito: { tipo: 'foraDaVez', acao: { tecnica: 'Despertar do Dragão Negro' }, deGraca: true } }], 1, 0])
  })
})

