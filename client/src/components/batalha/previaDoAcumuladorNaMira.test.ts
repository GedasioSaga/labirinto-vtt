// @vitest-environment node
/**
 * L4, nº 9b, ACU 1 e ACU 2 (docs/design/laboratorio-de-mecanicas/PLANO.md §6, "Ficou da L4-ACU" itens 1 e 2): a mira do
 * Punho de Massa do kit magnético. (1) O "+10 por Carga gasta" entra na conta de cada alvo pela resposta de "Quanto gastar
 * de Carga Magnética?" (sem resposta, o teto), a mesma conta do host. (2) O alvo com a Âncora Magnética e Carga 1 ou mais
 * leva a nota "Âncora Magnética: vantagem" (o Punho empurra: teste contra deslocamento); com Carga 0, nada.
 */
import { describe, expect, it } from 'vitest'
import { fichaComOKitMagnetico } from './editor/kitMagnetico'
import { ficha, sistema } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { combateVazio } from '../../lib/batalha/combate'
import { contextoDosRequisitos } from '../../lib/batalha/requisitos/montar'
import { novaCarta, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { Personagem } from '../../lib/personagem'
import { contaDoGolpe, extrasNoAlvo, golpesDeHabilidade, resistenciaNoAlvoDaMira } from './dadosDoMenu'
import { alvosDaOrdem, type MesaDoMestre } from './mesaDoMestre'

const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }
const BASE = 50

function comOKit(nome: string): { personagem: Personagem; cargaId: string } {
  const kit = fichaComOKitMagnetico(ficha(nome, ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {}), sistema)
  if (typeof kit === 'string') throw new Error(kit)
  if (kit.carga.id === undefined) throw new Error('a Carga do kit saiu sem id')
  return { personagem: kit.personagem, cargaId: kit.carga.id }
}

/** A cena com o Vagn (Carga 3) contra o Lastro (Carga `cargaDoLastro`), os dois com o kit inteiro. */
function cena(cargaDoLastro: number) {
  const vagn = comOKit('Vagn')
  const lastro = comOKit('Lastro')
  const doVagn = novaCarta('tok-vagn', vagn.personagem.id, 'Vagn')
  const doLastro = novaCarta('tok-lastro', lastro.personagem.id, 'Lastro')
  const turnos: TurnosDaCena = {
    cartas: [doVagn, doLastro],
    vez: doVagn.id,
    rodada: 1,
    desempate: 'd20',
    d20: {},
    empates: {},
    extras: {},
    gastos: {},
    combate: {
      [vagn.personagem.id]: { ...combateVazio(), acumuladores: { [vagn.cargaId]: 3 } },
      [lastro.personagem.id]: { ...combateVazio(), acumuladores: cargaDoLastro === 0 ? {} : { [lastro.cargaId]: cargaDoLastro } },
    },
  }
  const personagens = [vagn.personagem, lastro.personagem]
  const porToken = new Map([['tok-vagn', vagn.personagem.id], ['tok-lastro', lastro.personagem.id]])
  const requisitos = contextoDosRequisitos({ personagem: vagn.personagem, sistema, tokenId: 'tok-vagn', cartaId: doVagn.id, turnos, personagens, personagemDoToken: (tokenId) => porToken.get(tokenId), visao: 'tudo' })
  const golpes = golpesDeHabilidade(vagn.personagem, sistema, turnos.combate?.[vagn.personagem.id], null, null, undefined, requisitos)
  const punho = golpes.find((golpe) => golpe.nome === 'Punho de Massa')
  if (punho === undefined) throw new Error('o menu não tem o Punho de Massa')
  const fichas = [
    { id: 'tok-vagn', name: 'Vagn', x: 75, y: 75 },
    { id: 'tok-lastro', name: 'Lastro', x: 125, y: 75 },
  ]
  const mesa: MesaDoMestre = { cena: { turnos }, fichas, tamanhoDaCasa: 50, personagens, equipes: undefined, sistema, rotulos: new Map() }
  return { punho, vagn, mesa, turnos, doVagn }
}

describe('L4 (ACU 1 e 2, nº 9b): a mira do Punho de Massa', () => {
  it('(1) o +10 por Carga gasta entra na conta do alvo pela resposta de "Quanto gastar?" (sem resposta, o teto 3)', () => {
    const { punho } = cena(0)
    // A chave é a da pergunta que a mira mostra ("Quanto gastar de Carga Magnética?", de 1 a 3, com o 3 marcado).
    const pergunta = (punho.perguntasDosRequisitos?.({}) ?? []).find((candidata) => candidata.tipo === 'numero')
    if (pergunta === undefined) throw new Error('a mira do Punho não pergunta quanto gastar')
    const chave = pergunta.chave
    const somas = (respostas: Record<string, number>) => extrasNoAlvo(punho, 'tok-lastro', undefined, respostas).map((extra) => [extra.nome, extra.soma])
    expect({ teto: somas({}), um: somas({ [chave]: 1 }), editado: extrasNoAlvo(punho, 'tok-lastro', undefined, undefined).length }).toEqual({
      teto: [['Carga Magnética: gastou 3', 30]],
      um: [['Carga Magnética: gastou 1', 10]],
      editado: 0,
    })
    expect(contaDoGolpe(BASE, 0, false, extrasNoAlvo(punho, 'tok-lastro', undefined, { [chave]: 2 }))).toEqual({ valor: BASE + 20, conta: `(${BASE} + 20 Carga Magnética: gastou 2) = ${BASE + 20}` })
  })

  it('(2) o alvo com a Âncora e Carga 1 leva "Âncora Magnética: vantagem"; com Carga 0, nada', () => {
    const notas = [1, 0].map((carga) => {
      const { punho, mesa, turnos, doVagn } = cena(carga)
      const lastro = alvosDaOrdem(mesa, turnos.cartas, doVagn).find((alvo) => alvo.tokenId === 'tok-lastro')
      if (lastro === undefined) throw new Error('a mira não tem o Lastro')
      return resistenciaNoAlvoDaMira(punho, lastro)
    })
    expect(notas).toEqual(['Âncora Magnética: vantagem', null])
  })
})
