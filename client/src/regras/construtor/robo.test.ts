/**
 * O CONSTRUTOR IGUAL AO PROTÓTIPO APROVADO: o mesmo robô, com a mesma semente, tem de deixar a mesma cidade dos dois lados. As marcas em
 * `__fixtures__/prototipo.json` saíram do protótipo, rodado uma vez fora daqui.
 */
import { describe, expect, it } from 'vitest'
import prototipo from './__fixtures__/prototipo.json'
import { porBairro } from './bairro'
import { crescer } from './casas'
import type { Cidade } from './cidade'
import { dosDados, emDados } from './dados'
import { porQueNaoAbre } from './dadosDeFora'
import { numeros } from './gente'
import { circulo } from './indice'
import { ateOFim, cidadePronta, terrenoVazio, type TamanhoDaCidade } from './prontas'
import { conferir, marcaDaCidade, marcaDaGente, robo, type GestoDoRobo } from './robo.testkit'
import type { Casa, EstiloDaCasa } from './tipos'

const MINUTOS = 180_000
/** Com algo desfeito à espera a cidade não cresce: refazer precisa achar o lugar como estava. */
function crescerTudo(c: Cidade): void {
  if (c.mesa.desfeitos.length === 0) while (crescer(c, 200).length > 0);
}
const doLugar = ({ x, y, giro, w, d }: Casa): string => [x, y, giro, w, d].join()
const daCara = ({ andares, telhado, uso, loja, nome, pessoas }: Casa): string => JSON.stringify([andares, telhado, uso, loja, nome, pessoas])
/** Os gestos que mudam a cara da casa de propósito. */
const MUDAM_A_CARA: ReadonlySet<string> = new Set(['crescer casa', 'telhado', 'morador', 'pincel de gente'])

describe('o construtor de cidade', () => {
  it('300 gestos sorteados dão a cidade do protótipo, nada fica em cima de nada, e desfazer tudo volta ao começo', () => {
    const c = terrenoVazio(prototipo.terreno)
    const comeco = c.mesa.retrato()
    const jogar = robo(c, prototipo.semente)
    for (const [k, [qual, ok, marca]] of prototipo.gestos.entries()) {
      const nome = String(qual)
      const antes = [...c.mesa.t.casas.values()].filter((v) => v.mao || v.trancada)
      // O primeiro da lista é o terreno antes de tudo.
      const r: GestoDoRobo = k === 0 ? { nome, ok: true, apagou: [], voltou: false } : jogar()
      crescerTudo(c)
      expect([r.nome, r.ok ? 1 : 0, marcaDaCidade(c)], `gesto ${k}`).toEqual([nome, ok, marca])
      expect(conferir(c), `gesto ${k} (${nome})`).toEqual([])
      if (r.voltou) continue
      for (const v of antes.filter(({ id }) => !r.apagou.includes(id))) {
        const hoje = c.pega('casas', v.id)
        if (hoje === null) throw new Error(`gesto ${k} (${nome}): a casa ${v.id}, que ele mexeu, sumiu`)
        if (v.trancada && hoje.trancada) expect(doLugar(hoje), `gesto ${k} (${nome}): a trancada ${v.id} andou`).toBe(doLugar(v))
        if (!MUDAM_A_CARA.has(r.nome)) expect(daCara(hoje), `gesto ${k} (${nome}): a casa ${v.id} mudou de cara`).toBe(daCara(v))
      }
    }
    expect({ casas: c.mesa.t.casas.size, marca: marcaDaGente(c) }).toEqual({ casas: prototipo.gente.casas, marca: prototipo.gente.marca })
    while (c.mesa.desfazer() !== null) c.atualizarLotes()
    expect(c.mesa.retrato()).toBe(comeco)
  }, MINUTOS)

  it('a cidade pronta é a do protótipo, com a mesma gente; guardada, abre igual e segue igual, e a estragada não abre', () => {
    for (const [k, [tamanho, estilo]] of PRONTAS.entries()) {
      const { marca, gente } = prototipo.prontas[k]
      const c = terrenoVazio(prototipo.terreno)
      cidadePronta(c, SEMENTE_DA_PRONTA, tamanho, estilo)
      crescerTudo(c)
      const { casas, moradores, trabalham, faltam } = numeros(c)
      expect([marcaDaCidade(c), { casas, moradores, trabalham, faltam, marca: marcaDaGente(c) }]).toEqual([marca, gente])

      const guardada = JSON.stringify(emDados(c))
      const aberta = ateOFim(dosDados(JSON.parse(guardada)))
      expect(marcaDaCidade(aberta)).toBe(marca)
      for (const cidade of [c, aberta]) porBairro(cidade, circulo(200, 260, 24, 12), { tipo: 'simples', estilo: 'medieval', tracado: 'torto' })
      expect(marcaDaCidade(aberta)).toBe(marcaDaCidade(c))
      expect(porQueNaoAbre(JSON.parse(guardada))).toBeNull()
      for (const ruim of [guardada.replace('"ruas":', '"becos":'), guardada.replace('"versao":1', '"versao":99'), guardada.replace(/"x":[0-9.]+/, '"x":"ali"')]) expect(porQueNaoAbre(JSON.parse(ruim))).toEqual(expect.any(String))
    }
  }, MINUTOS)
})
const SEMENTE_DA_PRONTA = 7919
/** As duas do arquivo de marcas, na ordem dele. */
const PRONTAS: readonly (readonly [TamanhoDaCidade, EstiloDaCasa])[] = [['vila', 'medieval'], ['cidade', 'imperio']]
