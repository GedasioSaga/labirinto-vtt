/**
 * O SOM, O AVISO E A FUMAÇA DO TIRO (25/12/2026): cada um com liga e desliga e força, na ficha do canhão. Desligado, o
 * aviso nem sai do mestre; o som e a fumaça somem na tela de cada um. Sem mexer, o tiro é o de antes, byte a byte. E o tiro
 * que cai fora da vista de quem atirou: a tela mostra o clarão, a fumaça e a bala saindo, nas 6 especialidades.
 */
import { describe, expect, it } from 'vitest'
import { parseCanhaoHostMessage } from '../../net/protocoloDoCanhao'
import { tiroParaJogadora, type TiroDoMestre } from '../../net/canhaoNoHost'
import { lerCanhaoDoArquivo, MODELOS_DO_CANHAO, resolverCanhao } from '../../regras/canhao'
import type { Prop } from '../../types/map'
import { desenharTiro, duracaoDoTiro, type TiroNaTela } from './desenhoDoTiro'
import { partituraDoTiro } from './somDoCanhao'

const G = 50
const NA_LUZ = () => true
const ATE_6_CASAS = (p: { x: number }) => p.x <= 6 * G
const inimigo = resolverCanhao({ modelo: 'muralha', lado: 'inimigo', quem: 'mestre' })
const tiro = (efeitos?: TiroDoMestre['efeitos']): TiroDoMestre => ({
  id: 't1', peca: 'p1', mapId: 'm1', modelo: 'muralha', forma: 'reta', voo: 1, area: 0.5, tremor: 2, inimigo: true, origem: { x: 0, y: 0 }, quedas: [{ x: 500, y: 0 }], ...(efeitos === undefined ? {} : { efeitos }),
})
/** O que chega à página, depois do fio. */
function naTelaDela(efeitos?: TiroDoMestre['efeitos']): TiroNaTela {
  const corte = tiroParaJogadora(tiro(efeitos), NA_LUZ, [{ x: 500, y: 0 }], G, true, false)
  const lida = parseCanhaoHostMessage(JSON.parse(JSON.stringify({ type: 'canhao.tiro', tiro: corte })))
  if (lida?.type !== 'canhao.tiro') throw new Error('o tiro não chegou')
  return { ...lida.tiro, inicio: 0 }
}

/** Um contexto 2D de mentira que anota as cores das nuvens e a força com que a placa do aviso é escrita. */
function desenhado(t: TiroNaTela, s: number) {
  const nuvens: number[] = []
  /** Até onde, em x, algo foi pintado: a bala, o jato. */
  const pintou: number[] = []
  const placas: number[] = []
  const pilha: number[] = []
  const alvo: Record<string, unknown> = { globalAlpha: 1 }
  const c = new Proxy(alvo, {
    get: (_, nome) => {
      if (nome === 'save') return () => pilha.push(Number(alvo.globalAlpha))
      if (nome === 'restore') return () => { alvo.globalAlpha = pilha.pop() }
      if (nome === 'measureText') return () => ({ width: 10 })
      if (nome === 'fillText') return () => placas.push(Number(alvo.globalAlpha))
      if (nome === 'arc') return (x: number) => pintou.push(x)
      if (nome === 'createRadialGradient' || nome === 'createLinearGradient') {
        return () => ({ addColorStop: (em: number, cor: string) => { const nuvem = /^rgba\((?:206, 200, 190|54, 48, 50|186, 170, 140), ([\d.]+)\)$/.exec(cor); if (em === 0 && nuvem !== null) nuvens.push(Number(nuvem[1])) } })
      }
      return typeof nome === 'string' && nome in alvo ? alvo[nome] : () => undefined
    },
    set: (_, nome, valor) => { alvo[String(nome)] = valor; return true },
  })
  desenharTiro(c as unknown as CanvasRenderingContext2D /* o Proxy responde a tudo o que o desenho chama */, { x: 0, y: 0, escala: 1 }, t, G, s, 'Corra!')
  return { nuvens, placas, longe: Math.max(0, ...pintou) / G }
}

