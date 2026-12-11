import type { CenaTransicao, CriarCena, OpcoesDaCena, ThreeModule } from '../../transicoes/tipos'
import { clamp01, easeInOutSine, easeOutCubic, span } from '../../transicoes/curvas'
import { DEGRAU_DO_TREMOR_REDUZIDO_S, DEGRAU_DO_TREMOR_S } from './kirin'
import MODELO from './kirin-3d/modelo.json'
import { GRAUS, lerModeloDoKirin3d } from './_modeloDoKirin3d'
import { criarCorpoDoKirin3d, type PoseDoKirin3d, type VisualDoKirin3d } from './_corpoDoKirin3d'

/**
 * Kirin 3D, CENA DE TESTE do corpo (etapa C1, 11/11/2026). PROVISÓRIA: a próxima etapa troca este arquivo pelo
 * encaixe do corpo (`_corpoDoKirin3d.ts`) no céu de tempestade da cena 2D. Aqui o Kirin 3D está sozinho num
 * fundo noturno, numa sequência de 10 s que mostra o que a 2D não tem: volume, oclusão, perspectiva e ossos.
 *
 *    0 a 1,5 s   o olho acende e o traço se desenha, com o corpo acendendo atrás dele, de frente;
 *  1,5 a 4 s     gira até 40° para um lado e para o outro e depois inclina 18° para cima e para baixo;
 *    4 a 6,5 s   vem para a câmera em perspectiva de verdade: patas alternando, cabeça abaixando e virando,
 *                galhada e bigodes com atraso;
 *  6,5 a 8,5 s   rugido: a cabeça recolhe, a mandíbula abre, a cabeça empurra, o tremor vai ao máximo;
 *  8,5 a 10 s    volta ao repouso e some em preto.
 *
 * Tudo é função pura de `t`: `poseDeTesteDoKirin3d` (ossos, posição, giro, escala) e `visualDeTesteDoKirin3d`
 * (desenho, brilho, tremor, olho). Nenhum ângulo passa dos limites do modelo (`ossos[].limites`).
 */

export const ROTEIRO_DE_TESTE_DO_KIRIN_3D = {
  cortinaFim: 0.2,
  olhoAcende: 0.12,
  desenhoInicio: 0.3,
  desenhoFim: 1.5,
  giroInicio: 1.5,
  giroFim: 3.2,
  inclinaInicio: 3.1,
  inclinaFim: 4.0,
  vemInicio: 4.0,
  vemFim: 6.5,
  rugidoInicio: 6.5,
  bocaAbre: 6.67,
  rugidoSustentaAte: 8.0,
  rugidoFim: 8.5,
  voltaFim: 9.4,
  somePretoInicio: 9.1,
  fim: 10,
} as const
const R = ROTEIRO_DE_TESTE_DO_KIRIN_3D

/** A câmera da cena 2D: lente de 30° e uma vista de 10 de altura no plano do Kirin em repouso. */
const FOV = 30
const TAN_MEIO_FOV = Math.tan((FOV * Math.PI) / 360)
const VISTA_ALTURA = 10
const VISTA_LARGURA = 12.6
const DISTANCIA_PADRAO = VISTA_ALTURA / 2 / TAN_MEIO_FOV

/** Altura do Kirin em repouso (unidades do mundo) e onde fica o centro dele. */
const ALTURA_EM_REPOUSO = 6.4
const Y_EM_REPOUSO = 0.1
/** O quanto ele vem para a câmera (a câmera está a ~18,7): de perto a cabeça cresce bem mais que a galhada. */
const Z_DE_PERTO = 6.2
/** De perto ele sobe um pouco: o queixo fica dentro do quadro e as pontas da galhada passam do alto. */
const Y_DE_PERTO = 0.85

