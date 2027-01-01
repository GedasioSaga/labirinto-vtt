// @vitest-environment node
/** OUTRO MUNDO GUARDANDO: o continente é outro, e o que o mestre fez está nele, com nome, nota, cena e estrada ligados ao lugar certo. */
import { expect, it } from 'vitest'
import type { MundoDaCena } from '../../types/mapa/mundo'
import { GROSSA, celula } from './base'
import { deFabrica } from './escolhas'
import { comODesenhoDele, levarParaOutro, temCoisaDele } from './levarParaOutro'
import { fazerMundo } from './mundo'
import type { Mundo } from './tipos'

const fabrica: MundoDaCena = { semente: 20265, escolhas: deFabrica(), estilo: 'ilustrado', pele: 77 }
const erguer = ({ semente, escolhas, gestos, nomes, reinos }: MundoDaCena): Mundo => fazerMundo({ semente, escolhas, gestos, ajustes: { nomes, reinos } })

it('o lugar com nota e cena, a estrada, a serra e o reino batizado vão para o mundo novo; a viagem não', { timeout: 120_000 }, () => {
  const m = erguer(fabrica), [cidade, capital] = [m.lugares.find((l) => l.tipo === 'cidade'), m.lugares.find((l) => l.tipo === 'capital')], [reino] = m.reinos.lista
  if (!cidade || !capital) throw new Error('este mundo devia ter cidade e capital')
  expect(temCoisaDele(fabrica)).toBe(false)
  const antes: MundoDaCena = {
    ...fabrica, notas: { [cidade.id]: 'o prefeito mente' }, pinos: { [cidade.id]: 'pino-1' }, nomes: { [`reino-${reino.id}`]: 'Reino de Teste' }, reinos: { [reino.id]: { cor: '#123456' } }, conhecido: [{ tipo: 'tudo' }],
    gestos: [{ tipo: 'serra', id: 'serra-dele', pts: [capital.x - 60, capital.y, capital.x + 60, capital.y + 20], largura: 40, altura: 0.8 }, { tipo: 'lugar', id: 'lugar-dele', qual: 'vila', x: Math.round(capital.x + 60), y: Math.round(capital.y) }, { tipo: 'estrada', a: 'lugar-dele', b: cidade.id, pts: [] }],
  }
  expect(temCoisaDele(antes)).toBe(true)
  const de = erguer(antes), base = comODesenhoDele(antes, de, { ...fabrica, semente: 777 }), novo = levarParaOutro(antes, de, base, erguer(base), (t) => `${t}-novo`), la = erguer(novo)
  expect([novo.semente, novo.conhecido, novo.notas, novo.pinos]).toEqual([777, undefined, { 'lugar-novo': 'o prefeito mente' }, { 'lugar-novo': 'pino-1' }])
  const nomeEra = (id: string) => de.lugares.find((l) => l.id === id)?.nome, nomeE = (id: string) => la.lugares.find((l) => l.id === id)?.nome
  expect([nomeE('lugar-novo'), nomeE('lugar-dele')]).toEqual([nomeEra(cidade.id), nomeEra('lugar-dele')])
  expect(la.lugares.filter((l) => l.dele).every((l) => la.terra[celula(GROSSA, l.x, l.y)] > 0)).toBe(true)
  expect(novo.gestos?.filter((g) => g.tipo === 'serra' || g.tipo === 'estrada')).toEqual([antes.gestos?.[0], { tipo: 'estrada', a: 'lugar-dele', b: 'lugar-novo', pts: [] }])
  expect(la.reinos.lista.filter((r) => r.nome === 'Reino de Teste').map((r) => r.cor)).toEqual(['#123456'])
})
