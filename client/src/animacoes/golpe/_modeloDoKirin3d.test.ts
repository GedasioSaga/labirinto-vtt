import { describe, expect, it } from 'vitest'
import MODELO from './kirin-3d/modelo.json'
import TRACO from './kirin/traco.json'
import { GRAUS, calcularPeleDoKirin3d, lerModeloDoKirin3d, posarPontos, type ModeloDoKirin3d } from './_modeloDoKirin3d'

const modelo = lerModeloDoKirin3d(MODELO)
const { contagens, caixa } = modelo.cabecalho

/** Tolerância da compressão dos pesos (uint8 que somam 255, lidos em float32). */
const FOLGA_DOS_PESOS = 1e-5
/** Meio passo do int16 normalizado pela caixa, com sobra. */
const FOLGA_DA_CAIXA = 1e-4
const ERRO_MAXIMO_EM_REPOUSO = 1e-4
const TOLERANCIA_DO_TRACO_PX = 2
const META_DO_TRACO_PCT = 95
const ABERTURA_DA_MANDIBULA = 25 * GRAUS

function indiceDaPeca(nome: string): number {
  const indice = modelo.pecas.findIndex((peca) => peca.nome === nome)
  if (indice < 0) throw new Error(`peça ${nome} não está no modelo`)
  return indice
}

/** Maior deslocamento (em alturas do Kirin) dos pontos de linha dos traços de uma peça entre duas poses. */
function maiorDeslocamentoDaPeca(nome: string, antes: Float32Array, depois: Float32Array): number {
  const peca = indiceDaPeca(nome)
  let maior = 0
  let pontos = 0
  for (const traco of modelo.linhas.tracos) {
    if (traco.peca !== peca) continue
    for (let i = traco.inicio; i < traco.inicio + traco.quantidade; i++) {
      maior = Math.max(maior, Math.hypot(depois[i * 3] - antes[i * 3], depois[i * 3 + 1] - antes[i * 3 + 1], depois[i * 3 + 2] - antes[i * 3 + 2]))
      pontos++
    }
  }
  if (pontos === 0) throw new Error(`a peça ${nome} não tem traços`)
  return maior
}

function maiorDiferenca(a: Float32Array, b: Float32Array): number {
  let maior = 0
  for (let i = 0; i < a.length; i++) maior = Math.max(maior, Math.abs(a[i] - b[i]))
  return maior
}

function conferirPesos(pesos: Float32Array, ossos: Uint8Array, pontos: number): void {
  let piorSoma = 0
  let maiorOsso = 0
  let menorPeso = Infinity
  for (let i = 0; i < pontos; i++) {
    let soma = 0
    for (let k = 0; k < 4; k++) {
      soma += pesos[i * 4 + k]
      menorPeso = Math.min(menorPeso, pesos[i * 4 + k])
      maiorOsso = Math.max(maiorOsso, ossos[i * 4 + k])
    }
    piorSoma = Math.max(piorSoma, Math.abs(soma - 1))
  }
  expect(piorSoma).toBeLessThanOrEqual(FOLGA_DOS_PESOS)
  expect(menorPeso).toBeGreaterThanOrEqual(0)
  expect(maiorOsso).toBeLessThan(modelo.ossos.length)
}

function conferirCaixa(posicoes: Float32Array): void {
  for (let i = 0; i < posicoes.length; i++) {
    expect(posicoes[i]).toBeGreaterThanOrEqual(caixa.min[i % 3] - FOLGA_DA_CAIXA)
    expect(posicoes[i]).toBeLessThanOrEqual(caixa.max[i % 3] + FOLGA_DA_CAIXA)
  }
}

