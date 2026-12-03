// @vitest-environment node
/**
 * B6 do balanceador completo (docs/design/balanceador-completo/PLANO.md, B6): o robô do treino DEFENDE COM A TÉCNICA DE
 * REAÇÃO e CONTRA-ATACA. (1) O golpe de Overload contra quem tem a reação que vale contra Overload: ele usa. (2) O golpe
 * forte (36% da vida de agora) contra quem tem a reação que anula: ele usa e paga o SP. (3) A mesma semente com as duas
 * opções desligadas dá o registro de antes da B6, letra por letra (gravado em 30/11/2026 com o robô da main em 95b3a6fc,
 * antes de a B6 mexer nele); ligadas, a técnica e o contra-ataque aparecem nos usos. Fichas inventadas; 3 testes.
 */
import { describe, expect, it } from 'vitest'
import { hashEstavel } from '../itens/conversao/comum'
import { numeroDaFicha, personagemDoArquivo, type Personagem } from '../personagem'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE, ze } from './fichasDeTreino.testkit'
import { comecarLuta, lutaAutomatica, lutaContada, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, OPCOES_DO_TREINO, type OpcoesDoRobo } from './opcoesDoRobo'
import { escolhasDoRobo, saidaDoRobo, type QuemReage } from './roboDaReacao'
import type { AlvoDoGolpe, GolpeDaBatalha } from '../batalha/combate'
import { APLAUSO, ficha as fichaDaFatiaB, may, sistema as SISTEMA_DA_MAY } from '../batalha/fichasDaFatiaB.testkit'
import { saidasDaTecnica } from '../batalha/reacaoComTecnica'
import { modoDaReacao } from '../batalha/tiposDaHabilidade'
import { bastiao, brakka, comAs, reacaoQueDevolve, revide, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { rodarBalanco } from './balanceador'
import { TEXTO_DA_VOLTA_COM_REACAO } from '../../stores/batalha/golpe'

/** O teste (3) da L3 no balanceador: a semente e as lutas do caso da Guarda (`roboDaGuarda.test.ts`). */
const SEMENTE_DO_REVIDE = 3012
const LUTAS_DO_REVIDE = 20

/** Teto de passos dos testes passo a passo: a luta acaba bem antes. */
const PASSOS_MAX = 800
/** 10 lutas contadas e 2 automáticas: acima dos 5 s de sempre do vitest numa máquina carregada. */
const TEMPO_DAS_LUTAS_MS = 60_000

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

/** O Zé (Força 60, 300 HP, 100 SP) com o Corte Duplo e as reações pedidas. */
function zeCom(reacoes: readonly Record<string, unknown>[]): Personagem {
  const base = ze(60)
  return ficha({
    id: base.id,
    tipo: 'jogador',
    nome: 'Zé',
    recursos: { hp: 300, sp: 100 },
    maximos: { hp: 300, sp: 100 },
    atributos: { forca: 60, agilidade: 40 },
    abas: {
      armas: [{ id: 'arma_espada', nome: 'Espada', campos: { dano: '20' } }],
      habilidades: [{ id: 'tec_corte', nome: 'Corte Duplo', campos: { acao: 'Simples', custo: '30 SP', tempo: '2', dano: 'Força + 60' } }, ...reacoes],
    },
    mochila: base.mochila,
  })
}

/** Reação comum que anula ("esquiva do golpe"), 20 SP. */
const PASSO_RAPIDO = { id: 'tec_passo', nome: 'Passo Rápido', campos: { acao: 'Reação', tipo: 'Reação', custo: '20 SP', efeito: 'Esquiva do golpe' } }
/** Reação Overload que anula: a única que defende o golpe de Overload. */
const MURALHA = { id: 'tec_muralha', nome: 'Muralha', campos: { acao: 'Reação | OVERLOAD', tipo: 'Reação', custo: '10 SP', efeito: 'Anula o golpe' } }

/** O Marinheiro com o Canhão de Overload (Força 80 + 100 = 180: o golpe mais forte dele, uma vez por batalha). */
const MARINHEIRO_DO_CANHAO = ficha({
  id: 'pers_marinheiro',
  tipo: 'npc',
  nome: 'Marinheiro',
  recursos: { hp: 600, sp: 0 },
  maximos: { hp: 600, sp: 0 },
  atributos: { forca: 80, agilidade: 30 },
  abas: {
    armas: [{ id: 'arma_sabre', nome: 'Sabre', campos: { dano: '30' } }],
    habilidades: [{ id: 'tec_canhao', nome: 'Canhão', campos: { acao: 'Simples | OVERLOAD', dano: 'Força + 100' } }],
  },
  mochila: MARINHEIRO.mochila,
})

function pedido(a: Personagem, b: Personagem, semente: number, opcoes: OpcoesDoRobo): PedidoDeLuta {
  return { sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: a, lado: 'a' }, { ficha: b, lado: 'b' }]), semente, opcoes }
}

