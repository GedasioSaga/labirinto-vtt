import { Container, earcut, Geometry, GlProgram, Graphics, Mesh, Shader, UniformGroup, type Renderer, type TextureSource, type Ticker } from 'pixi.js'
import { fracoesDaCor, lerCorDoAmbiente } from '../lib/corDoAmbiente'
import { pointInRing } from '../lib/floorContour'
import { obscuresVision, type PlayerHazard } from '../lib/hazards'
import { drawHazardAreas } from './drawHazards'
import { texturaDoRuido } from './drawNeblina'
import { erroNoContexto } from './malhaDoTraco'
import { AJUSTE_DA_PENUMBRA } from './mapaDePenumbra'
import { retangulosDoGas, type RetanguloDoGas } from '../regras/gas'
import type { GasDaCena } from '../types/mapa/gas'

/**
 * AS SALAS TOMADAS PELO PERIGO, no mestre e no jogador. O fogo, a água e todo
 * perigo sem cor continuam a cor chapada de sempre (`drawHazards.ts`). A
 * FUMAÇA e o VAPOR COM COR (0.6.41) viram GÁS: manchas largas que andam
 * devagar, mais densas aqui e mais ralas ali, cobrindo a sala inteira sem
 * buraco, para o mestre ver até onde o perigo chegou.
 *
 * Na tela do jogador há dois lugares:
 * - a sala vista de fora (pela porta) fica em `recortada`, com a máscara da visão;
 * - a sala em que a ficha DELE está enche de gás também além das duas casas que
 *   ele enxerga, mais escuro e fechado. Fica em `daSala`, que o jogador monta
 *   ACIMA da penumbra: embaixo dela a borda redonda do alcance recortava o gás
 *   numa bola em volta da ficha (o conselho negou duas vezes, 14/12). Nada novo
 *   aparece: o nunca visto continua por cima, e a beirada do conhecido é a da
 *   penumbra, lida dos campos dela.
 *
 * O desenho é um shader sobre o polígono da sala, com o ruído da neblina
 * (`drawNeblina.ts`); por quadro só mudam números dele. Não compilou (placa
 * antiga) ou modo leve: a cor chapada.
 */

/** Os números que se ajustam no desenho do gás. */
export const AJUSTE_DO_GAS = {
  /** Lado do ladrilho de ruído, em casas: o tamanho das manchas. */
  ladrilhoEmCasas: 9,
  /** Opacidade onde o gás é mais ralo e onde é mais denso (nunca zero: a sala tomada se lê inteira). */
  alfaRalo: 0.46,
  alfaDenso: 0.84,
  /** Até onde a ficha enxerga (a regra das 2 casas): por mais denso que esteja, o baú e a escada se reconhecem através dele. */
  alfaPertoRalo: 0.44,
  alfaPertoDenso: 0.64,
  /** Além disso: o gás fecha (o escuro do alcance some embaixo dele) e escurece. */
  alfaLongeRalo: 0.85,
  alfaLongeDenso: 0.95,
  claroLonge: 0.68,
  /** Quanto a cor sai mais viva que a da lista: sobre o chão cinza, o rosa puro virava malva. */
  viveza: 1.55,
  /** Deriva das manchas largas e das médias, em ladrilhos por segundo. */
  derivaLarga: [0.009, 0.0035],
  derivaMedia: [-0.021, 0.013],
} as const

/** Quantos olhos abrem o gás em volta de si (as fichas do jogador na sala). */
export const OLHOS_NO_GAS = 4
/** De quanto em quanto tempo o gás anda: 30 vezes por segundo, como a água. */
const PASSO_MS = 33
/** Em quanto tempo o claro em volta da ficha alcança a ficha que andou. */
const ALCANCAR_MS = 140

export interface OlhoNoGas {
  x: number
  y: number
  /** Até onde ele enxerga, em px de mundo. */
  raio: number
}

/**
 * O GÁS PINTADO (Perigo › Gás, `types/mapa/gas.ts`): as casas de um gás, em faixas, com o mesmo desenho do gás da
 * sala. `chave` muda quando o desenho muda (a malha é refeita só então).
 */
export interface MalhaDoGas {
  chave: string
  cor: string
  retangulos: readonly RetanguloDoGas[]
}

/** As malhas do gás do piso: uma por gás, com a chave do desenho (o texto dos bits muda quando as casas mudam). */
export function malhasDoGas(gas: GasDaCena | undefined, piso: number): MalhaDoGas[] {
  if (gas === undefined) return []
  return gas.gases.flatMap((g) => {
    const doPiso = g.casas.find((c) => (c.piso ?? 0) === piso)
    if (doPiso === undefined) return []
    return [{ chave: `${g.cor}|${gas.casa}|${gas.colunas}|${doPiso.bits}`, cor: g.cor, retangulos: retangulosDoGas(gas, g, piso) }]
  })
}

