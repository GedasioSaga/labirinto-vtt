/**
 * G1, as sobras da Invocação (docs/design/laboratorio-de-mecanicas/PLANO.md §3, L2): o desvio com o N da ficha do molde,
 * o HP máximo da cópia preso à vida da peça, o "N vezes do dono" que conta a carta extra e o NPC do bestiário como molde
 * na luta de teste do balanceador.
 */
import { describe, expect, it } from 'vitest'
import { MESTRE } from '../../stores/batalha/cena'
import { criarBatalhaStore } from '../../stores/batalhaFabrica'
import type { InvocadoNaBatalha } from '../batalha/combate'
import { ensaiar } from '../batalha/ensaio/ensaio'
import { lerInvocacao } from '../batalha/invocacao'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { modificadorDoTeste } from '../batalha/marca'
import type { PecaInvocacao } from '../batalha/mecanica/pecas'
import { camposComTextoGerado } from '../batalha/mecanica/textoGerado'
import { cartaDaVez, combatentesIniciais } from '../batalha/turnos'
import { comDano, kael, tecnica } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha, MecanicaGuardada, Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import { lutadoresDe, MARINHEIRO, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { comOsMoldesDoBestiario, criarMesaEmMemoria } from './mesaEmMemoria'
import { OPCOES_DO_TREINO } from './opcoesDoRobo'

const CENA = 'cena_das_sobras'
/** O teto de passos da luta de teste (ela para sozinha bem antes). */
const PASSOS_MAX = 3000
const LAMINA: CartaoDaFicha = tecnica('Lâmina do Reflexo', kael.ficha, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 30) }))