describe('modelo 3D do Kirin: o que foi lido bate com o cabeçalho', () => {
  it('as contagens batem', () => {
    expect(modelo.malha.posicoes.length).toBe(contagens.vertices * 3)
    expect(modelo.malha.normais.length).toBe(contagens.vertices * 3)
    expect(modelo.malha.uvs.length).toBe(contagens.vertices * 2)
    expect(modelo.malha.ossos.length).toBe(contagens.vertices * 4)
    expect(modelo.malha.pesos.length).toBe(contagens.vertices * 4)
    expect(modelo.malha.pecas.length).toBe(contagens.vertices)
    expect(modelo.malha.indices.length).toBe(contagens.triangulos * 3)
    expect(modelo.pecas.length).toBe(contagens.pecas)
    expect(modelo.ossos.length).toBe(contagens.ossos)
    expect(modelo.linhas.posicoes.length).toBe(contagens.pontosDeLinha * 3)
    expect(modelo.linhas.larguras.length).toBe(contagens.pontosDeLinha)
    expect(modelo.linhas.chegadas.length).toBe(contagens.pontosDeLinha)
    expect(modelo.linhas.tracos.length).toBe(contagens.tracos)
  })

  it('os traços cobrem os pontos de linha em sequência, sem buraco nem sobra', () => {
    let proximo = 0
    for (const traco of modelo.linhas.tracos) {
      expect(traco.inicio).toBe(proximo)
      expect(traco.quantidade).toBeGreaterThanOrEqual(2)
      expect(traco.peca).toBeLessThan(modelo.pecas.length)
      expect(traco.traco).toBeLessThan(TRACO.tracos.length)
      expect(traco.ordem).toBe(TRACO.tracos[traco.traco].ordem)
      expect(modelo.cabecalho.partes[traco.parte]).toBe(TRACO.tracos[traco.traco].parte)
      proximo += traco.quantidade
    }
    expect(proximo).toBe(contagens.pontosDeLinha)
  })

  it('as peças cobrem vértices e índices em sequência, e cada triângulo usa só vértices da própria peça', () => {
    let vertice = 0
    let indice = 0
    for (const [numero, peca] of modelo.pecas.entries()) {
      expect(peca.primeiroVertice).toBe(vertice)
      expect(peca.primeiroIndice).toBe(indice)
      expect(peca.indices % 3).toBe(0)
      for (let i = peca.primeiroIndice; i < peca.primeiroIndice + peca.indices; i++) {
        expect(modelo.malha.indices[i]).toBeGreaterThanOrEqual(peca.primeiroVertice)
        expect(modelo.malha.indices[i]).toBeLessThan(peca.primeiroVertice + peca.vertices)
      }
      for (let i = peca.primeiroVertice; i < peca.primeiroVertice + peca.vertices; i++) expect(modelo.malha.pecas[i]).toBe(numero)
      vertice += peca.vertices
      indice += peca.indices
    }
    expect(vertice).toBe(contagens.vertices)
    expect(indice).toBe(contagens.triangulos * 3)
  })

  it('a cavidade escura é a placa da boca e as tampas do corte', () => {
    const escuras = modelo.pecas.filter((peca) => peca.cavidade).map((peca) => peca.nome)
    expect(escuras.sort()).toEqual(['boca', 'cabeca_corte', 'mandibula_corte'])
  })

  it('os pesos somam 1 e todo índice de osso existe (malha e linhas)', () => {
    conferirPesos(modelo.malha.pesos, modelo.malha.ossos, contagens.vertices)
    conferirPesos(modelo.linhas.pesos, modelo.linhas.ossos, contagens.pontosDeLinha)
  })

  it('as posições ficam dentro da caixa, as normais são unitárias e o UV é o x, y de repouso', () => {
    conferirCaixa(modelo.malha.posicoes)
    conferirCaixa(modelo.linhas.posicoes)
    for (let i = 0; i < contagens.vertices; i++) {
      const tamanho = Math.hypot(modelo.malha.normais[i * 3], modelo.malha.normais[i * 3 + 1], modelo.malha.normais[i * 3 + 2])
      expect(Math.abs(tamanho - 1)).toBeLessThan(1e-4)
      expect(modelo.malha.uvs[i * 2]).toBe(modelo.malha.posicoes[i * 3])
      expect(modelo.malha.uvs[i * 2 + 1]).toBe(modelo.malha.posicoes[i * 3 + 1])
    }
  })

  it('larguras e chegadas voltam na escala do desenho', () => {
    let maiorLargura = 0
    for (let i = 0; i < contagens.pontosDeLinha; i++) {
      maiorLargura = Math.max(maiorLargura, modelo.linhas.larguras[i])
      expect(modelo.linhas.larguras[i]).toBeGreaterThan(0)
      expect(modelo.linhas.chegadas[i]).toBeGreaterThanOrEqual(0)
      expect(modelo.linhas.chegadas[i]).toBeLessThanOrEqual(1)
    }
    expect(maiorLargura).toBeCloseTo(modelo.cabecalho.larguraMaxima, 5)
    expect(maiorLargura).toBeCloseTo(Math.max(...TRACO.tracos.flatMap((traco) => traco.larguras)), 4)
  })

  it('ler duas vezes dá o mesmo resultado', () => {
    expect(lerModeloDoKirin3d(MODELO)).toEqual(modelo)
  })

  it('recusa versão desconhecida e buffer com tamanho errado', () => {
    expect(() => lerModeloDoKirin3d({ ...MODELO, cabecalho: { ...MODELO.cabecalho, versao: 99 } })).toThrow(/versão 99/)
    const cortado = { ...MODELO, malha: { ...MODELO.malha, pesos: MODELO.malha.pesos.slice(0, 400) } }
    expect(() => lerModeloDoKirin3d(cortado)).toThrow(/malha\.pesos/)
  })
})

