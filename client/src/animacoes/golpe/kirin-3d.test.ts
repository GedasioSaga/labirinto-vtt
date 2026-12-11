import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { GRAUS, calcularPeleDoKirin3d, posarPontos } from './_modeloDoKirin3d'
import { MALHAS_DO_CORPO_DO_KIRIN_3D, PREFIXO_DOS_OSSOS_DO_KIRIN_3D, criarCorpoDoKirin3d, montarMalhaDasLinhasDoKirin3d, roteiroDosRaiosDoKirin3d, type PoseDoKirin3d, type VisualDoKirin3d } from './_corpoDoKirin3d'
import criarCena, {
  ABERTURA_DA_MANDIBULA_GRAUS,
  FATOR_DO_MOVIMENTO_REDUZIDO,
  GIRO_MAXIMO_GRAUS,
  INCLINACAO_MAXIMA_GRAUS,
  MODELO_DO_KIRIN_3D as modelo,
  ROTEIRO_DE_TESTE_DO_KIRIN_3D as R,
  estadoDeTesteDoKirin3d,
  poseDeTesteDoKirin3d,
  visualDeTesteDoKirin3d,
} from './kirin-3d'

/** Passo da amostra do estado (o plano pede 0,05 s; os limites são conferidos mais fino). */
const PASSO_S = 0.05
const PASSO_FINO_S = 0.01
const JANELA_PARADA_S = 0.5
const MOVIMENTO_MINIMO_GRAUS = 0.5
const FOLGA_GRAUS = 1e-6

const VISUAL: VisualDoKirin3d = { desenho: 1, corpo: 1, brilho: 1, tremor: 0.9, espessura: 1, olho: 1, brasa: 0.12, manchas: 0, raios: 1 }
const EM_REPOUSO: PoseDoKirin3d = { angulos: {}, posicao: [0, 0, 0], giro: [0, 0, 0], escala: 1 }

function tempos(de: number, ate: number, passo: number): number[] {
  const lista: number[] = []
  for (let k = 0; de + k * passo <= ate + 1e-9; k++) lista.push(Math.round((de + k * passo) * 1000) / 1000)
  return lista
}

/** Todos os canais da pose em graus: cada eixo de cada osso e o giro do grupo. */
function canais(pose: PoseDoKirin3d): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const osso of modelo.ossos) {
    const angulo = pose.angulos[osso.nome]
    for (const [eixo, nome] of ['x', 'y', 'z'].entries()) mapa.set(`${osso.nome}.${nome}`, (angulo?.[eixo] ?? 0) / GRAUS)
  }
  for (const [eixo, nome] of ['x', 'y', 'z'].entries()) mapa.set(`grupo.${nome}`, pose.giro[eixo] / GRAUS)
  return mapa
}

/** Menor e maior valor de cada canal num trecho da sequência. */
function faixas(de: number, ate: number, reduzir = false, passo = PASSO_S): Map<string, { min: number; max: number }> {
  const mapa = new Map<string, { min: number; max: number }>()
  for (const t of tempos(de, ate, passo)) {
    for (const [nome, valor] of canais(poseDeTesteDoKirin3d(t, reduzir))) {
      const faixa = mapa.get(nome) ?? { min: Infinity, max: -Infinity }
      faixa.min = Math.min(faixa.min, valor)
      faixa.max = Math.max(faixa.max, valor)
      mapa.set(nome, faixa)
    }
  }
  return mapa
}

const picoAPico = (faixa: { min: number; max: number } | undefined) => (faixa ? faixa.max - faixa.min : 0)