export const GIRO_MAXIMO_GRAUS = 40
export const INCLINACAO_MAXIMA_GRAUS = 18
/** A mandíbula no rugido (o limite do modelo é 35°). */
export const ABERTURA_DA_MANDIBULA_GRAUS = 28
/** Movimento reduzido: todo ângulo e todo deslocamento ficam nisto do normal, e nada treme por degrau. */
export const FATOR_DO_MOVIMENTO_REDUZIDO = 0.28

const PASSADAS_POR_SEGUNDO = 1.7
const VIRADAS_DA_CABECA_POR_SEGUNDO = 0.62
const RESPIRACAO = 0.006
const PERIODO_DA_RESPIRACAO_S = 2.8
const TREME_A_BOCA = 0.07

// Visual: os números da cena 2D (`estadoDoKirin`), para o corpo ser julgado com a mesma luz.
const TREMOR_DO_TRACO = 0.9
const TREMOR_DO_TRACO_REDUZIDO = 0.25
const TREMOR_NO_RUGIDO = 0.75
const PISCA_DO_BRILHO = 0.12
const ENGROSSA_NO_RUGIDO = 0.05
const PULSO_DA_ESPESSURA = 0.09
const MANCHAS_NO_RUGIDO = 3.2
const FAISCAS_NO_RUGIDO = 0.7
const BRASA_NO_ESCURO = 1.15
const BRASA_NO_CORPO = 0.12
const ESTOURO_DA_BRASA = 0.7
const ESTOURO_DA_BRASA_S = 0.35
const TREMOR_DA_CAMERA_NO_RUGIDO = 0.05

const CEU_ALTO = [0x07, 0x0d, 0x22].map((v) => (v / 255).toFixed(4)).join(', ')
const CEU_BAIXO = [0x0e, 0x1a, 0x3a].map((v) => (v / 255).toFixed(4)).join(', ')

export const MODELO_DO_KIRIN_3D = lerModeloDoKirin3d(MODELO)
const LIMITES = new Map(MODELO_DO_KIRIN_3D.ossos.map((osso) => [osso.nome, osso.limites]))

/** Acaso determinístico de um número (0 a 1): o mesmo em toda execução. */
function acaso(n: number): number {
  const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453
  return s - Math.floor(s)
}

function rampa(x: number): number {
  const u = clamp01(x)
  return u * u * (3 - 2 * u)
}

/** Um vai e volta completo (sobe a 1, desce a -1, volta a 0) com x de 0 a 1, saindo e chegando sem tranco. */
function ciclo(x: number): number {
  return Math.sin(2 * Math.PI * x) * rampa(x / 0.2) * rampa((1 - x) / 0.2)
}

// ── Os sinais da sequência (graus) ───────────────────────────────────────────

const giroEm = (t: number) => GIRO_MAXIMO_GRAUS * ciclo(span(t, R.giroInicio, R.giroFim))
const inclinacaoEm = (t: number) => INCLINACAO_MAXIMA_GRAUS * ciclo(span(t, R.inclinaInicio, R.inclinaFim))
/** 0 a 1: perto da câmera. Vai de 4 a 6,5 s, fica no rugido e volta no fim. */
const vemEm = (t: number) => easeInOutSine(span(t, R.vemInicio, R.vemFim)) * (1 - easeInOutSine(span(t, R.rugidoFim, R.voltaFim)))
/** O galope só existe enquanto ele vem: entra e sai macio, e no rugido as patas estão plantadas. */
const galopeEm = (t: number) => rampa(span(t, R.vemInicio, R.vemInicio + 0.4)) * (1 - rampa(span(t, R.rugidoInicio - 0.3, R.rugidoInicio + 0.1)))
const passadaEm = (t: number) => 2 * Math.PI * PASSADAS_POR_SEGUNDO * (t - R.vemInicio)
const viradaEm = (t: number) => 2 * Math.PI * VIRADAS_DA_CABECA_POR_SEGUNDO * (t - R.vemInicio)
const balancoEm = (t: number) => 6 * Math.sin(2 * Math.PI * 0.45 * (t - R.vemInicio)) * galopeEm(t)
const cabecaViraEm = (t: number) => 14 * Math.sin(viradaEm(t)) * galopeEm(t)
/** O rugido, 0 a 1: abre de uma vez, sustenta e fecha. Fora de [bocaAbre, rugidoFim] vale exatamente 0. */
const rugidoEm = (t: number) => easeOutCubic(span(t, R.bocaAbre, R.bocaAbre + 0.2)) * (1 - easeInOutSine(span(t, R.rugidoSustentaAte, R.rugidoFim)))
/** A antecipação: a cabeça recolhe antes de a boca abrir e solta quando abre. */
const antecipaEm = (t: number) => easeInOutSine(span(t, R.rugidoInicio, R.bocaAbre)) * (1 - easeOutCubic(span(t, R.bocaAbre, R.bocaAbre + 0.13)))
/** Para onde o corpo inteiro está virando (o que a galhada, os bigodes e os membros seguem com atraso). */
const viraEm = (t: number) => giroEm(t) + balancoEm(t) + 0.6 * cabecaViraEm(t)

