import { BufferImageSource, Container, Geometry, GlProgram, Mesh, Shader, UniformGroup, type Renderer, type TextureSource, type Ticker } from 'pixi.js'
import type { Abismo, Agua, RecorteDaAgua } from '../types/map'
import type { Caixa } from '../lib/texturas'
import { abismosDoPiso } from '../lib/abismo'
import { CASA_U } from '../lib/agua/campo'
import { cachoeirasDoAbismo, aguaNoPontoDe, type Cortina } from '../lib/agua/cachoeira'
import { sNoRio } from '../lib/agua/comporta'
import { MS_POR_QUADRO, pixelsDoRuidoDaAgua } from './aguaDoMapa'
import { aquecerPrograma, programaPronto } from './aquecerPrograma'

/**
 * CACHOEIRA no palco (pedido de 08/12/2026, protótipo aprovado
 * `docs/design/agua-niveis/prototipo.html`, parte 3): onde a água encosta na
 * boca do abismo (`lib/agua/cachoeira.ts`), a cortina cai pela parede de cima
 * com o rolo de espuma no alto, os fios que aceleram descendo, a pedra molhada
 * dos lados e a névoa sumindo no escuro; na beira de baixo, só a espuma. Água
 * de esgoto: espuma encardida. Uma Mesh só, logo acima do abismo (no editor no
 * `relevoContainer`; no jogador no contêiner do barranco, sob a máscara do
 * conhecido).
 *
 * RITMO: como a água, 30 quadros por segundo pelo ticker cru, só com cachoeira
 * na tela; com "menos movimento", efeitos do mapa desligados ou fora da tela,
 * fica parada e não pede quadro.
 *
 * CUSTO: as cortinas são achadas um abismo por tarefa (com espera entre elas), e
 * a malha numa tarefa à parte; a maior tarefa fica em `medidas`.
 */

const VERTICE = `#version 300 es
precision highp float;
in vec2 aPosition;
in vec2 aQueda;
in vec3 aCor;
in vec4 aDados;
in float aSeca;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vMundo;
out vec2 vQueda;
out vec3 vCor;
out vec4 vDados;
out float vSeca;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vMundo = aPosition;
  vQueda = aQueda;
  vCor = aCor;
  vDados = aDados;
  vSeca = aSeca;
}
`