describe('Kirin 3D: a pose de teste (função pura de t)', () => {
  it('a mesma t dá a mesma pose e o mesmo visual', () => {
    for (const t of [0, 0.7, 2.0667, 3.3, 5.25, 7.35, 9.9]) {
      for (const reduzir of [false, true]) {
        expect(poseDeTesteDoKirin3d(t, reduzir)).toEqual(poseDeTesteDoKirin3d(t, reduzir))
        expect(visualDeTesteDoKirin3d(t, reduzir)).toEqual(visualDeTesteDoKirin3d(t, reduzir))
      }
    }
    // Fora da duração a pose é a da ponta mais próxima (o motor pode passar um t um pouco além do fim).
    expect(poseDeTesteDoKirin3d(-1)).toEqual(poseDeTesteDoKirin3d(0))
    expect(poseDeTesteDoKirin3d(R.fim + 5)).toEqual(poseDeTesteDoKirin3d(R.fim))
  })

  it('todo ângulo fica dentro dos limites do modelo, e só mexe em osso que o modelo tem', () => {
    const nomes = new Set(modelo.ossos.map((osso) => osso.nome))
    for (const t of [0, 2, 5, 7.3]) for (const nome of Object.keys(poseDeTesteDoKirin3d(t).angulos)) expect(nomes.has(nome), `osso ${nome}`).toBe(true)
    for (const reduzir of [false, true]) {
      // A faixa de cada canal na sequência inteira (uma conferência por canal, não por amostra).
      const toda = faixas(0, R.fim, reduzir, PASSO_FINO_S)
      for (const osso of modelo.ossos) {
        for (const eixo of ['x', 'y', 'z'] as const) {
          const faixa = toda.get(`${osso.nome}.${eixo}`)
          expect(Number.isFinite(faixa?.min) && Number.isFinite(faixa?.max), `${osso.nome}.${eixo}`).toBe(true)
          expect(faixa?.min, `${osso.nome}.${eixo}`).toBeGreaterThanOrEqual(osso.limites[eixo][0] - FOLGA_GRAUS)
          expect(faixa?.max, `${osso.nome}.${eixo}`).toBeLessThanOrEqual(osso.limites[eixo][1] + FOLGA_GRAUS)
        }
      }
    }
  })

  it('a mandíbula abre 20° ou mais no pico do rugido e fica em 0 fora dele', () => {
    const abertura = (t: number) => (poseDeTesteDoKirin3d(t).angulos.mandibula?.[0] ?? 0) / GRAUS
    const pico = Math.max(...tempos(R.rugidoInicio, R.rugidoFim, PASSO_FINO_S).map(abertura))
    expect(pico).toBeGreaterThanOrEqual(20)
    expect(pico).toBeLessThanOrEqual(ABERTURA_DA_MANDIBULA_GRAUS)
    for (const t of [...tempos(0, R.rugidoInicio, PASSO_FINO_S), ...tempos(R.rugidoFim, R.fim, PASSO_FINO_S)]) expect(abertura(t), `em ${t} s`).toBe(0)
    // O rugido sustenta: a boca fica bem aberta por mais de 1 s.
    expect(tempos(R.rugidoInicio, R.rugidoFim, PASSO_FINO_S).filter((t) => abertura(t) >= 20).length * PASSO_FINO_S).toBeGreaterThan(1)
  })

  it('cada pata da frente varia 10° ou mais de pico a pico enquanto ele vem, e as duas alternam', () => {
    const vindo = faixas(R.vemInicio, R.vemFim)
    expect(picoAPico(vindo.get('pata_frente_esq_ombro.x'))).toBeGreaterThanOrEqual(10)
    expect(picoAPico(vindo.get('pata_frente_dir_ombro.x'))).toBeGreaterThanOrEqual(10)
    expect(picoAPico(vindo.get('pata_frente_esq_cotovelo.x'))).toBeGreaterThanOrEqual(10)
    expect(picoAPico(vindo.get('pata_frente_dir_cotovelo.x'))).toBeGreaterThanOrEqual(10)
    // Alternam: no meio do galope, quando uma está para a frente a outra está para trás.
    let opostas = 0
    const meio = tempos(R.vemInicio + 0.5, R.vemFim - 0.5, PASSO_S)
    for (const t of meio) {
      const pose = poseDeTesteDoKirin3d(t)
      if ((pose.angulos.pata_frente_esq_ombro?.[0] ?? 0) * (pose.angulos.pata_frente_dir_ombro?.[0] ?? 0) <= 0) opostas++
    }
    expect(opostas / meio.length).toBeGreaterThan(0.9)
  })

  it('a cabeça gira 8° ou mais e inclina 5° ou mais, sem passar de 25° e de 12°', () => {
    const toda = faixas(0, R.fim, false, PASSO_FINO_S)
    const gira = toda.get('cabeca.y')
    const inclina = toda.get('cabeca.x')
    expect(Math.max(Math.abs(gira?.min ?? 0), Math.abs(gira?.max ?? 0))).toBeGreaterThanOrEqual(8)
    expect(Math.max(Math.abs(inclina?.min ?? 0), Math.abs(inclina?.max ?? 0))).toBeGreaterThanOrEqual(5)
    // A M2 avisou: acima de 25° de giro e 12° de inclinação as linhas da testa esticam mais de 1,25x.
    expect(Math.max(Math.abs(gira?.min ?? 0), Math.abs(gira?.max ?? 0))).toBeLessThanOrEqual(25)
    expect(Math.max(Math.abs(inclina?.min ?? 0), Math.abs(inclina?.max ?? 0))).toBeLessThanOrEqual(12)
  })

  it('o giro do grupo chega a 40° para cada lado, inclina 18° e nunca passa de 45°', () => {
    const toda = faixas(0, R.fim, false, PASSO_FINO_S)
    for (const eixo of ['x', 'y', 'z']) {
      const faixa = toda.get(`grupo.${eixo}`)
      expect(Math.max(Math.abs(faixa?.min ?? 0), Math.abs(faixa?.max ?? 0)), `grupo.${eixo}`).toBeLessThanOrEqual(45)
    }
    expect(toda.get('grupo.y')?.max).toBeGreaterThan(GIRO_MAXIMO_GRAUS - 0.5)
    expect(toda.get('grupo.y')?.min).toBeLessThan(-GIRO_MAXIMO_GRAUS + 0.5)
    const balanco = faixas(R.inclinaInicio, R.inclinaFim, false, PASSO_FINO_S).get('grupo.x')
    expect(balanco?.max).toBeGreaterThan(INCLINACAO_MAXIMA_GRAUS - 0.5)
    expect(balanco?.min).toBeLessThan(-INCLINACAO_MAXIMA_GRAUS + 0.5)
  })

  it('em nenhuma janela de 0,5 s entre 1,5 e 8,5 s fica tudo parado', () => {
    for (const inicio of tempos(R.giroInicio, R.rugidoFim - JANELA_PARADA_S, PASSO_S)) {
      const maior = Math.max(...[...faixas(inicio, inicio + JANELA_PARADA_S).values()].map(picoAPico))
      expect(maior, `janela de ${inicio} s`).toBeGreaterThanOrEqual(MOVIMENTO_MINIMO_GRAUS)
    }
  })

  it('galhada, crista e bigodes nunca balançam sem levantar do corpo (x de 0,4 do z ou mais)', () => {
    const deitados = modelo.ossos.map((osso) => osso.nome).filter((nome) => /^(galhada|crista|bigode)/.test(nome))
    expect(deitados.length).toBe(15)
    for (const t of tempos(0, R.fim, PASSO_S)) {
      const pose = poseDeTesteDoKirin3d(t)
      for (const nome of deitados) {
        const [x, , z] = pose.angulos[nome] ?? [0, 0, 0]
        expect(x / GRAUS, `${nome} em ${t} s`).toBeGreaterThanOrEqual(0.4 * Math.abs(z / GRAUS) - 1e-6)
      }
    }
  })

  it('vem para a câmera de 4 a 6,5 s, fica perto no rugido e volta ao repouso no fim', () => {
    const z = (t: number) => poseDeTesteDoKirin3d(t).posicao[2]
    expect(z(R.vemInicio)).toBeCloseTo(0, 6)
    for (const t of tempos(R.vemInicio, R.vemFim - PASSO_S, PASSO_S)) expect(z(t + PASSO_S), `em ${t} s`).toBeGreaterThanOrEqual(z(t) - 1e-9)
    expect(z(R.vemFim)).toBeGreaterThan(6)
    expect(z((R.bocaAbre + R.rugidoSustentaAte) / 2)).toBeGreaterThan(z(R.vemFim))
    const fim = poseDeTesteDoKirin3d(R.fim)
    expect(fim.posicao[2]).toBeCloseTo(0, 6)
    for (const valor of canais(fim).values()) expect(Math.abs(valor)).toBeLessThan(1e-6)
  })

  it('movimento reduzido: toda amplitude fica em até 30% da normal e nada treme por degrau', () => {
    expect(FATOR_DO_MOVIMENTO_REDUZIDO).toBeLessThanOrEqual(0.3)
    const normal = faixas(0, R.fim, false, PASSO_FINO_S)
    const reduzida = faixas(0, R.fim, true, PASSO_FINO_S)
    let mexem = 0
    for (const [nome, faixa] of normal) {
      expect(picoAPico(reduzida.get(nome)), nome).toBeLessThanOrEqual(0.3 * picoAPico(faixa) + 1e-9)
      if (picoAPico(faixa) > 1) mexem++
    }
    expect(mexem).toBeGreaterThan(40)
    // O deslocamento também: ele quase não vem para a câmera.
    const maiorZ = (reduzir: boolean) => Math.max(...tempos(0, R.fim, PASSO_S).map((t) => poseDeTesteDoKirin3d(t, reduzir).posicao[2]))
    expect(maiorZ(true)).toBeLessThanOrEqual(0.3 * maiorZ(false))
    // O tremor do traço é o calmo o tempo todo, o brilho não pisca e a escala não respira.
    for (const t of tempos(0, R.fim, PASSO_S)) {
      const visual = visualDeTesteDoKirin3d(t, true)
      expect(visual.tremor).toBeLessThanOrEqual(0.25)
      expect(visual.brilho).toBe(1)
      expect(visual.espessura).toBe(1)
      expect(estadoDeTesteDoKirin3d(t, true).cameraX).toBe(0)
    }
  })
})

