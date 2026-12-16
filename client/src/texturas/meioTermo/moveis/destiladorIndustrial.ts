/**
 * DESTILADOR INDUSTRIAL (14/12/2026): um balão de cobre de 1,5 casa em cima de um queimador de ferro, com o pescoço curvo
 * de latão que desce numa serpentina de seis voltas dentro de um barril aberto com água; da serpentina, um tubo leva aos
 * três garrafões de vidro enfileirados, com o roxo cada vez mais claro.
 *
 * Duas versões: FERVENDO (esta: o fogo nas janelas do queimador, o cobre esquentado embaixo, os garrafões cheios e o vapor
 * na válvula) e PARADO (o fogo apagado, o pescoço solto e o balão aberto, os garrafões vazios com borra seca no fundo).
 *
 * TAMANHO. O menor lado da pegada manda na escala; a altura acompanha. AS DUAS VISTAS saem da mesma descrição
 * (`doCorpoEmPe/corpo.ts`, `tubosEmDuasVistas.ts`). Perfil da 3/4: `{ modo: 'derivado', espessura: 0, alturaSolta: 1.8 * G }`.
 */
import type { AnimacaoDoMovel } from '../../../lib/mobilia/animadores'
import type { Rgb } from '../../ruido'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { elipse } from './formas'
import { ruido, type Cena, type Sombra } from './motor'
import { montarNasDuasVistas, sementeDoObjeto, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'
import { degrau, PISO_DE_AMEIXA, puxar, tonsDoMetalVelho } from './doTubulao/chapa'
import { barraNoAr, bolaDeFerro, sombraDaBarra } from './doCorpoEmPe/barras'
import { sombraDoCorpo, type LuzNoCorpo, type Perfil, type VistoNoCorpo } from './doCorpoEmPe/corpo'
import { torneado } from './doTanqueDeVidro/ferragem'
import { pregar, quartosDoGiro } from './pipaDeitada'
import { aguaDoBarril, barril, canoLiso, garrafao, tubos } from './doDestilador/partes'
import { BALAO, BARRIL, comoTanque, GARRAFOES, MENOR_LADO, noLugar, VALVULA, type Destilador, type VersaoDoDestilador } from './doDestilador/obra'

/** O vapor sai da válvula do ombro do balão, só na versão que ferve. */
export const ANIMACAO_DO_DESTILADOR_INDUSTRIAL: AnimacaoDoMovel = { animador: 'vapor', pivo: { x: 0.19, y: 0.57 }, periodoMs: 2600 }

const QUEIMADOR: Perfil = [
  [34, 0],
  [34, 12],
  [31, 14.5],
  [26, 14.5],
]
/** O balão é baixo e largo, como o de um alambique: mais largo que alto. */
const PANELA: Perfil = [
  [30, 14],
  [38, 20.5],
  [41, 31],
  [39.5, 42],
  [33, 52.5],
  [22, 60],
  [13, 63.5],
  [12.5, 72],
  [14.5, 73],
  [14.5, 76],
  [9, 76],
]
/** O pescoço curvo: sobe do colar do balão, faz a volta e mergulha na água do barril. */
const PESCOCO = [
  [-42, -4, 75],
  [-40, -6, 88],
  [-28, -10, 98],
  [-6, -15, 98],
  [16, -19, 89],
  [30, -21, 76],
  [36, -22, 63],
  [37, -22, 52],
] as const
/**
 * Parado, o balão está aberto: o capacete (a cúpula de cima, com o colar do pescoço) foi tirado e ficou no chão, ao lado,
 * e o balão acaba no ombro, numa beira grossa em volta de uma boca escura de 0,4 casa.
 */
const PANELA_ABERTA: Perfil = [
  [30, 14],
  [38, 20.5],
  [41, 31],
  [39.5, 42],
  [33, 52.5],
  [22, 60],
  [15.6, 62.2],
  [12.4, 62.2],
]
const ALTO_DA_BOCA_ABERTA = 62.2
const RAIO_DA_BOCA_ABERTA = 11.2
/** O capacete tirado, pousado no chão ao lado do balão, na frente à esquerda (px do objeto). */
const CAPACETE: Perfil = [
  [17.5, 0],
  [17, 1.6],
  [13, 4.4],
  [8.6, 6],
  [6.8, 6.6],
  [6.8, 10.4],
  [8, 11],
  [8, 12.6],
  [4.8, 12.6],
]
const LUGAR_DO_CAPACETE = { x: -62, y: 45 } as const
const FOGO_FUNDO: Rgb = [0xb0, 0x5a, 0x2a]
const FOGO_CLARO: Rgb = [0xf2, 0xbe, 0x6a]
const FURO: Rgb = [0x30, 0x2a, 0x34]
/** A fuligem do fundo que o fogo lambe: marrom queimado (o vinho de antes, #5a3a4c, deixava o balão de barro). */
const CALOR: Rgb = [0x52, 0x36, 0x34]
/**
 * A pele de cobre do balão e do capacete, nas versões de cobre: o cobre (#9a5a3a), a luz (#d29a6e) e a sombra
 * (#4a2e2c), com manchas de azinhavre #6f8a7a, foscas. Só com o tom do metal velho, o balão e o pescoço saíam
 * marrom-vinho fosco e liam como pote de barro.
 *
 * Rodada 5 (16/12): esse cobre saía laranja-abóbora vivo (saturação p95 0,56) e, na mesa, o balão lia como cabaça e
 * saltava mais que tudo em volta. Agora é cobre velho da pintura: meio #7a564c (o #7a5044 pedido tem saturação 0,44,
 * acima do teto de 0,40), luz #a8806e e sombra #4a3030, puxado
 * quase por inteiro por cima do tom do material (que é o cobre de todas as peças e continua o mesmo).
 */
const COBRE: Rgb = [0x7a, 0x56, 0x4c]
const COBRE_BRILHO: Rgb = [0xa8, 0x80, 0x6e]
const COBRE_SOMBRA: Rgb = [0x4a, 0x30, 0x30]
/** O quanto o cobre velho cobre o tom do material. */
const PESO_DO_COBRE_VELHO = 0.9
const PATINA: Rgb = [0x6f, 0x8a, 0x7a]
/** As manchas de azinhavre: o lado da volta (0 = de frente), a altura e o raio, em px do objeto. */
const MANCHAS_DE_PATINA: readonly (readonly [number, number, number])[] = [[-0.75, 27, 6], [0.4, 24, 4.8], [1.15, 30, 5.4]]

type PorCima = (v: VistoNoCorpo, luz: LuzNoCorpo, s: Float32Array) => void

/** O corpo é cobre de verdade (e não ferro, na versão em ferro): o tom do material puxa para o laranja. */
function deCobre(q: Destilador): boolean {
  const [r, g, b] = q.matCobre.rgb
  return r - b > 40 && r > g
}

/**
 * A pele de cobre (a luz, a sombra e o brilho); a pátina vem depois da fuligem, para não sumir nela. Na 3/4 o brilho é
 * uma faixa de beira firme (metal, não barro). De cima, rodada 5 (16/12), é um degradê só: a faixa em meia-lua deixava
 * o miolo da luz mais escuro que ela, um feijão escuro no quarto de cima à esquerda; agora o brilho cresce macio até o
 * ponto mais aceso (~0,4 casa) e cai contínuo para a sombra embaixo à direita.
 */
function peleDeCobre(luz: LuzNoCorpo, s: Float32Array, olhar: Olhar): void {
  puxar(s, COBRE, PESO_DO_COBRE_VELHO)
  if (olhar === 0) {
    puxar(s, COBRE_SOMBRA, 0.75 * degrau(0.45, -0.1, luz.direta))
    puxar(s, COBRE_BRILHO, 0.9 * degrau(0.45, 0.85, luz.direta))
    return
  }
  // Metal, não barro: a sombra fecha depressa do lado de lá e a faixa de brilho tem beira firme.
  puxar(s, COBRE_SOMBRA, 0.8 * degrau(0.32, -0.15, luz.direta))
  // A faixa: uma meia-lua entre dois níveis de luz (larga, ela virava uma mancha clara de um quarto do balão).
  puxar(s, COBRE_BRILHO, 0.9 * degrau(0.72, 0.77, luz.direta) * degrau(0.91, 0.86, luz.direta))
}

function patina(q: Destilador, v: VistoNoCorpo, s: Float32Array): void {
  const z = v.z / q.k
  for (const [a, zm, r] of MANCHAS_DE_PATINA) {
    const d = Math.hypot((v.ang - a) * (v.r / q.k), z - zm) / r + ruido(v.ang * 9 + a, z * 0.3) * 0.35
    if (d < 1.2) puxar(s, PATINA, 0.78 * degrau(1.05, 0.75, d))
  }
}

/** As sete janelas do queimador: o fogo nelas quando ferve, o escuro quando está parado. */
function janelasDoQueimador(q: Destilador): PorCima {
  const { k } = q
  const aceso = q.versao === 'fervendo'
  return (v, _luz, s) => {
    const fatia = ((((v.ang / (Math.PI * 2)) * 7) % 1) + 1) % 1
    const z = v.z / k
    const janela = degrau(0.18, 0.26, fatia) * degrau(0.82, 0.74, fatia) * degrau(2.5, 4, z) * degrau(10.5, 9, z) * degrau(0.5, 0.85, v.nr)
    if (janela <= 0) return
    if (!aceso) {
      puxar(s, FURO, 0.9 * janela)
      return
    }
    puxar(s, FOGO_FUNDO, janela)
    puxar(s, FOGO_CLARO, janela * degrau(9.5, 3.5, z) * (0.6 + 0.8 * ruido(v.ang * 6, z * 0.4)))
    s[4] = Math.max(s[4], 0.85 * janela)
  }
}

/** O fundo do balão que o fogo lambe: escurecido, com fuligem; aceso, ainda guarda o reflexo do fogo. */
function calorNaPanela(q: Destilador, olhar: Olhar): PorCima {
  const { k } = q
  const aceso = q.versao === 'fervendo'
  const cobre = deCobre(q)
  return (v, luz, s) => {
    const z = v.z / k
    if (cobre) peleDeCobre(luz, s, olhar)
    puxar(s, CALOR, (cobre ? 0.42 : 0.5) * degrau(cobre ? 28 : 34, 16, z) * (0.7 + 0.6 * ruido(v.ang * 5, z * 0.15)))
    if (aceso) {
      puxar(s, FOGO_FUNDO, 0.35 * degrau(20, 14.5, z))
      s[4] = Math.max(s[4], 0.3 * degrau(19, 14.5, z))
    }
    if (cobre) patina(q, v, s)
  }
}

/** A boca aberta do balão parado: um buraco quase preto com o aro de cobre claro. */
function bocaAberta(q: Destilador, olhar: Olhar, cx: number, cy: number): PecaNaVista {
  const { k } = q
  const [x, y] = [cx, cy - olhar * ALTO_DA_BOCA_ABERTA * k]
  const r = RAIO_DA_BOCA_ABERTA * k
  return {
    forma: elipse(x, y, r, r),
    mat: q.matCobre,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 68120,
      textura: (_u, _v, X, Y, _p, s) => {
        const dx = X - x
        const dy = Y - y
        const d = Math.hypot(dx, dy)
        for (let c = 0; c < 3; c += 1) s[c] = FURO[c]
        const lado = -(dx * 0.62 + dy * 0.48) / Math.max(1e-3, d)
        puxar(s, q.cobre.luz, degrau(0.72, 0.9, d / r) * (0.55 + 0.4 * lado))
        s[3] = 0
      },
    },
  }
}

