/** O que a condição criada muda na ficha (22/12/2026, item 31): a leitura e a gravação de `naFicha`. */
import { expect, it } from 'vitest'
import { condicoesDoTexto, serializarCondicoes } from './condicoesNoDisco'
import { lerCondicaoPropria } from './condicoesProprias'

const CEGA = { id: 'cond_cego', nome: 'Cego', cor: '#334455', simbolo: 'olho', naFicha: { visao: 2.5, tamanho: 0.5 } }

it('volta igual pelo arquivo, na versão que o app de antes não regrava; parte torta sai e a condição fica', () => {
  const lida = lerCondicaoPropria(CEGA)
  if (lida === null) throw new Error('a condição é legível')
  expect(lida.naFicha).toEqual({ visao: 2.5, tamanho: 0.5 })
  const texto = serializarCondicoes([lida])
  expect([JSON.parse(texto).versao, condicoesDoTexto(texto)]).toEqual([2, { ok: true, condicoes: [lida] }])
  expect(lerCondicaoPropria({ ...CEGA, naFicha: { visao: 'longe', tamanho: 9 } })?.naFicha).toEqual({ tamanho: 4 })
  expect(lerCondicaoPropria({ ...CEGA, naFicha: { visao: 'longe' } })).not.toHaveProperty('naFicha')
})