const PIXEL = `#version 300 es
precision highp float;
in vec2 vMundo;
// x: a queda desde a beira (px; negativa acima dela, na água); y: de través, do meio da cortina (px).
in vec2 vQueda;
in vec3 vCor;
// x: a altura da parede (px); y: a meia largura da água na beira (px); z: esgoto (0 ou 1); w: 1 = só a espuma da beira de baixo.
in vec4 vDados;
// 1 = o rio secou aqui (comporta fechada): a cachoeira some.
in float vSeca;
uniform sampler2D uRuido;
// x: u por px de mundo; y: o tempo (s).
uniform vec4 uCachoeira;
out vec4 finalColor;
const vec3 ESCURO = vec3(23.0, 18.0, 15.0) / 255.0;

vec4 R(vec2 c) { return texture(uRuido, c / 8.0); }
float contraste(float v, float k) { return clamp((v - 0.5) * k + 0.5, 0.0, 1.0); }
float desce(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
vec3 corRaso(vec3 b) { return clamp(b * 1.17 + vec3(0.03, 0.04, 0.035), 0.0, 1.0); }
vec4 sobre(vec4 baixo, vec3 c, float a) { return vec4(c * a, a) + baixo * (1.0 - a); }

void main() {
  float k = uCachoeira.x;
  float t = uCachoeira.y;
  // Tudo em u (a casa vale 40 u em qualquer grade): as medidas do protótipo valem iguais.
  float f = vQueda.x * k;
  float uu = vQueda.y * k;
  float H = max(vDados.x * k, 1.0);
  float W = max(vDados.y * k, 1.0);
  vec3 base = vCor;
  float suja = vDados.z;
  vec2 w = vMundo * k;
  vec3 esp = mix(mix(vec3(0.94, 0.95, 0.92), base, 0.08), mix(vec3(0.80, 0.82, 0.72), base, 0.3), suja);
  vec4 acc = vec4(0.0);
  float naAgua = desce(0.86, 1.0, abs(uu) / W);
  if (vDados.w > 0.5) {
    // A BEIRA DE BAIXO: a água vai embora por trás da parede que não aparece; só a espuma batendo na quina.
    float espuma = desce(1.0, 10.0, f) * contraste(R(vec2(uu / 5.0, (f + t * 40.0) / 4.0) + 4.0).b, 2.2);
    acc = sobre(acc, esp, espuma * 0.7 * naAgua);
  } else if (f < 0.0) {
    // ANTES DA BEIRA, na água: ela alisa, junta espuma e faz o brilho da lâmina na quina.
    float ate = -f;
    acc = sobre(acc, corRaso(base) * 1.04, desce(2.0, 18.0, ate) * 0.3 * naAgua);
    float pre = desce(6.0, 30.0, ate) * contraste(R(vec2(uu / 5.0, (w.y - t * 75.0) / 6.0) + 4.0).b, 2.3);
    acc = sobre(acc, esp, pre * 0.5 * naAgua);
    acc = sobre(acc, min(corRaso(base) * 1.3 + 0.05, vec3(1.0)), desce(0.5, 3.0, ate) * 0.55 * (1.0 - abs(uu) / W) * naAgua);
  } else {
    float fr = f / H;
    float abre = 1.0 + 0.12 * fr;
    float ua = uu / abre;
    float u = ua / W;
    // A pedra molhada dos lados da cortina (no esgoto, puxada para o limo).
    float molhada = desce(1.0, 1.5, abs(u)) * desce(0.9, 1.3, fr);
    acc = sobre(acc, vec3(0.0), 0.25 * molhada);
    acc = sobre(acc, vec3(62.0, 72.0, 44.0) / 255.0 * (1.0 - fr * 0.7), molhada * 0.3 * suja);
    // A CORTINA: os riscos descem cada vez mais rápido (a queda acelera) e ficam mais brancos embaixo.
    float mv = sqrt(f + 12.0) * 11.0 - t * 175.0;
    float corpo = R(vec2(ua / 14.0, mv / 60.0) + 1.3).r;
    float fino = R(vec2(ua / 5.5, mv / 26.0) + 3.1).g;
    float rasgo = (R(vec2(mv / 40.0, sign(u) * 3.0 + 0.5)).b - 0.5) * 0.25;
    float aerado = smoothstep(0.0, 0.5, fr);
    vec3 cortina = mix(corRaso(base) * 0.95, base * 0.78, contraste(corpo, 1.6) * 0.6);
    cortina = mix(cortina, esp, clamp(contraste(fino, 2.2) * (0.35 + 0.45 * aerado) + 0.12 * aerado, 0.0, 1.0));
    // Os fios: riscos finos e nítidos, o corte da água caindo.
    float fio = smoothstep(0.64, 0.72, R(vec2(ua / 2.2, mv / 45.0) + 5.5).b) * (0.5 + 0.5 * aerado);
    cortina = mix(cortina, esp, fio * 0.55);
    cortina = mix(cortina, min(corRaso(base) * 1.25 + 0.04, vec3(1.0)), desce(0.0, 3.0, f) * 0.55);
    // O rolo da beira: espuma batendo logo abaixo da quina.
    float rolo = desce(6.0, 18.0, f) * smoothstep(1.0, 3.0, f) * contraste(R(vec2(ua / 6.0, (f - t * 45.0) / 5.0) + 8.0).b, 2.0);
    cortina = mix(cortina, esp, rolo * 0.85);
    cortina = mix(cortina, ESCURO, smoothstep(0.1, 1.15, fr) * 0.88);
    float alfa = desce(0.82 + rasgo, 1.0 + rasgo, abs(u)) * desce(0.7, 1.3, fr) * (0.72 + 0.28 * contraste(corpo, 1.5));
    acc = sobre(acc, cortina, alfa);
    // A NÉVOA lá embaixo, subindo devagar e sumindo no escuro.
    float en = length(vec2(uu, f - 0.95 * H) / vec2(W * 2.2, H * 0.45));
    float dens = desce(0.2, 1.0, en) * (0.45 + 0.55 * contraste(R((w + vec2(t * 3.0, t * 10.0)) / 30.0 + 2.0).g, 1.7));
    acc = sobre(acc, mix(esp, base, 0.4) * 0.55, dens * 0.48);
  }
  acc *= 1.0 - vSeca;
  if (acc.a <= 0.002) discard;
  finalColor = acc;
}
`

