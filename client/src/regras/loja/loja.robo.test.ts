import { describe, expect, it } from 'vitest'
import type { JeitoDaLoja } from '../../types/mapa/loja'
import { agir, type GestoDela } from './agir'
import { CATALOGO, NOS_LUGARES } from './catalogo.fixture'
import { comAsMudadas, type RegrasMudadas } from './escolhas'
import { JEITOS_DA_LOJA } from './jeitos'
import { pessoaNova, type MundoDaLoja, type Mercadoria } from './mundo'
import { criarRobo, type PerfilDoRobo } from './robo.fixture'
import { chance, escolher, inteiro, sorteio, type Sorte } from './sorteio'
import { mesaDe, vitrineDe, type ComoElaLe } from './vista'

/**
 * A CONTA DA LOJA com os robôs do protótipo aprovado: as mesmas metas, a mesma quantidade de visitas. O robô lê só a vista dela. Semente fixa.
 */

const ELA = 'robo'
/** O que a tela leva para mostrar a resposta: a balança pende e o bilhete chega. */
const RESPOSTA_DA_LOJA = 750
const LUGARES = Object.values(NOS_LUGARES)
const DO_CATALOGO = new Map(CATALOGO.map((linha) => [linha[0], linha]))

function mercadorias(lugar: (typeof LUGARES)[number], r: Sorte): Mercadoria[] {
  const uma = (id: string, prateleira: string, escondida: boolean): Mercadoria[] => {
    const linha = DO_CATALOGO.get(id)
    if (linha === undefined) return []
    const [, nome, tipo, tabela, defeito] = linha
    const solto = tabela * (0.9 + r() * 0.2)
    const preco = Math.max(1, solto > 50 ? Math.round(solto / 5) * 5 : Math.round(solto))
    const qtd = preco >= 150 ? 1 : preco >= 60 ? 2 : preco >= 20 ? 2 + inteiro(r, 0, 2) : 4 + inteiro(r, 0, 4)
    return [{ id: `m-${id}`, coisa: { id, nome, tipo, ...(defeito === undefined ? {} : { defeito }) }, preco, qtd, comum: qtd, escondida, destaque: false, novidade: false, prateleira }]
  }
  return [...lugar.prateleiras.flatMap(([nome, ids]) => ids.flatMap((id) => uma(id, nome, false))), ...lugar.balcao.flatMap((id) => uma(id, lugar.prateleiras[0][0], true))]
}

function lojaCheia(qual: number, semente: number, jeito: JeitoDaLoja, regras: RegrasMudadas, bolsa: number): MundoDaLoja {
  const lugar = LUGARES[qual % LUGARES.length]
  const mundo: MundoDaLoja = {
    semente, vez: 0, dia: 1, regras: comAsMudadas(regras), fila: [], bilhetes: [], pessoas: { [ELA]: pessoaNova('Robô', bolsa, []) },
    loja: { nome: 'Loja', cenario: 'feira', porPagina: 24, jeito, humor: 58, prateleiras: lugar.prateleiras.map(([nome]) => ({ id: nome, nome })), estoque: mercadorias(lugar, sorteio(semente)), noticias: [], senha: 'corvo', recompra: [] },
  }
  return agir(mundo, ELA, { t: 'entrar' }).mundo
}

const comoElaLe = (mundo: MundoDaLoja): ComoElaLe => ({
  nomeDaLoja: 'Loja', mercadorias: new Map(mundo.loja.estoque.map((m) => [m.id, { nome: m.coisa.nome }])), vagas: new Map(mundo.pessoas[ELA].mochila.map((v) => [v.id, { nome: v.coisa.nome }])), nomeDe: () => null, compara: () => undefined,
})

function visita(perfil: PerfilDoRobo, qual: number, jeito: JeitoDaLoja, semente: number): { perdeu: boolean; poupou: number; segundos: number } {
  let mundo = lojaCheia(qual, semente, jeito, {}, 2000)
  const robo = criarRobo(perfil, semente * 31 + 7)
  let relogio = 0
  let abriu = 0
  for (let i = 0; i < 80; i++) {
    const le = comoElaLe(mundo)
    const passo = robo(vitrineDe(mundo, ELA, le), mesaDe(mundo, ELA, le))
    if (passo === null) throw new Error('o robô ficou sem o que fazer')
    relogio += passo.demora
    const depois = agir(mundo, ELA, passo.gesto)
    expect(depois.erro, passo.gesto.t).toBeNull()
    mundo = depois.mundo
    if (passo.gesto.t === 'pechinchar') abriu = relogio
    if (passo.gesto.t === 'oferecer' || passo.gesto.t === 'dizer') relogio += RESPOSTA_DA_LOJA
    const n = mundo.pessoas[ELA].negocio
    if (n !== null && n.fim !== null) return { perdeu: n.fim === 'perdeu', poupou: n.fim === 'aceito' ? (n.etiqueta - (n.valor ?? n.etiqueta)) / n.etiqueta : 0, segundos: (relogio - abriu) / 1000 }
  }
  throw new Error('a conversa não acabou em 80 gestos')
}

const visitas = (perfil: PerfilDoRobo): ReturnType<typeof visita>[] => JEITOS_DA_LOJA.flatMap((jeito) => LUGARES.flatMap((_, qual) => Array.from({ length: 20 }, (_vazio, s) => visita(perfil, qual, jeito, s + 1))))
const media = <T>(lista: readonly T[], valor: (x: T) => number): number => lista.reduce((s, x) => s + valor(x), 0) / lista.length

