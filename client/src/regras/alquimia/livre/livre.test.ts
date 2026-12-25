import { describe, expect, it } from 'vitest'
import { lerMecanica } from '../../../lib/batalha/mecanica/modelo'
import { LISTA_DA_FABRICA } from '../../../lib/condicoes/fabrica'
import { AGUA, GESTOS_DA_PLANTA, type GestoDaPlanta, type IngredienteNaMesa } from '../bancadaLivre'
import { INGREDIENTES } from '../tabela'
import type { AlquimiaDoGrupo } from '../grupo'
import { anotarNoCaderno, cadernoNaTela, PAGINAS_DO_CADERNO } from './caderno'
import { falhaDaMistura, frascoDaMistura, misturar, type ResultadoDaMistura } from './misturar'
import { POR_DENTRO, porDentroDe } from './porDentro'

/**
 * A MISTURA LIVRE contra o texto do DESENHO.md: os números daqui são os da tabela "Metas em número", escritos antes do código.
 */

const PLANTAS = INGREDIENTES.filter(({ id }) => id !== AGUA).map(({ id }) => id)
const certo = (id: string): IngredienteNaMesa => ({ id, gesto: id === AGUA ? null : (porDentroDe(id)?.gesto ?? null) })
const mistura = (...ids: string[]): ResultadoDaMistura => misturar(ids.map(certo))
const combina = (n: number, de: readonly string[]): string[][] => (n === 0 ? [[]] : de.flatMap((id, i) => combina(n - 1, de.slice(i + 1)).map((resto) => [id, ...resto])))

const curaDe = ({ mecanica }: ResultadoDaMistura): number => (mecanica?.efeitos ?? []).reduce((soma, efeito) => (efeito.tipo === 'cura' && efeito.recurso === 'hp' && 'fixo' in efeito.quanto ? soma + efeito.quanto.fixo : soma), 0)

/** O dano por turno que a condição de fábrica faz, vezes os turnos do frasco. */
const danoDe = ({ mecanica }: ResultadoDaMistura): number =>
  (mecanica?.efeitos ?? []).reduce((soma, efeito) => {
    if (efeito.tipo !== 'selo' || typeof efeito.duracao !== 'number' || efeito.natureza !== 'debuff') return soma
    const pecas = LISTA_DA_FABRICA.find(({ nome }) => nome === efeito.nome)?.pecas ?? []
    return soma + pecas.reduce((total, peca) => (peca.tipo === 'vez' && peca.recurso !== 'sp' ? total + (peca.v ?? 0) : total), 0) * efeito.duracao
  }, 0)

const fracao = (lista: readonly ResultadoDaMistura[], tipo: ResultadoDaMistura['tipo']): number => (100 * lista.filter((r) => r.tipo === tipo).length) / lista.length