let programa: GlProgram | null = null
function programaDaCachoeira(): GlProgram {
  programa ??= new GlProgram({ vertex: VERTICE, fragment: PIXEL, name: 'cachoeira-do-mapa' })
  return programa
}

export interface EntradaDaCachoeira {
  /** Id da cena (com o piso): cena nova refaz na hora. */
  cena: string
  aguas: readonly Agua[]
  /** Os abismos do mapa (`abismosDoMapa`, todos os pisos: a lista guardada pela referência) e o piso que vale. */
  abismos: readonly Abismo[] | undefined
  piso: number
  grid: number
}

export interface CachoeiraDoMapa {
  readonly camada: Container
  atualizar: (entrada: EntradaDaCachoeira | null) => void
  ajustarAVista: (vista: Caixa | null) => void
  setAnimar: (animar: boolean) => void
  /** Depois de trocar a comporta: a cortina do rio seco some (ou volta) no tempo do rio. */
  acordar: () => void
  /** Para o teste e a prova: quantas cortinas, a maior tarefa da conta (ms) e quantas vezes ela foi feita. */
  readonly medidas: { cortinas: number; maiorTarefaMs: number; contas: number }
  destruir: () => void
}

/** A cortina do rio que secou some (ou volta) em 0,35 s, quando a água passa por ela. */
const SUMIR_S = 0.35

/** O recorte da água sem o seco da comporta: a assinatura da cortina não muda quando o rio seca ou enche. */
function recorteSemSeco(recorte: Agua['recorte']): Omit<RecorteDaAgua, 'seco'> | undefined {
  if (recorte === undefined) return undefined
  const { seco: _seco, ...resto } = recorte
  return resto
}

/** Quanto acima da beira a malha começa (casas): a espuma e o brilho antes da quina. */
const ACIMA_DA_BEIRA_CASAS = 0.75

/** A malha de todas as cortinas: uma tira de quadros por cortina, coluna a coluna. */
function malhaDasCortinas(cortinas: readonly Cortina[], grid: number): { pos: Float32Array; queda: Float32Array; cor: Float32Array; dados: Float32Array; indices: Uint32Array; caixa: Caixa | null } {
  let vertices = 0
  let quadros = 0
  for (const c of cortinas) {
    vertices += c.colunas.length * 2
    quadros += Math.max(0, c.colunas.length - 1)
  }
  const pos = new Float32Array(vertices * 2)
  const queda = new Float32Array(vertices * 2)
  const cor = new Float32Array(vertices * 3)
  const dados = new Float32Array(vertices * 4)
  const indices = new Uint32Array(quadros * 6)
  let v = 0
  let ix = 0
  let caixa: Caixa | null = null
  const passo = grid * 0.25
  for (const c of cortinas) {
    const acima = c.tipo === 'cortina' ? grid * ACIMA_DA_BEIRA_CASAS : 0
    c.colunas.forEach((col, j) => {
      const de = col.topo - acima
      const ate = col.topo + col.queda
      for (const [y, f] of [[de, -acima], [ate, col.queda]] as const) {
        pos.set([col.x, y], v * 2)
        queda.set([f, col.x - c.centro], v * 2)
        cor.set(c.cor, v * 3)
        dados.set([c.descida, c.meia, c.esgoto ? 1 : 0, c.tipo === 'espuma' ? 1 : 0], v * 4)
        v += 1
      }
      caixa = caixa === null ? { minX: col.x, minY: de, maxX: col.x, maxY: ate } : { minX: Math.min(caixa.minX, col.x), minY: Math.min(caixa.minY, de), maxX: Math.max(caixa.maxX, col.x), maxY: Math.max(caixa.maxY, ate) }
      const anterior = c.colunas[j - 1]
      // Só junta colunas vizinhas (a boca pode cortar a tira).
      if (anterior !== undefined && Math.abs(col.x - anterior.x - passo) < passo * 0.01) {
        const a = v - 4
        indices.set([a, a + 2, a + 1, a + 1, a + 2, a + 3], ix)
        ix += 6
      }
    })
  }
  return { pos, queda, cor, dados, indices: indices.subarray(0, ix), caixa }
}