type Graus = [number, number, number]

/** Os ângulos de cada osso em graus, antes dos limites. */
function ossosEm(t: number, tremePorDegrau: boolean): Record<string, Graus> {
  const galope = galopeEm(t)
  const passada = passadaEm(t)
  const virada = viradaEm(t)
  const rugido = rugidoEm(t)
  const antecipa = antecipaEm(t)
  const vem = vemEm(t)
  const degrau = Math.floor(t / DEGRAU_DO_TREMOR_S + 1e-6)
  /** Quanto uma ponta ficou para trás: o que o corpo girou nos últimos `atraso` segundos. */
  const arrastoDoGiro = (atraso: number) => viraEm(t) - viraEm(t - atraso)
  const arrastoDaInclinacao = (atraso: number) => inclinacaoEm(t) - inclinacaoEm(t - atraso)
  const estremece = (vezesPorSegundo: number, fase: number) => Math.sin(2 * Math.PI * vezesPorSegundo * t + fase) * rugido
  const angulos: Record<string, Graus> = {}

  angulos.corpo = [3 * Math.sin(passada + 0.5) * galope - 2 * antecipa + 2 * rugido, 0, 2 * Math.sin(passada * 0.5) * galope]
  // A cabeça abaixa enquanto ele vem, recolhe na antecipação e levanta o focinho para a câmera no rugido.
  angulos.cabeca = [
    7 * rampa(span(t, R.vemInicio + 0.2, R.vemInicio + 1.4)) * vem * (1 - rugido) + 3 * antecipa - 4 * rugido + 1.2 * Math.sin(passada + 2) * galope,
    cabecaViraEm(t) + 2.5 * estremece(9, 0) - 0.25 * (giroEm(t) - giroEm(t - 0.1)),
    3 * Math.sin(virada + 1) * galope,
  ]
  angulos.mandibula = [ABERTURA_DA_MANDIBULA_GRAUS * rugido * (1 - (tremePorDegrau ? TREME_A_BOCA * acaso(degrau * 2.37 + 5.1) : 0)), 0, 0]

  // Crista, bigodes e galhada estão deitados numa superfície curva: todo balanço (z) leva junto 0,4 de dobra (x), senão enterram no corpo.
  const cristaZ = -0.5 * arrastoDoGiro(0.1) + 5 * Math.sin(virada - 0.6) * galope + 1.5 * estremece(11, 0.4)
  angulos.crista = [0.4 * Math.abs(cristaZ) + 7 * rugido, 0, cristaZ]
  for (const [lado, sinal] of [['esq', 1], ['dir', -1]] as const) {
    // No rugido os bigodes abrem para os lados e estremecem.
    const z1 = -0.7 * arrastoDoGiro(0.16) + 8 * Math.sin(virada - 1.1) * galope + sinal * 10 * rugido + 3 * estremece(12, sinal)
    const z2 = -0.9 * arrastoDoGiro(0.24) + 12 * Math.sin(virada - 1.9) * galope + sinal * 8 * rugido + 4 * estremece(12, 1 + sinal)
    angulos[`bigode_${lado}_1`] = [0.4 * Math.abs(z1), 0, z1]
    angulos[`bigode_${lado}_2`] = [0.4 * Math.abs(z2), 0, z2]

    const daPata = passada + (sinal > 0 ? 0 : Math.PI)
    angulos[`pata_frente_${lado}_ombro`] = [20 * Math.sin(daPata) * galope + 5 * rugido + 0.5 * arrastoDaInclinacao(0.1), 0, 4 * Math.sin(daPata + 1.2) * galope]
    angulos[`pata_frente_${lado}_cotovelo`] = [24 * Math.sin(daPata - 1.0) * galope - 7 * rugido, 0, 0]
    angulos[`pata_frente_${lado}_garra`] = [13 * Math.sin(daPata - 1.9) * galope + 9 * rugido + 2.5 * estremece(10, sinal), 0, 0]

    // Os membros do alto alternam com as patas da frente e chicoteiam em cadeia.
    const doMembro = passada + Math.PI / 2 + (sinal > 0 ? Math.PI : 0)
    angulos[`membro_alto_${lado}_1`] = [9 * Math.sin(doMembro) * galope + 4 * rugido, 0, 5 * Math.sin(doMembro + 0.8) * galope - 0.4 * arrastoDoGiro(0.12)]
    angulos[`membro_alto_${lado}_2`] = [11 * Math.sin(doMembro - 0.8) * galope, 0, 6 * Math.sin(doMembro) * galope - 0.5 * arrastoDoGiro(0.18)]
    angulos[`membro_alto_${lado}_3`] = [12 * Math.sin(doMembro - 1.6) * galope, 0, 7 * Math.sin(doMembro - 0.8) * galope - 0.6 * arrastoDoGiro(0.24)]
  }
  for (let n = 1; n <= 5; n++) {
    const atraso = 0.09 + 0.025 * n
    const z = -0.55 * arrastoDoGiro(atraso) + 6 * Math.sin(virada - 0.9 - 0.3 * n) * galope + 1.8 * estremece(11, n * 1.7)
    // No rugido a galhada eriça (levanta do corpo, para a câmera); na inclinação fica um pouco para trás.
    const levanta = 8 * rugido + Math.max(0, 0.45 * arrastoDaInclinacao(atraso))
    angulos[`galhada_${n}_base`] = [0.4 * Math.abs(0.5 * z) + 0.6 * levanta, 0, 0.5 * z]
    angulos[`galhada_${n}_ponta`] = [0.4 * Math.abs(0.9 * z) + levanta, 0, 0.9 * z]
  }
  return angulos
}

