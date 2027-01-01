/**
 * LEVAR DE VERDADE: cada lugar pronto, cena, base da Marinha e megaestrutura anda inteiro. O que o mestre puxou, apagou, trancou ou pôs numa sala dele
 * vai junto, na mesma medida; o que é do mestre e só está em cima espera a resposta; e o resto do mapa não muda. A cópia é outra igual, com números novos.
 */
import { describe, expect, it } from 'vitest'
import { caixaDaPeca } from '../../lib/foraDoMapa/caixas'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import type { SelectionItem } from '../../lib/selectionModel'
import { TIPOS_DO_EDITOR, type TipoDoEditor } from '../../lib/tiposDoEditor'
import type { MapData, Token } from '../../types/map'
import { ehCena, TIPOS_DE_CENA, TIPOS_DE_LUGAR, type EscolhasDoLugar, type TipoDeLugar } from '../../types/mapa/lugares'
import { TIPOS_DE_BASE, type EscolhasDaBase, type TipoDeBase } from '../../types/mapa/marinha'
import { TIPOS_DE_MEGA, type TipoDeMega } from '../../types/mapa/megaestruturas'
import type { SelectionKind } from '../../types/tools'
import { comACena } from '../cenaPronta/cenas'
import { ESCOLHAS_DE_FABRICA } from '../marinha/escolhas'
import { baseMexida } from '../marinha/marca'
import { comABase } from '../marinha/montar'
import { plantaDaBase } from '../marinha/planta'
import { comOTipoDeMega, MEGA_DE_FABRICA } from '../megaestruturas/escolhas'
import { megaMexida } from '../megaestruturas/marca'
import { comAMega } from '../megaestruturas/montar'
import { plantaDaMega } from '../megaestruturas/planta'
import { acharInteiro, oQueEstaNele, pecasNoEditor, type Inteiro, type RefDoInteiro } from './inteiro'
import { copiado } from './copiar'
import { levado } from './levar'
import { comOLugar, pecasMexidas } from './montar'

const PASSO = { dx: 37, dy: -11 }
const GRADE = 64

interface Posto {
  readonly map: MapData
  readonly ref: RefDoInteiro
}
function umLugar(tipo: TipoDeLugar, novoId: () => string): Posto {
  const escolhas: EscolhasDoLugar = { tipo, tamanho: 'medio', cor: 'vinho', entrada: 1, gente: 'media', semente: 7 }
  const limpo = createEmptyMap('m', 'm', 260, 260, GRADE)
  const posto = ehCena(tipo) ? comACena(limpo, 0, { ...escolhas, tipo }, { em: [20, 20] }, novoId) : comOLugar(limpo, 0, escolhas, { em: [20, 20] }, novoId)
  if (posto === null) throw new Error(`${tipo} não coube`)
  return { map: posto.map, ref: { qual: 'lugar', id: posto.lugar.id } }
}
function umaBase(tipo: TipoDeBase, novoId: () => string): Posto {
  const escolhas: EscolhasDaBase = { ...ESCOLHAS_DE_FABRICA, tipo, semente: 7 }
  const posta = comABase(createEmptyMap('m', 'm', 300, 300, GRADE), 0, escolhas, plantaDaBase(escolhas), { x: 120 * GRADE, y: 150 * GRADE }, novoId)
  if (posta === null) throw new Error(`${tipo} não coube`)
  return { map: posta.map, ref: { qual: 'base', id: posta.base.id } }
}
function umaMega(tipo: TipoDeMega, novoId: () => string): Posto {
  const escolhas = { ...comOTipoDeMega(MEGA_DE_FABRICA, tipo), semente: 7 }
  const posta = comAMega(createEmptyMap('m', 'm', 300, 300, GRADE), 0, escolhas, plantaDaMega(escolhas), { x: 120 * GRADE, y: 150 * GRADE }, novoId)
  if (posta === null) throw new Error(`${tipo} não coube`)
  return { map: posta.map, ref: { qual: 'mega', id: posta.mega.id } }
}

function caixaNoMapa<K extends SelectionKind>(map: MapData, kind: K, id: string): readonly number[] | null {
  const linha: TipoDoEditor<K> = TIPOS_DO_EDITOR[kind]
  const peca = linha.lista(map).find((p) => p.id === id)
  const caixa = peca === undefined ? null : caixaDaPeca(kind, peca, map.grid)
  return caixa === null ? null : [caixa.minX, caixa.minY, caixa.maxX, caixa.maxY]
}
/** A mesma caixa, `passo` casas adiante, sem contar a poeira da conta. */
const andouCom = (era: readonly number[] | null, ficou: readonly number[] | null, passo: { readonly dx: number; readonly dy: number }): boolean =>
  era === null || ficou === null ? era === ficou : era.every((v, i) => Math.abs(ficou[i] - v - (i % 2 === 0 ? passo.dx : passo.dy) * GRADE) < 0.5)
