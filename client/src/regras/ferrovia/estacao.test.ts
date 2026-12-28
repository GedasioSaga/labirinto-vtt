/**
 * O TREM NA ESTAÇÃO (28/12/2026): em 200 linhas sorteadas (com ponta, em volta e emendadas, algumas desenhadas ao contrário), metrô e carga
 * param em toda estação do caminho, com o meio do trem nela, abrem só a porta da plataforma, esperam o tempo escolhido e seguem. A beira do
 * piso, na reta e na curva, fica longe o bastante dos carros para quem espera nela não contar como gente no trilho.
 */
import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../../types/map'
import type { Estacao } from '../../types/mapa/estacoes'
import type { Trilho } from '../../types/mapa/ferrovia'
import type { LinhaComTrem, TipoDeVagao, Vagao } from '../../types/mapa/trens'
import { cabeNaLinha, FOLGA_DA_PONTA, pontasNoPercurso, posicionar, sDentroDaLinha } from './composicao'
import { fecharJa, paradasDoPercurso, podeEntrar, portasAbertas, type ParadaDoPercurso } from './estacao'
import { folgaDoCarro, RASPA } from './naFrente'
import { daquiDoPercurso, percursoDoTrem, type Percurso } from './percurso'
import { fichaNaConta, pecasDaEstacao } from './plataforma'
import { passoDoTrem, tremParado, type EstadoDoTrem, type JeitoDoTrem } from './trem'

const G = 50
const LINHAS = 200
const PARADAS_POR_LINHA = 5
/** Abrir e fechar, no metrô. */
const PORTAS_S = 3

function sorteio(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const entre = (r: () => number, a: number, b: number): number => a + r() * (b - a)

function oval(r: () => number): RegionPoint[] {
  const [a, b, fase, torto] = [entre(r, 16, 26), entre(r, 16, 26), entre(r, 0, 6), entre(r, 0, 0.06)]
  const n = Math.round((Math.PI * (a + b)) / 4)
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI
    const q = 1 + torto * Math.sin(3 * t + fase)
    return { x: (40 + Math.cos(t) * a * q) * G, y: (40 + Math.sin(t) * b * q) * G }
  })
}

function serpente(r: () => number): RegionPoint[] {
  const [onda, fase] = [entre(r, 0, 4), entre(r, 0, 6)]
  return Array.from({ length: Math.round(entre(r, 24, 34)) }, (_, i) => ({ x: (2 + i * 4) * G, y: (30 + onda * Math.sin(i / 3.2 + fase)) * G }))
}

const BITOLA: Readonly<Record<LinhaComTrem, number>> = { carga: 1.4, metro: 1.1 }

function linhas(r: () => number, tipo: LinhaComTrem, volta: boolean, emendada: boolean): Trilho[] {
  const pontos = volta ? oval(r) : serpente(r)
  const nova = (id: string, dela: RegionPoint[], anel = false): Trilho => ({ id, tipo, bitola: BITOLA[tipo], pontos: dela, ...(anel ? { anel: true as const } : {}) })
  if (!emendada) return [nova('l', pontos, volta)]
  const todos = volta ? [...pontos, pontos[0]] : pontos
  const meio = Math.round(todos.length / 2)
  // A segunda metade, desenhada de trás para a frente.
  return [nova('p0', todos.slice(0, meio + 1)), nova('p1', todos.slice(meio).reverse())]
}

function carros(r: () => number, tipo: LinhaComTrem): Vagao[] {
  const meio = Math.floor(entre(r, 1, 4))
  const fila: TipoDeVagao[] = tipo === 'metro' ? ['metroPonta', ...Array.from({ length: meio }, () => 'metro' as const), 'metroCauda'] : ['diesel', ...Array.from({ length: meio }, () => 'tanque' as const)]
  return fila.map((t, i) => ({ id: `v${i}`, tipo: t }))
}

/** De três em três casas pelo menos, em lugares sorteados do percurso. */
function estacoes(r: () => number, percurso: Percurso, trilhos: readonly Trilho[]): Estacao[] {
  const lugares: number[] = []
  for (let k = 0; k < 12 && lugares.length < 4; k += 1) {
    const s = r() * percurso.linha.total
    if (lugares.every((l) => Math.abs(l - s) > 3 * G)) lugares.push(s)
  }
  return lugares.flatMap((s, i): Estacao[] => {
    const la = daquiDoPercurso(percurso, trilhos, s, 1, G)
    return la === null ? [] : [{ id: `e${i}`, nome: `Estação ${i}`, trilho: la.trilho, pos: la.pos, lado: r() < 0.5 ? 1 : -1, esperaS: Math.round(entre(r, 3, 9)) }]
  })
}

