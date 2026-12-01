// @vitest-environment node
/**
 * L5e DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Ficou da L5d" (f)): o "Pôr condição" do mestre
 * na ficha, fora da batalha, com o gatilho de pilhas. 2 pilhas da Toxina de uma vez estouram NA HORA: o Paralisado entra, a
 * Toxina sai e a vida cai 30, como no "Ao acertar" do item; com 1 pilha, nada estoura.
 */
import { describe, expect, it } from 'vitest'
import { bastiao, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { numeroDaFicha } from '../personagem'
import { lerCondicaoPropria } from '../condicoesProprias'
import type { CondicaoPropria } from '../../types/map'
import { condicaoDoCatalogo } from './catalogo'
import { condicaoDaFabrica } from './fabrica'
import { condicoesDe } from './naFicha'
import { porCondicaoComEstouro } from './porDoMestre'

const DANO_DA_TOXINA = 30
const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')
const TOXINA: CondicaoPropria | null = lerCondicaoPropria({
  id: 'lab_cond_toxina_do_mestre',
  nome: 'Toxina Cumulativa',
  cor: ENVENENADO.cor,
  simbolo: ENVENENADO.simbolo,
  tipo: ENVENENADO.tipo,
  pecas: [...ENVENENADO.pecas, { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: 2, pecas: [{ tipo: 'dano', valor: DANO_DA_TOXINA }, { tipo: 'condicao', nome: 'Paralisado', duracao: 1 }] } }],
  prazo: { ...ENVENENADO.prazo, n: 10 },
  saidas: [],
})

describe('L5e (f): o "Pôr condição" do mestre com o gatilho de pilhas', () => {
  it('2 pilhas da Toxina de uma vez estouram na hora: Paralisado, a Toxina sai e a vida cai 30; com 1 pilha, nada estoura', () => {
    if (TOXINA === null) throw new Error('a Toxina não leu')
    const vida = numeroDaFicha(bastiao.ficha.recursos, 'hp')
    const nomes = (condicoes: ReturnType<typeof condicoesDe>) => condicoes.map((condicao) => condicaoDoCatalogo(condicao.condId, [TOXINA])?.nome)
    const duas = porCondicaoComEstouro(bastiao.ficha, { condId: TOXINA.id, duracao: 3, pilhas: 2 }, [TOXINA], SISTEMA_DO_LABORATORIO, 'Mestre', 0)
    expect(nomes(condicoesDe(duas.personagem))).toEqual(['Paralisado'])
    expect(numeroDaFicha(duas.personagem.recursos, 'hp')).toBe(vida - DANO_DA_TOXINA)
    expect(duas.vida).toEqual([{ chave: 'hp', de: vida, para: vida - DANO_DA_TOXINA }])
    expect(duas.disparos.map((disparo) => disparo.nome)).toEqual(['Toxina Cumulativa'])
    const uma = porCondicaoComEstouro(bastiao.ficha, { condId: TOXINA.id, duracao: 3, pilhas: 1 }, [TOXINA], SISTEMA_DO_LABORATORIO, 'Mestre', 0)
    expect(nomes(condicoesDe(uma.personagem))).toEqual(['Toxina Cumulativa'])
    expect(uma.disparos).toEqual([])
    expect(uma.vida).toEqual([])
  })
})