function balao(q: Destilador, olhar: Olhar): PecaNaVista[] {
  const [cx, cy] = noLugar(q, BALAO.x, BALAO.y, 0)
  const parado = q.versao === 'parado'
  const pecas = [
    torneado(comoTanque(q, 'ferro'), olhar, 68100, { perfil: QUEIMADOR, cx, cy, ferro: true, ferrugem: 1.3, porCima: janelasDoQueimador(q) }),
    torneado(comoTanque(q, 'cobre'), olhar, 68110, { perfil: parado ? PANELA_ABERTA : PANELA, cx, cy, ferro: true, ferrugem: 0.7, porCima: calorNaPanela(q, olhar) }),
  ]
  if (parado) pecas.push(bocaAberta(q, olhar, cx, cy))
  return pecas
}

function noChaoDoCapacete(q: Destilador): [number, number] {
  const [x, y] = noLugar(q, LUGAR_DO_CAPACETE.x, LUGAR_DO_CAPACETE.y, 0)
  return [x, y]
}

/** O capacete tirado do balão parado, pousado no chão ao lado dele. */
function capacete(q: Destilador, olhar: Olhar): PecaNaVista {
  const [cx, cy] = noLugar(q, LUGAR_DO_CAPACETE.x, LUGAR_DO_CAPACETE.y, 0)
  const pele: PorCima | undefined = deCobre(q) ? (_v, luz, s) => peleDeCobre(luz, s, olhar) : undefined
  return torneado(comoTanque(q, 'cobre'), olhar, 68115, { perfil: CAPACETE, cx, cy, ferro: true, ferrugem: 0.8, porCima: pele })
}