/** Quantas peças dele o mestre mexeu, ou se mexeu. */
const mexidas = (map: MapData, { qual, id }: RefDoInteiro): number | boolean | null => {
  const inteiro = acharInteiro(map, { qual, id })
  if (inteiro === null) throw new Error('saiu da lista')
  return inteiro.qual === 'lugar' ? pecasMexidas(map, inteiro.registro) : inteiro.qual === 'base' ? baseMexida(map, inteiro.registro) : megaMexida(map, inteiro.registro)
}
const achado = (map: MapData, ref: RefDoInteiro): Inteiro => {
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null) throw new Error('saiu da lista')
  return inteiro
}

const TODOS: readonly (readonly [string, (novoId: () => string) => Posto])[] = [
  ...[...TIPOS_DE_LUGAR, ...TIPOS_DE_CENA].map((tipo) => [tipo, (novoId: () => string) => umLugar(tipo, novoId)] as const), // as const: um par
  ...TIPOS_DE_BASE.map((tipo) => [`base ${tipo}`, (novoId: () => string) => umaBase(tipo, novoId)] as const), // as const: um par
  ...TIPOS_DE_MEGA.map((tipo) => [`mega ${tipo}`, (novoId: () => string) => umaMega(tipo, novoId)] as const), // as const: um par
]