/**
 * A pose do Kirin no instante `t` da sequência de teste: função pura. Com `reduzir`, todos os ângulos e
 * deslocamentos ficam em `FATOR_DO_MOVIMENTO_REDUZIDO` do normal e nada treme por degrau.
 */
export function poseDeTesteDoKirin3d(t: number, reduzir = false): PoseDoKirin3d {
  const tt = Math.min(R.fim, Math.max(0, t))
  const fator = reduzir ? FATOR_DO_MOVIMENTO_REDUZIDO : 1
  const emGraus = ossosEm(tt, !reduzir)
  const angulos: Record<string, Graus> = {}
  for (const [nome, [x, y, z]] of Object.entries(emGraus)) {
    const limites = LIMITES.get(nome)
    if (!limites) throw new Error(`cena de teste do Kirin 3D: o modelo não tem o osso ${nome}`)
    const dentro = (valor: number, [minimo, maximo]: readonly [number, number]) => Math.min(maximo, Math.max(minimo, valor)) * fator * GRAUS
    angulos[nome] = [dentro(x, limites.x), dentro(y, limites.y), dentro(z, limites.z)]
  }
  const galope = galopeEm(tt)
  const passada = passadaEm(tt)
  const rugido = rugidoEm(tt)
  const antecipa = antecipaEm(tt)
  const vem = vemEm(tt)
  const respira = reduzir ? 0 : RESPIRACAO * Math.sin((2 * Math.PI * tt) / PERIODO_DA_RESPIRACAO_S)
  return {
    angulos,
    posicao: [
      fator * 0.22 * Math.sin(passada * 0.5) * galope,
      Y_EM_REPOUSO + fator * ((Y_DE_PERTO - Y_EM_REPOUSO) * vem + 0.1 * Math.sin(passada) * galope - 0.12 * antecipa + 0.1 * rugido),
      // No rugido a cabeça empurra: o corpo inteiro avança um pouco depois de recolher.
      fator * (Z_DE_PERTO * vem - 0.5 * antecipa + 0.7 * rugido),
    ],
    giro: [
      // Enquanto vem, ele deita um pouco para a frente: a cabeça chega antes do resto.
      fator * (inclinacaoEm(tt) - 7 * vem) * GRAUS,
      fator * (giroEm(tt) + balancoEm(tt)) * GRAUS,
      fator * 2.5 * Math.sin(passada * 0.5) * galope * GRAUS,
    ],
    escala: ALTURA_EM_REPOUSO * (1 + respira) * (1 + fator * (0.035 * rugido - 0.03 * antecipa)),
  }
}

