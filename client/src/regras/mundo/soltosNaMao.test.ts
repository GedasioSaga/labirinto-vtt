// @vitest-environment node
/**
 * PEGAR UM POR UM: a ilha anda com a costa que tinha, o lugar antigo vira mar e o resto do mundo fica como estava; a floresta leva o nome, e vai
 * com a ilha em que está; e o monstro que o mestre arrasta no desconhecido não muda uma letra da folha das jogadoras. Mutações que deixam vermelho:
 * erguer o mundo com o pedaço sem `mundoSemPedacos`; tirar a região da lista quando a ilha sai; `comOQueEstaEmCima` sem a mata.
 */
import { expect, it } from 'vitest'
import type { MundoDaCena } from '../../types/mapa/mundo'
import { FINA, GROSSA, celula } from './base'
import { BIOMAS } from './clima'
import { chaoDoGrupo } from './conhecido'
import { deFabrica, ligasDe } from './escolhas'
import { folhaDaJogadora } from './folha'
import { folhaParaOFio } from './folhaNoFio'
import { lerMundoDaCena } from './leitura'
import { erguerMundo, fazerMundo, lembrar, vestirMundo } from './mundo'
import { FLORESTAS, type Mexido, type Pego, apagar, copiar, mexer, pegarEm } from './naMao'
import { type Retrato, pedacos, retratoDaMata, retratoEm } from './pedacos'
import type { Mundo } from './tipos'

const CENA: MundoDaCena = { semente: 20265, escolhas: deFabrica(), estilo: 'ilustrado', pele: 9 }
const erguer = ({ semente, escolhas, gestos, nomes, soltos }: MundoDaCena): Mundo => fazerMundo({ semente, escolhas, gestos, ajustes: { nomes, soltos } })
const novoId = (t: string): string => `${t}-novo`
const feito = (r: Mexido | null): { cena: MundoDaCena; pego: Pego | null } => { if (!r || r.erro !== undefined) throw new Error(r?.erro ?? 'não deu para mexer'); expect(lerMundoDaCena(JSON.parse(JSON.stringify(r.cena)))).toEqual(r.cena); return r }
const terraEm = ({ nota }: Mundo, x: number, y: number, raio: number): number => { let n = 0; for (let b = y - raio; b < y + raio; b += FINA.passo) for (let a = x - raio; a < x + raio; a += FINA.passo) if (nota[celula(FINA, a, b)] > 0) n += 1; return n }

it('a ilha anda com o mesmo tamanho, o lugar antigo vira mar, a cópia fica quando a primeira sai', { timeout: 120_000 }, () => {
  const m = erguer(CENA), { de, lista } = pedacos(m.nota, FINA.w, FINA.h), [mar] = m.geografia.mares
  let r: Retrato | null = null
  for (let k = 0; k < m.nota.length && !r; k += 1) { const q = retratoEm(m.nota, k); if (q?.qual === 'ilha' && q.raio > 12 && q.raio * 1.5 < mar.folga) r = q }
  if (!r) throw new Error('este mundo não tem ilha')
  const { k, x, y, raio } = r, area = lista[r.id].area, longe = Math.ceil(raio * 1.5), velhas = Array.from(de.keys()).filter((i) => de[i] === lista[de[k]].id)
  const levada = feito(mexer(CENA, m, { qual: 'ilha', k }, { tipo: 'andou', dx: mar.x - x, dy: mar.y - y }, novoId)), depois = erguer(levada.cena), g = levada.cena.gestos?.[0]
  if (g?.tipo !== 'pedaco') throw new Error('a ilha não virou gesto')
  expect([terraEm(depois, g.x, g.y, longe), velhas.filter((i) => depois.nota[i] > 0).length]).toEqual([area, 0])
  expect(depois.lugares.map((l) => l.nome).sort()).toEqual(m.lugares.map((l) => l.nome).sort())
  // A cópia nasce ao lado. Apagar a primeira não a leva, nem traz a ilha de volta ao lugar de origem.
  if (!levada.pego) throw new Error('a ilha saiu da mão')
  const copia = feito(copiar(levada.cena, depois, levada.pego, novoId)), semAPrimeira = apagar(copia.cena, depois, levada.pego), fim = semAPrimeira && erguer(semAPrimeira), nova = copia.cena.gestos?.[1]
  if (!fim || nova?.tipo !== 'pedaco') throw new Error('a cópia não nasceu')
  // A maior ilha mora encostada no continente: a cópia dela procura água livre.
  const costeira = [...new Set(de)].map((id) => retratoEm(m.nota, de.indexOf(id))).filter((q) => q?.qual === 'ilha').sort((a, b) => (b?.raio ?? 0) - (a?.raio ?? 0))[0]
  if (!costeira) throw new Error('este mundo não tem ilha perto da costa')
  const solta = feito(copiar(CENA, m, { qual: 'ilha', k: costeira.k }, novoId)), [dela] = solta.cena.gestos ?? [], comAsDuas = erguer(solta.cena)
  if (dela?.tipo !== 'pedaco') throw new Error('a cópia da maior não nasceu')
  expect(comAsDuas.nota.filter((v) => v > 0).length - m.nota.filter((v) => v > 0).length).toBeGreaterThan(lista[costeira.id].area * 0.95)
  expect([fim.nota[celula(FINA, g.x, g.y)] > 0, velhas.filter((i) => fim.nota[i] > 0).length, terraEm(fim, nova.x, nova.y, raio) > area * 0.9]).toEqual([false, 0, true])
})

