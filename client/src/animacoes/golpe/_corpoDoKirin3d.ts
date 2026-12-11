import type * as Three from 'three'
import type { ThreeModule } from '../../transicoes/tipos'
import { semente } from '../../transicoes/texturas'
import { clamp01 } from '../../transicoes/curvas'
import { DEGRAU_DO_TREMOR_REDUZIDO_S, DEGRAU_DO_TREMOR_S } from './kirin'
import { APERTO_DO_KIRIN, calcularCampoDoKirin, lerAperto, lerCampo } from './_campoDoKirin'
import type { AngulosDoKirin3d, ModeloDoKirin3d } from './_modeloDoKirin3d'

/**
 * O CORPO 3D do Kirin (etapa C1, 11/11/2026): o modelo de `kirin-3d/modelo.json` na tela com o visual de raio
 * da cena 2D (`kirin.ts`), agora com volume. Não é cena: é uma peça que a cena encaixa (`grupo`) e move por
 * número (`atualizar(pose, visual, t)`). Tudo é função de `pose`, `visual` e `t`: nada de relógio nem de acaso
 * fora de semente.
 *
 * Malhas do grupo (todas `SkinnedMesh` do núcleo do three, no mesmo `Skeleton`; os nomes servem às provas):
 *
 *  - `profundidade`: o corpo só na profundidade (`colorWrite: false`). É ela que faz uma peça cobrir a outra e
 *    o corpo esconder as linhas de trás, mesmo com o corpo meio apagado.
 *  - `corpo`: o brilho da 2D lido do MESMO campo de distância (`calcularCampoDoKirin`), pela projeção frontal
 *    de repouso (`uv`): azul mais forte perto do traço, manchas escuras andando. O que é novo é do volume:
 *    brilho de borda que acompanha o giro (fresnel) e um azul mais fundo no que está para trás. Não há luz nem
 *    reflexo: ele é feito de raio, não de plástico. As peças `cavidade` são a boca escura.
 *  - `aura`: as tiras das linhas outra vez, largas e macias, somando luz, empurradas para trás da superfície:
 *    o corpo as tapa por dentro e elas só aparecem fora da silhueta. É o halo largo que na 2D vinha do campo.
 *  - `linhas`: os traços do desenho como tiras voltadas para a câmera. Cada vértice leva o ponto anterior e o
 *    seguinte; os três passam pelos ossos e são projetados, e a tira abre em espaço de tela a partir da
 *    tangente projetada (esquadria nas dobras). A largura é em unidade de mundo: cresce quando ele chega perto.
 *    Mesma linha oca, mesmo tremor em degraus (aplicado depois da projeção) e mesmo `uDesenho` da 2D. Testa a
 *    profundidade sem escrever, puxada para a câmera por `FOLGA_DAS_LINHAS`.
 *  - `brasa` e `olho`: o olho pelo bloco `olho` do modelo, assentado na cabeça.
 *  - `raios`: os raios finos que nascem de pontos do traço e somem em 100 a 200 ms.
 *
 * Ossos: `pose.angulos` gira cada osso sobre o repouso (Euler XYZ, como em `calcularPeleDoKirin3d`).
 *
 * As constantes de visual marcadas "espelho da 2D" são cópias das de `kirin.ts` (que não as exporta): a etapa
 * de encaixe junta as duas num módulo só.
 */

// ── O que a cena entrega ─────────────────────────────────────────────────────

/** Onde o Kirin está e como está posado. */
export interface PoseDoKirin3d {
  /** Ângulos por osso, em radianos (Euler XYZ sobre o repouso). Osso ausente fica em repouso. */
  angulos: AngulosDoKirin3d
  /** Posição do centro do Kirin no pai do grupo. */
  posicao: readonly [number, number, number]
  /** Giro do corpo inteiro, em radianos: [inclinação (x), giro (y), rolagem (z)], aplicado na ordem y, x, z. */
  giro: readonly [number, number, number]
  /** Altura do Kirin em unidades do pai (o modelo tem altura 1). */
  escala: number
}

/** O visual num instante: os mesmos nomes do estado da cena 2D (`EstadoDoKirin`). */
export interface VisualDoKirin3d {
  /** Progresso do desenho, 0 a 1: traço e corpo aparecem do olho para fora. */
  desenho: number
  /** Opacidade do corpo, 0 a 1. */
  corpo: number
  /** Brilho geral (1 = normal). */
  brilho: number
  /** Amplitude do tremor do traço, em meias larguras. */
  tremor: number
  /** Multiplicador da espessura do traço (1 = a da 2D). */
  espessura: number
  /** Olho aceso, 0 a 1. */
  olho: number
  /** A brasa vermelha em volta da íris. */
  brasa: number
  /** Tempo das manchas escuras (s). */
  manchas: number
  /** Força dos raios secundários (0 = nenhum). */
  raios: number
  /** Opacidade do traço, 0 a 1 (padrão 1). */
  traco?: number
}

export interface OpcoesDoCorpoDoKirin3d {
  reduzirMovimento: boolean
  /** `renderOrder` do corpo; linhas, olho e raios vêm logo depois (até `ordem + 3`). Padrão 4, como na 2D. */
  ordem?: number
}

export interface CorpoDoKirin3d {
  /** Ponha na cena. Posição, giro e escala são de `atualizar`. */
  grupo: Three.Group
  atualizar: (pose: PoseDoKirin3d, visual: VisualDoKirin3d, t: number) => void
  /** O centro do olho no mundo, na pose do último `atualizar`. Escreve em `alvo` e o devolve. */
  olhoNoMundo: (alvo: Three.Vector3) => Three.Vector3
  /** O centro da cabeça no mundo (de onde sai o rugido). Escreve em `alvo` e o devolve. */
  cabecaNoMundo: (alvo: Three.Vector3) => Three.Vector3
  descartar: () => void
}

// ── Visual (espelho da 2D) ───────────────────────────────────────────────────