/** A técnica de invocação de Kael com a peça dada (versão 8, Ação Simples, sem custo). */
function invocacaoCom(id: string, peca: PecaInvocacao): CartaoDaFicha {
  const mecanica: MecanicaGuardada = { versao: 8, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, pecas: [peca] }
  return { id, nome: peca.nome, campos: camposComTextoGerado({}, mecanica, SISTEMA_DO_TESTE, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

/** Kael com só estas técnicas. */
function kaelCom(...tecnicas: CartaoDaFicha[]): Personagem {
  return { ...kael.ficha, abas: { ...kael.ficha.abas, [ABA_DAS_TECNICAS]: tecnicas } }
}

/** Passa a luta até o primeiro invocado de nome `nome` aparecer (o robô invoca); `null` = não apareceu. */
function primeiroInvocado(luta: LutaEmAndamento, nome: string): InvocadoNaBatalha | null {
  for (let passo = 0; passo < PASSOS_MAX && luta.fim() === null; passo += 1) {
    luta.passo()
    const achado = (luta.cena().turnos.invocados ?? []).find((invocado) => invocado.nome.startsWith(nome))
    if (achado !== undefined) return achado
  }
  return null
}

describe('as sobras da Invocação (G1)', () => {
  it('a cópia de quem invoca desvia com o N da ficha dela (o atributo escolhido) e o HP máximo é a vida da peça, mesmo com o +HP da ficha', () => {
    const vida = recursoDeVida(SISTEMA_DO_TESTE)
    if (vida === null) throw new Error('o sistema do teste sem vida')
    const espelho = invocacaoCom('tec_espelho_que_desvia', {
      tipo: 'invocacao', nome: 'Reflexo', vida: 900, dano: 0, casas: 2, max: 1, concentracao: 0, ultra: false, carga: 3,
      molde: { copia: true }, tecnicas: [LAMINA.id], reage: { mod: 9, atributo: 'agilidade' },
    })
    // O "+300 de HP" da ficha de Kael (o modificador do recurso) não passa para a cópia: ela tem a vida da peça.
    const ficha: Personagem = { ...kaelCom(espelho, LAMINA), atributos: { ...kael.ficha.atributos, agilidade: 60 }, modificadoresDosRecursos: { ...kael.ficha.modificadoresDosRecursos, [vida.id]: 300 } }
    const esperado = modificadorDoTeste(ficha, SISTEMA_DO_TESTE, 'agilidade')
    expect(esperado).not.toBe(9)
    const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha, lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), semente: 7, opcoes: OPCOES_DO_TREINO })
    const invocado = primeiroInvocado(luta, 'Reflexo')
    expect(invocado?.reage).toEqual({ mod: esperado })
    const copia = luta.mesa().personagens().find((personagem) => personagem.id === invocado?.personagemId)
    expect(copia === undefined ? null : vidaDoPersonagem(copia, vida)?.maximo).toBe(900)
  })

  it('"N vezes do dono": a carta extra do dono na mesma rodada também conta (dura 1 vez: sai no começo da extra)', () => {
    const eco = invocacaoCom('tec_eco', { tipo: 'invocacao', nome: 'Eco', vida: 50, dano: 5, casas: 1, max: 1, concentracao: 0, ultra: false, carga: 3, dura: { vezes: 1 } })
    const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: kaelCom(eco), lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), undefined, true)
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const turnos = () => {
      const cena = loja.getState().cenas[CENA]
      if (cena === undefined) throw new Error('sem a cena')
      return cena.turnos
    }
    const copia = mesa.personagens().find((personagem) => personagem.nome === 'Kael')
    const doKael = tokens.find((token) => token.characterId === copia?.id)
    if (copia === undefined || doKael === undefined) throw new Error('sem Kael na mesa')
    for (let passe = 0; passe < 4 && cartaDaVez(turnos())?.tokenId !== doKael.id; passe += 1) loja.getState().passarVez(CENA)
    const opcao = lerInvocacao(eco, { personagem: copia, sistema: SISTEMA_DO_TESTE, carga: 0 })?.opcoes[0]
    if (opcao === undefined) throw new Error('a peça não leu')
    expect(loja.getState().invocar(CENA, MESTRE, { tipo: 'invocar', tokenId: doKael.id, cartaoId: eco.id, opcao: opcao.chave, custo: null, acao: 'simples' })).toBe(true)
    const pendente = turnos().invocacoes?.[0]
    if (pendente === undefined) throw new Error('sem a pendência')
    expect(loja.getState().colocarInvocado(CENA, pendente.id, { x: 25, y: 25 })).not.toBeNull()
    const rodada = turnos().rodada
    const extra = loja.getState().adicionarCartaExtra(CENA, doKael.id, turnos().cartas.length, 'rodada')
    for (let passe = 0; passe < 6 && turnos().vez !== extra; passe += 1) loja.getState().passarVez(CENA)
    expect(turnos().vez).toBe(extra)
    expect(turnos().rodada).toBe(rodada)
    expect(turnos().invocados ?? []).toEqual([])
  })

  it('o NPC do bestiário como molde entra na luta de teste do balanceador: o invocado nasce com a técnica dele', () => {
    const golpeDoGuarda = tecnica('Golpe do Guarda', MARINHEIRO, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 15) }))
    const guarda: Personagem = { ...MARINHEIRO, id: 'npc_guarda_do_bestiario', nome: 'Guarda', abas: { ...MARINHEIRO.abas, [ABA_DAS_TECNICAS]: [golpeDoGuarda] } }
    const chamado = invocacaoCom('tec_chamar_guarda', { tipo: 'invocacao', nome: 'Guarda', vida: 900, dano: 0, casas: 1, max: 1, concentracao: 0, ultra: false, carga: 3, molde: { bestiario: guarda.id } })
    const lutadores = comOsMoldesDoBestiario(lutadoresDe([{ ficha: kaelCom(chamado), lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), [guarda, LAMINA_SEM_DONO])
    // Só o NPC citado por uma peça entra, e sem vaga: ninguém luta com ele.
    expect(lutadores.personagens.filter((personagem) => personagem.id === guarda.id)).toHaveLength(1)
    expect(lutadores.vagas.some((vaga) => vaga.personagemId === guarda.id)).toBe(false)
    const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: 7, opcoes: OPCOES_DO_TREINO })
    const invocado = primeiroInvocado(luta, 'Guarda')
    const ficha = luta.mesa().personagens().find((personagem) => personagem.id === invocado?.personagemId)
    expect(ficha?.abas[ABA_DAS_TECNICAS]?.map((cartao) => cartao.nome)).toEqual(['Golpe do Guarda'])
  })

  it('o Colocar sem a foto resolvida (o "nasce colado") pede à mesa a foto midia: do cartão para o token novo', () => {
    const eco: CartaoDaFicha = { ...invocacaoCom('tec_eco_com_foto', { tipo: 'invocacao', nome: 'Eco', vida: 50, dano: 5, casas: 1, max: 1, concentracao: 0, ultra: false, carga: 3 }), imagem: 'midia:eco.png' }
    const naMemoria = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: kaelCom(eco), lado: 'a' }, { ficha: MARINHEIRO, lado: 'b' }]), undefined, true)
    const pedidas: string[] = []
    const mesa = { ...naMemoria, fotoDoInvocado: (_cena: string, tokenId: string, imagem: string) => void pedidas.push(`${tokenId} ${imagem}`) }
    const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
    const tokens = mesa.tokens()
    loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
    const turnos = () => {
      const cena = loja.getState().cenas[CENA]
      if (cena === undefined) throw new Error('sem a cena')
      return cena.turnos
    }
    const copia = mesa.personagens().find((personagem) => personagem.nome === 'Kael')
    const doKael = tokens.find((token) => token.characterId === copia?.id)
    if (copia === undefined || doKael === undefined) throw new Error('sem Kael na mesa')
    for (let passe = 0; passe < 4 && cartaDaVez(turnos())?.tokenId !== doKael.id; passe += 1) loja.getState().passarVez(CENA)
    const opcao = lerInvocacao(eco, { personagem: copia, sistema: SISTEMA_DO_TESTE, carga: 0 })?.opcoes[0]
    if (opcao === undefined) throw new Error('a peça não leu')
    expect(loja.getState().invocar(CENA, MESTRE, { tipo: 'invocar', tokenId: doKael.id, cartaoId: eco.id, opcao: opcao.chave, custo: null, acao: 'simples' })).toBe(true)
    const pendente = turnos().invocacoes?.[0]
    if (pendente === undefined) throw new Error('sem a pendência')
    // Sem `ajuste.imageData` (ninguém leu o arquivo antes): o token nasce sem foto e a mesa a põe depois.
    expect(loja.getState().colocarInvocado(CENA, pendente.id, { x: 25, y: 25 })).not.toBeNull()
    const tokenId = turnos().invocados?.[0]?.tokenId
    expect(pedidas).toEqual([`${tokenId} midia:eco.png`])
  })

  it('o Testar da técnica de invocação dá a nota neutra que diz onde ver o invocado, não a recusa vermelha', () => {
    const eco = invocacaoCom('tec_eco_no_testar', { tipo: 'invocacao', nome: 'Eco', vida: 50, dano: 5, casas: 1, max: 1, concentracao: 0, ultra: false, carga: 3 })
    const resultado = ensaiar({ cartao: eco, quemUsa: kaelCom(eco), sistema: SISTEMA_DO_TESTE, semente: 7 })
    expect(resultado.passos.map((passo) => passo.tipo)).toEqual(['arrumou', 'nota'])
    expect(resultado.passos[1]?.texto).toContain('Arena de testes')
  })
})

/** Um NPC do bestiário que nenhuma peça cita (não entra na luta). */
const LAMINA_SEM_DONO: Personagem = { ...MARINHEIRO, id: 'npc_que_ninguem_chama', nome: 'Ninguém' }
