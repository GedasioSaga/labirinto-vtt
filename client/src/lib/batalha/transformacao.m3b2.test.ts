/**
 * Transformações, etapa M3b-2 (docs/design/transformacoes/PLANO.md, pendência 28, D6): o Despertar ("liga sozinha" pela
 * vida abaixo de N%, 1 vez por batalha) quando quem deixa a vida abaixo de N% é um golpe FORA DA VEZ. A regra L5 ("o golpe
 * fora da vez não gera outro") barrava o "Age fora da vez, só a técnica <forma>" da Passiva por baixo, e a "uma por
 * batalha" já tinha sido gasta: a forma não ligava mais na batalha. Ligar a forma na hora não é agir: ela liga.
 */
import { describe, expect, it } from 'vitest'
import { comOCartaoGravado } from '../../components/habilidades/listaDaFicha'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'
import { formaMontada, mira, presa, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { ABA_DAS_TRANSFORMACOES } from '../livros/catalogo'
import { numeroDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../treino/mesaEmMemoria'
import type { PedidoDeAcao } from './combate'
import { ficha } from './fichasDaFatiaB.testkit'
import type { VezEsperada } from './ponte'
import { combatentesIniciais, type AutorDaAcao } from './turnos'

const CENA = 'cena_do_despertar'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

/** O Kael com o Despertar salvo pelo editor (a Passiva por baixo: vida abaixo de 50%, 1 vez por batalha). */
function kaelComODespertar(): Personagem {
  const base = ficha('Kael', ATRIBUTOS, { hp: 100, sp: 100, escudo: 0 }, {})
  const despertar = formaMontada('Despertar', base, { ligaSozinha: { quando: 'vidaAbaixo', n: 50, vezes: 'umaPorBatalha', pergunta: false } })
  return comOCartaoGravado({ ...base, abas: { ...base.abas, [ABA_DAS_TRANSFORMACOES]: [despertar] } }, { abaId: ABA_DAS_TRANSFORMACOES, paiId: null }, despertar)
}

function batalha(): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: mira.ficha, lado: 'a' }, { ficha: presa.ficha, lado: 'a' }, { ficha: kaelComODespertar(), lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return { loja, mesa }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function token(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function cartaoDe(mesa: MesaEmMemoria, dono: string, nome: string): string {
  const achado = mesa.personagens().find((personagem) => personagem.nome === dono)
  const cartao = achado === undefined ? undefined : Object.values(achado.abas).flat().find((candidato) => candidato.nome === nome)
  if (cartao === undefined) throw new Error(`sem a técnica ${nome} de ${dono}`)
  return cartao.id
}

describe('M3b-2, D6: o Despertar pela vida e o golpe fora da vez', () => {
  it('o golpe fora da vez que deixa a vida abaixo de 50% liga o Despertar (antes: "ninguém age fora da vez" e a vez por batalha gasta)', () => {
    const { loja, mesa } = batalha()
    // A Mira (com 1 Ação Bônus do mestre) dá à Presa o golpe fora da vez; a Presa bate no Kael com ele: 60 de 100 de vida.
    const vezDaMira = naVezDe(loja, 'Mira')
    expect(loja.getState().darAcoesExtras(CENA, vezDaMira.cartaId, { simples: 0, bonus: 1, mov: 0, duracao: 'rodada' })).toBe(true)
    const comando: PedidoDeAcao = { tipo: 'habilidade', cartaoId: cartaoDe(mesa, 'Mira', 'Comando: Ataque!'), armaId: null, alvos: [{ tokenId: token(loja, 'Presa'), dano: null }], surpresa: false, perfurante: false, custo: null, acao: null }
    expect(loja.getState().agir(CENA, MESTRE, vezDaMira, comando)).toBe(true)
    const ganho = cena(loja).turnos.contras?.[0]
    if (ganho === undefined) throw new Error('a Presa não ganhou o golpe fora da vez')
    const golpe: PedidoDeAcao = { tipo: 'atacar', armaId: null, alvos: [{ tokenId: token(loja, 'Kael'), dano: 60 }], surpresa: false, perfurante: false, contraDe: ganho.golpeId }
    expect(loja.getState().agir(CENA, MESTRE, null, golpe)).toBe(true)
    // O Kael não reage (o mestre dispensa): os 60 entram inteiros (100 -> 40, abaixo de 50%).
    const esperando = cena(loja).turnos.golpes?.find((candidato) => candidato.alvos.some((pego) => pego.tokenId === token(loja, 'Kael')))
    if (esperando !== undefined) expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: esperando.id, tokenId: token(loja, 'Kael') })).toBe(true)
    const kael = mesa.personagens().find((personagem) => personagem.nome === 'Kael')
    const linha = cena(loja).registro.map((item) => item.texto).find((texto) => texto.includes('Despertar: liga sozinha'))
    expect([numeroDaFicha(kael?.recursos ?? {}, 'hp') < 50, linha?.includes('liga Despertar'), kael?.cartoesAtivos.length]).toEqual([true, true, 1])
  })
})