describe('Kirin 3D: o visual de teste', () => {
  it('o olho acende antes do traço, e o desenho vai de 0 a 1 sem recuar', () => {
    expect(visualDeTesteDoKirin3d(R.desenhoInicio).olho).toBe(1)
    expect(visualDeTesteDoKirin3d(R.desenhoInicio).desenho).toBe(0)
    expect(visualDeTesteDoKirin3d(R.olhoAcende).olho).toBe(0)
    let anterior = 0
    for (const t of tempos(0, R.fim, PASSO_FINO_S)) {
      const { desenho } = visualDeTesteDoKirin3d(t)
      expect(desenho).toBeGreaterThanOrEqual(anterior)
      anterior = desenho
    }
    expect(visualDeTesteDoKirin3d(R.desenhoFim).desenho).toBeCloseTo(1, 9)
    // No escuro a brasa do olho é forte; com o corpo aceso, discreta.
    expect(visualDeTesteDoKirin3d(R.desenhoInicio).brasa).toBeGreaterThan(1)
    expect(visualDeTesteDoKirin3d(R.giroInicio + 0.5).brasa).toBeLessThan(0.2)
  })

  it('o tremor vai ao máximo no rugido e as manchas nunca andam para trás', () => {
    const noRugido = visualDeTesteDoKirin3d((R.bocaAbre + R.rugidoSustentaAte) / 2).tremor
    for (const t of tempos(0, R.fim, PASSO_S)) expect(visualDeTesteDoKirin3d(t).tremor).toBeLessThanOrEqual(noRugido + 1e-9)
    expect(noRugido).toBeGreaterThan(1.5 * visualDeTesteDoKirin3d(2).tremor)
    let anterior = -1
    for (const t of tempos(0, R.fim, PASSO_FINO_S)) {
      const { manchas } = visualDeTesteDoKirin3d(t)
      expect(manchas).toBeGreaterThan(anterior)
      anterior = manchas
    }
  })

  it('a cortina começa preta, abre e fecha em preto no fim', () => {
    expect(estadoDeTesteDoKirin3d(0).fade).toBe(1)
    expect(estadoDeTesteDoKirin3d(R.fim).fade).toBe(1)
    for (const t of tempos(R.cortinaFim, R.somePretoInicio, PASSO_S)) expect(estadoDeTesteDoKirin3d(t).fade).toBe(0)
    for (const t of tempos(0, R.fim, PASSO_S)) {
      const { fade } = estadoDeTesteDoKirin3d(t)
      expect(fade).toBeGreaterThanOrEqual(0)
      expect(fade).toBeLessThanOrEqual(1)
    }
  })
})