export function criarCachoeiraDoMapa(dep: {
  renderer: Renderer
  /** O ticker CRU do app. */
  ticker: Pick<Ticker, 'add' | 'remove'>
  pedir: () => void
  reducedMotion: () => boolean
  /** Jogador: a cachoeira só da água do recorte (`pontoNoLeitoDoRecorte`, com o trecho seco junto). */
  jogador: boolean
  aoMudar?: (estado: { cortinas: number; animando: boolean; maiorTarefaMs: number }) => void
  /** O rio seco pela comporta (`aguaDoMapa.secoNoRio`): a cortina dele some junto, e volta ao abrir. */
  secoNoRio?: (id: string, s: number) => number
  /** Alguma água saindo ou voltando: o tique roda mesmo com a cachoeira parada. */
  secando?: () => boolean
}): CachoeiraDoMapa {
  const camada = new Container()
  camada.label = 'cachoeira'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.visible = false
  const medidas = { cortinas: 0, maiorTarefaMs: 0, contas: 0 }
  const ajustes = new Float32Array([1, 0, 0, 0])
  let mesh: Mesh<Geometry, Shader> | null = null
  let ruido: TextureSource | null = null
  let caixa: Caixa | null = null
  let vista: Caixa | null = null
  let animar = true
  let noTicker = false
  let tempo = 0
  let ultimoTique = performance.now()
  let ultimoPedido = 0
  let assinatura = ''
  let geracao = 0
  let destruido = false
  let lidas: { aguas: readonly Agua[]; abismos: readonly Abismo[] | undefined; piso: number; grid: number; cena: string } | null = null

  const naVista = (): boolean => caixa !== null && (vista === null || (caixa.maxX >= vista.minX && caixa.minX <= vista.maxX && caixa.maxY >= vista.minY && caixa.minY <= vista.maxY))
  /** Cada cortina montada: o rio, a medida dela nele, os vértices e quanto já sumiu. */
  let secas: { aguaId: string; s: number | null; de: number; n: number; atual: number }[] = []
  let secaDosVertices = new Float32Array(0)
  let desbotando = false
  let aguasDaConta: readonly Agua[] = []
  let gradeDaConta = 1
  const cai = (): boolean => animar && !dep.reducedMotion()
  const mudaASeca = (): boolean => dep.secoNoRio !== undefined && (desbotando || dep.secando?.() === true)
  const anda = (): boolean => mesh !== null && camada.visible && naVista() && (cai() || mudaASeca())

  /** A seca de cada cortina anda até a do rio (0,35 s; com movimento reduzido, na hora). Devolve se mudou. */
  function andarAsSecas(passo: number): boolean {
    if (dep.secoNoRio === undefined || mesh === null) return false
    let mudou = false
    desbotando = false
    for (const c of secas) {
      const alvo = c.s === null ? 0 : dep.secoNoRio(c.aguaId, c.s)
      const novo = dep.reducedMotion() ? alvo : alvo > c.atual ? Math.min(alvo, c.atual + passo / SUMIR_S) : Math.max(alvo, c.atual - passo / SUMIR_S)
      if (novo !== alvo) desbotando = true
      if (novo === c.atual) continue
      c.atual = novo
      secaDosVertices.fill(novo, c.de, c.de + c.n)
      mudou = true
    }
    if (mudou) mesh.geometry.getBuffer('aSeca').update()
    return mudou
  }

  /** Depois de trocar a comporta: o tique acorda para a cortina sumir ou voltar. */
  function acordar(): void {
    if (anda()) entrar()
  }

  function avisar(): void {
    dep.aoMudar?.({ cortinas: medidas.cortinas, animando: noTicker, maiorTarefaMs: medidas.maiorTarefaMs })
  }

  function tique(): void {
    if (!anda()) {
      sair()
      return
    }
    const agora = performance.now()
    const passo = Math.min(250, agora - ultimoTique) / 1000
    ultimoTique = agora
    if (cai()) {
      tempo += passo
      ajustes[1] = tempo
    }
    const secou = andarAsSecas(passo)
    if (secou || (cai() && agora - ultimoPedido >= MS_POR_QUADRO - 4)) {
      ultimoPedido = agora
      dep.pedir()
    }
  }

  function entrar(): void {
    if (noTicker || !anda()) return
    noTicker = true
    ultimoTique = performance.now()
    dep.ticker.add(tique)
    avisar()
  }

  function sair(): void {
    if (!noTicker) return
    noTicker = false
    dep.ticker.remove(tique)
    dep.pedir()
    avisar()
  }

  function montar(cortinas: Cortina[], grid: number): void {
    const t0 = performance.now()
    medidas.cortinas = cortinas.length
    if (mesh !== null) {
      camada.removeChild(mesh)
      mesh.geometry.destroy()
      mesh.destroy()
      mesh = null
    }
    const malha = malhaDasCortinas(cortinas, grid)
    caixa = malha.caixa
    if (malha.indices.length === 0 || programaPronto(dep.renderer, programaDaCachoeira()) !== true) {
      camada.visible = false
      sair()
      dep.pedir()
      avisar()
      return
    }
    ruido ??= new BufferImageSource({ resource: pixelsDoRuidoDaAgua(), width: 256, height: 256, format: 'rgba8unorm', scaleMode: 'linear', addressMode: 'repeat', autoGenerateMipmaps: true, alphaMode: 'no-premultiply-alpha' })
    ajustes[0] = CASA_U / Math.max(1, grid)
    // A seca de cada cortina, vértice a vértice (a malha põe as colunas de cada cortina em ordem, 2 vértices cada).
    secaDosVertices = new Float32Array(malha.pos.length / 2)
    let v0 = 0
    secas = cortinas.map((c) => {
      const meio = c.colunas[Math.floor(c.colunas.length / 2)]
      const agua = aguasDaConta.find((a) => a.id === c.aguaId)
      const s = meio === undefined || agua === undefined ? null : sNoRio(agua, gradeDaConta, meio.x, meio.topo)
      const atual = s === null || dep.secoNoRio === undefined ? 0 : dep.secoNoRio(c.aguaId, s)
      const n = c.colunas.length * 2
      secaDosVertices.fill(atual, v0, v0 + n)
      const item = { aguaId: c.aguaId, s, de: v0, n, atual }
      v0 += n
      return item
    })
    const geometria = new Geometry({
      attributes: {
        aSeca: { buffer: secaDosVertices, format: 'float32' },
        aPosition: { buffer: malha.pos, format: 'float32x2' },
        aQueda: { buffer: malha.queda, format: 'float32x2' },
        aCor: { buffer: malha.cor, format: 'float32x3' },
        aDados: { buffer: malha.dados, format: 'float32x4' },
      },
      indexBuffer: malha.indices,
    })
    const shader = new Shader({ glProgram: programaDaCachoeira(), resources: { uRuido: ruido, cachoeira: new UniformGroup({ uCachoeira: { value: ajustes, type: 'vec4<f32>' } }) } })
    mesh = new Mesh<Geometry, Shader>({ geometry: geometria, shader })
    mesh.eventMode = 'none'
    camada.addChild(mesh)
    camada.visible = true
    medidas.maiorTarefaMs = Math.max(medidas.maiorTarefaMs, performance.now() - t0)
    dep.pedir()
    entrar()
    avisar()
  }

  /** Um abismo por tarefa; a malha noutra, só com o programa compilado (em segundo plano). */
  function refazer(entrada: EntradaDaCachoeira, abismos: readonly Abismo[]): void {
    geracao += 1
    const minha = geracao
    const vale = (): boolean => minha === geracao && !destruido
    const compilou = aquecerPrograma(dep.renderer, programaDaCachoeira(), '[cachoeira] o shader não compilou nesta placa; a cachoeira não aparece')
    const aguaPara = aguaNoPontoDe(entrada.aguas, entrada.grid, dep.jogador)
    aguasDaConta = entrada.aguas
    gradeDaConta = entrada.grid
    const fila = [...abismos]
    const cortinas: Cortina[] = []
    medidas.maiorTarefaMs = 0
    medidas.contas += 1
    const proximo = (): void => {
      if (!vale()) return
      const abismo = fila.shift()
      if (abismo === undefined) {
        void compilou.then(() => {
          if (vale()) montar(cortinas, entrada.grid)
        })
        return
      }
      const t0 = performance.now()
      cortinas.push(...cachoeirasDoAbismo(abismo, entrada.grid, aguaPara))
      medidas.maiorTarefaMs = Math.max(medidas.maiorTarefaMs, performance.now() - t0)
      setTimeout(proximo, 0)
    }
    proximo()
  }

  // "Menos movimento" desligado no sistema com a cachoeira parada: ela volta a cair sem esperar a câmera mexer.
  const preferencia = typeof window === 'undefined' ? null : window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null
  const aoMudarAPreferencia = (): void => {
    if (anda()) entrar()
    else sair()
  }
  preferencia?.addEventListener?.('change', aoMudarAPreferencia)

  return {
    camada,
    medidas,
    atualizar(entrada) {
      if (destruido) return
      const abismos = entrada === null ? [] : abismosDoPiso(entrada.abismos, entrada.piso)
      if (entrada === null || entrada.aguas.length === 0 || abismos.length === 0) {
        lidas = null
        if (assinatura === '' && mesh === null) return
        assinatura = ''
        geracao += 1
        montar([], entrada?.grid ?? 1)
        return
      }
      if (lidas !== null && lidas.aguas === entrada.aguas && lidas.abismos === entrada.abismos && lidas.piso === entrada.piso && lidas.grid === entrada.grid && lidas.cena === entrada.cena) return
      lidas = { aguas: entrada.aguas, abismos: entrada.abismos, piso: entrada.piso, grid: entrada.grid, cena: entrada.cena }
      // O recorte do jogador chega novo a cada passo, quase sempre igual: o conteúdo decide (a cor e o nível não mudam a
      // cortina de lugar). O seco da comporta também não: ele só a apaga, no tempo da água (`secoNoRio`), como no mestre.
      const nova = `${entrada.cena}|${entrada.grid}|${JSON.stringify(abismos)}|${JSON.stringify(entrada.aguas.map((a) => [a.id, a.tipo, a.pontos, a.largura, a.reto, a.liquido, a.cor, a.corPronta, recorteSemSeco(a.recorte)]))}`
      if (nova === assinatura) return
      assinatura = nova
      refazer(entrada, abismos)
    },
    ajustarAVista(nova) {
      vista = nova
      if (anda()) entrar()
    },
    acordar,
    setAnimar(novo) {
      if (novo === animar) return
      animar = novo
      if (anda()) entrar()
      else sair()
    },
    destruir() {
      destruido = true
      preferencia?.removeEventListener?.('change', aoMudarAPreferencia)
      sair()
      camada.destroy({ children: true })
      ruido?.destroy()
      ruido = null
      mesh = null
    },
  }
}
