/**
 * A ERUPÇÃO, medida a cada 0,1 s por três voltas do ciclo, sem desenhar: o gráfico do movimento vira conta. A mesma pedra tem de cair no
 * mesmo lugar e na mesma hora nas duas telas, embora a jogadora receba só alguns blocos.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { ErupcaoNaTela, EscolhasDaErupcao } from '../types/mapa/vulcao'
import { danoQueCaiNaFicha } from './danoDoCeu'
import { AJUSTE_DA_ERUPCAO, erupcoesDoAndar, estouroDaErupcao, forcaDoCiclo, lugarNoVoo, pedrasDaErupcao, type PedraDaErupcao } from './erupcao'
import { mudarErupcao, porVulcao, VULCAO_NOVO } from './relevo/vulcao'

const GRID = 64
const MEIO: readonly [number, number] = [48, 40]
const DURA = 14
const VOLTA = 40

function vulcao(muda: Partial<EscolhasDaErupcao> = {}): { readonly naTela: ErupcaoNaTela; readonly map: ReturnType<typeof createEmptyMap> } {
  const nasce = porVulcao(createEmptyMap('v', 'Vulcão', 96, 80, GRID), 0, { ...VULCAO_NOVO, raio: 18, pedras: 0, arvores: 0 }, { lugar: [...MEIO], semente: 7 })
  if (nasce.id === null) throw new Error('não nasceu')
  const { map } = mudarErupcao(nasce.map, 0, nasce.id, { duracao: DURA, intervalo: VOLTA, desde: 5000, quantasPedras: 100, ...muda })
  const [naTela] = erupcoesDoAndar(map, 0)
  if (naTela === undefined) throw new Error('não entrou em erupção')
  return { naTela, map }
}
const aberto = (): boolean => false
/** Copiada: a lista de saída é reaproveitada a cada instante. */
const em = (t: number, e: ErupcaoNaTela, abrigada: (p: { x: number; y: number }) => boolean = aberto): PedraDaErupcao[] => pedrasDaErupcao(t, e, abrigada).map((p) => ({ ...p }))
const TEMPOS = Array.from({ length: VOLTA * 3 * 10 }, (_, k) => 5 + k / 10)

