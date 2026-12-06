// @vitest-environment node
/**
 * Transformações (docs/design/transformacoes/PLANO.md; regra 2: toda mecânica nova no balanceador na mesma etapa): as
 * partes novas da forma na luta de teste. O robô liga a forma pela opção `formas` (`formasNoMenu`) e o motor faz o resto.
 * Sem hash novo no guarda (lutaAutomatica.igual.test.ts): os casos novos moram aqui.
 *
 * M1 (a) D1: a forma de 1 vez com a Fadiga em 50%: quando ela acaba, a Agilidade do robô cai pela metade (40 -> 20), contada
 *        sem o bônus da forma.
 * M1 (b) D12: a forma travada com custo por vez que tiraria o SP do golpe: o robô Esperto não a desfaz (o motor recusaria).
 */
import { describe, expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../components/batalha/editor/gravarNoCartao'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import { mecanicaDoModeloNovo } from '../batalha/mecanica/modelos'
import { PECA_DE_PARTIDA, type PecaTransformacao } from '../batalha/mecanica/pecas'
import { comAs, comDano, formaMontada, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comecarLuta, type LutaEmAndamento } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type OpcoesDoRobo } from './opcoesDoRobo'

const SEM_MAPA: OpcoesDoRobo = { ...OPCOES_DO_BALANCEADOR, invocacao: false, mapa: false, formas: true }
const SEMENTE = 7
const PASSOS_MAX = 600

function lutador(nome: string, hp: number, sp: number, agilidade = 20): Personagem {
  return ficha(nome, { forca: 20, agilidade, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }, { hp, sp, escudo: 0 }, {})
}

function comAForma(dono: Personagem, forma: CartaoDaFicha): Personagem {
  return { ...dono, abas: { ...dono.abas, transformacoes: [forma] } }
}

function andarAte(luta: LutaEmAndamento, ate: () => boolean): void {
  for (let passos = 0; passos < PASSOS_MAX && luta.resumo() === null && !ate(); passos++) {
    if (luta.passo() === null) break
  }
}

const textos = (luta: LutaEmAndamento): string[] => luta.cena().registro.map((linha) => linha.texto)
const fadigaDe = (luta: LutaEmAndamento, nome: string) => {
  const tokenId = luta.cena().turnos.cartas.find((carta) => carta.nome === nome)?.tokenId
  return (luta.cena().turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId && selo.nome === 'Fadiga')
}

/** A "Ligar e manter" montada pelo Salvar do editor, com 10 SP por vez e a peça pedida. */
function formaComCustoPorVez(nome: string, dono: Personagem, partes: Partial<PecaTransformacao>): CartaoDaFicha {
  const base = mecanicaDoModeloNovo('aCacadaComeca', SISTEMA_DO_LABORATORIO)
  const peca: PecaTransformacao = { ...PECA_DE_PARTIDA.transformacao, dura: 0, acoes: 0, mods: [], naoErra: false, fadiga: false, ...partes }
  const montado = cartaoComAMecanica(novoCartao(nome), { ...base, uso: 'manter', acao: 'livre', custos: [{ recurso: 'sp', quanto: { fixo: 10 }, quando: 'porTurno' }], limite: {}, pecas: [peca] }, 'mestre', { personagem: dono, sistema: SISTEMA_DO_LABORATORIO })
  if (montado === null) throw new Error(`o editor recusou ${nome}`)
  return montado
}

describe('Transformações na luta de teste', () => {
  it('M1 (a) D1: a forma de 1 vez acaba e a Fadiga em 50% tira metade da Agilidade sem o bônus da forma (40 -> 20)', () => {
    const base = lutador('Kael', 900, 200, 40)
    const furia = formaMontada('Fúria', base, { dura: 1, mods: [{ atributo: 'agilidade', valor: 20 }], fadiga: true, fadigaTurnos: 2, fadigaPorcento: 50 })
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAForma(base, furia), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: SEM_MAPA })
    andarAte(luta, () => fadigaDe(luta, 'Kael').length > 0)
    const agilidade = fadigaDe(luta, 'Kael').flatMap((selo) => selo.mods ?? []).filter((mod) => mod.alvo === 'agilidade').reduce((soma, mod) => soma + mod.delta, 0)
    expect(agilidade).toBe(-20)
  })

  it('M1 (b) D12: o robô Esperto não desfaz a forma travada mesmo quando o custo por vez tiraria o SP do golpe', () => {
    // SP 45: Corte (20) na 1ª vez; na 2ª, com 25, pagar os 10 da Brasa deixaria 15, abaixo do Corte: a Esperta desfaria.
    const base = lutador('Kael', 900, 45)
    const corte = tecnica('Corte', base, (golpe) => ({ ...golpe, custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }], dano: comDano(golpe, 30) }))
    const brasa = formaComCustoPorVez('Brasa', base, { travada: true })
    const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: comAs(comAForma(base, brasa), [corte]), lado: 'a' }, { ficha: lutador('Alvo', 3000, 200), lado: 'b' }]), semente: SEMENTE, opcoes: { ...SEM_MAPA, estrategia: 'esperta' } })
    andarAte(luta, () => false)
    expect([textos(luta).some((texto) => texto.includes('ativa Brasa')), textos(luta).filter((texto) => texto.includes('desfaz Brasa'))]).toEqual([true, []])
  })
})
