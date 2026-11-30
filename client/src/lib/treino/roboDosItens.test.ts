// @vitest-environment node
/**
 * B5 DO BALANCEADOR COMPLETO (docs/design/balanceador-completo/PLANO.md §6, B5), a parte do robô: os 3 testes do plano.
 *  (1) a ficha só com a Poção, abaixo de 60% da vida: bebe (opção `consumiveis`, `roboDosItens.ts`);
 *  (2) a técnica "vários (até 3)" contra 3 inimigos: os 3 levam dano (opção `variosAlvos`);
 *  (3) o inimigo mais ferido com "não pode ser alvo": o robô bate no seguinte e não passa a vez (opção `trocarAlvo`).
 * Com as opções desligadas, cada caso volta ao robô de antes (o (1) bate, o (2) acerta 1, o (3) passa a vez).
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { Efeito } from '../batalha/mecanica/modelo'
import { guardarMecanica } from '../batalha/mecanica/modelos'
import { mecanicaDoModeloDeItem, type IdDoModeloDeItem } from '../batalha/mecanica/modelosDeItem'
import { paraJson } from '../nuvem/json'
import { condicaoDaFabrica } from '../condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../condicoes/modelo'
import { comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import type { Personagem } from '../personagem'
import { recursoDeVida, vidaDoPersonagem } from '../vidaDaFicha'
import type { CarriedItem, PecasDoEfeito } from '../../types/map'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento, type PassoDaLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const OPCOES: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false }
const SEMENTE = 7
/** Passos de sobra para achar a 1ª vez de alguém (uma rodada 1×3 fica bem abaixo disto). */
const PASSOS_MAX = 400

/** Atributos de 20 e a vida pedida (máximo `hp`, de agora `agora`), sem Escudo: o dano tirado é o HP que sai. */
function lutador(nome: string, hp: number, agora: number = hp, agilidade = 20): Personagem {
  const base = ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp: 200, escudo: 0 }, {})
  return { ...base, recursos: { ...base.recursos, hp: agora } }
}

function hpDe(luta: LutaEmAndamento, nome: string): number {
  const recurso = recursoDeVida(SISTEMA_DO_LABORATORIO)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vida = recurso === null || copia === undefined ? null : vidaDoPersonagem(copia, recurso)
  if (vida === null) throw new Error(`sem a vida de ${nome}`)
  return vida.atual
}

function tokenDe(luta: LutaEmAndamento, nome: string): string {
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vaga = luta.mesa().vagas().find((uma) => uma.personagemId === copia?.id)
  if (vaga === undefined) throw new Error(`sem a vaga de ${nome}`)
  return vaga.tokenId
}

/** Anda a luta até a 1ª jogada da vez (agir ou passar) de `tokenId` em que `vale()` é verdade; devolve o passo. */
function vezDe(luta: LutaEmAndamento, tokenId: string, vale: () => boolean = () => true): Extract<PassoDaLuta, { tipo: 'agir' | 'passarVez' }> {
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null; passos++) {
    const conta = vale()
    const passo = luta.passo()
    if (conta && passo !== null && (passo.tipo === 'agir' || passo.tipo === 'passarVez') && passo.tokenId === tokenId) return passo
  }
  throw new Error('a vez não chegou')
}

/** Anda até nenhum golpe esperar reação (o dano já tirado). */
function semGolpeEsperando(luta: LutaEmAndamento): void {
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null && (luta.cena().turnos.golpes ?? []).length > 0; passos++) luta.passo()
}

// ─── (1) a Poção ─────────────────────────────────────────────────────────────

/** As peças do modelo de item como o Acervo as guarda na vaga (JSON puro, `PecasDoEfeito`). */
function pecasDoModelo(id: IdDoModeloDeItem): PecasDoEfeito {
  const json = paraJson(guardarMecanica(mecanicaDoModeloDeItem(id, SISTEMA_DO_LABORATORIO)))
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new Error(`o modelo ${id} não virou peças`)
  return json
}

const POCAO: CarriedItem = {
  id: 'vaga_pocao',
  nome: 'Poção Pequena',
  quantidade: 2,
  tipo: 'consumivel',
  efeito: { mecanica: pecasDoModelo('pocaoPequena'), gasta: 'um', onde: 'sempre' },
}