describe('a erupção no tempo', () => {
  it('a pedra sai da cratera, sobe e cai no alvo, só enquanto ele explode, e nunca em lugar coberto', () => {
    const { naTela } = vulcao()
    const { boca, ciclo } = naTela
    if (boca === undefined || ciclo === undefined) throw new Error('sem boca')
    let [mais, menosNaErupcao] = [0, Infinity]
    const foraDeHora: number[] = []
    const vistas = new Map<string, PedraDaErupcao[]>()
    for (const t of TEMPOS) {
      const pedras = em(t, naTela)
      mais = Math.max(mais, pedras.length)
      const s = (t - 5) % VOLTA
      if (s > 4 && s < DURA - 3) menosNaErupcao = Math.min(menosNaErupcao, pedras.filter((p) => p.voo < 1).length)
      // Depois de um voo inteiro sem lançar nenhuma, não há pedra no ar até a próxima erupção.
      if (s > DURA + AJUSTE_DA_ERUPCAO.vooS[1] && pedras.some((p) => p.voo < 1)) foraDeHora.push(s)
      for (const p of pedras) vistas.set(`${p.vaga}|${p.ciclo}`, [...(vistas.get(`${p.vaga}|${p.ciclo}`) ?? []), p])
    }
    expect(foraDeHora, 'pedra no ar na pausa').toEqual([])
    expect(menosNaErupcao).toBeGreaterThanOrEqual(2)
    expect(mais).toBeLessThanOrEqual(AJUSTE_DA_ERUPCAO.pedrasNoMaximo)
    expect(vistas.size).toBeGreaterThan(60)
    for (const [nome, passos] of vistas) {
      const [p] = passos
      const [sai, meio, chega] = [0, 0.5, 1].map((v) => lugarNoVoo(p, v))
      expect([sai.x, sai.y, sai.altura, chega.x, chega.y, chega.altura], nome).toEqual([boca.x, boca.y, 0, p.alvoX, p.alvoY, 0])
      expect(meio.altura, nome).toBeGreaterThan(3 * GRID)
      expect(Math.hypot(p.alvoX - boca.x, p.alvoY - boca.y) / GRID, nome).toBeLessThanOrEqual(boca.raio / GRID + 26 + AJUSTE_DA_ERUPCAO.bloco)
      // O voo só anda para a frente, e a marca só envelhece.
      expect(passos.every((agora, k) => k === 0 || agora.voo + agora.desdeABatida > passos[k - 1].voo + passos[k - 1].desdeABatida), nome).toBe(true)
    }
    // Metade do mapa coberta: ali não cai nenhuma, e as outras não mudam.
    const coberto = ({ x }: { x: number }): boolean => x < MEIO[0] * GRID
    for (const t of TEMPOS.filter((_, k) => k % 60 === 0)) expect(em(t, naTela, coberto)).toEqual(em(t, naTela).filter((p) => !coberto({ x: p.alvoX })))
  })

  it('as duas telas contam a mesma pedra, a pausa é respeitada e o dano só vale ao alcance', () => {
    const { naTela, map } = vulcao()
    if (naTela.pedras === undefined || naTela.ciclo === undefined) throw new Error('sem pedras')
    // Ela vê um bloco em cada três, e a boca: nesses, tudo igual.
    const dela: ErupcaoNaTela = { ...naTela, pedras: { ...naTela.pedras, blocos: naTela.pedras.blocos.filter((_, k) => k % 3 === 0) } }
    // Sem a boca, cai no mesmo lugar e na mesma hora, mas reta: o arco apontaria para o vulcão.
    const { boca: _escondida, ...semBoca } = dela
    let comparadas = 0
    for (const t of TEMPOS.filter((_, k) => k % 20 === 0)) {
      const doMestre = new Map(em(t, naTela).map((p) => [`${p.vaga}|${p.ciclo}`, p]))
      for (const p of em(t, dela)) {
        expect(p).toEqual(doMestre.get(`${p.vaga}|${p.ciclo}`))
        comparadas += 1
      }
      for (const p of em(t, semBoca)) {
        const inteira = doMestre.get(`${p.vaga}|${p.ciclo}`)
        expect([p.alvoX, p.alvoY, p.voo]).toEqual([inteira?.alvoX, inteira?.alvoY, inteira?.voo])
        expect([p.deX, p.deY]).toEqual([p.alvoX, p.alvoY])
      }
    }
    expect(comparadas).toBeGreaterThan(200)

    // O ciclo: começa quando o mestre soltou, dura o que ele pediu e só volta no intervalo.
    const forca = (t: number): boolean => forcaDoCiclo(t, { duracao: DURA, intervalo: VOLTA, desde: 5000 }) > 0
    expect([4.9, 5.1, 18.9, 19.1, 44.9, 45.1].map(forca)).toEqual([false, true, true, false, false, true])
    expect(forcaDoCiclo(1e6, { duracao: 30, intervalo: 20, desde: 0 })).toBe(1)
    const estouros = new Set(TEMPOS.flatMap((t) => estouroDaErupcao(t, { duracao: DURA, intervalo: VOLTA, desde: 5000 })?.numero ?? []))
    expect(estouros.size).toBeGreaterThanOrEqual(3 * 6)
    expect(estouros.size).toBeLessThanOrEqual(3 * 10)

    // O dano nasce desligado e só pega quem está ao alcance.
    const ferido = vulcao({ dano: true, quantoDano: 4 }).map
    const [perto, longe] = [{ x: 60 * GRID, y: 40 * GRID }, { x: 2 * GRID, y: 2 * GRID }]
    expect([danoQueCaiNaFicha(map, perto).dano, danoQueCaiNaFicha(ferido, perto).dano, danoQueCaiNaFicha(ferido, longe).dano]).toEqual([0, 4, 0])
    // A linha da luta diz de onde ele veio: só o vulcão, só a chuva ou os dois.
    const chove = { chuvaDeFogo: { ligada: true, intensidade: 50, dano: { ligado: true, porTurno: 5 } } }
    expect([ferido, { ...map, ambiente: chove }, { ...ferido, ambiente: chove }].map((m) => danoQueCaiNaFicha(m, perto))).toEqual([
      { dano: 4, de: 'Pedras do vulcão' }, { dano: 5, de: 'Chuva de fogo' }, { dano: 9, de: 'Chuva de fogo e pedras do vulcão' },
    ])
  })
})