type Cor = readonly [number, number, number]
const hex = (n: number): Cor => [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
const glsl = (c: Cor) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`
const num = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v))

const BORDA_DO_TRACO = hex(0xf4ffff)
const HALO_PERTO = hex(0x6feff8)
const HALO_LONGE = hex(0x38d2f0)
const AZUL_DO_CORPO = hex(0x2fa4e6)
const AZUL_FUNDO_DO_CORPO = hex(0x1c6cd2)
const MANCHA_DO_CORPO = hex(0x0b1c5a)
const IRIS = hex(0xe2283e)
const BRILHO_DA_IRIS = hex(0xff7a9a)

/** A linha desenhada é um pouco mais grossa que o miolo medido na referência (para a linha oca se ler). */
export const ESPESSURA_DO_TRACO_DO_KIRIN_3D = 1.45
const ALCANCE_DA_TIRA = 1.8
const CENTRO_DA_BORDA = 0.78
const SIGMA_DA_BORDA = 0.34
/** O meio aberto da linha enche de ciano claro até esta cobertura (na 2D era vazado: lá sempre há corpo atrás do traço). */
const COBERTURA_DO_MIOLO = 0.92
const VARIACAO_DA_ESPESSURA = 0.2
const PONTA_MINIMA = 0.3
const COMPRIMENTO_DA_PONTA = 0.035
const FAISCA_DA_PONTA = 0.12
/**
 * Quanto o meio da linha abre quando ela tem espaço na tela. Na 2D é 0,3 (o meio vazado mostrava o corpo); aqui o
 * meio é cheio de ciano claro, e com 0,3 a linha grossa de perto lia branco e cinza em vez de branco e ciano.
 */
const MIOLO_DO_TRACO = 0.55
const CANTO_AGUDO = -0.25
const ESQUADRIA_MAXIMA = 1.7
const AFINA_NO_APERTO = 0.55
const FRENTE_DO_DESENHO = 0.06
const ALCANCE_DO_CAMPO = 0.16
const ESCALA_DAS_MANCHAS = 6.5
const VELOCIDADE_DAS_MANCHAS = 0.22
const PESO_DAS_MANCHAS = 0.5
const CIANO_DO_CORPO = 0.2
const ATRASO_DO_CORPO = 0.05
const BRILHO_DA_GARGANTA = 0.5
const IRIS_MAIOR = 1.35
const TREMOR_DO_TRACO_REDUZIDO = 0.25
const VIDA_DO_RAIO_MIN_S = 0.1
const VIDA_DO_RAIO_MAX_S = 0.2
const SEGMENTOS_DO_RAIO = 7
const TREMULA_DO_RAIO_S = 0.034
const CRESCE_DO_RAIO_S = 0.03
const FAIXA_DA_FAISCA = 0.1
const FORCA_DA_FAISCA_NA_FRENTE = 0.9

// ── Visual (o que é do volume) ───────────────────────────────────────────────

/**
 * As linhas são puxadas isto para a câmera (em alturas do Kirin) antes do teste de profundidade: assentadas
 * na superfície, sem a folga sumiam onde uma peça fina encosta no corpo.
 */
export const FOLGA_DAS_LINHAS_DO_KIRIN_3D = 0.02
/** O olho é um quadro plano encostado numa cabeça curva: precisa de um pouco mais de folga que as linhas. */
const FOLGA_DO_OLHO = 0.03
/** Brilho de borda: quanto mais de raspão a face encara a câmera, mais ciano. */
const EXPOENTE_DA_BORDA = 3
const FORCA_DA_BORDA = 0.4
/** O que está para trás no modelo é um azul mais fundo (de frente já separa cabeça, corpo e galhada). */
const AZUL_NO_FUNDO = 0.74
/**
 * O halo de fora: uma segunda passada das tiras, larga (meia largura em alturas do Kirin) e macia, somando luz.
 * Vai empurrada para TRÁS da superfície: o corpo a tapa por dentro e ela só aparece fora da silhueta (e sobre a
 * peça que está atrás). É o halo largo que na 2D vinha do campo de distância: abraça o traço, não a malha.
 */
const LARGURA_DO_HALO = 0.045
const FORCA_DO_HALO = 0.36
/** No halo a tangente de cada ponto sai de vizinhos a esta distância de caminho: com vizinho colado, a tira larga dobra sobre si em cada curva e vira estrela. */
const BASE_DO_HALO = 0.045
const RECUO_DO_HALO = 0.03
/** No halo o tremor é só um respiro (ele é luz no ar, não o fio). */
const TREMOR_DO_HALO = 0.35
/** O tremor muda de sorteio a cada tanto de caminho ao longo do traço e é ligado de um sorteio ao outro: a linha ondula, não serrilha. */
const PASSO_DO_TREMOR = 0.035
/**
 * O brilho do traço no corpo vem do campo 2D (projeção de frente). Um vértice cujo traço mais próximo NO ESPAÇO
 * está mais longe do que o campo diz por esta sobra está atrás de outra peça: ali o brilho seria um fantasma.
 */
const SOBRA_SEM_FANTASMA = 0.03
const SOBRA_DE_FANTASMA = 0.09
/** Ponta de traço com ponto de outro traço a menos disto (no desenho) é emenda, não ponta solta. */
const RAIO_DA_EMENDA = 0.006
/** O roteiro dos raios secundários repete com este período (a malha tem um período; o shader dá a volta). */
const PERIODO_DOS_RAIOS_S = 4.1
const FORCA_DOS_RAIOS_REDUZIDA = 0.35
/** O quadro da brasa, em meios eixos maiores da amêndoa (com folga para o halo largo), e o do olho. */
const QUADRO_DA_BRASA = 5
const QUADRO_DO_OLHO = 1.5

/** Os nomes das malhas do grupo, na ordem em que são desenhadas. */
export const MALHAS_DO_CORPO_DO_KIRIN_3D = ['profundidade', 'corpo', 'aura', 'linhas', 'brasa', 'olho', 'raios'] as const
/** Os `Bone` do grupo se chamam assim mais o nome do osso no modelo (`osso:mandibula`). */
export const PREFIXO_DOS_OSSOS_DO_KIRIN_3D = 'osso:'

/** Acaso determinístico de um número (0 a 1): o mesmo em toda execução. */
function acaso(n: number): number {
  const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453
  return s - Math.floor(s)
}

function suave(a: number, b: number, x: number): number {
  const u = clamp01((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}

// ── Malha das linhas ─────────────────────────────────────────────────────────

/** As tiras das linhas: dois vértices por ponto, com tudo o que o shader precisa para posar e abrir a tira. */
export interface MalhaDasLinhasDoKirin3d {
  posicoes: Float32Array
  antes: Float32Array
  depois: Float32Array
  /** Índices de osso em float: atributo de inteiro faz o ANGLE (Direct3D) recompilar o shader de vértice no primeiro desenho. */
  ossos: Float32Array
  pesos: Float32Array
  ossosAntes: Float32Array
  pesosAntes: Float32Array
  ossosDepois: Float32Array
  pesosDepois: Float32Array
  /** chegada, caminho andado ao longo do traço, lado (-1 ou 1), meia largura. */
  tracos: Float32Array
  /** distância até a ponta solta, semente do traço, parte, comprimento do traço. */
  extras: Float32Array
  indices: Uint16Array
}

/** A meia largura de cada ponto de linha como a 2D a desenha: alisada ao longo do traço e afinada onde os traços se apertam. */
export function largurasDasLinhasDoKirin3d(modelo: ModeloDoKirin3d): Float32Array {
  const { posicoes, larguras, tracos } = modelo.linhas
  const saida = Float32Array.from(larguras)
  for (const traco of tracos) {
    let doTraco = Array.from(larguras.subarray(traco.inicio, traco.inicio + traco.quantidade))
    for (let passada = 0; passada < 4; passada++) doTraco = doTraco.map((l, i, todas) => 0.25 * (todas[i - 1] ?? l) + 0.5 * l + 0.25 * (todas[i + 1] ?? l))
    for (let k = 0; k < traco.quantidade; k++) {
      const g = traco.inicio + k
      saida[g] = doTraco[k] * (1 - AFINA_NO_APERTO * lerAperto(APERTO_DO_KIRIN, posicoes[g * 3], posicoes[g * 3 + 1]))
    }
  }
  return saida
}

/** As pontas de traço que ninguém mais toca no desenho (um traço cortado entre duas peças emenda, não solta). */
function pontasSoltas(modelo: ModeloDoKirin3d): Set<number> {
  const { posicoes, tracos } = modelo.linhas
  const total = posicoes.length / 3
  const dono = new Int32Array(total)
  for (const [indice, traco] of tracos.entries()) dono.fill(indice, traco.inicio, traco.inicio + traco.quantidade)
  const soltas = new Set<number>()
  for (const [indice, traco] of tracos.entries()) {
    for (const ponta of [traco.inicio, traco.inicio + traco.quantidade - 1]) {
      let sozinha = true
      for (let j = 0; j < total && sozinha; j++) {
        if (dono[j] === indice) continue
        if (Math.hypot(posicoes[j * 3] - posicoes[ponta * 3], posicoes[j * 3 + 1] - posicoes[ponta * 3 + 1]) < RAIO_DA_EMENDA) sozinha = false
      }
      if (sozinha) soltas.add(ponta)
    }
  }
  return soltas
}

/**
 * Monta as tiras. O canto muito agudo (no repouso) corta a tira em duas, como na 2D; na ponta de cada pedaço o
 * vizinho que falta é o próprio segmento prolongado, e assim a tangente projetada ali é a do segmento.
 *
 * Com `alcanceDosVizinhos` (a tira larga do halo), a tangente de cada ponto sai de vizinhos a essa distância de
 * caminho e a tira não é cortada nos cantos.
 */
export function montarMalhaDasLinhasDoKirin3d(modelo: ModeloDoKirin3d, alcanceDosVizinhos = 0): MalhaDasLinhasDoKirin3d {
  const { posicoes: pontos, ossos: ossosDosPontos, pesos: pesosDosPontos, chegadas, tracos } = modelo.linhas
  const larguras = largurasDasLinhasDoKirin3d(modelo)
  const soltas = pontasSoltas(modelo)
  const posicoes: number[] = []
  const antes: number[] = []
  const depois: number[] = []
  const ossos: number[] = []
  const pesos: number[] = []
  const ossosAntes: number[] = []
  const pesosAntes: number[] = []
  const ossosDepois: number[] = []
  const pesosDepois: number[] = []
  const dados: number[] = []
  const extras: number[] = []
  const indices: number[] = []
  const rnd = semente(8117)
  const pele = (destinoDosOssos: number[], destinoDosPesos: number[], ponto: number) => {
    for (let k = 0; k < 4; k++) {
      destinoDosOssos.push(ossosDosPontos[ponto * 4 + k])
      destinoDosPesos.push(pesosDosPontos[ponto * 4 + k])
    }
  }
  let vertices = 0
  for (const traco of tracos) {
    const n = traco.quantidade
    const sementeDoTraco = rnd()
    if (n < 2) continue
    const p = (k: number, eixo: number) => pontos[(traco.inicio + k) * 3 + eixo]
    // Tangente unitária e comprimento de cada segmento, e o caminho andado até cada ponto.
    const tangentes: number[][] = []
    const comprimentos: number[] = []
    const andado = [0]
    for (let i = 0; i < n - 1; i++) {
      const d = [p(i + 1, 0) - p(i, 0), p(i + 1, 1) - p(i, 1), p(i + 1, 2) - p(i, 2)]
      const comprimento = Math.hypot(d[0], d[1], d[2]) || 1e-6
      tangentes.push([d[0] / comprimento, d[1] / comprimento, d[2] / comprimento])
      comprimentos.push(comprimento)
      andado.push(andado[i] + comprimento)
    }
    const total = andado[n - 1]
    const soltaNoInicio = soltas.has(traco.inicio)
    const soltaNoFim = soltas.has(traco.inicio + n - 1)
    let inicio = 0
    for (let i = 1; i <= n - 1; i++) {
      const fimDoTraco = i === n - 1
      const agudo = alcanceDosVizinhos === 0 && !fimDoTraco && tangentes[i - 1][0] * tangentes[i][0] + tangentes[i - 1][1] * tangentes[i][1] + tangentes[i - 1][2] * tangentes[i][2] < CANTO_AGUDO
      if (!fimDoTraco && !agudo) continue
      for (let k = inicio; k <= i; k++) {
        const g = traco.inicio + k
        // No canto cortado cada pedaço avança um pouco além do vértice: os dois se cobrem e o canto fica vivo.
        const avanco = larguras[g] * ESPESSURA_DO_TRACO_DO_KIRIN_3D
        let recua = 0
        let ao = tangentes[Math.min(k, n - 2)]
        if (k === inicio && inicio > 0) {
          recua = -avanco
          ao = tangentes[k]
        } else if (k === i && !fimDoTraco) {
          recua = avanco
          ao = tangentes[k - 1]
        }
        const aqui = [p(k, 0) + ao[0] * recua, p(k, 1) + ao[1] * recua, p(k, 2) + ao[2] * recua]
        // Os vizinhos que dão a tangente: na linha, o ponto de antes e o de depois; no halo, pontos mais longe no caminho.
        let ja = k === inicio ? k : k - 1
        let jd = k === i ? k : k + 1
        if (alcanceDosVizinhos > 0) {
          while (ja > 0 && andado[k] - andado[ja] < alcanceDosVizinhos) ja--
          while (jd < n - 1 && andado[jd] - andado[k] < alcanceDosVizinhos) jd++
        }
        // Na ponta falta um vizinho: vale o outro, espelhado (a tangente ali é a do trecho que existe).
        const anterior = ja === k ? [aqui[0] - (p(jd, 0) - p(k, 0)), aqui[1] - (p(jd, 1) - p(k, 1)), aqui[2] - (p(jd, 2) - p(k, 2))] : [p(ja, 0), p(ja, 1), p(ja, 2)]
        const seguinte = jd === k ? [aqui[0] + (p(k, 0) - p(ja, 0)), aqui[1] + (p(k, 1) - p(ja, 1)), aqui[2] + (p(k, 2) - p(ja, 2))] : [p(jd, 0), p(jd, 1), p(jd, 2)]
        const pontaSolta = Math.min(1, soltaNoInicio ? andado[k] : 1, soltaNoFim ? total - andado[k] : 1)
        for (const lado of [-1, 1]) {
          posicoes.push(aqui[0], aqui[1], aqui[2])
          antes.push(anterior[0], anterior[1], anterior[2])
          depois.push(seguinte[0], seguinte[1], seguinte[2])
          pele(ossos, pesos, g)
          pele(ossosAntes, pesosAntes, traco.inicio + ja)
          pele(ossosDepois, pesosDepois, traco.inicio + jd)
          dados.push(chegadas[g], andado[k], lado, larguras[g])
          extras.push(pontaSolta, sementeDoTraco, traco.parte, total)
        }
        if (k > inicio) {
          const a = vertices + (k - inicio - 1) * 2
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      }
      vertices += (i - inicio + 1) * 2
      inicio = i
    }
  }
  return {
    posicoes: new Float32Array(posicoes),
    antes: new Float32Array(antes),
    depois: new Float32Array(depois),
    ossos: new Float32Array(ossos),
    pesos: new Float32Array(pesos),
    ossosAntes: new Float32Array(ossosAntes),
    pesosAntes: new Float32Array(pesosAntes),
    ossosDepois: new Float32Array(ossosDepois),
    pesosDepois: new Float32Array(pesosDepois),
    tracos: new Float32Array(dados),
    extras: new Float32Array(extras),
    indices: new Uint16Array(indices),
  }
}

// ── Raios secundários ────────────────────────────────────────────────────────

/** Um raio fino: nasce num ponto de linha (que anda com os ossos), sai para fora em zigue-zague e some. */
export interface RaioDoKirin3d {
  inicio: number
  vida: number
  /** Índice do ponto de linha onde nasce. */
  ponto: number
  /** Desvio (rad) em relação ao "para fora" na tela. */
  angulo: number
  comprimento: number
  amplitude: number
  largura: number
  semente: number
}

/** Um período do roteiro dos raios, por semente: o mesmo em toda execução. */
export function roteiroDosRaiosDoKirin3d(modelo: ModeloDoKirin3d): RaioDoKirin3d[] {
  const { posicoes } = modelo.linhas
  const total = posicoes.length / 3
  const rnd = semente(4409)
  const sortear = () => Math.floor(rnd() * total) % total
  const lista: RaioDoKirin3d[] = []
  for (let quando = 0.02; quando < PERIODO_DOS_RAIOS_S; quando += 0.03 + rnd() * 0.05) {
    // De preferência na beira do desenho: os raios saem do corpo para o céu.
    let ponto = sortear()
    for (let tentativa = 0; tentativa < 3 && Math.hypot(posicoes[ponto * 3], posicoes[ponto * 3 + 1]) < 0.3; tentativa++) ponto = sortear()
    const quantos = rnd() < 0.3 ? 2 : 1
    for (let k = 0; k < quantos; k++) {
      lista.push({
        inicio: quando + k * 0.02,
        vida: VIDA_DO_RAIO_MIN_S + rnd() * (VIDA_DO_RAIO_MAX_S - VIDA_DO_RAIO_MIN_S),
        ponto,
        angulo: (rnd() * 2 - 1) * 0.9,
        comprimento: 0.07 + rnd() * 0.17,
        amplitude: 0.1 + rnd() * 0.12,
        largura: 0.011 + rnd() * 0.007,
        semente: rnd(),
      })
    }
  }
  return lista
}

// ── Shaders ──────────────────────────────────────────────────────────────────

/** Acaso de um par (0 a 1), sem seno: não perde a conta com número grande (o degrau passa de 200). */
const ACASO = /* glsl */ `
float acaso(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}`

const RUIDO = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * ruido(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
float fbmGrave(vec2 p) {
  return (0.5 * ruido(p) + 0.25 * ruido(p * 2.03 + vec2(1.7, 9.2))) / 0.75 * 0.9375;
}`

const REVELA = /* glsl */ `
float revela(float progresso, float ordem) {
  float frente = progresso * ${num(1 + FRENTE_DO_DESENHO)};
  return 1.0 - smoothstep(frente - ${num(FRENTE_DO_DESENHO)}, frente, ordem);
}`

/** Um ponto qualquer pelos ossos (os blocos do three só posam o vértice; a tira precisa de três pontos). */
const POSAR = /* glsl */ `
vec3 posar(vec3 p, vec4 ossos, vec4 pesos) {
#ifdef USE_SKINNING
  vec4 v = bindMatrix * vec4(p, 1.0);
  vec4 s = getBoneMatrix(ossos.x) * v * pesos.x;
  s += getBoneMatrix(ossos.y) * v * pesos.y;
  s += getBoneMatrix(ossos.z) * v * pesos.z;
  s += getBoneMatrix(ossos.w) * v * pesos.w;
  return (bindMatrixInverse * s).xyz;
#else
  return p;
#endif
}`

/** Puxa um ponto (espaço da câmera) para a câmera sem tirá-lo do lugar na tela: ao longo do raio de visão. */
const PUXAR = /* glsl */ `
vec4 puxar(vec4 mv, float folga) {
  // Sem perspectiva (câmera de prova) o raio de visão é o eixo z.
  if (projectionMatrix[2][3] == 0.0) mv.z += folga;
  else mv.xyz *= 1.0 - folga / max(length(mv.xyz), 1e-4);
  return mv;
}`

/** O corpo, a passada de profundidade e a aura usam ESTE vértice: a mesma conta dá a mesma profundidade. */
const VERTICE_CORPO = /* glsl */ `
attribute float aTipo;
attribute float aNaPele;
varying vec2 vUv;
varying vec3 vRepouso;
varying vec3 vNormal;
varying vec3 vOlhar;
varying float vTipo;
varying float vNaPele;
#include <skinning_pars_vertex>
void main() {
  vUv = uv;
  vRepouso = position;
  vTipo = aTipo;
  // Os traços estão na face que o desenho mostrava: parede lateral e costas não recebem o brilho deles.
  vNaPele = aNaPele * smoothstep(0.0, 0.35, normal.z);
  #include <skinbase_vertex>
  vec3 objectNormal = normal;
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  vNormal = normalMatrix * objectNormal;
  vOlhar = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`

const FRAG_PROFUNDIDADE = /* glsl */ `
void main() {
  gl_FragColor = vec4(0.0);
}`

const UNIFORMS_DO_CAMPO = /* glsl */ `
uniform sampler2D uCampo;
uniform vec2 uOrigem;
uniform vec2 uTamanho;
uniform float uDesenho;
uniform float uOpacidade;
uniform float uBrilho;
varying vec2 vUv;
varying vec3 vRepouso;
varying vec3 vNormal;
varying vec3 vOlhar;
varying float vTipo;
varying float vNaPele;`

/**
 * O corpo: o brilho da 2D (campo de distância lido pela projeção de frente) mais o que é do volume. Em alfa
 * pré-multiplicado, como tudo na cena.
 */
const FRAG_CORPO = /* glsl */ `
${UNIFORMS_DO_CAMPO}
uniform float uTempo;
uniform float uGarganta;
uniform vec4 uBoca;
${RUIDO}
${REVELA}
void main() {
  float deFrente = abs(dot(normalize(vNormal), normalize(-vOlhar)));
  float borda = pow(1.0 - deFrente, ${num(EXPOENTE_DA_BORDA)});
  vec4 campo = texture2D(uCampo, (vUv - uOrigem) / uTamanho);
  float d = campo.r * ${num(ALCANCE_DO_CAMPO)};
  // Onde os traços se apertam (boca, presas) o halo baixa: senão os vãos enchem de claro e os dentes somem.
  float folga = 1.0 - 0.6 * campo.a;
  float perto = exp(-d / 0.013) * folga * vNaPele;
  float medio = exp(-d / 0.05) * (1.0 - smoothstep(0.75, 1.0, campo.r)) * vNaPele;
  // As manchas andam na projeção de frente; a profundidade entra na conta para duas peças não repetirem a mesma mancha.
  vec2 p = vRepouso.xy * ${num(ESCALA_DAS_MANCHAS)} + vRepouso.z * vec2(2.3, -1.7);
  vec2 q = p + vec2(0.8, -0.6) * (uTempo * ${num(VELOCIDADE_DAS_MANCHAS)});
  float n = fbm(q + 0.9 * vec2(fbmGrave(q * 1.4 + vec2(3.1, uTempo * 0.11)), fbmGrave(q * 1.4 + vec2(uTempo * -0.09, 5.7))));
  float mancha = smoothstep(0.52, 0.66, n) * mix(1.0, smoothstep(0.012, 0.05, d), vNaPele);
  // Perto do traço o corpo puxa para o ciano claro da referência; longe, o azul.
  vec3 azul = mix(${glsl(AZUL_FUNDO_DO_CORPO)}, ${glsl(AZUL_DO_CORPO)}, 0.3 + 0.7 * medio) + ${glsl(HALO_PERTO)} * (${num(CIANO_DO_CORPO)} * medio * folga);
  vec3 dentro = mix(azul, ${glsl(MANCHA_DO_CORPO)}, mancha * ${num(PESO_DAS_MANCHAS)});
  // Volume: o que está para trás é um azul mais fundo, e a face de raspão acende (a luz é dele, não de fora).
  dentro *= mix(${num(AZUL_NO_FUNDO)}, 1.0, smoothstep(-0.3, 0.3, vRepouso.z));
  vec3 cor = dentro + ${glsl(HALO_PERTO)} * (perto * 0.42 + borda * ${num(FORCA_DA_BORDA)}) + ${glsl(HALO_LONGE)} * (medio * folga * 0.16);
  if (vTipo > 0.5) {
    // A cavidade da boca: o azul-marinho das manchas puxando para preto, com um brilho no fundo da garganta.
    vec3 daGarganta = (vRepouso - uBoca.xyz) / uBoca.w;
    float noMeio = exp(-dot(daGarganta, daGarganta));
    cor = mix(${glsl(MANCHA_DO_CORPO)} * 0.5, vec3(0.0, 0.003, 0.014), smoothstep(0.1, 0.75, noMeio));
    cor += (${glsl(AZUL_FUNDO_DO_CORPO)} * 0.5 + ${glsl(HALO_LONGE)} * 0.3) * (uGarganta * ${num(BRILHO_DA_GARGANTA)} * noMeio * noMeio * noMeio);
  }
  // O corpo acende um passo atrás do traço (o traço puxa, o brilho acompanha); com o desenho completo não há atraso.
  float k = revela(uDesenho, campo.b + ${num(ATRASO_DO_CORPO)} * (1.0 - uDesenho)) * uOpacidade;
  gl_FragColor = vec4(cor * (k * uBrilho), k);
}`

/** O halo: a tira larga das linhas, só luz (alfa 0). Cheia no meio (onde está o fio) e apagando para as beiras. */
const FRAG_HALO = /* glsl */ `
varying float vAtraves;
varying float vForca;
varying float vFrente;
void main() {
  float a = vAtraves;
  float luz = exp(-a * a / 0.16) * (1.0 - smoothstep(0.55, 1.0, abs(a)));
  gl_FragColor = vec4(mix(${glsl(HALO_LONGE)}, ${glsl(HALO_PERTO)}, 0.35 * luz) * (luz * ${num(FORCA_DO_HALO)} * (1.0 + vFrente) * vForca), 0.0);
}`

/**
 * A tira da linha. Os três pontos (anterior, este, seguinte) passam pelos ossos e pela projeção; a tira abre na
 * tela, de lado para a tangente projetada, com esquadria na dobra. Largura e tremor são em alturas do Kirin e
 * viram tela pela profundidade do ponto: de perto a linha engrossa, como tudo.
 */
const VERTICE_LINHAS = /* glsl */ `
attribute vec3 aAntes;
attribute vec3 aDepois;
attribute vec4 aOssosAntes;
attribute vec4 aPesosAntes;
attribute vec4 aOssosDepois;
attribute vec4 aPesosDepois;
attribute vec4 aTraco;
attribute vec4 aExtra;
uniform float uDegrau;
uniform float uTremor;
uniform float uEspessura;
uniform float uDesenho;
uniform float uBrilho;
uniform float uFaisca;
uniform float uFolga;
varying float vAtraves;
varying float vLargo;
varying float vForca;
varying float vFrente;
#include <skinning_pars_vertex>
${ACASO}
${REVELA}
${POSAR}
${PUXAR}
vec4 projetar(vec3 p, float folga) {
  vec4 c = projectionMatrix * puxar(modelViewMatrix * vec4(p, 1.0), folga);
  // Atrás da câmera a divisão viraria o ponto do avesso.
  c.w = max(c.w, 1e-3);
  return c;
}
uniform float uHalo;
// O sorteio de um trecho do traço neste degrau: para onde ele sai (xy, até 1) e quanto engrossa (z, de -1 a 1).
vec3 sorteio(float trecho) {
  vec2 grao = vec2(aExtra.y * 4096.0 + trecho * 7.31, uDegrau);
  float angulo = acaso(grao) * 6.2831853;
  return vec3(vec2(cos(angulo), sin(angulo)) * acaso(grao + vec2(37.0, 11.0)), acaso(grao + vec2(5.0, 71.0)) * 2.0 - 1.0);
}
void main() {
  float escala = length(modelMatrix[1].xyz);
  float folga = uFolga * escala;
  vec4 c0 = projetar(posar(aAntes, aOssosAntes, aPesosAntes), folga);
  vec4 c1 = projetar(posar(position, skinIndex, skinWeight), folga);
  vec4 c2 = projetar(posar(aDepois, aOssosDepois, aPesosDepois), folga);
  // A tela em meias alturas, com x e y na mesma régua.
  vec2 lente = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
  vec2 quadrado = vec2(lente.y / lente.x, 1.0);
  vec2 s0 = c0.xy / c0.w * quadrado;
  vec2 s1 = c1.xy / c1.w * quadrado;
  vec2 s2 = c2.xy / c2.w * quadrado;
  vec2 a = s1 - s0;
  vec2 b = s2 - s1;
  float la = length(a);
  float lb = length(b);
  // Segmento de ponta para a câmera não tem direção na tela: vale a do vizinho.
  vec2 tb = lb > 1e-6 ? b / lb : (la > 1e-6 ? a / la : vec2(1.0, 0.0));
  vec2 ta = la > 1e-6 ? a / la : tb;
  vec2 normal = vec2(-ta.y, ta.x);
  float estica = 1.0;
  vec2 meio = ta + tb;
  float lm = length(meio);
  // Dobra que na projeção quase volta sobre si fica com a normal do segmento que chega (a esquadria explodiria).
  if (lm > 0.5) {
    normal = vec2(-meio.y, meio.x) / lm;
    estica = min(${num(ESQUADRIA_MAXIMA)}, 1.0 / max(1e-3, dot(normal, vec2(-tb.y, tb.x))));
  }
  // Quanto vale na tela uma altura de Kirin na profundidade deste ponto.
  float naTela = escala * lente.y / c1.w;
  float largura = aTraco.w;
  // O tremor: a cada degrau cada trecho do traço cai noutro lugar perto do dele (na tela) e muda de espessura. O sorteio
  // é por trecho de caminho e ligado de um trecho ao outro: a linha ondula inteira, não serrilha ponto a ponto.
  float trecho = aTraco.y / ${num(PASSO_DO_TREMOR)};
  float entre = fract(trecho);
  vec3 daqui = sorteio(floor(trecho));
  vec3 dali = sorteio(floor(trecho) + 1.0);
  vec2 centro = s1 + mix(daqui.xy, dali.xy, entre) * (uTremor * largura * naTela);
  float engrossa = 1.0 + ${num(VARIACAO_DA_ESPESSURA)} * uTremor * mix(daqui.z, dali.z, entre);
  float ponta = mix(${num(PONTA_MINIMA)}, 1.0, smoothstep(0.0, ${num(COMPRIMENTO_DA_PONTA)}, aExtra.x));
  float aceso = revela(uDesenho, aTraco.x);
  // A ponta que avança é a faísca: 1 na frente do desenho, 0 no que já está desenhado e no que falta.
  vFrente = aceso * (1.0 - aceso) * 4.0;
  float lado = aTraco.z;
  float meia = largura * uEspessura * engrossa * ponta * (1.0 + ${num(FAISCA_DA_PONTA)} * vFrente) * ${num(ALCANCE_DA_TIRA)};
  if (uHalo > 0.0) {
    // O halo tem largura própria (não a do fio) e não estica na dobra: tira larga com esquadria vira espinho.
    meia = uHalo * mix(0.6, 1.0, ponta);
    estica = 1.0;
  }
  vec2 p = centro + normal * (lado * estica * meia * naTela);
  vAtraves = lado;
  // O mesmo lado na escala da largura SEM o tremor: a derivada disto diz se a linha tem espaço para o meio aberto.
  vLargo = lado * engrossa * ponta;
  // Cada traço pisca por conta própria a cada degrau.
  vForca = aceso * uBrilho * (1.0 + uFaisca * (acaso(vec2(aExtra.y * 4096.0, uDegrau + 3.0)) - 0.5));
  // Na ponta solta o halo apaga (a tira acaba em corte reto).
  if (uHalo > 0.0) vForca *= smoothstep(0.0, 0.05, aExtra.x);
  gl_Position = vec4(p / quadrado * c1.w, c1.z, c1.w);
}`

/**
 * Linha oca em alfa pré-multiplicado (a da 2D): duas bordas quase brancas que cobrem, o meio aberto (aqui cheio
 * de ciano claro) e um halo curto que só soma luz. Linha fina demais na tela enche de branco e lê inteira.
 */
const FRAG_LINHAS = /* glsl */ `
uniform float uMiolo;
varying float vAtraves;
varying float vLargo;
varying float vForca;
varying float vFrente;
void main() {
  float u = abs(vAtraves) * ${num(ALCANCE_DA_TIRA)};
  float pixel = fwidth(u);
  float pixelDoTraco = fwidth(abs(vLargo) * ${num(ALCANCE_DA_TIRA)});
  float sigma = max(${num(SIGMA_DA_BORDA)}, pixel * 0.75);
  float daBorda = u - ${num(CENTRO_DA_BORDA)};
  float borda = exp(-daBorda * daBorda / (sigma * sigma));
  float dentro = 1.0 - smoothstep(${num(CENTRO_DA_BORDA)} - pixel, ${num(CENTRO_DA_BORDA)} + pixel, u);
  float fina = smoothstep(0.2, 0.5, pixelDoTraco);
  float cheio = max(mix(1.0, fina, uMiolo), vFrente);
  float linha = max(borda, dentro * cheio);
  float fora = max(daBorda, 0.0);
  // O halo curto cai depressa e é do ciano fundo: o traço do contorno fica metade sobre o céu escuro, e ali o halo
  // largo e claro da 2D (que lá caía sobre o brilho do corpo) lia como uma faixa cinza ao lado da linha.
  float halo = exp(-fora / 0.3) * (1.0 - linha) * (1.0 - smoothstep(${num(ALCANCE_DA_TIRA * 0.5)}, ${num(ALCANCE_DA_TIRA)}, u)) * step(${num(CENTRO_DA_BORDA)}, u);
  // O meio aberto não fica vazado: enche de ciano claro. O traço do contorno fica metade sobre o céu, e ali o meio vazado lia cinza.
  float cobre = max(linha, dentro * ${num(COBERTURA_DO_MIOLO)});
  vec3 cor = ${glsl(BORDA_DO_TRACO)} * ((1.0 + 0.5 * vFrente) * linha) + ${glsl(HALO_PERTO)} * (cobre - linha) + ${glsl(HALO_LONGE)} * (halo * (0.6 + 0.9 * vFrente));
  gl_FragColor = vec4(cor * vForca, cobre * 0.96 * min(vForca, 1.0));
}`

const VERTICE_OLHO = /* glsl */ `
attribute vec2 aPlano;
uniform float uFolga;
varying vec2 vPos;
#include <skinning_pars_vertex>
${PUXAR}
void main() {
  vPos = aPlano;
  #include <skinbase_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  gl_Position = projectionMatrix * puxar(modelViewMatrix * vec4(transformed, 1.0), uFolga * length(modelMatrix[1].xyz));
}`

/** O olho da 2D no plano da amêndoa (x = eixo maior): amêndoa preta, íris vermelha, um ponto de brilho rosa. */
const FRAG_OLHO = /* glsl */ `
uniform float uOlho;
uniform vec2 uEsclera;
uniform vec4 uIris;
uniform vec2 uGiroDaIris;
uniform vec3 uBrilhoDaIris;
varying vec2 vPos;
void main() {
  // Amêndoa: a interseção de dois círculos, pontuda nas duas pontas do eixo maior.
  float raio = (uEsclera.x * uEsclera.x + uEsclera.y * uEsclera.y) / (2.0 * uEsclera.y);
  float sd = max(length(vPos - vec2(0.0, raio - uEsclera.y)), length(vPos + vec2(0.0, raio - uEsclera.y))) - raio;
  float aa = max(fwidth(sd), 1e-5);
  float esclera = 1.0 - smoothstep(-aa, aa, sd);
  vec2 daIris = vPos - uIris.xy;
  vec2 i = vec2(dot(daIris, uGiroDaIris), dot(daIris, vec2(-uGiroDaIris.y, uGiroDaIris.x))) / uIris.zw;
  float ri = length(i);
  float ai = max(fwidth(ri), 1e-5);
  float iris = (1.0 - smoothstep(1.0 - ai, 1.0 + ai, ri)) * esclera;
  float rb = length(vPos - uBrilhoDaIris.xy) / uBrilhoDaIris.z;
  float brilho = (1.0 - smoothstep(0.6, 1.2, rb)) * iris;
  // A íris lê vermelha: cheia no miolo, e o vermelho vaza um pouco no preto em volta dela (dentro da amêndoa).
  vec3 cor = mix(vec3(0.004, 0.006, 0.02), ${glsl(IRIS)} * (1.12 - 0.22 * ri * ri), iris);
  cor += ${glsl(IRIS)} * (0.3 * exp(-max(ri - 1.0, 0.0) * 1.8) * (1.0 - iris));
  cor = mix(cor, ${glsl(BRILHO_DA_IRIS)}, brilho);
  float alfa = esclera * uOlho;
  gl_FragColor = vec4(cor * alfa, alfa);
}`

/**
 * A brasa: um quadro virado para a câmera no centro da íris. Não testa a profundidade (o focinho cortaria o halo
 * com uma linha dura); em troca apaga quando o olho vira de costas para a câmera.
 */
const VERTICE_BRASA = /* glsl */ `
attribute vec2 aCanto;
uniform float uRaio;
uniform vec3 uNormalDoOlho;
varying vec2 vCanto;
varying float vVisivel;
#include <skinning_pars_vertex>
void main() {
  vCanto = aCanto;
  #include <skinbase_vertex>
  vec3 objectNormal = uNormalDoOlho;
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  vVisivel = smoothstep(-0.05, 0.3, dot(normalize(normalMatrix * objectNormal), normalize(-mv.xyz)));
  mv.xy += aCanto * (uRaio * length(modelMatrix[1].xyz));
  gl_Position = projectionMatrix * mv;
}`

/** Um miolo junto da íris e um halo largo e fraco (no escuro, antes do traço, é o que se vê do olho). Só soma luz. */
const FRAG_BRASA = /* glsl */ `
uniform float uOlho;
uniform float uBrasa;
varying vec2 vCanto;
varying float vVisivel;
void main() {
  float r2 = dot(vCanto, vCanto) * ${num(QUADRO_DA_BRASA * QUADRO_DA_BRASA)};
  float brasa = (exp(-r2 / 0.7) + 0.3 * exp(-r2 / 5.0)) * (1.0 - smoothstep(0.7, 1.0, length(vCanto)));
  gl_FragColor = vec4(${glsl(IRIS)} * (brasa * uBrasa * uOlho * vVisivel), 0.0);
}`

/**
 * Os raios secundários: a malha tem um período do roteiro; o shader mostra os vivos em uTempo e sorteia o
 * zigue-zague de novo a cada TREMULA_DO_RAIO_S. O raio nasce no ponto de linha (posado) e abre na tela, para
 * fora do meio do Kirin.
 */
const VERTICE_RAIOS = /* glsl */ `
attribute vec4 aRaio;
attribute vec4 aSeg;
attribute vec3 aForma;
uniform float uTempo;
uniform float uForca;
uniform float uDesenho;
uniform float uFrente;
uniform float uTremula;
uniform float uFolga;
varying float vAtraves;
varying float vForca;
#include <skinning_pars_vertex>
${ACASO}
${POSAR}
${PUXAR}
vec2 pontoDoRaio(float i, float quadro, vec2 direcao) {
  float s = i / ${num(SEGMENTOS_DO_RAIO)};
  // Ponta solta: o desvio cresce para longe da origem (o raio sai do corpo e chicoteia no ar).
  float desvio = i < 0.5 ? 0.0 : (acaso(vec2(aSeg.w * 4096.0 + i * 17.0, quadro)) * 2.0 - 1.0) * aForma.x * aRaio.y * pow(s, 0.7);
  float ao = (s + (i < 0.5 ? 0.0 : (acaso(vec2(aSeg.w * 4096.0 + i * 29.0, quadro + 0.5)) - 0.5) * 0.5 / ${num(SEGMENTOS_DO_RAIO)})) * aRaio.y;
  return direcao * ao + vec2(-direcao.y, direcao.x) * desvio;
}
void main() {
  float desde = uTempo - aRaio.z;
  float volta = floor(desde / ${num(PERIODO_DOS_RAIOS_S)});
  float idade = desde - volta * ${num(PERIODO_DOS_RAIOS_S)};
  float quadro = floor(idade / ${num(TREMULA_DO_RAIO_S)}) * uTremula + volta * 131.0;
  float escala = length(modelMatrix[1].xyz);
  vec4 c = projectionMatrix * puxar(modelViewMatrix * vec4(posar(position, skinIndex, skinWeight), 1.0), uFolga * escala);
  c.w = max(c.w, 1e-3);
  vec4 meio = projectionMatrix * modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec2 lente = vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
  vec2 quadrado = vec2(lente.y / lente.x, 1.0);
  vec2 s = c.xy / c.w * quadrado;
  vec2 doMeio = s - meio.xy / max(meio.w, 1e-3) * quadrado;
  vec2 paraFora = doMeio / max(length(doMeio), 1e-5);
  float seno = sin(aRaio.x);
  float cosseno = cos(aRaio.x);
  vec2 direcao = vec2(paraFora.x * cosseno - paraFora.y * seno, paraFora.x * seno + paraFora.y * cosseno);
  vec2 a = pontoDoRaio(aSeg.x, quadro, direcao);
  vec2 b = pontoDoRaio(aSeg.x + 1.0, quadro, direcao);
  vec2 ao = normalize(b - a + vec2(1e-6, 0.0));
  float naTira = (aSeg.x + aSeg.y) / ${num(SEGMENTOS_DO_RAIO)};
  // Afina para a ponta; as tiras se sobrepõem meia largura nas dobras (sem falha no canto).
  float largura = aForma.y * (1.0 - 0.55 * naTira);
  vec2 p = mix(a, b, aSeg.y) + vec2(-ao.y, ao.x) * (aSeg.z * largura) + ao * ((aSeg.y * 2.0 - 1.0) * largura * 0.35);
  float vivo = step(idade, aRaio.w);
  float cresceu = step(aSeg.x / ${num(SEGMENTOS_DO_RAIO)}, idade / ${num(CRESCE_DO_RAIO_S)});
  float apaga = 1.0 - smoothstep(0.55, 1.0, idade / aRaio.w);
  // Só nasce onde o traço já passou; na ponta que avança (a faísca do desenho) estala mais forte.
  float desenhado = step(aForma.z, uDesenho);
  float naFrente = 1.0 - smoothstep(0.0, ${num(FAIXA_DA_FAISCA * 1.5)}, uDesenho - aForma.z);
  vAtraves = aSeg.z;
  vForca = vivo * cresceu * apaga * desenhado * uForca * (1.0 - 0.5 * naTira) * (1.0 + uFrente * naFrente);
  vec2 tela = s + p * (escala * lente.y / c.w);
  // Raio morto: o quadro inteiro vai para fora da tela (não desenha nada).
  gl_Position = vForca > 0.0 ? vec4(tela / quadrado * c.w, c.z, c.w) : vec4(2.0, 2.0, 2.0, 1.0);
}`

/** Segmento de raio: núcleo quase branco e halo ciano; alfa 0, só soma luz. */
const FRAG_RAIOS = /* glsl */ `
varying float vAtraves;
varying float vForca;
void main() {
  float a = vAtraves;
  float nucleo = exp(-a * a / 0.03);
  float halo = exp(-a * a / 0.32) * (1.0 - smoothstep(0.6, 1.0, abs(a)));
  gl_FragColor = vec4((${glsl(BORDA_DO_TRACO)} * nucleo * 1.1 + ${glsl(HALO_PERTO)} * halo * 0.55) * vForca, 0.0);
}`

// ── O corpo ──────────────────────────────────────────────────────────────────

interface Descartavel {
  dispose: () => void
}

/** Para cada vértice da malha, 1 onde o brilho do traço (lido do campo 2D) é dele mesmo, 0 onde seria fantasma de outra peça. */
function brilhoDoTracoNaPele(modelo: ModeloDoKirin3d, distanciaNoDesenho: (x: number, y: number) => number): Float32Array {
  const { posicoes } = modelo.malha
  const linhas = modelo.linhas.posicoes
  const saida = new Float32Array(posicoes.length / 3)
  for (let v = 0; v < saida.length; v++) {
    const x = posicoes[v * 3]
    const y = posicoes[v * 3 + 1]
    const z = posicoes[v * 3 + 2]
    let menor = Infinity
    for (let j = 0; j < linhas.length; j += 3) {
      const dx = linhas[j] - x
      const dy = linhas[j + 1] - y
      const dz = linhas[j + 2] - z
      const d = dx * dx + dy * dy + dz * dz
      if (d < menor) menor = d
    }
    saida[v] = 1 - suave(SOBRA_SEM_FANTASMA, SOBRA_DE_FANTASMA, Math.sqrt(menor) - distanciaNoDesenho(x, y))
  }
  return saida
}

export function criarCorpoDoKirin3d(THREE: ThreeModule, modelo: ModeloDoKirin3d, opcoes: OpcoesDoCorpoDoKirin3d): CorpoDoKirin3d {
  const reduzir = opcoes.reduzirMovimento
  const ordem = opcoes.ordem ?? 4
  const lixo: Descartavel[] = []
  const guardar = <X extends Descartavel>(x: X): X => {
    lixo.push(x)
    return x
  }
  const grupo = new THREE.Group()
  grupo.name = 'kirin3d'
  // Giro primeiro em volta do eixo de pé (y), depois a inclinação: é como se olha um boneco na mão.
  grupo.rotation.order = 'YXZ'

  // Ossos: o repouso local vai no osso e a inversa do repouso no esqueleto; a pose gira cada osso sobre o repouso.
  const ossos = modelo.ossos.map((osso) => {
    const o = new THREE.Bone()
    // Com prefixo: o osso `corpo` não pode atender por `getObjectByName('corpo')`, que é a malha.
    o.name = `${PREFIXO_DOS_OSSOS_DO_KIRIN_3D}${osso.nome}`
    new THREE.Matrix4().fromArray(osso.local).decompose(o.position, o.quaternion, o.scale)
    return o
  })
  const repousos = ossos.map((o) => o.quaternion.clone())
  const inversas = modelo.ossos.map((osso) => new THREE.Matrix4().fromArray(osso.inversaDoRepouso))
  for (const [i, osso] of modelo.ossos.entries()) (osso.pai < 0 ? grupo : ossos[osso.pai]).add(ossos[i])
  const esqueleto = new THREE.Skeleton(ossos, inversas.map((m) => m.clone()))
  const semGiro = new THREE.Matrix4()

  const material = (vertexShader: string, fragmentShader: string, uniforms: Record<string, Three.IUniform>, extras: Three.ShaderMaterialParameters = {}) =>
    guardar(
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        // Transparente para entrar na ordem certa quando houver céu atrás; pré-multiplicado: alfa 0 soma luz, alfa 1 cobre.
        transparent: true,
        premultipliedAlpha: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        // Sem isto o three desenha todo material transparente de duas faces em DUAS passadas (costas, depois frente),
        // trocando o programa a cada quadro. Aqui a ordem entre as faces é da profundidade, não da passada.
        forceSinglePass: true,
        depthTest: true,
        depthWrite: false,
        ...extras,
      }),
    )
  const pendurar = (geometria: Three.BufferGeometry, doMaterial: Three.ShaderMaterial, nome: (typeof MALHAS_DO_CORPO_DO_KIRIN_3D)[number], ordemDaMalha: number) => {
    const malha = new THREE.SkinnedMesh(geometria, doMaterial)
    malha.name = nome
    malha.renderOrder = ordemDaMalha
    malha.frustumCulled = false
    grupo.add(malha)
    // Com a matriz dada, o three não recalcula as inversas a partir da pose atual.
    malha.bind(esqueleto, semGiro)
    return malha
  }

  // Corpo: o campo de distância da 2D numa textura (R distância, G silhueta, B ordem do desenho, A aperto dos traços).
  const campo = calcularCampoDoKirin()
  const pixels = new Uint8Array(campo.colunas * campo.linhas * 4)
  for (let k = 0; k < campo.colunas * campo.linhas; k++) {
    pixels[k * 4] = Math.round(clamp01(campo.distancia[k]) * 255)
    pixels[k * 4 + 1] = Math.round(clamp01(campo.silhueta[k]) * 255)
    pixels[k * 4 + 2] = Math.round(clamp01(campo.chegada[k]) * 255)
    pixels[k * 4 + 3] = Math.round(clamp01(campo.aperto[k]) * 255)
  }
  const texturaDoCampo = guardar(new THREE.DataTexture(pixels, campo.colunas, campo.linhas, THREE.RGBAFormat))
  texturaDoCampo.magFilter = THREE.LinearFilter
  texturaDoCampo.minFilter = THREE.LinearFilter
  texturaDoCampo.needsUpdate = true

  const { malha } = modelo
  const vertices = malha.posicoes.length / 3
  const tipos = new Float32Array(vertices)
  const indicesDoCorpo: number[] = []
  const centroDaBoca = [0, 0, 0]
  let verticesDaBoca = 0
  for (const peca of modelo.pecas) {
    for (let v = peca.primeiroVertice; v < peca.primeiroVertice + peca.vertices; v++) {
      tipos[v] = peca.cavidade ? 1 : 0
      if (peca.tipo === 'boca') {
        for (let eixo = 0; eixo < 3; eixo++) centroDaBoca[eixo] += malha.posicoes[v * 3 + eixo]
        verticesDaBoca++
      }
    }
    // O olho é desenhado pelo bloco `olho` do modelo (amêndoa, íris e brilho exatos), não pela peça.
    if (peca.tipo === 'olho') continue
    for (let i = peca.primeiroIndice; i < peca.primeiroIndice + peca.indices; i++) indicesDoCorpo.push(malha.indices[i])
  }
  for (let eixo = 0; eixo < 3; eixo++) centroDaBoca[eixo] /= Math.max(1, verticesDaBoca)
  let raioDaBoca = 0.03
  for (const peca of modelo.pecas) {
    if (peca.tipo !== 'boca') continue
    for (let v = peca.primeiroVertice; v < peca.primeiroVertice + peca.vertices; v++) {
      raioDaBoca = Math.max(raioDaBoca, Math.hypot(malha.posicoes[v * 3] - centroDaBoca[0], malha.posicoes[v * 3 + 1] - centroDaBoca[1], malha.posicoes[v * 3 + 2] - centroDaBoca[2]))
    }
  }
  const geometriaDoCorpo = guardar(new THREE.BufferGeometry())
  geometriaDoCorpo.setAttribute('position', new THREE.BufferAttribute(malha.posicoes, 3))
  geometriaDoCorpo.setAttribute('normal', new THREE.BufferAttribute(malha.normais, 3))
  geometriaDoCorpo.setAttribute('uv', new THREE.BufferAttribute(malha.uvs, 2))
  geometriaDoCorpo.setAttribute('skinIndex', new THREE.BufferAttribute(Float32Array.from(malha.ossos), 4))
  geometriaDoCorpo.setAttribute('skinWeight', new THREE.BufferAttribute(malha.pesos, 4))
  geometriaDoCorpo.setAttribute('aTipo', new THREE.BufferAttribute(tipos, 1))
  geometriaDoCorpo.setAttribute('aNaPele', new THREE.BufferAttribute(brilhoDoTracoNaPele(modelo, (x, y) => lerCampo(campo, campo.distancia, x, y, 1) * ALCANCE_DO_CAMPO), 1))
  geometriaDoCorpo.setIndex(new THREE.BufferAttribute(new Uint16Array(indicesDoCorpo), 1))

  const uDoCampo = {
    uCampo: { value: texturaDoCampo },
    uOrigem: { value: new THREE.Vector2(campo.x0, campo.y0) },
    uTamanho: { value: new THREE.Vector2(campo.x1 - campo.x0, campo.y1 - campo.y0) },
    uDesenho: { value: 1 },
    uOpacidade: { value: 1 },
    uBrilho: { value: 1 },
  }
  const uCorpo = { ...uDoCampo, uTempo: { value: 0 }, uGarganta: { value: 1 }, uBoca: { value: new THREE.Vector4(centroDaBoca[0], centroDaBoca[1], centroDaBoca[2], raioDaBoca) } }
  pendurar(geometriaDoCorpo, material(VERTICE_CORPO, FRAG_PROFUNDIDADE, {}, { colorWrite: false, depthWrite: true }), 'profundidade', ordem - 0.1)
  // O corpo pinta só a face mais próxima (a que a passada de profundidade deixou): meio apagado, não mostra as peças de trás.
  pendurar(geometriaDoCorpo, material(VERTICE_CORPO, FRAG_CORPO, uCorpo, { depthWrite: true }), 'corpo', ordem)

  // Linhas: uma malha só.
  const geometriaDasTiras = (tiras: MalhaDasLinhasDoKirin3d) => {
    const geometria = guardar(new THREE.BufferGeometry())
    geometria.setAttribute('position', new THREE.BufferAttribute(tiras.posicoes, 3))
    geometria.setAttribute('aAntes', new THREE.BufferAttribute(tiras.antes, 3))
    geometria.setAttribute('aDepois', new THREE.BufferAttribute(tiras.depois, 3))
    geometria.setAttribute('skinIndex', new THREE.BufferAttribute(tiras.ossos, 4))
    geometria.setAttribute('skinWeight', new THREE.BufferAttribute(tiras.pesos, 4))
    geometria.setAttribute('aOssosAntes', new THREE.BufferAttribute(tiras.ossosAntes, 4))
    geometria.setAttribute('aPesosAntes', new THREE.BufferAttribute(tiras.pesosAntes, 4))
    geometria.setAttribute('aOssosDepois', new THREE.BufferAttribute(tiras.ossosDepois, 4))
    geometria.setAttribute('aPesosDepois', new THREE.BufferAttribute(tiras.pesosDepois, 4))
    geometria.setAttribute('aTraco', new THREE.BufferAttribute(tiras.tracos, 4))
    geometria.setAttribute('aExtra', new THREE.BufferAttribute(tiras.extras, 4))
    geometria.setIndex(new THREE.BufferAttribute(tiras.indices, 1))
    return geometria
  }
  const geometriaDasLinhas = geometriaDasTiras(montarMalhaDasLinhasDoKirin3d(modelo))
  const geometriaDoHalo = geometriaDasTiras(montarMalhaDasLinhasDoKirin3d(modelo, BASE_DO_HALO))
  const uLinhas = {
    uDegrau: { value: 0 },
    uTremor: { value: 0 },
    uEspessura: { value: ESPESSURA_DO_TRACO_DO_KIRIN_3D },
    uDesenho: uDoCampo.uDesenho,
    uBrilho: { value: 1 },
    uFaisca: { value: reduzir ? 0 : 0.5 },
    uMiolo: { value: MIOLO_DO_TRACO },
    uFolga: { value: FOLGA_DAS_LINHAS_DO_KIRIN_3D },
    uHalo: { value: 0 },
  }
  const uHalo = {
    uDegrau: uLinhas.uDegrau,
    uTremor: { value: 0 },
    uEspessura: uLinhas.uEspessura,
    uDesenho: uDoCampo.uDesenho,
    uBrilho: uLinhas.uBrilho,
    uFaisca: { value: 0 },
    // Folga negativa: o halo vai para trás da superfície.
    uFolga: { value: -RECUO_DO_HALO },
    uHalo: { value: LARGURA_DO_HALO },
  }
  pendurar(geometriaDoHalo, material(VERTICE_LINHAS, FRAG_HALO, uHalo), 'aura', ordem + 0.3)
  pendurar(geometriaDasLinhas, material(VERTICE_LINHAS, FRAG_LINHAS, uLinhas), 'linhas', ordem + 1)

  // Olho: um quadro no plano da amêndoa (os eixos vêm do modelo), preso aos ossos do ponto da cabeça onde ele está.
  const o = modelo.olho
  const somaDosPesos = o.pesos.reduce((a, b) => a + b, 0) || 1
  const pesosDoOlho = o.pesos.map((peso) => peso / somaDosPesos)
  // O olho é o do DESENHO assentado no plano da cabeça: de frente cai onde o desenho o pôs (amêndoa, íris e brilho
  // nos eixos da amêndoa do desenho); virando, encurta com a cabeça.
  const cossenoDaAmendoa = Math.cos(o.amendoa.angulo)
  const senoDaAmendoa = Math.sin(o.amendoa.angulo)
  const determinante = o.eixoMaior[0] * o.eixoMenor[1] - o.eixoMaior[1] * o.eixoMenor[0]
  if (Math.abs(determinante) < 1e-6) throw new Error('corpo do Kirin 3D: o plano do olho está de perfil no desenho')
  /** O ponto do plano do olho que, visto de frente, fica em (u, v) nos eixos da amêndoa do desenho. */
  const assentar = (u: number, v: number) => {
    const dx = u * cossenoDaAmendoa - v * senoDaAmendoa
    const dy = u * senoDaAmendoa + v * cossenoDaAmendoa
    const a = (dx * o.eixoMenor[1] - dy * o.eixoMenor[0]) / determinante
    const b = (dy * o.eixoMaior[0] - dx * o.eixoMaior[1]) / determinante
    return [0, 1, 2].map((eixo) => o.centro[eixo] + a * o.eixoMaior[eixo] + b * o.eixoMenor[eixo])
  }
  const noPlano = (ponto: number[]) => {
    const dx = ponto[0] - o.centro[0]
    const dy = ponto[1] - o.centro[1]
    return [dx * cossenoDaAmendoa + dy * senoDaAmendoa, -dx * senoDaAmendoa + dy * cossenoDaAmendoa]
  }
  const CANTOS = [-1, -1, 1, -1, 1, 1, -1, 1]
  const quadro = (posicoes: number[], planos: number[], nomeDoPlano: string) => {
    const geometria = guardar(new THREE.BufferGeometry())
    geometria.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posicoes), 3))
    geometria.setAttribute(nomeDoPlano, new THREE.BufferAttribute(new Float32Array(planos), 2))
    geometria.setAttribute('skinIndex', new THREE.BufferAttribute(new Float32Array([...o.ossos, ...o.ossos, ...o.ossos, ...o.ossos]), 4))
    geometria.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array([...pesosDoOlho, ...pesosDoOlho, ...pesosDoOlho, ...pesosDoOlho]), 4))
    geometria.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1))
    return geometria
  }
  const meioQuadro = o.amendoa.meioEixoMaior * QUADRO_DO_OLHO
  const posicoesDoOlho: number[] = []
  const planosDoOlho: number[] = []
  for (let canto = 0; canto < 4; canto++) {
    const a = CANTOS[canto * 2] * meioQuadro
    const b = CANTOS[canto * 2 + 1] * meioQuadro
    posicoesDoOlho.push(...assentar(a, b))
    planosDoOlho.push(a, b)
  }
  const irisNoPlano = noPlano(o.iris.centro)
  const brilhoNoPlano = noPlano(o.brilho.centro)
  const giroDaIris = o.iris.angulo - o.amendoa.angulo
  const uOlho = {
    uOlho: { value: 1 },
    uFolga: { value: FOLGA_DO_OLHO },
    uEsclera: { value: new THREE.Vector2(o.amendoa.meioEixoMaior, o.amendoa.meioEixoMenor) },
    // A íris medida some na tela: desenhada maior, a amêndoa a recorta e ela lê vermelha (como na 2D).
    uIris: { value: new THREE.Vector4(irisNoPlano[0], irisNoPlano[1], o.iris.meioEixoMaior * IRIS_MAIOR, o.iris.meioEixoMenor * IRIS_MAIOR) },
    uGiroDaIris: { value: new THREE.Vector2(Math.cos(giroDaIris), Math.sin(giroDaIris)) },
    uBrilhoDaIris: { value: new THREE.Vector3(brilhoNoPlano[0], brilhoNoPlano[1], Math.max(o.brilho.raio, o.iris.meioEixoMenor * 0.45)) },
  }
  const uBrasa = {
    uOlho: uOlho.uOlho,
    uBrasa: { value: 0 },
    uRaio: { value: o.amendoa.meioEixoMaior * QUADRO_DA_BRASA },
    uNormalDoOlho: { value: new THREE.Vector3(o.normal[0], o.normal[1], o.normal[2]) },
  }
  const noCentroDaIris = [...o.iris.centro, ...o.iris.centro, ...o.iris.centro, ...o.iris.centro]
  pendurar(quadro(noCentroDaIris, CANTOS, 'aCanto'), material(VERTICE_BRASA, FRAG_BRASA, uBrasa, { depthTest: false }), 'brasa', ordem + 2)
  pendurar(quadro(posicoesDoOlho, planosDoOlho, 'aPlano'), material(VERTICE_OLHO, FRAG_OLHO, uOlho), 'olho', ordem + 2.1)

  // Raios secundários: todos os vértices de um raio nascem no ponto de linha dele (e andam com os ossos dele).
  const roteiro = roteiroDosRaiosDoKirin3d(modelo)
  const linhas = modelo.linhas
  const origens: number[] = []
  const ossosDosRaios: number[] = []
  const pesosDosRaios: number[] = []
  const dadosDosRaios: number[] = []
  const segmentos: number[] = []
  const formas: number[] = []
  const indicesDosRaios: number[] = []
  for (const raio of roteiro) {
    for (let segmento = 0; segmento < SEGMENTOS_DO_RAIO; segmento++) {
      const base = origens.length / 3
      for (const [ao, lado] of [[0, -1], [0, 1], [1, -1], [1, 1]]) {
        origens.push(linhas.posicoes[raio.ponto * 3], linhas.posicoes[raio.ponto * 3 + 1], linhas.posicoes[raio.ponto * 3 + 2])
        for (let k = 0; k < 4; k++) {
          ossosDosRaios.push(linhas.ossos[raio.ponto * 4 + k])
          pesosDosRaios.push(linhas.pesos[raio.ponto * 4 + k])
        }
        dadosDosRaios.push(raio.angulo, raio.comprimento, raio.inicio, raio.vida)
        segmentos.push(segmento, ao, lado, raio.semente)
        formas.push(raio.amplitude, raio.largura, linhas.chegadas[raio.ponto])
      }
      indicesDosRaios.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
    }
  }
  const geometriaDosRaios = guardar(new THREE.BufferGeometry())
  geometriaDosRaios.setAttribute('position', new THREE.BufferAttribute(new Float32Array(origens), 3))
  geometriaDosRaios.setAttribute('skinIndex', new THREE.BufferAttribute(new Float32Array(ossosDosRaios), 4))
  geometriaDosRaios.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(pesosDosRaios), 4))
  geometriaDosRaios.setAttribute('aRaio', new THREE.BufferAttribute(new Float32Array(dadosDosRaios), 4))
  geometriaDosRaios.setAttribute('aSeg', new THREE.BufferAttribute(new Float32Array(segmentos), 4))
  geometriaDosRaios.setAttribute('aForma', new THREE.BufferAttribute(new Float32Array(formas), 3))
  geometriaDosRaios.setIndex(new THREE.BufferAttribute(new Uint16Array(indicesDosRaios), 1))
  const uRaios = {
    uTempo: { value: 0 },
    uForca: { value: 0 },
    uDesenho: uDoCampo.uDesenho,
    uFrente: { value: 0 },
    // Movimento reduzido: o raio não estala (o zigue-zague não é sorteado de novo).
    uTremula: { value: reduzir ? 0 : 1 },
    uFolga: { value: FOLGA_DAS_LINHAS_DO_KIRIN_3D },
  }
  pendurar(geometriaDosRaios, material(VERTICE_RAIOS, FRAG_RAIOS, uRaios), 'raios', ordem + 3)

  // O centro da cabeça: o meio da caixa da peça, preso ao osso da cabeça.
  const ossoDaCabeca = modelo.ossos.findIndex((osso) => osso.nome === 'cabeca')
  const pecaDaCabeca = modelo.pecas.find((peca) => peca.nome === 'cabeca')
  if (ossoDaCabeca < 0 || !pecaDaCabeca) throw new Error('corpo do Kirin 3D: o modelo não tem o osso ou a peça `cabeca`')
  const caixa = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }
  for (let v = pecaDaCabeca.primeiroVertice; v < pecaDaCabeca.primeiroVertice + pecaDaCabeca.vertices; v++) {
    for (let eixo = 0; eixo < 3; eixo++) {
      caixa.min[eixo] = Math.min(caixa.min[eixo], malha.posicoes[v * 3 + eixo])
      caixa.max[eixo] = Math.max(caixa.max[eixo], malha.posicoes[v * 3 + eixo])
    }
  }
  const centroDaCabeca = new THREE.Vector3((caixa.min[0] + caixa.max[0]) / 2, (caixa.min[1] + caixa.max[1]) / 2, (caixa.min[2] + caixa.max[2]) / 2)
  const centroDoOlho = new THREE.Vector3(o.centro[0], o.centro[1], o.centro[2])
  const pesosDaCabeca = [1, 0, 0, 0]
  const ossosDaCabeca = [ossoDaCabeca, 0, 0, 0]

  const giroDoOsso = new THREE.Quaternion()
  const euler = new THREE.Euler()
  const ponto = new THREE.Vector3()
  /** Um ponto do repouso, preso a até 4 ossos, levado ao mundo na pose atual (a mesma conta do shader, em CPU). */
  function noMundo(alvo: Three.Vector3, repouso: Three.Vector3, quais: readonly number[], quanto: readonly number[]): Three.Vector3 {
    grupo.updateWorldMatrix(true, true)
    alvo.set(0, 0, 0)
    for (let k = 0; k < quais.length; k++) {
      if (quanto[k] === 0) continue
      ponto.copy(repouso).applyMatrix4(inversas[quais[k]]).applyMatrix4(ossos[quais[k]].matrixWorld)
      alvo.addScaledVector(ponto, quanto[k])
    }
    return alvo
  }

  const passoDoDegrau = reduzir ? DEGRAU_DO_TREMOR_REDUZIDO_S : DEGRAU_DO_TREMOR_S

  function atualizar(pose: PoseDoKirin3d, visual: VisualDoKirin3d, t: number) {
    grupo.position.set(pose.posicao[0], pose.posicao[1], pose.posicao[2])
    grupo.rotation.set(pose.giro[0], pose.giro[1], pose.giro[2])
    grupo.scale.setScalar(pose.escala)
    for (const [i, osso] of modelo.ossos.entries()) {
      const angulo = pose.angulos[osso.nome]
      ossos[i].quaternion.copy(repousos[i])
      if (angulo) ossos[i].quaternion.multiply(giroDoOsso.setFromEuler(euler.set(angulo[0] ?? 0, angulo[1] ?? 0, angulo[2] ?? 0, 'XYZ')))
    }
    // 1e-6: o degrau não pode depender do arredondamento de k/60 ou k/30.
    const degrau = Math.floor(Math.max(0, t) / passoDoDegrau + 1e-6)
    const traco = visual.traco ?? 1

    uDoCampo.uDesenho.value = visual.desenho
    uDoCampo.uOpacidade.value = visual.corpo
    uDoCampo.uBrilho.value = visual.brilho
    uCorpo.uTempo.value = visual.manchas
    // A garganta pisca por degrau, como na 2D.
    uCorpo.uGarganta.value = reduzir ? 0.8 : 0.65 + 0.35 * acaso(degrau * 1.93 + 7.7)

    uLinhas.uDegrau.value = degrau
    uLinhas.uTremor.value = reduzir ? Math.min(visual.tremor, TREMOR_DO_TRACO_REDUZIDO) : visual.tremor
    uHalo.uTremor.value = TREMOR_DO_HALO * uLinhas.uTremor.value
    uLinhas.uEspessura.value = ESPESSURA_DO_TRACO_DO_KIRIN_3D * visual.espessura
    uLinhas.uBrilho.value = visual.brilho * traco

    uOlho.uOlho.value = visual.olho
    // Olho, brasa e raios apagam pelo uniform, nunca por `visible`: malha escondida na hora de compilar os shaders
    // só compila quando aparece, e o quadro em que aparece trava.
    uBrasa.uBrasa.value = visual.brasa

    // O tempo dos raios é o da cena: quem nasce e quem some sai do roteiro, não de um relógio.
    uRaios.uTempo.value = t
    uRaios.uForca.value = visual.raios * traco * (reduzir ? FORCA_DOS_RAIOS_REDUZIDA : 1)
    // Enquanto o desenho corre, os raios da ponta que avança estalam mais forte.
    uRaios.uFrente.value = visual.desenho < 1 ? FORCA_DA_FAISCA_NA_FRENTE : 0

    grupo.visible = visual.corpo > 0 || traco > 0 || visual.olho > 0
  }

  function descartar() {
    for (const coisa of lixo) coisa.dispose()
    lixo.length = 0
    // A textura dos ossos (o three a cria no primeiro desenho).
    esqueleto.dispose()
  }

  return {
    grupo,
    atualizar,
    olhoNoMundo: (alvo) => noMundo(alvo, centroDoOlho, o.ossos, pesosDoOlho),
    cabecaNoMundo: (alvo) => noMundo(alvo, centroDaCabeca, ossosDaCabeca, pesosDaCabeca),
    descartar,
  }
}
