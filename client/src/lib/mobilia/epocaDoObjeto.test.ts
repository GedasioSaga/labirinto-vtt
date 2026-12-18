import { describe, expect, it } from 'vitest'
import { EPOCA_DO_OBJETO, cabeNoFiltro, epocaDoObjeto } from './epocaDoObjeto'
import { GRUPOS_DE_OBJETO, GRUPO_PADRAO, partesDoObjeto } from './gruposDoObjeto'
import { TIPOS_DA_CONSTRUCAO, TIPOS_DO_OBJETO } from './pecasNovas'
import { TIPOS_MOBILIA } from './tipos'

/** O que o painel mostra: o Objeto e a Construção (a natureza que foi para o Carimbo fica de fora dos dois). */
const CATALOGO = [...TIPOS_DO_OBJETO, ...TIPOS_DA_CONSTRUCAO]

/** Os grupos que nasceram nas categorias de 18/12/2026 (etapa 2 da parte 3 da Cidade viva). */
const GRUPOS_NOVOS = [
  'mesasEAssentos', 'sala', 'quarto', 'ruaECalcada', 'veiculos', 'esgotoECanal',
  'escritorioEDelegacia', 'periciaELaboratorio', 'obra', 'fabricaEUsina', 'prisaoECela', 'masmorraEArmadilha',
]

describe('a época de cada objeto (etapa 3)', () => {
  it('todo tipo do catálogo (Objeto e Construção) tem grupo e época escritos, e nenhum grupo, novo ou velho, fica vazio', () => {
    expect(CATALOGO.filter((tipo) => EPOCA_DO_OBJETO[tipo] === undefined)).toEqual([])
    expect(partesDoObjeto(CATALOGO).map((parte) => parte.id)).not.toContain(GRUPO_PADRAO)

    const comPeca = new Set<string>(partesDoObjeto(CATALOGO).map((parte) => parte.id))
    for (const grupo of GRUPOS_NOVOS) expect(comPeca.has(grupo), grupo).toBe(true)
    expect(GRUPOS_DE_OBJETO.filter((grupo) => grupo.id !== GRUPO_PADRAO && !comPeca.has(grupo.id)).map((grupo) => grupo.id)).toEqual([])

    // Linha só de tipo que existe (um nome errado na tabela não acharia peça nenhuma).
    const conhecidos = new Set<string>(TIPOS_MOBILIA)
    expect(Object.keys(EPOCA_DO_OBJETO).filter((tipo) => !conhecidos.has(tipo))).toEqual([])
  })

  it('o filtro só esconde: Medieval e Moderno somam o catálogo inteiro, a peça `ambas` aparece nos dois e o tipo sem linha conta como `ambas`', () => {
    for (const catalogo of [TIPOS_DO_OBJETO, TIPOS_DA_CONSTRUCAO]) {
      const medieval = catalogo.filter((tipo) => cabeNoFiltro(tipo, 'medieval'))
      const moderno = catalogo.filter((tipo) => cabeNoFiltro(tipo, 'moderno'))
      expect(catalogo.filter((tipo) => !medieval.includes(tipo) && !moderno.includes(tipo))).toEqual([])
      expect(catalogo.filter((tipo) => cabeNoFiltro(tipo, 'tudo'))).toEqual(catalogo)
    }
    expect([epocaDoObjeto('mesa'), epocaDoObjeto('semaforo'), epocaDoObjeto('catapulta')]).toEqual(['ambas', 'moderno', 'medieval'])
    expect([cabeNoFiltro('semaforo', 'medieval'), cabeNoFiltro('catapulta', 'moderno'), cabeNoFiltro('mesa', 'moderno')]).toEqual([false, false, true])
    // Fora do catálogo (o carimbo, a peça antiga) não tem linha e não some: `ambas`.
    const semLinha = TIPOS_MOBILIA.find((tipo) => EPOCA_DO_OBJETO[tipo] === undefined)
    if (semLinha !== undefined) expect([epocaDoObjeto(semLinha), cabeNoFiltro(semLinha, 'medieval'), cabeNoFiltro(semLinha, 'moderno')]).toEqual(['ambas', true, true])
  })
})