/** O SP de agora da cópia do Zé na mesa da luta. */
function spDoZe(personagens: readonly Personagem[]): number {
  const copia = personagens.find((personagem) => personagem.nome === 'Zé')
  return copia === undefined ? Number.NaN : numeroDaFicha(copia.recursos, 'sp')
}

describe('a reação com técnica e o contra-ataque do robô (B6)', () => {
  it('(1) golpe de Overload contra quem tem a reação que vale contra Overload: usa a técnica', () => {
    const luta = comecarLuta(pedido(zeCom([PASSO_RAPIDO, MURALHA]), MARINHEIRO_DO_CANHAO, 7, OPCOES_DO_BALANCEADOR))
    let defendeuOOverload = false
    for (let passo = 0; passo < PASSOS_MAX && luta.fim() === null && !defendeuOOverload; passo += 1) {
      const golpes = luta.cena().turnos.golpes ?? []
      const feito = luta.passo()
      if (feito?.tipo !== 'reagir' || feito.pedido.tipo !== 'tecnica') continue
      const { golpeId, cartaoId } = feito.pedido
      const golpe = golpes.find((candidato) => candidato.id === golpeId)
      if (golpe?.overload !== true) continue
      expect({ cartaoId, aceito: feito.aceito }).toEqual({ cartaoId: 'tec_muralha', aceito: true })
      defendeuOOverload = true
    }
    expect(defendeuOOverload).toBe(true)
  })

  it('(2) golpe forte contra quem tem a reação que anula: usa e paga o SP', () => {
    const luta = comecarLuta(pedido(zeCom([PASSO_RAPIDO]), MARINHEIRO, 7, OPCOES_DO_BALANCEADOR))
    let pagou: { antes: number; depois: number } | null = null
    for (let passo = 0; passo < PASSOS_MAX && luta.fim() === null && pagou === null; passo += 1) {
      const antes = spDoZe(luta.mesa().personagens())
      const feito = luta.passo()
      if (feito?.tipo !== 'reagir' || feito.pedido.tipo !== 'tecnica') continue
      expect({ cartaoId: feito.pedido.cartaoId, saida: feito.pedido.saida, aceito: feito.aceito }).toEqual({ cartaoId: 'tec_passo', saida: 'esquiva', aceito: true })
      pagou = { antes, depois: spDoZe(luta.mesa().personagens()) }
    }
    expect(pagou).not.toBeNull()
    expect((pagou?.antes ?? 0) - (pagou?.depois ?? 0)).toBe(20)
  })

  it(
    '(3) mesma semente com as opções desligadas = o registro de antes; ligadas, a técnica e o contra-ataque nos usos',
    () => {
      const desligadas: OpcoesDoRobo = { ...OPCOES_DO_TREINO, reacoes: false, contraAtaque: false }
      const resumo = lutaAutomatica(pedido(zeCom([PASSO_RAPIDO]), MARINHEIRO, 7, desligadas))
      expect({ linhas: resumo.registro.length, hash: hashEstavel(JSON.stringify(resumo.registro)) }).toEqual({ linhas: 15, hash: '5e03380a3bdc9f02' })
      const usos = new Map<string, number>()
      for (let semente = 1; semente <= 10; semente += 1) {
        for (const contador of lutaContada(pedido(zeCom([PASSO_RAPIDO]), MARINHEIRO, semente, OPCOES_DO_BALANCEADOR)).contadores) {
          for (const [uso, vezes] of Object.entries(contador.usos)) usos.set(uso, (usos.get(uso) ?? 0) + vezes)
        }
      }
      expect({ tecnica: (usos.get('tec_passo') ?? 0) > 0, contra: (usos.get('contra') ?? 0) > 0 }).toEqual({ tecnica: true, contra: true })
    },
    TEMPO_DAS_LUTAS_MS,
  )
})