/** O visual do Kirin no instante `t` da sequência de teste: função pura, com os números da cena 2D. */
export function visualDeTesteDoKirin3d(t: number, reduzir = false): VisualDoKirin3d {
  const tt = Math.min(R.fim, Math.max(0, t))
  const degrau = Math.floor(tt / (reduzir ? DEGRAU_DO_TREMOR_REDUZIDO_S : DEGRAU_DO_TREMOR_S) + 1e-6)
  const rugido = rugidoEm(tt)
  const u = span(tt, R.desenhoInicio, R.desenhoFim)
  // O desenho parte depressa (o traço não pode ficar parado no olho) e assenta no fim.
  const desenho = 0.35 * u + 0.65 * easeInOutSine(u)
  // Tempo acumulado de rugido (a área do trapézio): no rugido as manchas correm mais.
  const rugidoAcumulado = (() => {
    const sobe = span(tt, R.bocaAbre, R.bocaAbre + 0.2)
    const desce = span(tt, R.rugidoSustentaAte, R.rugidoFim)
    return 0.1 * sobe * sobe + Math.max(0, Math.min(tt, R.rugidoSustentaAte) - (R.bocaAbre + 0.2)) + (R.rugidoFim - R.rugidoSustentaAte) * (desce - 0.5 * desce * desce)
  })()
  return {
    desenho,
    corpo: 1,
    brilho: 1 + (reduzir ? 0 : PISCA_DO_BRILHO * (acaso(degrau * 7.13 + 1.7) - 0.5)),
    tremor: reduzir ? TREMOR_DO_TRACO_REDUZIDO : TREMOR_DO_TRACO * (1 + TREMOR_NO_RUGIDO * rugido),
    espessura: reduzir ? 1 : 1 + rugido * (ENGROSSA_NO_RUGIDO + PULSO_DA_ESPESSURA * (2 * acaso(degrau * 5.31 + 2.2) - 1)),
    // O olho acende antes do traço: no escuro, é a brasa dele que se vê.
    olho: easeOutCubic(span(tt, R.olhoAcende, R.olhoAcende + 0.08)),
    brasa:
      BRASA_NO_CORPO +
      (BRASA_NO_ESCURO - BRASA_NO_CORPO) * (1 - easeInOutSine(span(tt, R.desenhoInicio + 0.25, R.desenhoFim))) +
      ESTOURO_DA_BRASA * (1 - span(tt, R.olhoAcende, R.olhoAcende + ESTOURO_DA_BRASA_S)),
    manchas: tt + (reduzir ? 0.4 : 1) * MANCHAS_NO_RUGIDO * rugidoAcumulado,
    raios: span(tt, R.desenhoInicio, R.desenhoInicio + 0.1) * (1 + (reduzir ? 0 : FAISCAS_NO_RUGIDO * rugido)),
  }
}