describe('B5: o robô com os itens e os alvos', () => {
  it('(1) a ficha só com a Poção, abaixo de 60% da vida, bebe na 1ª vez; sem os consumíveis, bate', () => {
    const bebedor = { ...lutador('Bebedor', 400, 100), mochila: [POCAO] }
    const luta = (opcoes: OpcoesDoRobo): LutaEmAndamento => comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: bebedor, lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]), semente: SEMENTE, opcoes })
    const comItens = luta(OPCOES)
    const antes = hpDe(comItens, 'Bebedor')
    const vez = vezDe(comItens, tokenDe(comItens, 'Bebedor'))
    expect(vez.tipo === 'agir' ? vez.pedido : vez).toMatchObject({ tipo: 'item', vagaId: 'vaga_pocao' })
    expect(hpDe(comItens, 'Bebedor')).toBeGreaterThan(antes)
    const semItens = luta({ ...OPCOES, consumiveis: false })
    const vezSem = vezDe(semItens, tokenDe(semItens, 'Bebedor'))
    expect(vezSem.tipo === 'agir' ? vezSem.pedido.tipo : vezSem.tipo).toBe('atacar')
  })

  // B5b, sobra (a) da B5a: no caso itens2x1 o Frasco nunca saiu. Sozinho na mochila, o robô o usa: lá ele perde no dano
  // para o golpe do Zé. A Granada de Clarão (área "raio 2 num ponto") segue sem sair nem sozinha: está na B7 (o mapa).
  it.each([['frascoDeAcido', 'Frasco de Ácido']] as const)('(1b) a ficha de vida cheia só com o item %s usa o item na 1ª vez', (modelo, nome) => {
    const vaga: CarriedItem = { id: `vaga_${modelo}`, nome, quantidade: 1, tipo: 'consumivel', efeito: { mecanica: pecasDoModelo(modelo), gasta: 'um', onde: 'sempre' } }
    const dono = { ...lutador('Dono', 400), mochila: [vaga] }
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: lutador('Saco', 2000), lado: 'b' }]), semente: SEMENTE, opcoes: OPCOES })
    const vez = vezDe(luta, tokenDe(luta, 'Dono'))
    expect(vez.tipo === 'agir' ? vez.pedido : vez).toMatchObject({ tipo: 'item', vagaId: vaga.id })
  })

  it('(2) a técnica "vários (até 3)" contra 3 inimigos: os 3 levam dano', () => {
    const atiradorBase = lutador('Atirador', 600, 600, 90)
    const rajada = tecnica('Rajada', atiradorBase, (golpe) => ({ ...golpe, custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'varios', max: 3 } }, teste: { tipo: 'naoErra' }, dano: comDano(golpe, 40) }))
    const atirador = comAs(atiradorBase, [rajada])
    const inimigos = ['Alvo A', 'Alvo B', 'Alvo C'].map((nome) => ({ ficha: lutador(nome, 500), lado: 'b' as const }))
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: atirador, lado: 'a' }, ...inimigos]), semente: SEMENTE, opcoes: OPCOES })
    const vez = vezDe(luta, tokenDe(luta, 'Atirador'))
    semGolpeEsperando(luta)
    expect(vez.tipo === 'agir' ? vez.pedido : vez).toMatchObject({ tipo: 'habilidade', cartaoId: rajada.id })
    expect(vez.tipo === 'agir' && 'alvos' in vez.pedido ? vez.pedido.alvos.length : 0).toBe(3)
    expect(['Alvo A', 'Alvo B', 'Alvo C'].map((nome) => hpDe(luta, nome) < 500)).toEqual([true, true, true])
  })

  it('(3) o mais ferido "não pode ser alvo": o robô bate no seguinte e não passa a vez', () => {
    const invisivel = condicaoDaFabrica('invisivel')
    if (invisivel === null) throw new Error('sem a Invisível de fábrica')
    const nevoa: CondicaoNaHabilidade = { nome: 'Névoa', cor: invisivel.cor, simbolo: invisivel.simbolo, tipo: 'positiva', pecas: [{ tipo: 'bloqueio', itens: { naoAlvo: true } }], prazo: invisivel.prazo, saidas: [] }
    const veu: Efeito = { tipo: 'selo', nome: 'Névoa', duracao: 3, em: 'quemUsa', propria: nevoa }
    const veladoBase = lutador('Velado', 500, 150, 90)
    const velado = comAs(veladoBase, [tecnica('Golpe Velado', veladoBase, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 40), efeitos: [veu] }))])
    const atacanteBase = lutador('Atacante', 800)
    const atacante = comAs(atacanteBase, [tecnica('Golpe Firme', atacanteBase, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(golpe, 30) }))])
    const luta = (opcoes: OpcoesDoRobo): LutaEmAndamento =>
      comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: atacante, lado: 'a' }, { ficha: velado, lado: 'b' }, { ficha: lutador('Inteiro', 500), lado: 'b' }]), semente: SEMENTE, opcoes })
    const naNevoa = (de: LutaEmAndamento) => (): boolean => (de.cena().turnos.selos ?? []).some((selo) => selo.nome === 'Névoa')
    const comTroca = luta(OPCOES)
    const vez = vezDe(comTroca, tokenDe(comTroca, 'Atacante'), naNevoa(comTroca))
    expect(vez.tipo).toBe('agir')
    expect(vez.tipo === 'agir' && 'alvos' in vez.pedido ? vez.pedido.alvos.map((alvo) => alvo.tokenId) : []).toEqual([tokenDe(comTroca, 'Inteiro')])
    // Sem a troca, os golpes no Velado são recusados e a vez vai sem golpe (o Concentrar que sobra, ou passar).
    const semTroca = luta({ ...OPCOES, trocarAlvo: false })
    const vezSem = vezDe(semTroca, tokenDe(semTroca, 'Atacante'), naNevoa(semTroca))
    expect(vezSem.tipo === 'agir' ? vezSem.pedido.tipo : vezSem.tipo).toMatch(/^(concentrar|passarVez)$/)
  })
})