describe('modelo 3D do Kirin: de frente é o desenho', () => {
  it(`>= ${META_DO_TRACO_PCT}% dos pontos do traco.json ficam a até ${TOLERANCIA_DO_TRACO_PX} px (em 1280) das linhas lidas`, () => {
    const alturaPx = TRACO.origem.alturaPx
    const { posicoes, tracos } = modelo.linhas
    let total = 0
    let perto = 0
    for (const doDesenho of TRACO.tracos) {
      for (let k = 0; k + 1 < doDesenho.pontos.length; k += 2) {
        const x = doDesenho.pontos[k]
        const y = doDesenho.pontos[k + 1]
        let menor = Infinity
        for (const traco of tracos) {
          for (let i = traco.inicio; i + 1 < traco.inicio + traco.quantidade; i++) {
            const ax = posicoes[i * 3]
            const ay = posicoes[i * 3 + 1]
            const vx = posicoes[i * 3 + 3] - ax
            const vy = posicoes[i * 3 + 4] - ay
            const quadrado = vx * vx + vy * vy
            const u = quadrado > 0 ? Math.min(1, Math.max(0, ((x - ax) * vx + (y - ay) * vy) / quadrado)) : 0
            menor = Math.min(menor, Math.hypot(x - ax - vx * u, y - ay - vy * u))
          }
        }
        total++
        if (menor * alturaPx <= TOLERANCIA_DO_TRACO_PX) perto++
      }
    }
    expect(total).toBeGreaterThan(500)
    expect((perto / total) * 100).toBeGreaterThanOrEqual(META_DO_TRACO_PCT)
  })
})