function valvula(q: Destilador, olhar: Olhar): PecaNaVista[] {
  const pe = noLugar(q, VALVULA.x, VALVULA.y, VALVULA.z - 9)
  const topo = noLugar(q, VALVULA.x, VALVULA.y, VALVULA.z)
  return [
    barraNoAr(pe, topo, 2.2 * q.kd, olhar, q.latao, q.matLatao, { semente: 68140, claro: 0.8, ferrugem: 0.4 }),
    bolaDeFerro(topo, 3.6 * q.kd, olhar, q.latao, q.matLatao, 68141, 1.5 * q.k),
  ]
}

/**
 * O pescoço de latão. Parado, o capacete saiu com o colar e o pescoço ficou só preso na serpentina: a ponta solta para
 * no alto, longe da boca aberta.
 */
function pescoco(q: Destilador, olhar: Olhar): PecaNaVista {
  const caminho = q.versao === 'parado' ? [[-24, -11, 91] as const, ...PESCOCO.slice(3)] : PESCOCO
  const pontos = caminho.map(([x, y, z]) => noLugar(q, x, y, z))
  // Nas versões de cobre, o mesmo brilho do balão corre o pescoço numa linha fina, só na 3/4: de cima (rodada 5, 16/12)
  // ela lia como uma faixa clara solta no meio do pescoço, uma emenda; pela mesma razão, de cima a ferrugem é rala.
  return canoLiso(pontos, 5.4 * q.kd, olhar, q.latao, q.matLatao, 68130, 8 * q.k, olhar === 1 ? 0.5 : 0.12, deCobre(q) && olhar === 1 ? COBRE_BRILHO : undefined)
}