describe('Kirin 3D: o corpo', () => {
  it('monta as malhas com nome, na ordem de desenho, todas no mesmo esqueleto', () => {
    const corpo = criarCorpoDoKirin3d(THREE, modelo, { reduzirMovimento: false, ordem: 10 })
    const malhas = MALHAS_DO_CORPO_DO_KIRIN_3D.map((nome) => corpo.grupo.getObjectByName(nome) as THREE.SkinnedMesh)
    for (const [i, malha] of malhas.entries()) {
      expect(malha, MALHAS_DO_CORPO_DO_KIRIN_3D[i]).toBeInstanceOf(THREE.SkinnedMesh)
      expect(malha.skeleton).toBe(malhas[0].skeleton)
      if (i > 0) expect(malha.renderOrder).toBeGreaterThan(malhas[i - 1].renderOrder)
      expect(malha.renderOrder).toBeGreaterThanOrEqual(10 - 0.5)
      expect(malha.renderOrder).toBeLessThanOrEqual(13)
    }
    expect(malhas[0].skeleton.bones.length).toBe(modelo.ossos.length)
    // O corpo esconde o que está atrás: testa e escreve a profundidade; as linhas testam sem escrever.
    const material = (nome: string) => (corpo.grupo.getObjectByName(nome) as THREE.SkinnedMesh).material as THREE.ShaderMaterial
    expect(material('profundidade').colorWrite).toBe(false)
    expect(material('profundidade').depthWrite).toBe(true)
    expect(material('corpo').transparent).toBe(true)
    expect(material('corpo').depthTest).toBe(true)
    expect(material('corpo').depthWrite).toBe(true)
    expect(material('linhas').depthTest).toBe(true)
    expect(material('linhas').depthWrite).toBe(false)
    expect(material('linhas').polygonOffset).toBe(false)
    corpo.descartar()
  })

  it('as tiras das linhas não têm número inválido e todo índice aponta para um vértice', () => {
    const tiras = montarMalhaDasLinhasDoKirin3d(modelo)
    const vertices = tiras.posicoes.length / 3
    expect(vertices).toBeGreaterThanOrEqual(modelo.linhas.posicoes.length / 3)
    expect(vertices).toBeLessThan(65536)
    for (const lista of [tiras.posicoes, tiras.antes, tiras.depois, tiras.pesos, tiras.pesosAntes, tiras.pesosDepois, tiras.tracos, tiras.extras]) {
      expect(lista.every((valor) => Number.isFinite(valor))).toBe(true)
    }
    expect(tiras.antes.length).toBe(vertices * 3)
    expect(tiras.ossosDepois.length).toBe(vertices * 4)
    expect(Math.max(...tiras.indices)).toBeLessThan(vertices)
    expect(tiras.indices.length % 6).toBe(0)
    for (let v = 0; v < vertices; v++) {
      // Lado -1 ou 1, largura positiva e pesos que somam 1 nos três pontos.
      expect(Math.abs(tiras.tracos[v * 4 + 2])).toBe(1)
      expect(tiras.tracos[v * 4 + 3]).toBeGreaterThan(0)
      for (const pesos of [tiras.pesos, tiras.pesosAntes, tiras.pesosDepois]) expect(pesos[v * 4] + pesos[v * 4 + 1] + pesos[v * 4 + 2] + pesos[v * 4 + 3]).toBeCloseTo(1, 4)
      // O vizinho nunca coincide com o ponto: a tangente projetada sempre existe.
      const distancia = (lista: Float32Array) => Math.hypot(lista[v * 3] - tiras.posicoes[v * 3], lista[v * 3 + 1] - tiras.posicoes[v * 3 + 1], lista[v * 3 + 2] - tiras.posicoes[v * 3 + 2])
      expect(distancia(tiras.antes)).toBeGreaterThan(1e-6)
      expect(distancia(tiras.depois)).toBeGreaterThan(1e-6)
    }
  })

  it('os raios secundários vivem de 100 a 200 ms e nascem em pontos de linha', () => {
    const raios = roteiroDosRaiosDoKirin3d(modelo)
    expect(raios.length).toBeGreaterThan(40)
    expect(roteiroDosRaiosDoKirin3d(modelo)).toEqual(raios)
    for (const raio of raios) {
      expect(raio.vida).toBeGreaterThanOrEqual(0.1)
      expect(raio.vida).toBeLessThanOrEqual(0.2)
      expect(raio.ponto).toBeGreaterThanOrEqual(0)
      expect(raio.ponto).toBeLessThan(modelo.linhas.posicoes.length / 3)
    }
  })

  it('olhoNoMundo e cabecaNoMundo acompanham a cabeça (a mesma conta de posarPontos)', () => {
    const corpo = criarCorpoDoKirin3d(THREE, modelo, { reduzirMovimento: false })
    const { olho } = modelo
    const centro = new THREE.Vector3(olho.centro[0], olho.centro[1], olho.centro[2])
    corpo.atualizar(EM_REPOUSO, VISUAL, 0)
    expect(corpo.olhoNoMundo(new THREE.Vector3()).distanceTo(centro)).toBeLessThan(1e-5)
    const cabecaEmRepouso = corpo.cabecaNoMundo(new THREE.Vector3()).clone()

    const angulos = { corpo: [3 * GRAUS, 0, 2 * GRAUS], cabeca: [8 * GRAUS, 20 * GRAUS, 5 * GRAUS], mandibula: [25 * GRAUS, 0, 0] }
    corpo.atualizar({ ...EM_REPOUSO, angulos }, VISUAL, 0)
    const posado = corpo.olhoNoMundo(new THREE.Vector3()).clone()
    // A referência em CPU: os ossos e os pesos do olho pelas matrizes de pele do leitor.
    const pele = calcularPeleDoKirin3d(modelo, angulos)
    const soma = olho.pesos.reduce((a, b) => a + b, 0)
    const esperado = new THREE.Vector3()
    for (const [k, osso] of olho.ossos.entries()) {
      esperado.addScaledVector(centro.clone().applyMatrix4(new THREE.Matrix4().fromArray(Array.from(pele.subarray(osso * 16, osso * 16 + 16)))), olho.pesos[k] / soma)
    }
    expect(posado.distanceTo(esperado)).toBeLessThan(1e-5)

    // E anda com os traços do olho: o ponto de linha mais perto dele (posado por posarPontos) desloca o mesmo tanto.
    const parteDoOlho = modelo.cabecalho.partes.indexOf('olho')
    const linhas = modelo.linhas.posicoes
    let vizinho = -1
    let menor = Infinity
    for (const traco of modelo.linhas.tracos) {
      if (traco.parte !== parteDoOlho) continue
      for (let i = traco.inicio; i < traco.inicio + traco.quantidade; i++) {
        const d = Math.hypot(linhas[i * 3] - centro.x, linhas[i * 3 + 1] - centro.y, linhas[i * 3 + 2] - centro.z)
        if (d < menor) {
          menor = d
          vizinho = i
        }
      }
    }
    expect(vizinho).toBeGreaterThanOrEqual(0)
    const posadas = posarPontos(modelo, angulos)
    const doVizinho = new THREE.Vector3(posadas[vizinho * 3] - linhas[vizinho * 3], posadas[vizinho * 3 + 1] - linhas[vizinho * 3 + 1], posadas[vizinho * 3 + 2] - linhas[vizinho * 3 + 2])
    const doOlho = posado.clone().sub(centro)
    expect(doOlho.length()).toBeGreaterThan(0.03)
    expect(doOlho.distanceTo(doVizinho)).toBeLessThan(0.3 * doOlho.length())
    expect(corpo.cabecaNoMundo(new THREE.Vector3()).distanceTo(cabecaEmRepouso)).toBeGreaterThan(0.01)

    // Com o grupo fora do lugar, o ponto sai no MUNDO: giro, escala e posição do grupo por cima da pose.
    corpo.atualizar({ angulos, posicao: [1, -2, 3], giro: [0.1, 0.5, -0.2], escala: 5 }, VISUAL, 0)
    const noMundo = corpo.olhoNoMundo(new THREE.Vector3())
    expect(noMundo.distanceTo(esperado.clone().applyMatrix4(corpo.grupo.matrixWorld))).toBeLessThan(1e-4)
    expect(corpo.grupo.scale.y).toBe(5)
    expect(corpo.grupo.rotation.order).toBe('YXZ')
    corpo.descartar()
  })

  it('movimento reduzido acalma o tremor e os raios, mesmo se a cena pedir o tremor cheio', () => {
    const uniformes = (reduzirMovimento: boolean) => {
      const corpo = criarCorpoDoKirin3d(THREE, modelo, { reduzirMovimento })
      corpo.atualizar(EM_REPOUSO, { ...VISUAL, tremor: 1.6 }, 1)
      const de = (nome: string) => ((corpo.grupo.getObjectByName(nome) as THREE.SkinnedMesh).material as THREE.ShaderMaterial).uniforms
      const valores = { tremor: de('linhas').uTremor.value as number, degrau: de('linhas').uDegrau.value as number, faisca: de('linhas').uFaisca.value as number, raios: de('raios').uForca.value as number, tremula: de('raios').uTremula.value as number }
      corpo.descartar()
      return valores
    }
    const normal = uniformes(false)
    const calmo = uniformes(true)
    expect(normal.tremor).toBe(1.6)
    expect(normal.degrau).toBe(20)
    expect(calmo.tremor).toBeLessThanOrEqual(0.25)
    expect(calmo.degrau).toBe(5)
    expect(calmo.faisca).toBe(0)
    expect(calmo.tremula).toBe(0)
    expect(calmo.raios).toBeLessThanOrEqual(0.4 * normal.raios)
  })

  it('descartar libera cada geometria, cada material e cada textura uma vez', () => {
    const corpo = criarCorpoDoKirin3d(THREE, modelo, { reduzirMovimento: false })
    const esqueleto = (corpo.grupo.getObjectByName('corpo') as THREE.SkinnedMesh).skeleton
    // O three cria a textura dos ossos no primeiro desenho; aqui não há desenho.
    esqueleto.computeBoneTexture()
    const coisas = new Set<THREE.EventDispatcher<{ dispose: object }>>()
    corpo.grupo.traverse((objeto) => {
      const malha = objeto as THREE.SkinnedMesh
      if (!malha.isSkinnedMesh) return
      coisas.add(malha.geometry)
      const material = malha.material as THREE.ShaderMaterial
      coisas.add(material)
      for (const uniforme of Object.values(material.uniforms)) if ((uniforme.value as THREE.Texture | null)?.isTexture) coisas.add(uniforme.value as THREE.Texture)
    })
    if (esqueleto.boneTexture) coisas.add(esqueleto.boneTexture)
    // 6 geometrias (corpo, halo, linhas, brasa, olho, raios), 7 materiais, o campo e a textura dos ossos.
    expect(coisas.size).toBe(6 + 7 + 2)
    const soltos = new Map<object, number>()
    for (const coisa of coisas) coisa.addEventListener('dispose', () => soltos.set(coisa, (soltos.get(coisa) ?? 0) + 1))
    corpo.descartar()
    for (const coisa of coisas) expect(soltos.get(coisa)).toBe(1)
    // Chamar de novo não solta nada duas vezes nem quebra.
    corpo.descartar()
    for (const coisa of coisas) expect(soltos.get(coisa)).toBe(1)
  })
})