describe('modelo 3D do Kirin: ossos e pose de referência', () => {
  it('há uma raiz só, o pai vem antes do filho e a inversa do repouso desfaz o repouso', () => {
    expect(modelo.ossos.filter((osso) => osso.pai < 0).map((osso) => osso.nome)).toEqual(['raiz'])
    for (const [indice, osso] of modelo.ossos.entries()) {
      expect(osso.pai).toBeLessThan(indice)
      expect(osso.eixoDeDobra).toEqual([1, 0, 0])
      for (const eixo of ['x', 'y', 'z'] as const) expect(osso.limites[eixo][0]).toBeLessThanOrEqual(osso.limites[eixo][1])
    }
    const emRepouso = calcularPeleDoKirin3d(modelo, {})
    for (let i = 0; i < emRepouso.length; i++) expect(emRepouso[i]).toBeCloseTo(i % 16 === Math.floor((i % 16) / 4) * 5 ? 1 : 0, 9)
  })

  it('a pose de repouso devolve os pontos originais', () => {
    expect(maiorDiferenca(posarPontos(modelo, {}), modelo.linhas.posicoes)).toBeLessThanOrEqual(ERRO_MAXIMO_EM_REPOUSO)
    expect(maiorDiferenca(posarPontos(modelo, {}, 'malha'), modelo.malha.posicoes)).toBeLessThanOrEqual(ERRO_MAXIMO_EM_REPOUSO)
  })

  it('a mandíbula a 25° move as presas de baixo e não move as de cima nem as linhas da cabeça', () => {
    const repouso = posarPontos(modelo, {})
    const aberta = posarPontos(modelo, { mandibula: [ABERTURA_DA_MANDIBULA, 0, 0] })
    expect(maiorDeslocamentoDaPeca('presas_baixo', repouso, aberta)).toBeGreaterThan(0.03)
    expect(maiorDeslocamentoDaPeca('mandibula', repouso, aberta)).toBeGreaterThan(0.03)
    expect(maiorDeslocamentoDaPeca('presas_cima', repouso, aberta)).toBeLessThanOrEqual(1e-6)
    expect(maiorDeslocamentoDaPeca('cabeca', repouso, aberta)).toBeLessThanOrEqual(1e-6)
  })

  it('abrir a boca baixa a mandíbula (o eixo x é a dobra, positivo abre)', () => {
    const repouso = posarPontos(modelo, {})
    const aberta = posarPontos(modelo, { mandibula: [ABERTURA_DA_MANDIBULA, 0, 0] })
    const peca = indiceDaPeca('presas_baixo')
    let descida = 0
    let pontos = 0
    for (const traco of modelo.linhas.tracos) {
      if (traco.peca !== peca) continue
      for (let i = traco.inicio; i < traco.inicio + traco.quantidade; i++) {
        descida += repouso[i * 3 + 1] - aberta[i * 3 + 1]
        pontos++
      }
    }
    expect(descida / pontos).toBeGreaterThan(0.03)
  })

  it('a raiz leva o bicho inteiro: girar 90° em y troca x por z em todo ponto', () => {
    const girado = posarPontos(modelo, { raiz: [0, 90 * GRAUS, 0] })
    const original = modelo.linhas.posicoes
    let pior = 0
    for (let i = 0; i < contagens.pontosDeLinha; i++) {
      pior = Math.max(pior, Math.abs(girado[i * 3] - original[i * 3 + 2]), Math.abs(girado[i * 3 + 1] - original[i * 3 + 1]), Math.abs(girado[i * 3 + 2] + original[i * 3]))
    }
    expect(pior).toBeLessThanOrEqual(ERRO_MAXIMO_EM_REPOUSO)
  })

  it('dobrar o ombro não abre a emenda: vértices do corpo e da pata no mesmo lugar continuam juntos', () => {
    const posada = posarPontos(modelo, { pata_frente_dir_ombro: [20 * GRAUS, 0, 10 * GRAUS] }, 'malha')
    const maiorAfastamento = afastamentoDosVerticesQueCoincidem(modelo, 'corpo', 'pata_frente_dir', posada)
    expect(maiorAfastamento.pares).toBeGreaterThan(0)
    expect(maiorAfastamento.maior).toBeLessThanOrEqual(0.005)
  })
})

/** Pares de vértices de duas peças a menos de 0,004 um do outro em repouso: quanto eles se afastam na pose. */
function afastamentoDosVerticesQueCoincidem(lido: ModeloDoKirin3d, nomeA: string, nomeB: string, posada: Float32Array): { pares: number; maior: number } {
  const JUNTOS = 0.004
  const a = lido.pecas[indiceDaPeca(nomeA)]
  const b = lido.pecas[indiceDaPeca(nomeB)]
  const p = lido.malha.posicoes
  let pares = 0
  let maior = 0
  for (let i = b.primeiroVertice; i < b.primeiroVertice + b.vertices; i++) {
    for (let j = a.primeiroVertice; j < a.primeiroVertice + a.vertices; j++) {
      const antes = Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2])
      if (antes > JUNTOS) continue
      const depois = Math.hypot(posada[i * 3] - posada[j * 3], posada[i * 3 + 1] - posada[j * 3 + 1], posada[i * 3 + 2] - posada[j * 3 + 2])
      pares++
      maior = Math.max(maior, depois - antes)
    }
  }
  return { pares, maior }
}