/** Cada ilha do mundo, uma vez. */
function ilhasDe({ nota }: Mundo): Retrato[] {
  const ilhas = new Map<number, Retrato>()
  for (let k = 0; k < nota.length; k += 1) if (nota[k] > 0) { const r = retratoEm(nota, k); if (r?.qual === 'ilha') ilhas.set(r.id, r) }
  return [...ilhas.values()]
}
it('levar ou tirar as ilhas não muda nada fora do lugar delas e do destino', { timeout: 180_000 }, () => {
  const ANDA = 36, FOLGA = 90
  for (const semente of [20265, 1234, 7]) {
    const cena: MundoDaCena = { ...CENA, semente }, m = erguer(cena), limpo = lembrar(m), ilhas = ilhasDe(m)
    expect(ilhas.length).toBeGreaterThan(9)
    const longe = (x: number, y: number): boolean => ilhas.every((r) => Math.hypot(x - r.x, y - r.y) > r.raio + FOLGA && Math.hypot(x - r.x - ANDA, y - r.y) > r.raio + FOLGA)
    const levadas = ilhas.reduce((c, { k }) => feito(mexer(c, m, { qual: 'ilha', k }, { tipo: 'andou', dx: ANDA, dy: 0 }, novoId)).cena, cena)
    const tiradas = ilhas.reduce((c, { k }) => { const sem = apagar(c, m, { qual: 'ilha', k }); if (!sem) throw new Error('a ilha não saiu'); return sem }, cena)
    for (const { gestos } of [levadas, tiradas]) {
      const depois = vestirMundo(erguerMundo({ semente, escolhas: cena.escolhas, gestos }, limpo)), mudou = { costa: 0, clima: 0, reino: 0 }
      m.nota.forEach((v, i) => { if (v > 0 !== depois.nota[i] > 0 && longe((i % FINA.w) * FINA.passo, Math.floor(i / FINA.w) * FINA.passo)) mudou.costa += 1 })
      m.bioma.forEach((v, k) => { if (!longe((k % GROSSA.w) * GROSSA.passo, Math.floor(k / GROSSA.w) * GROSSA.passo)) return; if (v !== depois.bioma[k]) mudou.clima += 1; if (m.reinos.de[k] !== depois.reinos.de[k]) mudou.reino += 1 })
      expect({ semente, ...mudou }).toEqual({ semente, costa: 0, clima: 0, reino: 0 })
      const deLonge = (w: Mundo): string[] => [...w.lugares.filter((l) => longe(l.x, l.y)).map((l) => `${l.id} ${l.nome} ${l.reino}`), ...w.rios.filter((r) => longe(r.pts[0], r.pts[1])).map((r) => `${r.nos[0]} ${r.nome}`)].sort()
      expect(deLonge(depois)).toEqual(deLonge(m))
    }
  }
})

it('a floresta vai com a ilha em que está, e a ilha que sai não tira as outras da mão', { timeout: 120_000 }, () => {
  const m = erguer(CENA), limpo = lembrar(m), erguido = ({ gestos = [] }: MundoDaCena): Mundo => vestirMundo(erguerMundo({ semente: CENA.semente, escolhas: CENA.escolhas, gestos }, limpo)), deMagica = (w: Mundo): number => w.bioma.filter((b) => BIOMAS[b].id === 'magica').length
  const matas = m.geografia.regioes.flatMap((r) => { const q = FLORESTAS.includes(BIOMAS[r.bioma].id) ? retratoDaMata(m.geografia, r.id) : null, chao = q && retratoEm(m.nota, celula(FINA, q.x, q.y)); return q && chao ? [{ id: r.id, nome: r.nome, x: q.x, y: q.y, ilha: chao.qual === 'ilha' ? chao.k : null }] : [] })
  const naIlha = matas.find((q) => q.ilha !== null)
  if (!naIlha || naIlha.ilha === null) throw new Error('este mundo não tem floresta em ilha')
  const ilha: Pego = { qual: 'ilha', k: naIlha.ilha }, semAIlha = apagar(CENA, m, ilha)
  if (!semAIlha) throw new Error('a ilha não saiu')
  const depois = erguido(semAIlha), doContinente = matas.filter((q) => q.ilha !== naIlha.ilha), naMao = ({ x, y }: { x: number; y: number }): string | undefined => { const p = pegarEm(depois, semAIlha.gestos ?? [], ligasDe(), x, y, 1).find((q) => q.qual === 'mata'); return p && 'regiao' in p ? p.regiao : undefined }
  expect(doContinente.map(naMao)).toEqual(doContinente.map((q) => q.id))
  expect(naMao(naIlha)).toBeUndefined()
  const trocada = feito(mexer(CENA, m, { qual: 'mata', regiao: naIlha.id }, { tipo: 'trocou', bioma: 'magica' }, novoId)).cena, comMagica = erguido(trocada)
  const levada = erguido(feito(mexer(trocada, comMagica, ilha, { tipo: 'andou', dx: 150, dy: 0 }, novoId)).cena)
  expect(deMagica(comMagica)).toBeGreaterThan(deMagica(m) + 90)
  expect([deMagica(levada), BIOMAS[levada.bioma[celula(GROSSA, naIlha.x + 150, naIlha.y)]].id, levada.geografia.regioes.filter((r) => r.nome === naIlha.nome).map((r) => r.id)]).toEqual([deMagica(comMagica), 'magica', [naIlha.id]])
})