describe('os efeitos do tiro', () => {
  it('sem mexer, nada novo viaja; com força, cada tela ouve e desenha na medida; desligado, some', () => {
    const deFabrica = naTelaDela(inimigo.efeitos)
    expect(deFabrica).toEqual(naTelaDela())
    expect(deFabrica).toMatchObject({ aviso: true, faixa: [expect.anything()] })
    expect(deFabrica.efeitos).toBeUndefined()

    const meio = naTelaDela({ ...inimigo.efeitos, som: 0.5, aviso: 0.5, fumaca: 0.5 })
    const inteiras = partituraDoTiro(deFabrica, 'perto', G)
    expect(inteiras.length).toBeGreaterThan(1)
    expect(partituraDoTiro(meio, 'perto', G).map((t) => t.vol)).toEqual(inteiras.map((t) => (t.vol ?? 1) / 2))
    expect([desenhado(deFabrica, 0.3).placas, desenhado(meio, 0.3).placas]).toEqual([[1], [0.5]])
    const cheia = desenhado(deFabrica, 1.4).nuvens
    expect(cheia.length).toBeGreaterThan(3)
    desenhado(meio, 1.4).nuvens.forEach((alfa, i) => expect(alfa).toBeCloseTo((cheia[i] ?? 0) / 2, 6))

    // Desligado: a queda continua a mesma, e o aviso nem sai do mestre.
    const nada = naTelaDela({ ...inimigo.efeitos, som: 0, aviso: 0, fumaca: 0 })
    expect(nada.quedas).toEqual(deFabrica.quedas)
    expect([nada.aviso, nada.faixa]).toEqual([undefined, undefined])
    expect(partituraDoTiro(nada, 'perto', G)).toEqual([])
    for (const s of [0.3, 1.4]) expect(desenhado(nada, s)).toMatchObject({ nuvens: [], placas: [] })
  })

  it('a bala que cai fora da vista de quem atirou: o clarão, a fumaça e a bala saindo, até o limite da vista, nas 6 especialidades', () => {
    for (const modelo of MODELOS_DO_CANHAO) {
      const c = resolverCanhao({ modelo, lado: 'grupo', quem: 'todos' })
      const cai = { x: 14 * G, y: 0 }
      const doMestre: TiroDoMestre = { ...tiro(), modelo, forma: c.forma, area: c.area, tremor: c.tremor, voo: 1.2, inimigo: false, quedas: Array.from({ length: c.balas }, () => cai) }
      const lida = parseCanhaoHostMessage(JSON.parse(JSON.stringify({ type: 'canhao.tiro', tiro: tiroParaJogadora(doMestre, ATE_6_CASAS, [{ x: 0, y: 50 }], G, true, true) })))
      if (lida?.type !== 'canhao.tiro') throw new Error('o tiro não chegou')
      const t: TiroNaTela = { ...lida.tiro, inicio: 0 }
      expect(JSON.stringify(lida), modelo).not.toContain(String(cai.x))
      // O jato não tem nuvem na boca: o fogo dele é o que sai.
      if (modelo !== 'jato') expect(desenhado(t, 0.1).nuvens.length, `a fumaça da boca, ${modelo}`).toBeGreaterThan(0)
      const caminho = Array.from({ length: 24 }, (_, i) => desenhado(t, i * 0.05).longe)
      expect(Math.max(...caminho), `a bala sai, ${modelo}`).toBeGreaterThan(4)
      expect(Math.max(...caminho), `e some no limite, ${modelo}`).toBeLessThan(7)
      expect(duracaoDoTiro(t)).toBeGreaterThan(t.voo)
      expect(partituraDoTiro(t, 'perto', G).map((x) => x.som), modelo).toContain(modelo)
    }
  })

  it('o arquivo guarda só o que mudou, e o lixo volta a 100%', () => {
    const lido = (efeitos: unknown) => lerCanhaoDoArquivo(JSON.parse(JSON.stringify({ id: 'p', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', efeitos } })) as Prop /* o leitor recebe o arquivo como ele vier */).canhao
    expect(lido({ som: 0.4, aviso: 1, fumaca: 0 })?.efeitos).toEqual({ som: 0.4, fumaca: 0 })
    expect(lido({ som: 'alto', aviso: -3, raio: 2 })?.efeitos).toEqual({ aviso: 0 })
    for (const nada of [undefined, null, 'x', {}, { som: 1 }]) expect(lido(nada)).toEqual({ modelo: 'muralha', lado: 'grupo', quem: 'todos' })
  })
})