export interface EntradaDosPerigos {
  areas: readonly PlayerHazard[]
  /** O gás pintado: fora de qualquer sala, sem os olhos do jogador (o recorte e a máscara já cortam). */
  malhas?: readonly MalhaDoGas[]
  grid: number
  /** Os olhos do jogador; ausente = mestre (a sala inteira igual). */
  olhos?: readonly OlhoNoGas[]
  /** `false` = gás parado ("Efeitos do mapa" desligado). */
  animar: boolean
  /** Modo leve: tudo na cor chapada. */
  leve?: boolean
}

export interface DependenciasDoGas {
  renderer: Renderer
  ticker: Pick<Ticker, 'add' | 'remove'>
  /** `desenhoSobPedido.pedir`: o quadro em que o gás andou. */
  pedir: () => void
  reducedMotion: () => boolean
  /** Relógio de PAREDE em ms (padrão `Date.now()`): a mancha passa no mesmo lugar no mestre e no jogador. */
  agora?: () => number
}

/** Os campos da penumbra (`mapaDePenumbra.ts`): a textura, e o grupo com o `uCampo` (onde ela cai no mundo). */
export interface CamposParaOGas {
  textura: TextureSource
  grupo: UniformGroup
}

export interface PerigosDasSalas {
  readonly camada: Container
  /** O gás da sala em que a ficha está: o jogador o monta ACIMA da penumbra. Vazio no mestre. */
  readonly daSala: Container
  /** O que o jogador só vê onde enxerga: quem monta a cena dele põe a máscara aqui. */
  readonly recortada: Container
  desenhar(entrada: EntradaDosPerigos): void
  /** Liga a penumbra do jogador. Sem ela, a sala da ficha fica recortada pela visão, como as outras. */
  usarPenumbra(campos: CamposParaOGas): void
  /** Quantas salas estão com o gás desenhado (para a conferência). */
  gases(): number
  destruir(): void
}

const VERTICE = `#version 300 es
precision highp float;
in vec2 aPosition;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
out vec2 vPos;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vPos = aPosition;
}
`

const PIXEL = `#version 300 es
precision highp float;
in vec2 vPos;
uniform vec4 uColor;
uniform sampler2D uRuido;
// deriva das manchas largas (xy) e das médias (zw), em frações do ladrilho.
uniform vec4 uDeriva;
// 1 / lado do ladrilho (px), alfa ralo, alfa denso.
uniform vec3 uGas;
// até onde a ficha enxerga: alfa ralo, alfa denso.
uniform vec2 uPerto;
// longe da ficha: alfa ralo, alfa denso, o claro que sobra.
uniform vec3 uLonge;
uniform vec3 uCor;
// os campos da penumbra (o G é o conhecido) e onde caem no mundo.
uniform sampler2D uCampos;
uniform vec4 uCampo;
// x, y, raio (px de mundo); w = 1 quando a ficha existe.
uniform vec4 uFichas[${OLHOS_NO_GAS}];
out vec4 finalColor;
const mat2 GIRO = mat2(0.8, -0.6, 0.6, 0.8);
void main() {
  vec2 p = vPos * uGas.x;
  float largo = texture(uRuido, GIRO * p * 0.47 + uDeriva.xy).g;
  vec2 torcao = vec2(largo - 0.5, texture(uRuido, p * 0.33 - uDeriva.yx).r - 0.5);
  vec2 lugar = p + uDeriva.zw + torcao * 0.13;
  float medio = texture(uRuido, lugar).r;
  float fino = texture(uRuido, GIRO * p * 2.3 - uDeriva.zw * 1.7 + torcao * 0.3).g;
  float n = largo * 0.4 + medio * 0.43 + fino * 0.17;
  float denso = smoothstep(0.28, 0.7, n);
  // O volume: a beira da mancha virada para a luz (cima, à esquerda) clareia, a outra escurece.
  float relevo = clamp((medio - texture(uRuido, lugar - vec2(0.03)).r) * 3.0, -1.0, 1.0);
  // O ruído cru, sem teto nem chão: onde ele para num valor só, a beirada do claro vira arco de compasso.
  float lobos = texture(uRuido, GIRO * p * 1.55 + uDeriva.xy * 1.4 + torcao * 0.2).r - 0.5;
  float dentro = 0.0;
  float escuro = 1.0;
  float fechado = 1.0;
  for (int i = 0; i < ${OLHOS_NO_GAS}; i += 1) {
    if (uFichas[i].w < 0.5) continue;
    dentro = 1.0;
    float d = distance(vPos, uFichas[i].xy) / max(uFichas[i].z, 1.0);
    // A cor escurece devagar e aos pedaços, a partir de perto da borda do alcance e passando muito dela: nenhum contorno para o olho fechar.
    escuro = min(escuro, smoothstep(0.55, 1.9, d + lobos * 1.5 + (fino - 0.5) * 0.6));
    // Aberto em todo o alcance; daí para fora fecha aos pedaços, uns logo e outros bem depois. O ruído só atrasa.
    fechado = min(fechado, smoothstep(0.98, 1.4, d - clamp(lobos * 1.6 + 0.3, 0.0, 0.5)));
  }
  // Só escurece onde o gás já fechou: escuro e ainda aberto, o pedaço parecia um furo cor de chão.
  escuro *= fechado;
  float a = mix(uGas.y, uGas.z, denso);
  vec3 cor = uCor * (0.72 + 0.3 * denso + 0.12 * relevo);
  if (dentro > 0.5) {
    a = mix(mix(uPerto.x, uPerto.y, denso), mix(uLonge.x, uLonge.y, denso), fechado);
    cor *= mix(1.0, uLonge.z, escuro);
    // A beirada macia do conhecido, a mesma da penumbra.
    a *= smoothstep(${AJUSTE_DA_PENUMBRA.rampa[0].toFixed(3)}, ${AJUSTE_DA_PENUMBRA.rampa[1].toFixed(3)}, texture(uCampos, (vPos - uCampo.xy) * uCampo.zw).g);
  }
  finalColor = vec4(clamp(cor, 0.0, 1.0) * a, a) * uColor.a;
}
`

