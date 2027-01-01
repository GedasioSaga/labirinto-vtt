// @vitest-environment node
/** PEGAR DE NOVO o que está no mapa do mundo: o nome vai junto, o que saiu saiu, e a jogadora não ganha nada com isso. */
import { expect, it } from 'vitest'
import type { MundoDaCena } from '../../types/mapa/mundo'
import { idDoRio } from './agua'
import { chaoDoGrupo } from './conhecido'
import { deFabrica, ligasDe } from './escolhas'
import { folhaDaJogadora } from './folha'
import { trocarTipoDoLugar } from './lugarNaMao'
import { fazerMundo } from './mundo'
import { apagar, mexer } from './naMao'
import type { Mundo } from './tipos'

const antes: MundoDaCena = { semente: 20265, escolhas: deFabrica(), estilo: 'ilustrado', pele: 77 }
const erguer = ({ semente, escolhas, gestos, nomes }: MundoDaCena): Mundo => fazerMundo({ semente, escolhas, gestos, ajustes: { nomes } })

it('a serra anda com o nome, o rio sai do mapa, e o lugar misterioso que vira cidade continua só do mestre', { timeout: 120_000 }, () => {
  const m = erguer(antes), serra = m.serras.find((r) => r.nome), rio = m.rios.find((r) => r.nome), misterio = m.lugares.find((l) => l.tipo === 'misterio')
  if (!serra || !rio || !misterio) throw new Error('este mundo devia ter serra e rio com nome e um lugar misterioso')
  const andou = mexer(antes, m, { qual: 'serra', id: serra.id }, { tipo: 'andou', dx: 30, dy: 12 }, (t) => `${t}-nova`)
  if (!andou || andou.erro !== undefined) throw new Error('a serra devia andar')
  const cena = trocarTipoDoLugar(andou.cena, m, misterio, 'cidade'), depois = erguer(cena)
  expect(depois.geografia.serras.filter((q) => q.nome === serra.nome).map((q) => q.id)).toEqual(['serra-nova'])
  expect(depois.lugares.find((l) => l.id === misterio.id)).toMatchObject({ tipo: 'cidade', nome: misterio.nome, x: misterio.x, y: misterio.y })
  const folha = folhaDaJogadora(depois, { chao: chaoDoGrupo(depois, { conhecido: [{ tipo: 'tudo' }] }), segredos: cena.segredos ?? {}, pele: 77, estilo: 'ilustrado', ligas: ligasDe() }), escrita = JSON.stringify([folha.lugares, folha.serras, folha.rios, folha.estradas])
  expect(escrita).not.toContain(misterio.nome)
  expect(escrita).not.toContain('serra-nova')

  const semRio = apagar(antes, m, { qual: 'rio', id: idDoRio(rio) })
  if (!semRio) throw new Error('o rio devia sair')
  expect(erguer(semRio).rios.map((r) => r.nome)).not.toContain(rio.nome)
})