/** Tudo o que a cena desenha no instante `t`: pose, visual, cortina e o tremor de câmera do rugido. */
export function estadoDeTesteDoKirin3d(t: number, reduzir = false) {
  const tt = Math.min(R.fim, Math.max(0, t))
  const treme = reduzir ? 0 : TREMOR_DA_CAMERA_NO_RUGIDO * rugidoEm(tt)
  const voltas = 2 * Math.PI * tt
  return {
    fade: Math.max(1 - easeOutCubic(span(tt, 0, R.cortinaFim)), easeInOutSine(span(tt, R.somePretoInicio, R.fim))),
    pose: poseDeTesteDoKirin3d(tt, reduzir),
    visual: visualDeTesteDoKirin3d(tt, reduzir),
    cameraX: treme > 0 ? treme * (0.6 * Math.sin(voltas * 11.3 + 0.7) + 0.4 * Math.sin(voltas * 17.9 + 2.9)) : 0,
    cameraY: treme > 0 ? treme * (0.6 * Math.sin(voltas * 12.7 + 3.4) + 0.4 * Math.sin(voltas * 19.3 + 1.1)) : 0,
  }
}

// ── A cena ───────────────────────────────────────────────────────────────────

/** O fundo cobre a tela toda sem depender da câmera: noite em degradê, com um grão que desfaz as faixas do degradê no vídeo. */
const VERTICE_FUNDO = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

const FRAG_FUNDO = /* glsl */ `
varying vec2 vUv;
void main() {
  vec3 cor = mix(vec3(${CEU_BAIXO}), vec3(${CEU_ALTO}), smoothstep(0.0, 1.0, vUv.y));
  float grao = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  gl_FragColor = vec4(cor + grao / 255.0, 1.0);
}`

export function criarCenaDeTesteDoKirin3d(THREE: ThreeModule, opcoes: OpcoesDaCena): CenaTransicao {
  const reduzir = opcoes.reduzirMovimento
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 120)
  scene.add(camera)
  let distancia = DISTANCIA_PADRAO

  const planoDoFundo = new THREE.PlaneGeometry(2, 2)
  const materialDoFundo = new THREE.ShaderMaterial({ vertexShader: VERTICE_FUNDO, fragmentShader: FRAG_FUNDO, transparent: true, depthTest: false, depthWrite: false })
  const fundo = new THREE.Mesh(planoDoFundo, materialDoFundo)
  fundo.name = 'fundo'
  fundo.renderOrder = 0
  fundo.frustumCulled = false
  scene.add(fundo)

  const corpo = criarCorpoDoKirin3d(THREE, MODELO_DO_KIRIN_3D, { reduzirMovimento: reduzir })
  scene.add(corpo.grupo)

  function atualizar(t: number) {
    const e = estadoDeTesteDoKirin3d(t, reduzir)
    corpo.atualizar(e.pose, e.visual, Math.min(R.fim, Math.max(0, t)))
    camera.position.set(e.cameraX, e.cameraY, distancia)
    return { fade: e.fade }
  }

  function ajustarTela(novo: number) {
    const aspecto = Math.max(0.2, novo)
    // Em tela estreita a câmera recua: a largura do Kirin tem de caber.
    distancia = Math.max(VISTA_ALTURA / 2 / TAN_MEIO_FOV, VISTA_LARGURA / 2 / (TAN_MEIO_FOV * aspecto))
    camera.aspect = aspecto
    camera.updateProjectionMatrix()
    camera.position.z = distancia
  }

  function descartar() {
    corpo.descartar()
    planoDoFundo.dispose()
    materialDoFundo.dispose()
  }

  ajustarTela(16 / 9)
  atualizar(0)

  return { scene, camera, atualizar, ajustarTela, descartar }
}

const criarCena: CriarCena = criarCenaDeTesteDoKirin3d
export default criarCena