describe('Kirin 3D: a cena de teste', () => {
  it('cumpre o contrato da cena e desenha o mesmo estado para a mesma t', () => {
    const cena = criarCena(THREE, { reduzirMovimento: false })
    expect(cena.scene.isScene).toBe(true)
    expect(cena.camera.isPerspectiveCamera).toBe(true)
    expect(cena.criarSom).toBeUndefined()
    const kirin = cena.scene.getObjectByName('kirin3d') as THREE.Group
    expect(kirin).toBeDefined()
    const ossos = (kirin.getObjectByName('linhas') as THREE.SkinnedMesh).skeleton.bones
    const retrato = (t: number) => {
      const quadro = cena.atualizar(t)
      return { fade: quadro.fade, posicao: kirin.position.toArray(), giro: kirin.rotation.toArray(), escala: kirin.scale.y, ossos: ossos.map((osso) => osso.quaternion.toArray()), camera: cena.camera.position.toArray() }
    }
    const antes = retrato(7.3)
    retrato(2.1)
    expect(retrato(7.3)).toEqual(antes)
    // No rugido a mandíbula está fora do repouso; no fim, tudo voltou.
    const mandibula = ossos.find((osso) => osso.name === `${PREFIXO_DOS_OSSOS_DO_KIRIN_3D}mandibula`)
    expect(mandibula).toBeDefined()
    const emRepouso = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().fromArray(modelo.ossos.find((osso) => osso.nome === 'mandibula')?.local ?? []))
    expect(mandibula?.quaternion.angleTo(emRepouso)).toBeGreaterThan(20 * GRAUS)
    cena.atualizar(R.fim)
    expect(mandibula?.quaternion.angleTo(emRepouso)).toBeLessThan(1e-6)
    // Tela estreita: a câmera recua para o Kirin caber.
    const largo = cena.camera.position.z
    cena.ajustarTela(9 / 16)
    cena.atualizar(2)
    expect(cena.camera.position.z).toBeGreaterThan(largo)
    cena.descartar()
  })
})
