/**
 * A MEMÓRIA EM BLOCOS (01/01/2027): o que a jogadora conhece é o mesmo de antes em cada situação, a mesa gravada não perde nada, e no
 * mapa grande o passo leva só o que mudou. As situações e a foto de antes estão em `memoriaDaJogadora.fixture.ts`.
 */
import { describe, expect, it } from 'vitest'
import { decodeExploration, forEachExploredRun, type ExploredWire } from '../lib/exploration'
import type { HostSessionOptions } from './hostSession'
import fotosDeAntes from './memoriaDaJogadora.antes.json'
import { abrirMesa, corredorNoMapaGrande, mapaDeOntem, PASSOS_DE_ONTEM, SITUACOES } from './memoriaDaJogadora.fixture'
import mesasDeOntem from './memoriaDaJogadora.mesasAntigas.json'

const ANTES: Readonly<Record<string, readonly string[]>> = fotosDeAntes
/** Um quarto de quadrado, na grade de 50 px dos mapas do teste. */
const CASA = 12.5

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Todo explorado guardado dentro de `v`, pelo caminho de nomes até ele (a ordem das listas muda com o uso). */
function exploradosEm(v: unknown, caminho = ''): Map<string, unknown> {
  if (Array.isArray(v)) return new Map(v.flatMap((item, i) => [...exploradosEm(item, `${caminho}/${ehObjeto(item) ? `${String(item.name ?? item.mapId ?? i)}#${String(item.piso ?? '')}` : i}`)]))
  if (!ehObjeto(v)) return new Map()
  if (typeof v.cell === 'number' && typeof v.rings === 'string') return new Map([[caminho, v]])
  return new Map(Object.entries(v).flatMap(([campo, valor]) => [...exploradosEm(valor, `${caminho}/${campo}`)]))
}

/** As casas vistas, em quartos de quadrado, seja qual for o tamanho da casa no fio. */
function quartosVistos(fio: unknown): Set<string> {
  const exp = decodeExploration(fio)
  if (exp === null) throw new Error('explorado que não se lê')
  const vezes = exp.cell / CASA
  const vistos = new Set<string>()
  forEachExploredRun(exp, (linha, de, ate) => {
    for (let y = linha * vezes; y < (linha + 1) * vezes; y += 1) for (let x = de * vezes; x < ate * vezes; x += 1) vistos.add(`${x},${y}`)
  })
  return vistos
}

/** O fio de ontem como o programa o gravava: o arquivo do teste guarda os trechos acesos no lugar do texto do bitset. */
function comoFoiGravado(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(comoFoiGravado)
  if (!ehObjeto(v)) return v
  const { trechos, ...resto } = v
  if (!Array.isArray(trechos)) return Object.fromEntries(Object.entries(v).map(([campo, valor]) => [campo, comoFoiGravado(valor)]))
  const [cols, rows] = [Number(resto.cols), Number(resto.rows)]
  const bytes = new Uint8Array(Math.ceil((cols * rows) / 8))
  for (const [linha, de, ate] of trechos as readonly (readonly [number, number, number])[]) for (let i = linha * cols + de; i < linha * cols + ate; i += 1) bytes[i >> 3] |= 1 << (i & 7) // as: o arquivo do teste só tem trechos de três números
  return { ...resto, bits: Buffer.from(bytes).toString('base64') }
}

type Guardada = Required<Pick<HostSessionOptions, 'restoreSeats' | 'restoreExploration' | 'restoreNevoaDoGrupo'>>

/** As letras das casas de um explorado no fio, sem os contornos: é o que cresce com o que ela anda. */
const letrasDasCasas = (fio: ExploredWire | undefined): number => (fio === undefined || !('blocos' in fio) ? Infinity : JSON.stringify(fio.blocos).length)

describe('a memória da jogadora em blocos', () => {
  it('em cada situação ela conhece o mesmo de antes, e no mapa grande lembra também o corredor estreito', () => {
    expect(Object.keys(SITUACOES).sort()).toEqual(Object.keys(ANTES).sort())
    for (const [nome, joga] of Object.entries(SITUACOES)) expect(joga(), nome).toEqual(ANTES[nome])

    const mesa = abrirMesa(corredorNoMapaGrande([20_100, 20_048]))
    for (let x = 20_200; x <= 21_900; x += 100) mesa.passo(corredorNoMapaGrande([x, 20_048]))
    mesa.passo(corredorNoMapaGrande([10_000, 10_000]))
    // O contorno do que ela viu também guarda o corredor, mas tem teto e enche: o que fica até o fim são as casas.
    const vistos = quartosVistos(mesa.tela('ana')?.explored)
    const meio = Math.floor(20_048 / CASA)
    for (let x = 20_100; x < 21_900; x += CASA) expect(vistos.has(`${Math.floor(x / CASA)},${meio}`), `corredor em ${x}`).toBe(true)
  })

  it('a mesa gravada antes dos blocos volta com tudo o que já tinha sido visto', () => {
    expect(mesasDeOntem.map((m) => m.lado)).toEqual([200, 500, 1000])
    for (const { lado, seats, exploration, grupo } of mesasDeOntem) {
      const [restoreExploration, restoreNevoaDoGrupo] = [comoFoiGravado(exploration), comoFoiGravado(grupo)]
      const guardada = { restoreSeats: seats, restoreExploration, restoreNevoaDoGrupo } as Guardada // as: é o que a própria sessão gravou, lido do arquivo
      const mapa = mapaDeOntem(lado, [-12, -5, 1])
      const mesa = abrirMesa(mapa, undefined, guardada, 600)
      mesa.passo(mapa)
      const agora = exploradosEm({ exploration: mesa.s.savedExploration(), grupo: mesa.s.savedGroupFog() })
      const deOntem = exploradosEm({ exploration: restoreExploration, grupo: restoreNevoaDoGrupo })
      expect(deOntem.size).toBeGreaterThan(PASSOS_DE_ONTEM.length)
      for (const [onde, fio] of deOntem) {
        const hoje = quartosVistos(agora.get(onde))
        const antes = quartosVistos(fio)
        expect([...antes].filter((casa) => !hoje.has(casa)), `mapa de ${lado}: ${onde}`).toEqual([])
      }
    }
  })

  it('500 passos no mapa grande: cada um leva no máximo 4 KB da memória, e ela cresce com o caminho, não com o mapa', () => {
    const TETO_POR_PASSO = 4096
    const andar = (lado: number, passos: number): { mesa: ReturnType<typeof abrirMesa>; letras: number[] } => {
      const em = (passo: number) => ({ ...corredorNoMapaGrande([1_000 + passo * 50, 5_000 + Math.round(Math.sin(passo / 20) * 600)]), width: lado, height: lado })
      const mesa = abrirMesa(em(0))
      mesa.passo(em(0))
      const letras: number[] = []
      for (let passo = 1; passo <= passos; passo += 1) {
        mesa.passo(em(passo))
        letras.push(letrasDasCasas(mesa.tela('ana')?.explored))
      }
      return { mesa, letras }
    }
    const { mesa, letras } = andar(1000, 500)
    const remendos = mesa.fio.flatMap((m) => (m.type === 'patch' ? [JSON.stringify(m.exploredEdits ?? m.explored ?? '').length] : []))
    expect(remendos.length).toBeGreaterThanOrEqual(500)
    expect(Math.max(...remendos)).toBeLessThanOrEqual(TETO_POR_PASSO)
    // O dobro do caminho, mais ou menos o dobro da memória; e o mesmo caminho num mapa 16 vezes menor ocupa o mesmo.
    expect(letras[499] / letras[249]).toBeGreaterThan(1.6)
    expect(letras[499] / letras[249]).toBeLessThan(2.4)
    expect(andar(250, 150).letras[149]).toBe(letras[149])
  }, 60_000)
})