describe('L3 do laboratório: o robô e a defesa combinada (o Devolve o golpe combinável)', () => {
  it('usa o d20 que devolve no golpe forte, escolhe "defender e devolver" no lugar de "só defender", e a peça de antes segue de fora', () => {
    const dono = brakka.ficha
    expect(saidaDoRobo(revide(dono), false)).toBe('rolar')
    const comEscolha = reacaoQueDevolve('Escudo Espelho', dono, { tipo: 'fica', porcento: 50 }, { escolha: true, divide: 7, soma: '', porcento: 100, de: 'golpe' })
    expect(saidasDaTecnica(comEscolha, modoDaReacao(comEscolha)).saidas).toEqual(['metade', 'contra'])
    expect(saidaDoRobo(comEscolha, false)).toBe('contra')
    const deAntes = reacaoQueDevolve('Contra-golpe velho', dono, { tipo: 'fica', porcento: 10 }, { escolha: true, divide: 2, soma: '' })
    expect(saidaDoRobo(deAntes, false)).toBeNull()
  })

  it('(3) da L3: em 20 lutas do balanceador (reação ligada), o Brakka usa o Revide contra o Bastião e ele aparece nas mais usadas', () => {
    const lutadores = lutadoresDe([
      { ficha: brakka.ficha, lado: 'a' },
      { ficha: bastiao.ficha, lado: 'b' },
    ])
    const balanco = rodarBalanco({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE_DO_REVIDE, n: LUTAS_DO_REVIDE, opcoes: OPCOES_DO_BALANCEADOR })
    expect(balanco.tecnicas.map((tecnica) => `${tecnica.quem}: ${tecnica.nome}`)).toContain('Brakka: Revide')
  })

  it('L5f DEV (a): o Troco Lento do Brakka (fica com 50% e devolve 100% com a reação de quem atacou) volta como golpe, o robô do Bastião reage a ele, e a luta acaba', () => {
    const semRevide = { ...brakka.ficha, abas: Object.fromEntries(Object.entries(brakka.ficha.abas).map(([aba, cartoes]) => [aba, cartoes.filter((cartao) => cartao.nome !== 'Revide')])) }
    const doBrakka = comAs(semRevide, [reacaoQueDevolve('Troco Lento', semRevide, { tipo: 'fica', porcento: 50 }, { escolha: false, divide: 7, soma: '', porcento: 100, de: 'golpe', comReacao: true })])
    // O robô só usa a técnica de reação no golpe forte: 20 lutas (sementes seguidas), como o caso (3).
    let voltas = 0
    for (let i = 0; i < LUTAS_DO_REVIDE; i += 1) {
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: bastiao.ficha, lado: 'a' }, { ficha: doBrakka, lado: 'b' }]), semente: SEMENTE_DO_REVIDE + i, opcoes: OPCOES_DO_BALANCEADOR })
      for (let passo = 0; passo < PASSOS_MAX && luta.fim() === null; passo += 1) luta.passo()
      expect(luta.fim()).not.toBeNull()
      voltas += luta.cena().registro.filter((linha) => linha.texto.includes(TEXTO_DA_VOLTA_COM_REACAO)).length
      expect((luta.cena().turnos.golpes ?? []).filter((golpe) => golpe.contraDe !== undefined && golpe.alvos.some((alvo) => alvo.danoFinal === undefined))).toEqual([])
    }
    expect(voltas).toBeGreaterThan(0)
  })

  it('(4) B7b: o Overload no colega que não se defende sai pelo Aplauso da May, por perto, só com o mapa ligado', () => {
    const golpe: GolpeDaBatalha = { id: 'g1', linhaId: 'l1', cartaId: 'c1', rodada: 1, atacanteTokenId: 'tok_bruto', atacantePersonagemId: null, autor: { tipo: 'mestre' }, nome: 'Overload', surpresa: false, overload: true, perfurante: false, alvos: [] }
    // O host monta `porPerto` pelo mapa (`quemRebatePor`): a May está perto e o Aplauso rebate no 6×6 à frente dela.
    const alvo: AlvoDoGolpe = { tokenId: 'tok_colega', personagemId: 'colega', dano: 300, podeReagir: true, porPerto: ['tok_may'] }
    const lido = (personagem: Personagem): QuemReage => ({ personagem, sistema: SISTEMA_DA_MAY, combate: undefined, vida: null })
    const colega = fichaDaFatiaB('Colega', { forca: 20, agilidade: 20 }, { hp: 600, sp: 100, escudo: 0 }, {})
    const escolhas = (mapa: boolean) => escolhasDoRobo({ reacoes: true, contraAtaque: false, mapa }, () => lido(colega), () => 0, (tokenId) => (tokenId === 'tok_may' ? lido(may) : null))
    expect(escolhas(true)?.tecnica(golpe, alvo)).toMatchObject({ tipo: 'tecnica', tokenId: 'tok_colega', cartaoId: APLAUSO.id, saida: 'contra', por: 'tok_may' })
    expect(escolhas(false)?.tecnica(golpe, alvo)).toBeNull()
  })
})