let programa: GlProgram | null = null
function programaDoGas(): GlProgram {
  programa ??= new GlProgram({ vertex: VERTICE, fragment: PIXEL, name: 'gas-do-perigo' })
  return programa
}

const compilou = new WeakMap<object, boolean>()

/** O shader do gás compila neste renderer? Uma vez por renderer; não compilou = cor chapada (com aviso). */
function gasCompila(renderer: Renderer): boolean {
  const sabido = compilou.get(renderer)
  if (sabido !== undefined) return sabido
  let erro: string | null = 'o renderer não é WebGL'
  if ('gl' in renderer) {
    const gl = renderer.gl
    erro = gl.isContextLost() ? 'contexto perdido' : erroNoContexto(gl, programaDoGas())
  }
  const ok = erro === null
  compilou.set(renderer, ok)
  if (!ok) console.warn(`[gás do perigo] o shader não compilou nesta placa; fica a cor chapada (${erro})`)
  return ok
}

/** A cor escolhida, mais viva (longe do cinza dela mesma), de 0 a 1. */
export function corVivaDoGas(cor: string): [number, number, number] {
  const [r, g, b] = fracoesDaCor(cor)
  const cinza = r * 0.3 + g * 0.59 + b * 0.11
  const viva = (v: number): number => Math.min(1, Math.max(0, cinza + (v - cinza) * AJUSTE_DO_GAS.viveza))
  return [viva(r), viva(g), viva(b)]
}

/** Este perigo se desenha como gás? Só a fumaça e o vapor, e só com cor: sem cor, tudo como sempre foi. */
export function ehGas(area: PlayerHazard): boolean {
  return obscuresVision(area.kind) && lerCorDoAmbiente(area.cor) !== undefined
}

/** Os olhos que estão DENTRO da sala, no máximo `OLHOS_NO_GAS`. */
export function olhosNaSala(area: Pick<PlayerHazard, 'points'>, olhos: readonly OlhoNoGas[]): OlhoNoGas[] {
  return olhos.filter((o) => pointInRing(o, area.points)).slice(0, OLHOS_NO_GAS)
}

interface GasDeUmaSala {
  chave: string
  mesh: Mesh<Geometry, Shader>
  cor: UniformGroup
  /** Onde os olhos estão de verdade; o shader os alcança aos poucos. */
  alvos: OlhoNoGas[]
}

function chaveDoGas(area: PlayerHazard, grid: number): string {
  return `${area.cor ?? ''}|${grid}|${area.points.map((p) => `${p.x},${p.y}`).join(' ')}`
}

const fracao = (v: number): number => v - Math.floor(v)