/**
 * A ordem certa, contada à parte: a mais perto para o lado em que ele anda; sem nenhuma, ele volta dali, ou da ponta da linha quando o trem
 * inteiro ainda cabe adiante. `margem`: do meio do trem parado na ponta até ela.
 */
function seguinte(paradas: readonly ParadaDoPercurso[], { linha: { fechada, total } }: Percurso, onde: number, sentido: 1 | -1, jaForam: readonly string[], metade: number, margem: number): { parada: ParadaDoPercurso; sentido: 1 | -1 } {
  const adiante = (para: 1 | -1, fora: readonly string[], de = onde): ParadaDoPercurso | undefined =>
    paradas
      .filter((p) => !fora.includes(p.id) && (fechada || (p.s - de) * para >= -1))
      .map((p) => ({ p, longe: fechada ? (((p.s - de) * para) % total + total) % total : (p.s - de) * para }))
      .sort((a, b) => a.longe - b.longe)[0]?.p
  const reto = adiante(sentido, jaForam)
  if (reto !== undefined) return { parada: reto, sentido }
  if (fechada) return { parada: paradas[0], sentido }
  const volta: 1 | -1 = sentido === 1 ? -1 : 1
  const naPonta = sentido === 1 ? total - margem : margem
  const atras = Math.abs(naPonta - onde) >= 2 * metade ? adiante(volta, [], naPonta) : adiante(volta, jaForam)
  // Uma estação só: ele vai até a outra ponta e volta a ela.
  return atras === undefined ? { parada: paradas[0], sentido } : { parada: atras, sentido: volta }
}

