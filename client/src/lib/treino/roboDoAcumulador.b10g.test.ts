// @vitest-environment node
/**
 * B10g-2 do balanceador (docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (c) = B9b (f)): o acumulador gasto "na
 * hora" no abate. A Descarga do Kael pede a Carga (A4 com "gasta", de 0 até 5: quem usa escolhe quanto gasta; sem resposta,
 * o host gasta o teto), e a Carga dá 60 de dano por nível gasto ("pelo que gastou").
 *
 * (f1) O Alvo de 1000 não cai com a Descarga cheia (10 + 300): a Esperta gasta o mínimo e guarda a Carga; a Simples gasta
 *      tudo (a resposta de partida), como antes.
 * (f2) O Alvo de 100 cai com a Descarga cheia: a Esperta gasta a Carga inteira e o derruba no 1º golpe.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { VERSAO_DO_ACUMULADOR, type AcumuladorDaFicha } from '../batalha/requisitos/modelo'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import { novoCartao, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS_MAX = 200

const golpeDe = (nome: string, dano: number) => (dono: Personagem): CartaoDaFicha => tecnica(nome, dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: comDano(golpe, dano) }))

function kael(): Personagem {
  const carga: AcumuladorDaFicha = { v: VERSAO_DO_ACUMULADOR, id: 'acu_carga', nome: 'Carga', maximo: 5, inicial: 5, sobe: [], desce: [{ quando: 'fimDaBatalha' }], ganho: { ganho: 'dano', cada: 60 }, bonusPor: 'gasto' }
  const base = ficha('Kael', { forca: 1, agilidade: 90 }, { hp: 900, sp: 300, escudo: 0 }, {})
  const descarga = { ...golpeDe('Descarga', 10)(base), requisitos: { v: 1, usar: { todos: [{ id: 'req_carga', tipo: 'contador', acumulador: { id: 'acu_carga', nome: 'Carga' }, nivel: 0, gasta: true, ate: 5 }] } } }
  return { ...base, abas: { ...base.abas, habilidades: [descarga, { ...novoCartao('Carga'), acumulador: { ...carga } }] } }
}

function alvo(hp: number): Personagem {
  const base = ficha('Alvo', { forca: 1, agilidade: 1 }, { hp, sp: 0, escudo: 0 }, {})
  return { ...base, abas: { ...base.abas, habilidades: [golpeDe('Cutucada', 1)(base)] } }
}

/** A luta até a 1ª Descarga do Kael fechar: a Carga dele e a vida do Alvo logo depois. */
function depoisDaDescarga(hp: number, estrategia: EstrategiaDoRobo): [number, number] {
  const luta: LutaEmAndamento = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: kael(), lado: 'a' }, { ficha: alvo(hp), lado: 'b' }]), semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia } })
  const descarregou = (): boolean => luta.cena().registro.some((linha) => linha.texto.includes('Descarga'))
  for (let passo = 0; passo < PASSOS_MAX && !descarregou() && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  // O dano chega depois da reação do Alvo: anda até o golpe da Descarga fechar.
  const esperando = (): boolean => (luta.cena().turnos.golpes ?? []).some((golpe) => golpe.alvos.some((alvoDoGolpe) => alvoDoGolpe.danoFinal === undefined))
  for (let passo = 0; passo < PASSOS_MAX && esperando() && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  const personagens = luta.mesa().personagens()
  const doKael = personagens.find((personagem) => personagem.nome === 'Kael')
  const doAlvo = personagens.find((personagem) => personagem.nome === 'Alvo')
  return [luta.cena().turnos.combate?.[doKael?.id ?? '']?.acumuladores?.acu_carga ?? 0, numeroDaFicha(doAlvo?.recursos ?? {}, 'hp')]
}

describe('B10g-2 (c) = B9b (f): o acumulador gasto na hora no abate', () => {
  it('(f1) sem abate, a Esperta guarda a Carga (gasta o mínimo); a Simples gasta tudo', () => {
    expect([depoisDaDescarga(1000, 'esperta')[0], depoisDaDescarga(1000, 'simples')[0]]).toEqual([5, 0])
  })

  it('(f2) com abate, a Esperta gasta a Carga inteira e o Alvo cai na 1ª Descarga', () => {
    const [carga, vida] = depoisDaDescarga(100, 'esperta')
    expect([carga, vida <= 0]).toEqual([0, true])
  })
})