export function criarPerigosDasSalas(dep: DependenciasDoGas): PerigosDasSalas {
  const agora = dep.agora ?? Date.now
  const camada = new Container()
  camada.label = 'perigosDasSalas'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  const recortada = new Container()
  const chapado = new Graphics()
  const gasDeFora = new Container()
  const gasDaSala = new Container()
  gasDaSala.label = 'gasDaSala'
  gasDaSala.eventMode = 'none'
  gasDaSala.interactiveChildren = false
  recortada.addChild(chapado, gasDeFora)
  camada.addChild(recortada)

  let salas: GasDeUmaSala[] = []
  let penumbra: CamposParaOGas | null = null
  let ruido: TextureSource | null = null
  let tempo: UniformGroup | null = null
  let noRelogio = false
  let andar = false
  let ultimoPasso = 0
  /** Onde o gás parado fica: 0 = aberto já parado; senão, o instante em que parou. */
  let instanteParado = 0

  function derivar(ms: number): void {
    if (tempo === null) return
    const s = ms / 1000
    const { derivaLarga, derivaMedia } = AJUSTE_DO_GAS
    const d = tempo.uniforms.uDeriva as Float32Array // o valor que `criarSala` pôs no grupo
    d[0] = fracao(s * derivaLarga[0])
    d[1] = fracao(s * derivaLarga[1])
    d[2] = fracao(s * derivaMedia[0])
    d[3] = fracao(s * derivaMedia[1])
  }

  /** Leva o claro de cada olho até a ficha; `parte` = 1 chega já. */
  function alcancar(sala: GasDeUmaSala, parte: number): void {
    const v = sala.cor.uniforms.uFichas as Float32Array // o valor que `criarSala` pôs no grupo
    for (let i = 0; i < OLHOS_NO_GAS; i += 1) {
      const alvo = sala.alvos[i]
      const k = i * 4
      if (alvo === undefined) {
        v[k + 3] = 0
        continue
      }
      // O olho que acabou de entrar (ou pulou longe) não escorrega pela sala: já nasce no lugar.
      const novo = v[k + 3] === 0 || Math.hypot(alvo.x - v[k], alvo.y - v[k + 1]) > alvo.raio * 2
      const t = novo ? 1 : parte
      v[k] += (alvo.x - v[k]) * t
      v[k + 1] += (alvo.y - v[k + 1]) * t
      v[k + 2] += (alvo.raio - v[k + 2]) * t
      v[k + 3] = 1
    }
  }

  function criarSala(area: PlayerHazard, chave: string, grid: number): GasDeUmaSala | null {
    const cor = lerCorDoAmbiente(area.cor)
    if (cor === undefined || area.points.length < 3) return null
    const pontos = new Float32Array(area.points.length * 2)
    area.points.forEach((p, i) => {
      pontos[i * 2] = p.x
      pontos[i * 2 + 1] = p.y
    })
    const indices = earcut(pontos)
    if (indices.length === 0) return null
    return montarSala(pontos, new Uint32Array(indices), cor, chave, grid)
  }

  /** A malha do gás pintado: dois triângulos por faixa de casas. */
  function criarMalha(malha: MalhaDoGas, chave: string, grid: number): GasDeUmaSala | null {
    const cor = lerCorDoAmbiente(malha.cor)
    if (cor === undefined || malha.retangulos.length === 0) return null
    const pontos = new Float32Array(malha.retangulos.length * 8)
    const indices = new Uint32Array(malha.retangulos.length * 6)
    malha.retangulos.forEach((r, i) => {
      pontos.set([r.x, r.y, r.x + r.w, r.y, r.x + r.w, r.y + r.h, r.x, r.y + r.h], i * 8)
      const v = i * 4
      indices.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6)
    })
    return montarSala(pontos, indices, cor, chave, grid)
  }

  function montarSala(pontos: Float32Array, indices: Uint32Array, cor: string, chave: string, grid: number): GasDeUmaSala {
    ruido ??= texturaDoRuido()
    tempo ??= new UniformGroup({ uDeriva: { value: new Float32Array(4), type: 'vec4<f32>' } })
    const { alfaRalo, alfaDenso, alfaPertoRalo, alfaPertoDenso, alfaLongeRalo, alfaLongeDenso, claroLonge, ladrilhoEmCasas } = AJUSTE_DO_GAS
    const grupo = new UniformGroup({
      uGas: { value: new Float32Array([1 / (ladrilhoEmCasas * Math.max(1, grid)), alfaRalo, alfaDenso]), type: 'vec3<f32>' },
      uPerto: { value: new Float32Array([alfaPertoRalo, alfaPertoDenso]), type: 'vec2<f32>' },
      uLonge: { value: new Float32Array([alfaLongeRalo, alfaLongeDenso, claroLonge]), type: 'vec3<f32>' },
      uCor: { value: new Float32Array(corVivaDoGas(cor)), type: 'vec3<f32>' },
      uFichas: { value: new Float32Array(OLHOS_NO_GAS * 4), type: 'vec4<f32>', size: OLHOS_NO_GAS },
    })
    const mesh = new Mesh<Geometry, Shader>({
      geometry: new Geometry({ attributes: { aPosition: { buffer: pontos, format: 'float32x2' } }, indexBuffer: indices }),
      shader: new Shader({
        glProgram: programaDoGas(),
        // Sem penumbra ninguém está "dentro" no shader: a textura dos campos só precisa existir.
        resources: { uRuido: ruido, uCampos: penumbra?.textura ?? ruido, tempo, gas: grupo, ...(penumbra === null ? {} : { penumbra: penumbra.grupo }) },
      }),
    })
    mesh.eventMode = 'none'
    return { chave, mesh, cor: grupo, alvos: [] }
  }

  function soltar(sala: GasDeUmaSala): void {
    const { geometry, shader } = sala.mesh
    sala.mesh.destroy()
    geometry.destroy()
    shader?.destroy()
  }

  function passo(): void {
    const t = agora()
    const desde = Math.abs(t - ultimoPasso)
    if (desde < PASSO_MS) return
    ultimoPasso = t
    if (dep.reducedMotion()) {
      instanteParado = t
      andar = false
      for (const sala of salas) alcancar(sala, 1)
      sairDoRelogio()
    } else {
      derivar(t)
      for (const sala of salas) alcancar(sala, 1 - Math.exp(-desde / ALCANCAR_MS))
    }
    dep.pedir()
  }

  function sairDoRelogio(): void {
    if (!noRelogio) return
    noRelogio = false
    dep.ticker.remove(passo)
  }

  return {
    camada,
    recortada,
    daSala: gasDaSala,
    usarPenumbra(campos) {
      penumbra = campos
      for (const sala of salas) soltar(sala)
      salas = []
    },
    gases: () => salas.length,
    desenhar({ areas, malhas = [], grid, olhos, animar, leve }) {
      const comGas = leve !== true && (areas.some(ehGas) || malhas.length > 0) && gasCompila(dep.renderer)
      drawHazardAreas(chapado, comGas ? areas.filter((a) => !ehGas(a)) : areas)
      // Sem o shader (placa antiga, modo leve): o gás pintado em cor chapada, como o perigo sem cor.
      if (!comGas) for (const malha of malhas) for (const r of malha.retangulos) chapado.rect(r.x, r.y, r.w, r.h).fill({ color: malha.cor, alpha: AJUSTE_DO_GAS.alfaRalo })
      const livres = new Map(salas.map((s) => [s.chave, s]))
      const proximas: GasDeUmaSala[] = []
      for (const area of comGas ? areas : []) {
        if (!ehGas(area)) continue
        const chave = chaveDoGas(area, grid)
        const sala = livres.get(chave) ?? criarSala(area, chave, grid)
        if (sala === null) continue
        livres.delete(chave)
        sala.alvos = penumbra === null ? [] : olhosNaSala(area, olhos ?? [])
        const pai = sala.alvos.length > 0 ? gasDaSala : gasDeFora
        if (sala.mesh.parent !== pai) pai.addChild(sala.mesh)
        proximas.push(sala)
      }
      for (const malha of comGas ? malhas : []) {
        const chave = `malha|${grid}|${malha.chave}`
        const sala = livres.get(chave) ?? criarMalha(malha, chave, grid)
        if (sala === null) continue
        livres.delete(chave)
        sala.alvos = []
        if (sala.mesh.parent !== gasDeFora) gasDeFora.addChild(sala.mesh)
        proximas.push(sala)
      }
      for (const sobra of livres.values()) soltar(sobra)
      salas = proximas

      const vaiAndar = salas.length > 0 && animar && !dep.reducedMotion()
      if (!vaiAndar && andar) instanteParado = agora()
      andar = vaiAndar
      if (andar) {
        if (!noRelogio) {
          noRelogio = true
          ultimoPasso = agora()
          dep.ticker.add(passo)
        }
        derivar(agora())
        for (const sala of salas) alcancar(sala, 0)
      } else {
        sairDoRelogio()
        derivar(instanteParado)
        for (const sala of salas) alcancar(sala, 1)
      }
      if (salas.length > 0) dep.pedir()
    },
    destruir() {
      sairDoRelogio()
      for (const sala of salas) soltar(sala)
      salas = []
      ruido?.destroy()
      ruido = null
      tempo = null
      gasDaSala.destroy({ children: true })
      camada.destroy({ children: true })
    },
  }
}