describe('levar o lugar inteiro', () => {
  it.each(TODOS)('%s: vai com tudo o que o mestre mexeu, e o resto do mapa fica', { timeout: 60_000 }, (_nome, por) => {
    let n = 0
    const { map: posto, ref } = por(() => `p${(n += 1)}`)
    const recem = achado(posto, ref)
    const deNovo = levado(posto, ref, PASSO, false)
    if (deNovo === null) throw new Error('não levou')
    expect(mexidas(deNovo, ref), 'levar não é mexer').toBe(mexidas(posto, ref))
    expect(deNovo.floor.map((p) => p.id), 'a grama por cima da areia continua por cima').toEqual(posto.floor.map((p) => p.id))

    // A mão do mestre: um objeto puxado, um apagado, um trancado, um móvel dele numa sala e uma ficha em cima de tudo.
    const objetos = recem.pecas.filter((p) => p.tipo === 'objeto' && !(recem.qual === 'lugar' && recem.registro.placa === p.id)).map((p) => p.id)
    const [puxado, apagado, trancado] = [objetos[0], objetos[1], objetos[2]]
    const sala = posto.regions.find((r) => recem.pecas.some((p) => p.id === r.id) && r.points.length === 4)
    const naSala = sala === undefined ? undefined : { x: (sala.points[0].x + sala.points[2].x) / 2, y: (sala.points[0].y + sala.points[2].y) / 2 }
    const meio = { x: (recem.caixa.minX + recem.caixa.maxX) / 2, y: (recem.caixa.minY + recem.caixa.maxY) / 2 }
    const movel = naSala === undefined ? null : { ...criarMovel('cadeira', naSala, GRADE, 'movel-dele'), ...(sala?.piso === undefined ? {} : { piso: sala.piso }) }
    const longe = criarMovel('cadeira', { x: 2 * GRADE, y: 2 * GRADE }, GRADE, 'de-longe')
    const ficha: Token = { id: 'ficha-dele', characterId: null, name: 'Ficha', image: null, size: 1, ...meio }
    const mexido: MapData = {
      ...posto, tokens: [...posto.tokens, ficha],
      props: [longe, ...posto.props.filter((p) => p.id !== apagado).map((p) => (p.id === puxado ? { ...p, x: p.x + 40 } : p.id === trancado ? { ...p, locked: true } : p)), ...(movel === null ? [] : [movel])],
    }
    const antes = achado(mexido, ref)
    expect(oQueEstaNele(mexido, antes).soltas.itens, 'a ficha espera a resposta').toEqual([{ kind: 'token', id: 'ficha-dele' }])

    for (const comAFicha of [false, true]) {
      const depois = levado(mexido, ref, PASSO, comAFicha)
      if (depois === null) throw new Error('não levou')
      expect(mexidas(depois, ref), 'o que ele mexeu continua mexido').toBe(mexidas(mexido, ref))
      const agora = achado(depois, ref)
      expect([agora.caixa.minX - antes.caixa.minX, agora.caixa.minY - antes.caixa.minY]).toEqual([PASSO.dx * GRADE, PASSO.dy * GRADE])
      // O mar que vai até a borda continua indo; todo o resto anda na mesma medida.
      const noTerreno = ([x0, y0, x1, y1]: readonly number[]): boolean => x0 >= antes.caixa.minX - 1 && y0 >= antes.caixa.minY - 1 && x1 <= antes.caixa.maxX + 1 && y1 <= antes.caixa.maxY + 1
      const soDele = pecasNoEditor(antes).filter(({ kind, id }) => kind !== 'agua' || noTerreno(caixaNoMapa(mexido, kind, id) ?? []))
      const vao: SelectionItem[] = [...soDele, ...(movel === null ? [] : [{ kind: 'prop' as const, id: 'movel-dele' }]), ...(comAFicha ? [{ kind: 'token' as const, id: 'ficha-dele' }] : [])] // as const: tipo do editor
      expect(vao.filter(({ kind, id }) => !andouCom(caixaNoMapa(mexido, kind, id), caixaNoMapa(depois, kind, id), PASSO)), 'peças que não andaram junto').toEqual([])
      if (trancado !== undefined) expect(depois.props.find((p) => p.id === trancado)?.locked, 'a trancada continua trancada').toBe(true)
      expect(depois.props.some((p) => p.id === apagado), 'a apagada não volta').toBe(false)
      expect(depois.props.find((p) => p.id === 'de-longe')).toBe(longe)
      if (!comAFicha) expect(depois.tokens.find((t) => t.id === 'ficha-dele')).toMatchObject({ x: meio.x, y: meio.y })
      expect(depois.gente?.flatMap((g) => g.mancha?.coluna ?? [])).toEqual(mexido.gente?.flatMap((g) => (g.mancha === undefined ? [] : [g.mancha.coluna + PASSO.dx])))
      expect(depois.plataformas?.map((p) => p.x)).toEqual(mexido.plataformas?.map((p) => p.x + PASSO.dx * GRADE))
    }
  })

  it.each(TODOS)('%s: a cópia nasce igual, com o que o mestre mexeu, e o primeiro fica como estava', { timeout: 60_000 }, (_nome, por) => {
    let n = 0
    const novoId = (): string => `p${(n += 1)}`
    const { map: posto, ref } = por(novoId)
    const [puxado, apagado] = achado(posto, ref).pecas.filter((p) => p.tipo === 'objeto').slice(1, 3).map((p) => p.id)
    const mexido: MapData = { ...posto, props: posto.props.filter((p) => p.id !== apagado).map((p) => (p.id === puxado ? { ...p, x: p.x + 40 } : p)) }
    const passo = { dx: 130, dy: 5 }
    const feito = copiado(mexido, ref, passo, novoId)
    if (feito === null) throw new Error('não copiou')
    const [antes, nova] = [achado(mexido, ref), achado(feito.map, feito.ref)]
    expect([mexidas(feito.map, ref), mexidas(feito.map, feito.ref)]).toEqual([mexidas(mexido, ref), mexidas(mexido, ref)])
    expect(nova.pecas.map((p) => p.tipo)).toEqual(antes.pecas.map((p) => p.tipo))
    const eram = new Set(antes.pecas.map((p) => p.id))
    expect(nova.pecas.filter((p) => p.tipo !== 'relevo' && eram.has(p.id)), 'números repetidos').toEqual([])
    for (const lista of ['walls', 'regions', 'props', 'stairs'] as const) expect(feito.map[lista].slice(0, mexido[lista].length), lista).toEqual(mexido[lista]) // as const: nomes de campo
    // O que se vê é a pilha de materiais de cada andar, do mais baixo ao mais alto.
    const pilhaDe = ({ floor }: MapData, pecas: readonly { id: string }[]): Record<string, unknown[]> => {
      const pilhas: Record<string, unknown[]> = {}
      for (const p of floor.filter((f) => f.hidden !== true && f.op === 'add' && pecas.some(({ id }) => id === f.id))) {
        const faixa = `${p.piso ?? 0} ${p.noFundo === true}`
        pilhas[faixa] = [...(pilhas[faixa] ?? []).filter((m) => m !== p.material), p.material]
      }
      return pilhas
    }
    expect([pilhaDe(feito.map, antes.pecas), pilhaDe(feito.map, nova.pecas)], 'o chão dos dois empilhado igual').toEqual([pilhaDe(mexido, antes.pecas), pilhaDe(mexido, antes.pecas)])
    const [era, ficou] = [pecasNoEditor(antes), pecasNoEditor(nova)]
    const fora = era.filter(({ kind, id }, i) => kind !== 'agua' && !andouCom(caixaNoMapa(mexido, kind, id), caixaNoMapa(feito.map, kind, ficou[i].id), passo))
    expect(fora, 'peças fora do lugar na cópia').toEqual([])
  })
})