it('a floresta anda e leva o nome, e trocar o tipo muda as árvores', { timeout: 120_000 }, () => {
  const m = erguer(CENA), mata = m.geografia.regioes.find((q) => FLORESTAS.includes(BIOMAS[q.bioma].id))
  if (!mata) throw new Error('este mundo não tem floresta')
  const pego: Pego = { qual: 'mata', regiao: mata.id }, levada = feito(mexer(CENA, m, pego, { tipo: 'andou', dx: 48, dy: 0 }, novoId)), g = levada.cena.gestos?.[0]
  if (g?.tipo !== 'mata' || !levada.pego) throw new Error('a floresta não virou gesto')
  const trocada = feito(mexer(levada.cena, m, levada.pego, { tipo: 'trocou', bioma: 'magica' }, novoId))
  for (const [cena, bioma] of [[levada.cena, BIOMAS[mata.bioma].id], [trocada.cena, 'magica']] as const) { // as const: cada par é de tipos diferentes
    const depois = erguer(cena), k = celula(GROSSA, g.x, g.y)
    expect([BIOMAS[depois.bioma[k]].id, depois.geografia.regioes.filter((q) => q.nome === mata.nome).map((q) => q.id)]).toEqual([bioma, [mata.id]])
  }
})

it('o navio e o monstro que ele arruma só chegam nela no chão que o grupo conhece', { timeout: 120_000 }, async () => {
  const m = erguer(CENA), navio = m.soltos.find((q) => q.qual === 'navio'), monstro = m.soltos.find((q) => q.qual === 'monstro')
  if (!navio || !monstro) throw new Error('este mundo não tem navio nem monstro')
  const chao = chaoDoGrupo(m, { conhecido: [{ tipo: 'abriu', pts: [navio.x, navio.y], raio: 60 }] }), folha = (cena: MundoDaCena) => folhaDaJogadora(erguer(cena), { chao, segredos: {}, pele: cena.pele, estilo: cena.estilo, ligas: ligasDe() })
  const comLista = feito(mexer(CENA, m, { qual: 'solto', solto: navio.id }, { tipo: 'cresceu', fator: 1.5 }, novoId)).cena, antes = folha(comLista)
  const trocado = feito(mexer(comLista, m, { qual: 'solto', solto: monstro.id }, { tipo: 'trocou', solto: 'navio' }, novoId)).cena, semMonstro = apagar(comLista, m, { qual: 'solto', solto: monstro.id })
  if (!semMonstro) throw new Error('o monstro não saiu')
  expect(chao[celula(GROSSA, monstro.x, monstro.y)]).toBe(0)
  const naFolha = antes.soltos ?? []
  expect(naFolha.filter((q) => q.escala === 1.5)).toEqual([{ qual: 'navio', x: expect.closeTo(navio.x, 0), y: expect.closeTo(navio.y, 0), escala: 1.5 }])
  expect(naFolha.filter((q) => !chao[celula(GROSSA, q.x, q.y)])).toEqual([])
  expect([folha(CENA).soltos, await folhaParaOFio(folha(trocado)) === await folhaParaOFio(antes), await folhaParaOFio(folha(semMonstro)) === await folhaParaOFio(antes)]).toEqual([undefined, true, true])
  expect(mexer(CENA, m, { qual: 'solto', solto: navio.id }, { tipo: 'andou', dx: m.reinos.lista[0].x - navio.x, dy: m.reinos.lista[0].y - navio.y }, novoId)).toEqual({ erro: 'O navio e o monstro ficam na água.' })
})