describe('o trem na estação', () => {
  it(`em ${LINHAS} linhas, para em todas com o meio do trem nelas, abre a porta certa e espera o tempo certo`, () => {
    const pior = { erro: 0, espera: 0, beira: Infinity }
    let [perdidas, abertaAndando, portaErrada, chegadas] = [0, 0, 0, 0]
    for (let i = 0; i < LINHAS; i += 1) {
      const r = sorteio(4100 + i)
      const tipo: LinhaComTrem = i % 2 === 0 ? 'metro' : 'carga'
      const trilhos = linhas(r, tipo, i % 3 !== 1, i % 4 > 1)
      const percurso = percursoDoTrem(trilhos, trilhos[Math.floor(r() * trilhos.length)].id, G)
      if (percurso === null) throw new Error('sem percurso')
      const vagoes = carros(r, tipo)
      while (!cabeNaLinha(percurso, vagoes, G)) vagoes.splice(1, 1)
      const delas = estacoes(r, percurso, trilhos)
      const paradas = paradasDoPercurso(percurso, trilhos, delas, G)
      expect(paradas).toHaveLength(delas.length)
      const rumo = r() < 0.5 ? 1 : -1
      const jeito: JeitoDoTrem = { vagoes, velocidade: entre(r, 2, 10), esperaS: 1, paradas }
      let estado: EstadoDoTrem = { ...tremParado(sDentroDaLinha(percurso, vagoes, r() * percurso.linha.total, rumo, G), rumo), marcha: 2 }
      const meioDe = (e: EstadoDoTrem): { meio: number; metade: number } => {
        const { nariz, cauda } = pontasNoPercurso(posicionar(percurso, vagoes, e.s, e.rumo, G), e.rumo)
        return { meio: (nariz + cauda) / 2, metade: Math.abs(nariz - cauda) / 2 }
      }
      let sentido: 1 | -1 = rumo
      let onde = meioDe(estado).meio
      let jaForam: string[] = []
      let desdeQue: number | null = null
      let quantas = 0
      for (let tique = 0; tique < 20_000 && quantas < PARADAS_POR_LINHA; tique += 1) {
        const dt = entre(r, 0.05, 1)
        const { estado: novo, fatos } = passoDoTrem(estado, jeito, percurso, dt, null, G)
        if (desdeQue !== null) desdeQue += dt
        if (fatos.includes('saiu') && desdeQue !== null) {
          const certa = (paradas.find((p) => p.id === estado.naEstacao?.id)?.esperaS ?? 0) + (tipo === 'metro' ? PORTAS_S : 0)
          // Um tique para chegar e um para sair: é o tanto que a conta de fora não vê.
          pior.espera = Math.max(pior.espera, Math.abs(desdeQue - certa) - 1.05)
          desdeQue = null
        }
        estado = novo
        if (portasAbertas(estado.naEstacao) !== 0 && estado.v !== 0) abertaAndando += 1
        if (!fatos.includes('chegou') || estado.naEstacao === null) continue
        desdeQue = 0
        quantas += 1
        chegadas += 1
        const { meio, metade } = meioDe(estado)
        const { total, fechada } = percurso.linha
        const margem = metade + FOLGA_DA_PONTA * G
        const esperada = seguinte(paradas, percurso, onde, sentido, jaForam, metade, margem)
        const { id } = estado.naEstacao
        if (id !== esperada.parada.id) perdidas += 1
        sentido = estado.rumo * estado.dir === 1 ? 1 : -1
        const s = paradas.find((p) => p.id === id)?.s ?? NaN
        const alvo = fechada ? s : Math.min(total - margem, Math.max(margem, s))
        const longe = fechada ? Math.abs((((meio - alvo) % total) + total * 1.5) % total - total / 2) : Math.abs(meio - alvo)
        pior.erro = Math.max(pior.erro, longe / G)
        // Duas estações além da ponta param o trem no mesmo lugar: nenhuma das duas conta de novo.
        jaForam = !fechada && Math.abs(alvo - onde) < G ? [...jaForam, id ?? ''] : [id ?? '']
        onde = alvo
        const estacao = delas.find((e) => e.id === id)
        const pecas = estacao === undefined ? null : pecasDaEstacao(estacao, trilhos, G)
        const placa = pecas?.placa ?? null
        const poses = posicionar(percurso, vagoes, estado.s, estado.rumo, G)
        for (const { forma } of pecas?.pedacos ?? []) {
          const naBeira = fichaNaConta({ trilhos, estacoes: delas, grid: G }, percurso.piso, { id: 'f', size: 1, x: (forma[0] + forma[2]) / 2, y: (forma[1] + forma[3]) / 2 })
          for (const pose of poses) pior.beira = Math.min(pior.beira, folgaDoCarro(pose, naBeira) / G)
        }
        const perto = [...poses].sort((a, b) => Math.hypot(a.x - (placa?.x ?? 0), a.y - (placa?.y ?? 0)) - Math.hypot(b.x - (placa?.x ?? 0), b.y - (placa?.y ?? 0)))[0]
        if (placa === null || perto === undefined || !podeEntrar(perto, placa, portasAbertas(estado.naEstacao))) portaErrada += 1
        // Quem está do outro lado do carro não entra.
        else if (podeEntrar(perto, { x: 2 * perto.x - placa.x, y: 2 * perto.y - placa.y }, portasAbertas(estado.naEstacao))) portaErrada += 1
      }
    }
    expect({ perdidas, abertaAndando, portaErrada, chegadas }).toEqual({ perdidas: 0, abertaAndando: 0, portaErrada: 0, chegadas: LINHAS * PARADAS_POR_LINHA })
    expect(pior.erro).toBeLessThanOrEqual(0.1)
    expect(pior.espera).toBeLessThanOrEqual(0)
    expect(pior.beira).toBeGreaterThanOrEqual(RASPA)

    // Sem marcha o mestre segura o trem com as portas abertas; mandando fechar, ele sai sem esperar o resto.
    const reta: Trilho = { id: 'reta', tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: 101 }, (_, i) => ({ x: i * G, y: 0 })) }
    const caminho = percursoDoTrem([reta], 'reta', G)
    if (caminho === null) throw new Error('sem percurso')
    const jeito: JeitoDoTrem = { vagoes: carros(() => 0, 'metro'), velocidade: 6, paradas: paradasDoPercurso(caminho, [reta], [{ id: 'c', nome: 'Central', trilho: 'reta', pos: 60, lado: 1, esperaS: 20 }], G) }
    let estado: EstadoDoTrem = { ...tremParado(40 * G, 1), marcha: 2 }
    const andar = (segundos: number): string[] =>
      Array.from({ length: Math.round(segundos * 5) }).flatMap(() => {
        const passo = passoDoTrem(estado, jeito, caminho, 0.2, null, G)
        estado = passo.estado
        return passo.fatos
      })
    expect(andar(20)).toContain('chegou')
    estado = { ...estado, marcha: 0 }
    andar(60)
    expect(portasAbertas(estado.naEstacao)).toBe(1)
    if (estado.naEstacao === null) throw new Error('o trem não ficou na estação')
    estado = { ...estado, marcha: 2, naEstacao: fecharJa(estado.naEstacao, true) }
    expect(portasAbertas(estado.naEstacao)).toBe(0)
    expect(andar(2)).toEqual([])
    expect(andar(0.6)).toEqual(['saiu', 'partiu'])
  })
})