/** Tudo, de trás para a frente pelo y já girado; os tubos, a válvula e o pescoço passam por cima. */
function pecasDoDestilador(q: Destilador, olhar: Olhar): PecaNaVista[] {
  const grupos = [
    { y: noLugar(q, BALAO.x, BALAO.y, 0)[1], pecas: balao(q, olhar) },
    { y: noLugar(q, BARRIL.x, BARRIL.y, 0)[1], pecas: [barril(q, olhar), aguaDoBarril(q, olhar)] },
    ...(q.versao === 'parado' ? [{ y: noLugar(q, LUGAR_DO_CAPACETE.x, LUGAR_DO_CAPACETE.y, 0)[1], pecas: [capacete(q, olhar)] }] : []),
    ...GARRAFOES.map((g, i) => ({ y: noLugar(q, g.x, g.y, 0)[1], pecas: [garrafao(q, olhar, i)] })),
  ]
  grupos.sort((a, b) => a.y - b.y)
  return [...grupos.flatMap((g) => g.pecas), ...tubos(q, olhar), ...valvula(q, olhar), pescoco(q, olhar)]
}

function sombrasDoDestilador(q: Destilador): Sombra[] {
  const { k, kd } = q
  const [bx, by] = noLugar(q, BALAO.x, BALAO.y, 0)
  const [rx, ry] = noLugar(q, BARRIL.x, BARRIL.y, 0)
  return [
    sombraDoCorpo(bx, by, 36 * k, [32 * k, 80 * k], 6 * k, 0.32),
    sombraDoCorpo(rx, ry, 27 * k, [27 * k, 58 * k], 4 * k, 0.3),
    ...GARRAFOES.map((g) => {
      const [gx, gy] = noLugar(q, g.x, g.y, 0)
      return sombraDoCorpo(gx, gy, 12 * k, [9 * k, 30 * k], 2.5 * k, 0.22)
    }),
    ...(q.versao === 'parado' ? [sombraDoCorpo(...noChaoDoCapacete(q), 17 * k, [7 * k, 12 * k], 2.5 * k, 0.24)] : []),
    sombraDaBarra(noLugar(q, -28, -10, 98), noLugar(q, 16, -19, 89), 5.4 * kd, 0.2),
    sombraDaBarra(noLugar(q, 16, -19, 89), noLugar(q, 36, -22, 63), 5.4 * kd, 0.2),
  ]
}

function montarVersao(c: ContextoDoMovel, cena: Cena, versao: VersaoDoDestilador): void {
  const k = Math.min(c.w, c.h) / MENOR_LADO
  const matFerro = materialDaPeca('ferro')
  const base = {
    k,
    kd: Math.sqrt(k),
    versao,
    cobre: tonsDoMetalVelho(c.m.corpo, 0.9),
    latao: tonsDoMetalVelho(c.m.tubos, 0.86),
    ferro: tonsDoMetalVelho(matFerro, 0.98),
    matCobre: c.m.corpo,
    matLatao: c.m.tubos,
    matFerro,
    semente: sementeDoObjeto(c),
  }
  montarNasDuasVistas(c, cena, (quartos) => {
    const q: Destilador = { ...base, quartos }
    return { corDoPiso: PISO_DE_AMEIXA, sombras: sombrasDoDestilador(q), pecas: (olhar) => pecasDoDestilador(q, olhar) }
  })
  // A altura de onde o vapor sai: o pino no lugar da válvula, na vista de cima.
  if (versao === 'fervendo' && c.vista === undefined && quartosDoGiro(c.giro) === 0) pregar(cena, { x: VALVULA.x * k, y: VALVULA.y * k, z: VALVULA.z * k, ordem: -c.hh })
}

/** Fervendo: o fogo aceso, os garrafões cheios e o vapor na válvula. */
export const montarDestiladorIndustrial: MontarMovel = (c, cena) => montarVersao(c, cena, 'fervendo')
/** Parado: o fogo apagado, o balão aberto e os garrafões vazios. */
export const montarDestiladorParado: MontarMovel = (c, cena) => montarVersao(c, cena, 'parado')
