// @vitest-environment node
/**
 * B10g-2 do balanceador (docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (c) = B9b (e)): as formas completas na
 * luta de teste.
 *
 * (e1) A troca no grupo: com a Fera Fraca ligada, a Esperta troca pela Fera Forte do mesmo grupo (a prévia dá mais); a
 *      Simples fica na que está (como antes).
 * (e2) A forma do mestre ("o mestre decide os números"): com os números de partida no cartão, o robô a pede e a luta sem
 *      mestre a liga com eles; sem os números, o robô não a pede (decisão 9).
 * (e3) O custo por turno: a Fera Cara custa 30 SP por vez e o Soco Caro 40; com 50 de SP, pagar deixaria 20. A Esperta não
 *      paga o lembrete e desfaz a forma (ação livre) para o Soco sair; a Simples paga e fica sem o Soco.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { PECA_DO_MESTRE_NA_FORMA } from '../batalha/mecanica/formaDoMestre'
import { SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Modificador, type Personagem } from '../personagem'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const ESPERTA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: false, formas: true }
const SIMPLES: OpcoesDoRobo = { ...ESPERTA, estrategia: 'simples' }
const SEMENTE = 7
const PASSOS = 40

function lutador(nome: string, hp: number, abas: Record<string, CartaoDaFicha[]> = {}, ativos: string[] = [], sp = 200): Personagem {
  return ficha(nome, { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp, escudo: 0 }, abas, ativos)
}

/** A forma escrita à mão (aba Transformações), de Ação Livre, com o grupo e os modificadores. */
function forma(nome: string, grupo: string, modificadores: Modificador[]): CartaoDaFicha {
  return { ...novoCartao(nome), campos: { acao: 'Livre', grupo }, modificadores }
}

function lutaDaFeraCara(opcoes: OpcoesDoRobo): LutaEmAndamento {
  const cara = { ...novoCartao('Fera Cara'), campos: { acao: 'Livre', requisito: 'Gasta 30 SP por turno' } }
  const soco = { ...novoCartao('Soco Caro'), campos: { acao: 'Ação Simples', custo: '40 SP', dano: 'Força + 40' } }
  const kael = lutador('Kael', 900, { habilidades: [soco], transformacoes: [cara] }, [cara.id], 50)
  return comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: kael, lado: 'a' }, { ficha: lutador('Alvo', 5000), lado: 'b' }]), semente: SEMENTE, opcoes })
}

function andar(luta: LutaEmAndamento, passos: number): void {
  for (let passo = 0; passo < passos && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
}

const ligadasDe = (luta: LutaEmAndamento, nome: string): string[] => {
  const personagem = luta.mesa().personagens().find((candidato) => candidato.nome === nome)
  const cartoes = personagem?.abas.transformacoes ?? []
  return cartoes.filter((cartao) => personagem?.cartoesAtivos.includes(cartao.id) === true).map((cartao) => cartao.nome)
}

function lutaDaFera(opcoes: OpcoesDoRobo): LutaEmAndamento {
  const fraca = forma('Fera Fraca', 'Fera', [{ atributo: 'forca', delta: 10 }])
  const forte = forma('Fera Forte', 'Fera', [{ atributo: 'forca', delta: 40 }, { atributo: 'agilidade', delta: 20 }])
  const kael = lutador('Kael', 900, { transformacoes: [fraca, forte] }, [fraca.id])
  return comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: kael, lado: 'a' }, { ficha: lutador('Alvo', 5000), lado: 'b' }]), semente: SEMENTE, opcoes })
}

function lutaDoMestre(modificadores: Modificador[]): LutaEmAndamento {
  const sulong = { ...forma('Sulong', '', modificadores), mecanica: { ...PECA_DO_MESTRE_NA_FORMA } }
  const may = lutador('May', 900, { transformacoes: [sulong] })
  return comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: may, lado: 'a' }, { ficha: lutador('Alvo', 5000), lado: 'b' }]), semente: SEMENTE, opcoes: SIMPLES })
}

describe('B10g-2 (c) = B9b (e): as formas completas', () => {
  it('(e1) a Esperta troca a Fera Fraca pela Forte do mesmo grupo; a Simples fica na Fraca', () => {
    const esperta = lutaDaFera(ESPERTA)
    const simples = lutaDaFera(SIMPLES)
    andar(esperta, PASSOS)
    andar(simples, PASSOS)
    expect([ligadasDe(esperta, 'Kael'), ligadasDe(simples, 'Kael')]).toEqual([['Fera Forte'], ['Fera Fraca']])
  })

  it('(e2) a forma do mestre liga com os números de partida; sem eles, o robô não a pede', () => {
    const comNumeros = lutaDoMestre([{ atributo: 'forca', delta: 30 }])
    const semNumeros = lutaDoMestre([])
    andar(comNumeros, PASSOS)
    andar(semNumeros, PASSOS)
    const pedidos = (luta: LutaEmAndamento): number => luta.cena().registro.filter((linha) => linha.texto.includes('Sulong')).length
    expect([ligadasDe(comNumeros, 'May'), ligadasDe(semNumeros, 'May'), pedidos(semNumeros)]).toEqual([['Sulong'], [], 0])
  })

  it('(e3) a Esperta desfaz a forma cujo custo tiraria o SP do golpe; a Simples paga', () => {
    const esperta = lutaDaFeraCara(ESPERTA)
    const simples = lutaDaFeraCara(SIMPLES)
    andar(esperta, 6)
    andar(simples, 6)
    const linhas = (luta: LutaEmAndamento): string[] => luta.cena().registro.map((linha) => linha.texto)
    const resumo = (luta: LutaEmAndamento): [string[], boolean, boolean] => [ligadasDe(luta, 'Kael'), linhas(luta).some((texto) => texto.includes('Soco Caro')), linhas(luta).some((texto) => texto.includes('mantém Fera Cara'))]
    expect([resumo(esperta), resumo(simples)]).toEqual([[[], true, false], [['Fera Cara'], false, true]])
  })
})