describe('alquimia livre: as seis regras', () => {
  it('as três do dono saem com o nome e o número dele, e cada regra faz o que o desenho diz', () => {
    expect(mistura('vitalis', AGUA)).toMatchObject({ nome: 'Fórmula de Recuperação', itemId: 'alq_formula_de_recuperacao', mecanica: { efeitos: [{ tipo: 'cura', quanto: { fixo: 150 } }] } })
    expect(mistura('amarelo', 'purifica')).toMatchObject({ nome: 'Antídoto', itemId: 'alq_antidoto', mecanica: { efeitos: [{ tipo: 'tirarSelos', quais: { nomes: ['Envenenado'] } }] } })
    expect(mistura('liana', AGUA)).toMatchObject({
      nome: 'Gás Paralisante', forma: 'Bomba de gás', tipo: 'util',
      mecanica: { alvo: { quem: 'todos', forma: { tipo: 'raio', casas: 1 } }, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Paralisado', duracao: 1 }] },
    })
    // 1: o gesto errado solta só a mania; tudo errado é gosma.
    expect(misturar([{ id: 'vitalis', gesto: 'moer' }, certo(AGUA)])).toMatchObject({ pagina: 'f:gosma', forma: 'Gosma', tipo: 'ruim' })
    expect(misturar([certo('vitalis'), { id: 'olho', gesto: 'ferver' }, certo(AGUA)])).toMatchObject({ pagina: 'c:vitalis', tipo: 'estranho' })
    // 2: opostas somem; a terceira sobra pela metade.
    expect(mistura('solar', 'aquatica')).toMatchObject({ pagina: 'f:fumaca', tipo: 'ruim' })
    expect(curaDe(mistura('solar', 'aquatica', 'vitalis'))).toBeLessThan(curaDe(mistura('vitalis')))
    // 3: o torpor vira do avesso. 5: de frente na roda, fica a mania.
    expect(mistura('olho', 'sono', AGUA)).toMatchObject({ nome: 'Gás Cegante', pagina: 'e:olho', tipo: 'util' })
    expect(mistura('vitalis', 'lunar', AGUA)).toMatchObject({ nome: 'Seiva Lunar', tipo: 'estranho' })
    // 6: a Flor Branca reforça o que cura e o que derruba, e a água abre a planta.
    expect(curaDe(mistura('vitalis', 'branca', AGUA))).toBe(225)
    expect(mistura('liana', 'branca', AGUA).mecanica).toMatchObject({ teste: { tipo: 'resistencia', cd: { fixo: 14 } }, efeitos: [{ duracao: 2 }] })
    expect(curaDe(mistura('vitalis'))).toBe(105)
    // O mestre muda o número e desliga a face.
    expect(curaDe(misturar([certo('vitalis'), certo('branca'), certo(AGUA)], { numeros: { 'vitalis.hp': 200 } }))).toBe(300)
    expect(misturar([certo('rubra'), certo(AGUA)], { desligados: ['rubra.clara'] }).faz).toContain('o mestre decide')
  })

  it('as metas: nada sem resultado, quantos são, úteis, estranhos e ruins, e nenhum frasco dominante', () => {
    const pares = combina(2, PLANTAS).map((ids) => mistura(...ids))
    const trios = combina(3, PLANTAS).map((ids) => mistura(...ids))
    const comAgua = [...combina(1, PLANTAS), ...combina(2, PLANTAS)].map((ids) => mistura(...ids, AGUA))
    const todos = [...combina(1, PLANTAS).map((ids) => mistura(...ids)), ...pares, ...trios, ...comAgua]
    const jeito = (r: ResultadoDaMistura): string => `${r.nome}|${r.faz}`
    const conta = {
      semResultado: todos.filter((r) => r.nome === '' || r.faz === '').length,
      umaOuDuas: new Set([...combina(1, PLANTAS).map((ids) => mistura(...ids)), ...pares].map(jeito)).size,
      tres: new Set(trios.map(jeito)).size,
      pares: [fracao(pares, 'util'), fracao(pares, 'estranho'), fracao(pares, 'ruim')].map(Math.round),
      trios: [fracao(trios, 'util'), fracao(trios, 'estranho'), fracao(trios, 'ruim')].map(Math.round),
      curaMaior: Math.max(...todos.map(curaDe)),
      danoDeUma: Math.max(...PLANTAS.map((id) => danoDe(mistura(id, 'liana', AGUA)))),
      danoMaior: Math.max(...todos.map(danoDe)),
    }
    expect(conta.semResultado).toBe(0)
    expect(conta.umaOuDuas).toBeGreaterThanOrEqual(90)
    expect(conta.tres).toBeGreaterThanOrEqual(250)
    const naFaixa = (valores: readonly number[], faixas: readonly (readonly [number, number])[]): boolean => valores.every((v, i) => v >= faixas[i][0] && v <= faixas[i][1])
    expect([conta.pares, naFaixa(conta.pares, [[70, 82], [14, 24], [3, 8]])]).toEqual([conta.pares, true])
    expect([conta.trios, naFaixa(conta.trios, [[45, 62], [35, 50], [1, 6]])]).toEqual([conta.trios, true])
    expect(conta.curaMaior).toBeLessThanOrEqual(240)
    expect(conta.danoMaior).toBeLessThanOrEqual(conta.danoDeUma * 1.6)

    // A cura por planta gasta nunca passa da Fórmula; e o frasco simples não ganha em tudo de um que gasta mais.
    const mesas = [1, 2, 3].flatMap((n) => combina(n, [...PLANTAS, AGUA])).filter((ids) => ids.some((id) => id !== AGUA))
    const feitos = mesas.map((ids) => ({ ids, plantas: ids.filter((id) => id !== AGUA), r: mistura(...ids) }))
    expect(feitos.filter(({ plantas, r }) => curaDe(r) / plantas.length > 150).map(({ ids }) => ids.join('+'))).toEqual([])
    const vetor = ({ mecanica, luz }: ResultadoDaMistura): Map<string, number> => {
      const v = new Map<string, number>(luz === undefined ? [] : [['luz', luz.alcanceEmCasas]])
      v.set('acao', mecanica?.acao === 'completa' ? 0 : 1)
      if (mecanica?.alvo.forma.tipo === 'raio') v.set('area', 1)
      for (const e of mecanica?.efeitos ?? []) {
        if (e.tipo === 'cura' && 'fixo' in e.quanto) v.set(e.recurso, e.quanto.fixo)
        if (e.tipo === 'tirarSelos') for (const nome of typeof e.quais === 'object' ? e.quais.nomes : [...LISTA_DA_FABRICA.map((c) => c.nome)]) v.set(`-${nome}`, 1)
        if (e.tipo === 'selo' && typeof e.duracao === 'number') v.set(`+${e.nome}`, e.duracao)
        if (e.tipo === 'aMao') v.set(e.texto, 1)
      }
      return v
    }
    const uteis = feitos.filter(({ r }) => r.tipo === 'util').map((feito) => ({ ...feito, v: vetor(feito.r) }))
    const dominados = uteis.filter((b) => uteis.some((a) => a !== b && a.ids.length < b.ids.length && a.ids.every((id) => b.ids.includes(id)) && [...b.v].every(([chave, valor]) => (a.v.get(chave) ?? 0) >= valor)))
    expect(dominados.map(({ ids }) => ids.join('+'))).toEqual([])

    // Toda peça passa no leitor da batalha, inteira e fraca, e nenhum texto passa do teto do item.
    const ruins = feitos.flatMap(({ ids, r }) => (['boa', 'fraca'] as const).map((qualidade) => ({ ids, item: frascoDaMistura(r, qualidade, null) }))).filter(({ item }) => item.efeito !== undefined && lerMecanica(item.efeito.mecanica).tipo !== 'pecas')
    expect(ruins.map(({ ids }) => ids.join('+'))).toEqual([])
    expect(new Set(feitos.map(({ r }) => r.itemId)).size).toBeGreaterThan(400)
  })

  it('o robô que joga como gente descobre em 10 misturas, e o caderno conta o que falta', () => {
    expect(PAGINAS_DO_CADERNO).toHaveLength(93)
    expect(new Set(PAGINAS_DO_CADERNO.map(({ chave }) => chave)).size).toBe(93)
    // Toda silhueta tem um caminho: a receita dela dá mesmo aquela página (o cheiro é da mão, e não da receita).
    expect(PAGINAS_DO_CADERNO.filter(({ chave, receita }) => chave !== 'f:cheiro' && misturar(receita).pagina !== chave).map(({ chave }) => chave)).toEqual([])

    const sorteio = (semente: number) => () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 2 ** 32)
    const partidas = Array.from({ length: 400 }, (_, partida) => {
      const rng = sorteio(partida + 1)
      const um = <T,>(lista: readonly T[]): T => lista[Math.floor(rng() * lista.length)]
      const mochila = [...PLANTAS].sort(() => rng() - 0.5).slice(0, 5 + Math.floor(rng() * 4))
      const feitas = new Set<string>()
      let grupo: AlquimiaDoGrupo | undefined
      let novas = 0
      let erros = 0
      for (let tentativa = 0; tentativa < 10; tentativa += 1) {
        let mesa: IngredienteNaMesa[] = []
        do {
          const plantas = [...mochila].sort(() => rng() - 0.5).slice(0, um([1, 2, 2, 2, 3]))
          const gestoDe = (id: string): GestoDaPlanta => (rng() < 0.8 ? (porDentroDe(id)?.gesto ?? 'moer') : um(GESTOS_DA_PLANTA))
          mesa = [...plantas.map((id) => ({ id, gesto: gestoDe(id) })), ...(plantas.length < 3 && rng() < 0.6 ? [certo(AGUA)] : [])]
        } while (feitas.has(mesa.map(({ id }) => id).sort().join('+')))
        feitas.add(mesa.map(({ id }) => id).sort().join('+'))
        const resultado = rng() < 1 / 12 ? falhaDaMistura('cheiro', mesa) : misturar(mesa)
        if (resultado.tipo === 'ruim') erros += 1
        const depois = anotarNoCaderno(grupo, resultado, 'Bia')
        grupo = depois.grupo
        if (depois.nova) novas += 1
      }
      return { novas, erros, faltam: Object.values(cadernoNaTela(grupo).faltam).reduce((a, b) => a + b, 0) }
    })
    const meio = (valores: number[]): number => valores.sort((a, b) => a - b)[Math.floor(valores.length / 2)]
    const conta = { novas: meio(partidas.map((p) => p.novas)), cincoOuMais: (100 * partidas.filter((p) => p.novas >= 5).length) / partidas.length, erros: meio(partidas.map((p) => p.erros)) }
    expect(conta.novas).toBeGreaterThanOrEqual(6)
    expect(conta.novas).toBeLessThanOrEqual(9)
    expect(conta.cincoOuMais).toBeGreaterThanOrEqual(95)
    expect(conta.erros).toBeGreaterThanOrEqual(1)
    expect(conta.erros).toBeLessThanOrEqual(4)
    expect(Math.min(...partidas.map((p) => p.faltam))).toBeGreaterThan(80)
    expect(POR_DENTRO).toHaveLength(15)
  })
})
