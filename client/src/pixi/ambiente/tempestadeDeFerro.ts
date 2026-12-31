import { Container, Geometry, GlProgram, Graphics, Mesh, Shader, UniformGroup, type TextureSource } from 'pixi.js'
import type { VistaDaChuva } from '../../regras/chuvaDeFogo'
import type { Ponto } from '../../regras/cidade/contas'
import { faiscasNoInstante, frenteDaTempestade, pontasNaNuvem, raioNoInstante, type FrenteDaTempestade } from '../../regras/cidade/emVolta/raiosDaTempestade'
import { instanteDaTempestade } from '../../regras/cidade/emVolta/tempestade'
import type { TempestadeDeFerro } from '../../types/mapa/ambiente'

/**
 * A TEMPESTADE DE FERRO no palco (P57): uma cortina escura de areia que atravessa o mapa com o vento da cena, faíscas nas pontas de ferro
 * e raios curtos de uma para outra. É filha da camada do Ambiente e segue o relógio dele: a mesma no mestre e na jogadora.
 *
 * - `drawAmbiente.ts` cria, põe a camada dela e chama `definir` na entrada, `quadro` antes de cada desenho, `passo` no relógio e
 *   `setAbrigo`. Dentro de casa não entra poeira (a máscara do ar, a mesma da neblina).
 * - Nunca há clarão de tela inteira. Parada ("menos movimento"), a cortina fica onde está e nada estala.
 */
export interface EntradaDaTempestade {
  readonly tempestade: TempestadeDeFerro
  /** x e y de cada ponta de ferro à vista, em casas (`pontasDeFerro`). */
  readonly pontas: Float32Array
  readonly vento: readonly [number, number]
  readonly grid: number
  readonly largura: number
  readonly altura: number
}

export interface TempestadeNoPalco {
  readonly camada: Container
  definir: (nova: EntradaDaTempestade | null) => void
  setAbrigo: (ar: TextureSource) => void
  /** Aproxima a força do que foi pedido. true = ainda chegando ou sumindo. */
  passo: (dt: number) => boolean
  visivel: () => boolean
  quadro: (t: number, vista: VistaDaChuva, noite: number, movendo: boolean) => void
  destruir: () => void
}

const VERTICE = `#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vPos;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
uniform vec4 uCaixa;
void main() {
  vPos = uCaixa.xy + aPosition * uCaixa.zw;
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(vPos, 1.0)).xy, 0.0, 1.0);
}
`

/** O corpo escuro, rasgado por duas camadas de poeira que correm mais que a frente, e os rolos cor de ferrugem na beira dela. */
const PIXEL = `#version 300 es
precision highp float;
in vec2 vPos;
out vec4 finalColor;
uniform vec2 uMundo;
uniform vec2 uRumo;
uniform vec4 uFrente;
uniform vec4 uJeito;
uniform sampler2D uAr;
float acaso(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(acaso(i), acaso(i + vec2(1.0, 0.0)), f.x), mix(acaso(i + vec2(0.0, 1.0)), acaso(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float grade = uFrente.w, forca = uJeito.x, noite = uJeito.z;
  vec2 p = vPos / grade;
  float u = dot(p, uRumo), v = dot(p, vec2(-uRumo.y, uRumo.x));
  float frente = uFrente.x, faixa = uFrente.y, t = uFrente.z;
  float rolo = (ruido(vec2(v * 0.07, t * 0.05)) - 0.5) * 26.0 + (ruido(vec2(v * 0.21, t * 0.09 + 7.0)) - 0.5) * 9.0;
  float d = frente + rolo - u;
  if (d < -6.0 || d > faixa) discard;
  float corpo = smoothstep(-2.0, 14.0, d) * smoothstep(faixa, faixa * 0.55, d);
  float rasgo = ruido(vec2((u - frente * 0.5) * 0.045, v * 0.11)) * 0.62 + ruido(vec2((u + frente * 0.2) * 0.11, v * 0.27 + 40.0)) * 0.38;
  float cheia = corpo * mix(0.94, 0.98, forca) * (1.0 - smoothstep(0.34, 0.86, rasgo) * mix(0.8, 0.45, forca));
  float beira = smoothstep(-6.0, 1.0, d) * (1.0 - smoothstep(4.0, 24.0, d)) * (0.45 + 0.55 * ruido(vec2(u * 0.16 - t * 0.1, v * 0.16)));
  float a = max(cheia, beira * 0.62);
  vec3 cor = mix(vec3(0.086, 0.078, 0.102), vec3(0.50, 0.28, 0.18) * mix(1.0, 0.35, noite), beira * (1.0 - cheia * 0.55));
  a *= mix(0.4, 1.0, forca) * uJeito.y * (1.0 - texture(uAr, clamp(vPos / uMundo, 0.0, 1.0)).a);
  finalColor = vec4(cor * a, a);
}
`

/** Segundos para a tempestade chegar quando alguém a liga, e para sumir quando desliga. */
const [CHEGA_EM, SOME_EM] = [0.7, 0.35]
const PARADO = 0.01
const CORES = { faisca: 0xd6e2ff, brilho: 0x7896e6, fio: 0xecf2ff, halo: 0x8caaf0, longe: 0x546ebe } as const // literal: a paleta

const rumoDoVento = ([x, y]: readonly [number, number]): Ponto => {
  const n = Math.hypot(x, y)
  return n < PARADO ? [1, 0] : [x / n, y / n]
}