describe('a conta da loja, com robôs', () => {
  it('quem pechincha com calma poupa de 8% a 18% em 10 a 20 s; quem insulta ou força perde mais de 70% das vezes', () => {
    const calmas = visitas('calmo')
    const poupou = media(calmas, (v) => v.poupou)
    const segundos = media(calmas, (v) => v.segundos)
    expect(poupou).toBeGreaterThanOrEqual(0.08)
    expect(poupou).toBeLessThanOrEqual(0.18)
    expect(segundos).toBeGreaterThanOrEqual(10)
    expect(segundos).toBeLessThanOrEqual(20)
    expect(media(calmas, (v) => Number(v.perdeu))).toBeLessThan(0.05)
    for (const perfil of ['insulta', 'forca'] as const) expect(media(visitas(perfil), (v) => Number(v.perdeu)), perfil).toBeGreaterThan(0.7)
  }, 60_000)

  it('10.000 idas e voltas de compra e venda nunca dão lucro, nem para quem sabe o segredo da loja', () => {
    const r = sorteio(99)
    let voltas = 0
    const faz = (mundo: MundoDaLoja, gesto: GestoDela): MundoDaLoja => agir(mundo, ELA, gesto).mundo
    const conversa = (mundo: MundoDaLoja): MundoDaLoja['pessoas'][string]['negocio'] => mundo.pessoas[ELA].negocio
    /** Pechincha roubando: usa as falas que ajudam e oferece exatamente o segredo. */
    const melhorConversa = (antes: MundoDaLoja): MundoDaLoja => {
      let m = faz(antes, { t: 'pechinchar' })
      for (const fala of ['defeito', 'lote', 'elogio'] as const) if (fala !== 'defeito' || typeof conversa(m)?.defeito === 'string') m = faz(m, { t: 'dizer', fala })
      for (let k = 0; k < 6; k++) {
        const n = conversa(m)
        if (n === null || n.fim !== null) return m
        m = faz(m, { t: 'oferecer', valor: n.segredo })
      }
      return m
    }
    const pagar = (m: MundoDaLoja): MundoDaLoja => {
      const { conta } = mesaDe(m, ELA, comoElaLe(m))
      return faz(m, { t: 'pagar', saldo: conta.saldo })
    }
    /** A mochila volta a ser a do começo: só conta a volta que termina com as mesmas coisas. */
    const comBolsa = (m: MundoDaLoja, bolsa: number): MundoDaLoja => ({ ...m, pessoas: { [ELA]: { ...m.pessoas[ELA], bolsa, mochila: [], bandeja: { leva: [], entrega: [] } } } })
    const outroDia = (m: MundoDaLoja): MundoDaLoja => ({ ...m, dia: m.dia + 1 })
    for (const paga of [50, 80, 100]) {
      for (let s = 1; s <= 10; s++) {
        const ligadas: RegrasMudadas = { vender: { liga: true, valor: paga }, pechincha: { liga: s % 5 !== 0, valor: 30 }, escassez: { liga: true }, novidade: { liga: true }, eventos: { liga: true }, compraTudo: { liga: true }, troca: { liga: true }, recompra: { liga: true }, balcao: { liga: s % 2 === 0 } }
        let mundo = lojaCheia(s, s, JEITOS_DA_LOJA[s % JEITOS_DA_LOJA.length], ligadas, 5000)
        mundo = { ...mundo, loja: { ...mundo.loja, estoque: mundo.loja.estoque.map((m, i) => ({ ...m, novidade: i % 4 === 0 })), noticias: [{ id: 'n', nome: 'Falta', categoria: mundo.loja.estoque[0].coisa.tipo, pct: s % 3 === 0 ? 40 : -30, ligada: true }] } }
        for (let volta = 0; volta < 334; volta++) {
          const antes = mundo.pessoas[ELA].bolsa
          const temNaVitrine = mundo.loja.estoque.filter((m) => m.qtd > 0 && !m.escondida)
          const alvo = escolher(r, temNaVitrine)
          mundo = faz(mundo, { t: 'olhar', m: alvo.id })
          for (let k = inteiro(r, 1, Math.min(4, alvo.qtd)); k > 0; k--) mundo = faz(mundo, { t: 'por', m: alvo.id })
          if (chance(r, 0.7)) mundo = melhorConversa(mundo)
          mundo = pagar(mundo)
          if (chance(r, 0.3)) mundo = outroDia(mundo)
          for (let k = 0; k < 12 && mundo.pessoas[ELA].mochila.length > 0; k++) {
            const entregou = agir(mundo, ELA, { t: 'entregar', v: escolher(r, mundo.pessoas[ELA].mochila).id })
            if (entregou.erro !== null) break
            mundo = chance(r, 0.6) ? melhorConversa(entregou.mundo) : entregou.mundo
            mundo = pagar(mundo)
          }
          mundo = faz(mundo, { t: 'largar' })
          const { bolsa } = mundo.pessoas[ELA]
          expect(Number.isInteger(bolsa) && bolsa >= 0).toBe(true)
          expect(bolsa - antes, `a volta ${volta} da loja ${s}, que paga ${paga}%, com ${alvo.coisa.nome}`).toBeLessThanOrEqual(0)
          voltas++
          mundo = comBolsa(mundo, bolsa < 800 ? 5000 : bolsa)
          if (chance(r, 0.35)) mundo = outroDia(mundo)
          if (mundo.loja.estoque.every((m) => m.qtd === 0 || m.escondida)) mundo = { ...mundo, loja: { ...mundo.loja, estoque: mundo.loja.estoque.map((m) => ({ ...m, qtd: m.comum })) } }
        }
      }
    }
    expect(voltas).toBeGreaterThanOrEqual(10_000)
  }, 240_000)
})