export function criarTempestadeDeFerro(semAr: TextureSource): TempestadeNoPalco {
  const camada = new Container({ label: 'tempestadeDeFerro', visible: false, eventMode: 'none' })
  const luzes = new Graphics({ blendMode: 'add' })
  // O grupo guarda os próprios arrays: mudar os valores no lugar é o que sobe para a placa.
  const [caixa, mundo, rumo, frente, jeito] = [new Float32Array(4), new Float32Array(2), new Float32Array(2), new Float32Array(4), new Float32Array(4)]
  let mesh: Mesh<Geometry, Shader> | null = null
  let ar = semAr
  let entrada: EntradaDaTempestade | null = null
  let ultima: EntradaDaTempestade | null = null
  let presenca = 0

  function cortina(): Mesh<Geometry, Shader> {
    if (mesh !== null) return mesh
    const ajustes = new UniformGroup({
      uCaixa: { value: caixa, type: 'vec4<f32>' },
      uMundo: { value: mundo, type: 'vec2<f32>' },
      uRumo: { value: rumo, type: 'vec2<f32>' },
      uFrente: { value: frente, type: 'vec4<f32>' },
      uJeito: { value: jeito, type: 'vec4<f32>' },
    })
    const shader = new Shader({ glProgram: new GlProgram({ vertex: VERTICE, fragment: PIXEL, name: 'tempestade-de-ferro' }), resources: { tempestade: ajustes, uAr: ar } })
    const geometry = new Geometry({ attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint16Array([0, 1, 2, 0, 2, 3]) })
    mesh = new Mesh<Geometry, Shader>({ geometry, shader })
    camada.addChild(mesh, luzes)
    return mesh
  }

  function estalar(e: EntradaDaTempestade, t: number, onde: FrenteDaTempestade, vista: VistaDaChuva): void {
    luzes.clear()
    if (e.tempestade.faiscas <= 0 || e.pontas.length === 0) return
    const { grid } = e
    const dentro = pontasNaNuvem(e.pontas, onde, [vista.x / grid, vista.y / grid, (vista.x + vista.largura) / grid, (vista.y + vista.altura) / grid])
    // De longe a faísca não some: ela tem um tamanho mínimo na tela.
    const grosso = Math.max(grid * 0.05, vista.largura * 0.0006)
    for (const { x, y, forca } of faiscasNoInstante(t, e.tempestade.faiscas, dentro)) {
      luzes.circle(x * grid, y * grid, (2 + 3 * forca) * grosso).fill({ color: CORES.brilho, alpha: 0.3 * forca * presenca })
      luzes.circle(x * grid, y * grid, (0.7 + forca) * grosso).fill({ color: CORES.faisca, alpha: 0.75 * forca * presenca })
    }
    const raio = raioNoInstante(t, e.tempestade.faiscas, dentro)
    if (raio === null) return
    for (const [width, color, alpha] of [[7, CORES.longe, 0.22], [2.8, CORES.halo, 0.5], [1.1, CORES.fio, 0.95]] as const) { // literal: três traços, do halo ao fio
      raio.pontos.forEach(([x, y], i) => (i === 0 ? luzes.moveTo(x * grid, y * grid) : luzes.lineTo(x * grid, y * grid)))
      luzes.stroke({ width: width * grosso, color, alpha: alpha * raio.forca * presenca, cap: 'round', join: 'round' })
    }
  }

  return {
    camada,
    definir(nova) {
      entrada = nova !== null && nova.tempestade.ligada && nova.grid > 0 ? nova : null
      if (entrada === null) return
      ultima = entrada
      camada.visible = true
    },
    setAbrigo(novo) {
      ar = novo
      if (mesh !== null && mesh.shader !== null) mesh.shader.resources.uAr = ar
    },
    passo(dt) {
      const alvo = entrada === null ? 0 : 1
      presenca = alvo === 1 ? Math.min(1, presenca + dt / CHEGA_EM) : Math.max(0, presenca - dt / SOME_EM)
      if (presenca === 0 && alvo === 0) {
        camada.visible = false
        ultima = null
      }
      return presenca !== alvo
    },
    visivel: () => entrada !== null || presenca > 0,
    quadro(t, vista, noite, movendo) {
      const e = entrada ?? ultima
      if (e === null || !camada.visible) return
      const { grid, largura, altura, tempestade } = e
      const [x0, y0] = [Math.max(0, vista.x), Math.max(0, vista.y)]
      const [L, A] = [Math.min(largura, vista.x + vista.largura) - x0, Math.min(altura, vista.y + vista.altura) - y0]
      const cobre = cortina()
      cobre.visible = L > 0 && A > 0
      if (!cobre.visible) {
        luzes.clear()
        return
      }
      const onde = frenteDaTempestade(instanteDaTempestade(t, tempestade), tempestade.velocidade, rumoDoVento(e.vento), largura / grid, altura / grid)
      caixa.set([x0, y0, L, A])
      mundo.set([largura, altura])
      rumo.set(onde.rumo)
      frente.set([onde.frente, onde.faixa, t, grid])
      // Parada, ela já está inteira: não há quadro seguinte para fazê-la chegar.
      jeito.set([tempestade.forca, movendo ? presenca : Number(entrada !== null), noite, 0])
      if (movendo) estalar(e, t, onde, vista)
      else luzes.clear()
    },
    destruir() {
      camada.destroy({ children: true })
      mesh = null
    },
  }
}
