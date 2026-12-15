/**
 * CÚPULA BLINDADA (14/12/2026, as peças de torre militar em ruína). A meia esfera de chapa que cobre um salão de
 * máquinas ou uma bateria: doze GOMOS de chapa pintada presos em doze NERVURAS de ferro, que descem do LANTERNIM até o
 * PÉ (o anel de ferro aparafusado no chão). As chapas vêm em quatro FIADAS sobrepostas, e cada uma das três emendas tem
 * o seu anel de rebites, pintados junto com a chapa. No alto, o lanternim de uma casa: o tambor com as frestas de
 * respiro e o chapéu de ferro com o pináculo. A luz grande e macia fica no quarto de cima à esquerda; embaixo à direita
 * a chapa cai no escuro dela. A ferrugem desce das emendas, das nervuras e do pé do lanternim, e a tinta gasta mostra o
 * ferro nas beiras.
 *
 * VERSÕES: `inteira` (a primeira, aqui), `comFenda` (o rasgo de 2 x 1,2 casas do lado esquerdo, com a moldura grossa
 * de ferro e o escuro dentro, por onde sai um canhão) e `comMastro` (a haste com a esfera no alto do lanternim). As três
 * saem de `montarCupula`. MATERIAIS: `chapas` (os gomos e o tambor: um tecido usado como cor de pintura) e `nervuras`
 * (as nervuras, o pé, o chapéu, a moldura do rasgo e o mastro).
 *
 * ESCALA: o desenho é feito em 336 x 336 (6 x 6 casas) e acompanha o menor lado, centrado: esticada, continua redonda.
 *
 * AS DUAS VISTAS saem da mesma conta (`montarNasDuasVistas`): a calota é meio elipsoide, e cada ponto da tela é levado
 * de volta ao ponto da chapa que aparece ali (de cima, olhar 0; na 3/4, olhar 1, em que o ponto a `z` px do chão sobe
 * `z` px na tela). As nervuras, as emendas, os rebites e a ferrugem são desenhados na chapa e saem no lugar certo nas
 * duas vistas. A 3/4 desta peça é a vista a 45 graus: as peças dela são encolhidas na vertical por 1/√2 e erguidas
 * `SOBE_NA_3X4` px (`achatada`), senão a meia esfera lia como ovo; por isso as sombras do chão são uma peça de cada vista
 * (`porAsSombrasNoChao`), e na lista do motor fica só o contato do miolo, escondido. A peça lê `c.giro` (o rasgo gira
 * com ela; a luz não) e `c.vista`. Perfil: `{ modo: 'derivado', espessura: 0, alturaSolta: 1 }`.
 */
import { hash, limitar01, passoSuave, type Rgb } from '../../ruido'
import { batida, escorrido, FERRUGEM, modulo, naEscala, sujar, tingir, tonsDe, type EscalaDeTons, type Pintura } from './canhaoColossal'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { disco, paredeRedonda, por, silhuetaDaCalota, type Bancada, type Domo, type Fenda } from './domoBlindado'
import { cadeia, capsula, elipse, uniao, type Caixa, type Forma, type Ponto } from './formas'
import { contato, desvioDaProjecao, ruido, SOMBRA_X, SOMBRA_Y, type Peca, type Sombra } from './motor'
import { bola, novoEixo, porOTorneado, type Metal, type Praca, type Vetor } from './torneadoEmDuasVistas'
import { LUZ, montarNasDuasVistas, naTela, REBATIDA, type Olhar, type PecaNaVista } from './tubosEmDuasVistas'

// ---------- as medidas (px do desenho: 56 por casa) ----------

const LADO = 336
/** A calota: o raio na planta, quanto ela sobe e a altura em que assenta (o alto do pé). */
const CALOTA = { raio: 154, alto: 132, base: 10 } as const
/** O pé: o raio de fora do anel, os parafusos e o raio deles. */
const PE = { raio: 163, parafusos: 24, parafuso: 2.1 } as const
const GOMOS = 12
const PASSO = (Math.PI * 2) / GOMOS
/** Quanto o gomo é chato de través: 0 = a calota lisa, 1 = doze faces planas. */
const GOMO_CHATO = 0.45
/** A nervura: a meia largura no pé (ela afina até o alto) e quanto sobe da chapa. */
const NERVURA = { meia: 3.6, sobe: 2.6 } as const
/**
 * As emendas das fiadas, a 80, 56 e 32% do raio: o raio na planta da linha de rebites, quantos rebites dão a volta nela,
 * o raio da cabeça (px de chapa) e a `fase` (0 = um rebite no meio do gomo; 0,5 = a nervura passa entre dois). Cabeça
 * grande e poucos rebites: com 2 px eles sumiam na mesa, e numerosos viravam pontilhado.
 */
const EMENDAS = [
  { raio: 123, rebites: 48, rebite: 2.7, fase: 0.5 },
  { raio: 86, rebites: 36, rebite: 2.5, fase: 0 },
  { raio: 50, rebites: 24, rebite: 2.1, fase: 0.5 },
] as const
/** A beira da chapa de cima passa da linha de rebites por tanto (px na chapa), ladeira abaixo. */
const LAPELA = 4.6
/** Até onde a ferrugem de uma emenda escorre, em px de chapa. */
const ESCORRE = 34
/** A maior cabeça de rebite (px de chapa): até onde, antes da linha, a conta da emenda é feita. */
const REBITE_MAIOR = 2.7
/** O lanternim: o tambor (raio, altura e frestas) e o chapéu (raio, quanto sobe, o pináculo). */
const TAMBOR = { raio: 28, alto: 22, frestas: 8 } as const
const CHAPEU = { raio: 31, sobe: 11, pinaculo: 4.2 } as const
/** O rasgo do `comFenda`, no rumo dele: de onde a onde ladeira abaixo (raio na planta), meia largura, a moldura, quanto ela sobe e a grossura da chapa cortada. */
const FENDA = { de: 42, ate: 146, meia: 33.6, moldura: 7.5, sobe: 3.4, grossura: 4.5 } as const
/** O mastro do `comMastro`: a altura da haste, o raio dela, o raio da esfera e a ponta de cima. */
// 15/12/2026: a haste subiu de 78 para 110 px para a sombra dela, vista de cima, correr ~1,2 casa pelos gomos (a crítica:
// de cima a com mastro era igual à inteira).
const MASTRO = { alto: 110, raio: 2.7, esfera: 11, ponta: 15 } as const
/** Onde a chapa levou estilhaço (na planta) e o raio de cada mossa. */
const MOSSAS: readonly (readonly [number, number, number])[] = [
  [-62, -96, 7.5],
  [-118, 44, 5.5],
  [88, 36, 6.5],
  [22, 118, 5],
  [-20, -128, 4.2],
]

/** A altura (do chão) da chapa por cima do ponto a `r` px do meio, na planta. */
function tetoDaCalota(r: number): number {
  return CALOTA.base + CALOTA.alto * Math.sqrt(Math.max(0, 1 - (r * r) / (CALOTA.raio * CALOTA.raio)))
}

/** Quanto a chapa sobe por px da planta, a `r` do meio: no pé ela é quase de pé. */
function declive(r: number): number {
  const q = Math.sqrt(Math.max(1e-4, 1 - (r * r) / (CALOTA.raio * CALOTA.raio)))
  return (CALOTA.alto * r) / (CALOTA.raio * CALOTA.raio * q)
}

/** Para cada emenda: quantos px de chapa cabem num px da planta, e o cosseno e o seno da ladeira ali. */
const LADEIRA = EMENDAS.map(({ raio }) => {
  const sobe = declive(raio)
  const inclina = Math.sqrt(1 + sobe * sobe)
  return { inclina, cos: 1 / inclina, sen: sobe / inclina }
})
/** O pé do tambor (onde ele encontra a chapa), o alto dele e o alto do chapéu. */
const PE_DO_TAMBOR = tetoDaCalota(TAMBOR.raio) - 0.6
const ALTO_DO_TAMBOR = PE_DO_TAMBOR + TAMBOR.alto
const ALTO_DO_CHAPEU = ALTO_DO_TAMBOR + CHAPEU.sobe

// ---------- as cores ----------

/** O brilho grande e macio: o meio-caminho entre a luz e o olho, em cada vista. */
const BRILHO: readonly (readonly [number, number, number])[] = [
  [-0.344, -0.267, 0.9],
  [-0.418, 0.153, 0.895],
]
/** A luz (linear) do tom mais escuro da chapa: um fio acima do piso do motor, e o roxo que esse escuro puxa. */
const LUZ_DO_ESCURO = 0.047
const ROXO_DO_ESCURO: Rgb = [0x44, 0x31, 0x40]
/** A cabeça do rebite sem tinta: o ferro gasto, claro e frio, que aparece na mesa por cima do vinho e do escuro. */
const FERRO_DO_REBITE: Rgb = [0xa4, 0x94, 0x9c]
/** Quanto a cabeça do rebite do ponto pintado agora cobre e o lado dela para a luz (escrito por `naEmenda`). */
const NA_CABECA = new Float64Array(2)
/**
 * O brilho do alto puxa para um lilás frio, e não para o rosa: na pintura de referência o reflexo do céu numa chapa
 * vinho velha é lilás acinzentado. Com rosa quente a cúpula lia como um guarda-chuva vermelho.
 */
const LUZ_DO_ALTO: Rgb = [196, 180, 206]
/** O vinho sai tijolo (e guarda-chuva vermelho) sem uma tinta mais fria; as outras cores passam quase como são. */
const TINTA_DO_VINHO: Rgb = [0.9, 0.84, 1]
const TINTA_DAS_OUTRAS: Rgb = [0.97, 0.95, 0.98]
/** Quanto a cor do material perde para o cinza: tinta velha, funda e sem viço. */
const CINZA_DA_CHAPA = 0.24
const FERRO_GASTO: Rgb = [0x3d, 0x3a, 0x40]
/** A sombra que o mastro pinta na chapa. */
const ESCURO_DA_SOMBRA: Rgb = [0x2a, 0x1c, 0x28]
/**
 * A luz da chapa. Primeira e segunda crítica (15/12/2026): a luz direta passou a descer por todo o disco e a virar o
 * tom numa curva (t = 0,82·u²), com o quarto de cima à esquerda aceso e o último quarto do raio no escuro.
 * Terceira crítica (15/12/2026): de cima o quarto aceso media ~#75494f e o de baixo à direita ~#523641, e na 3/4 o
 * meio do casco já caía no escuro: a cúpula lia como roda ou guarda-chuva chapado. O escuro não desce mais (o
 * PISO_DE_LUZ do motor, motor.ts:694, ergue tudo abaixo de 0,045 de luz linear), então o volume sai da luz: a luz
 * direta vira o tom numa rampa só, de `ESCURO_DA_LUZ` (dali para baixo, o escuro rente ao piso) até `CENTRO_DA_LUZ`
 * (o meio da mancha clara, `TOPO_DA_LUZ` da escala, o ~#8a5058 pedido). De cima o escuro começa a 1/3 do raio, embaixo
 * à direita (luz direta 0,37 ali), e a mancha de luz direta acima de ~0,88 mede ~2 casas no quarto de cima à esquerda;
 * na 3/4 o escuro fica só no lado de baixo à direita (luz direta abaixo de -0,45; o de baixo à esquerda tem ~0,2) e o
 * meio do casco fica a meia-luz: com o escuro começando em ~0, o casco inteiro de baixo caía no mesmo tom e o lado da
 * sombra não se distinguia.
 */
const ESCURO_DA_LUZ = [0.37, -0.45] as const
const CENTRO_DA_LUZ = [0.97, 0.95] as const
const TOPO_DA_LUZ = 0.92
/** De cima a rampa sobe um nada mais devagar no escuro que no claro; na 3/4, em reta, para o meio não afundar. */
const CURVA_DA_RAMPA = [1.15, 1] as const

/** O tom (0 a `TOPO_DA_LUZ`) da chapa com luz direta `direta`, na vista `olhar`: a mesma rampa pinta gomos e nervuras. */
function rampaDaLuz(olhar: Olhar, direta: number): number {
  const s = limitar01((direta - ESCURO_DA_LUZ[olhar]) / (CENTRO_DA_LUZ[olhar] - ESCURO_DA_LUZ[olhar]))
  return TOPO_DA_LUZ * s ** CURVA_DA_RAMPA[olhar]
}
/** Na 3/4 o pé da calota escurece numa faixa de meia casa (28 px), até o escuro; de cima, a faixa é a de antes. */
const FAIXA_DO_PE = [12, 28] as const
/** A força da sombra do mastro na chapa: de cima ela é a única marca do mastro além da esfera, e tem de aparecer. */
const SOMBRA_DO_MASTRO: readonly [number, number] = [0.62, 0.22]

const paraLinear = (v: number): number => {
  const u = v / 255
  return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
}
const paraTela = (l: number): number => Math.min(245, 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055))

function misturar(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** A cor `cor` levada à luminância linear `alvo`, na mesma cromaticidade. */
function naLuz(cor: Rgb, alvo: number): Rgb {
  const [r, g, b] = [paraLinear(cor[0]), paraLinear(cor[1]), paraLinear(cor[2])]
  const f = alvo / Math.max(1e-5, 0.2126 * r + 0.7152 * g + 0.0722 * b)
  return [paraTela(r * f), paraTela(g * f), paraTela(b * f)]
}

/** Uma escala de tons em 256 degraus pelas paradas (t, cor). */
function escala(paradas: readonly (readonly [number, Rgb])[]): EscalaDeTons {
  const tons = new Float32Array(256 * 3)
  for (let i = 0; i < 256; i += 1) {
    const t = i / 255
    let j = 1
    while (j < paradas.length - 1 && t > paradas[j][0]) j += 1
    const [de, corDe] = paradas[j - 1]
    const [ate, corAte] = paradas[j]
    tons.set(misturar(corDe, corAte, limitar01((t - de) / (ate - de))), i * 3)
  }
  return tons
}

/**
 * Os tons da chapa, do escuro rente ao piso de luz (embaixo à direita, puxado para o roxo) ao reflexo lilás do alto. A
 * escala é larga de propósito: com o vinho quase igual de ponta a ponta (de 0,052 a 0,071 de luz linear) a cúpula lia
 * como roda de carroça. O quarto aceso chega a 0,087 (o `#7d4148` da ficha, na tinta meio velha, meio nova) e o reflexo,
 * pequeno, a 0,14. O escuro não desce do piso do motor (0,045): o `#180e14` da ficha (0,006) seria levantado de volta.
 */
function tonsDaChapa(cor: Rgb): EscalaDeTons {
  const cinza = 0.3 * cor[0] + 0.59 * cor[1] + 0.11 * cor[2]
  const tinta = misturar(TINTA_DAS_OUTRAS, TINTA_DO_VINHO, passoSuave(0, 50, cor[0] - Math.max(cor[1], cor[2])))
  const velha: Rgb = [0, 1, 2].map((i) => (cor[i] + (cinza - cor[i]) * CINZA_DA_CHAPA) * tinta[i]) as unknown as Rgb
  const acesa = misturar(velha, cor, 0.5)
  // Segunda crítica (15/12/2026): o meio é vinho fundo, sem o roxo (com ele o meio e o escuro liam o mesmo cinza lilás),
  // e o reflexo puxa pouco para o lilás: o claro é o vinho aceso, e não uma mancha lilás chapada.
  // Terceira crítica: o claro sobe até 0,1185 de luz no `TOPO_DA_LUZ` (o #8a5058 pedido para o meio da mancha, no
  // vinho) e o reflexo, pequeno, a 0,14; o escuro fica rente ao piso. A escala do meio acompanha, sem degrau.
  return escala([
    [0, naLuz(misturar(velha, ROXO_DO_ESCURO, 0.55), LUZ_DO_ESCURO)],
    [0.2, naLuz(misturar(velha, ROXO_DO_ESCURO, 0.3), 0.052)],
    [0.42, naLuz(misturar(velha, ROXO_DO_ESCURO, 0.1), 0.061)],
    [0.62, naLuz(misturar(acesa, ROXO_DO_ESCURO, 0.03), 0.077)],
    [0.8, naLuz(acesa, 0.098)],
    [TOPO_DA_LUZ, naLuz(misturar(acesa, LUZ_DO_ALTO, 0.1), 0.1185)],
    [1, naLuz(misturar(acesa, LUZ_DO_ALTO, 0.18), 0.132)],
  ])
}

// ---------- a calota ----------

/** O ponto achado por `olharACalota` (um só, reescrito a cada ponto): na planta, e quanto acima da base. */
const NA_CALOTA = { x: 0, y: 0, w: 0 }

/**
 * Prepara o olhar sobre a calota de raio `raio` e alto `alto` assentada em `base`: a função devolvida escreve em
 * `NA_CALOTA` o ponto da chapa que aparece em (X, Y). Fora da silhueta vale o ponto da beira.
 */
function olharACalota(olhar: Olhar, raio: number, alto: number, base: number): (X: number, Y: number) => void {
  const A = 1 / (raio * raio)
  const P = olhar * A + 1 / (alto * alto)
  return (X, Y) => {
    const y0 = Y + olhar * base
    const q = olhar * y0 * A
    const disc = q * q - P * ((X * X + y0 * y0) * A - 1)
    let w = ((disc > 0 ? Math.sqrt(disc) : 0) - q) / P
    if (w < 0) w = 0
    NA_CALOTA.x = X
    NA_CALOTA.y = y0 + olhar * w
    NA_CALOTA.w = w
  }
}

/** A calota como `Domo` do domo blindado (para a conta da silhueta), crescida `mais` px. */
const SEM_FENDA: Fenda = { de: 1e4, soleira: 1e4, meia: 0, zFundo: 0, zSoleira: 0 }
function calota(olhar: Olhar, mais = 0): Domo {
  return { olhar, cx: 0, cy: 0, ux: 1, uy: 0, base: CALOTA.base, raio: CALOTA.raio + mais, alto: CALOTA.alto + mais, fenda: SEM_FENDA }
}

/** A normal da calota (raio, alto) no ponto (x, y, w), em `NORMAL`. */
const NORMAL = new Float64Array(3)
function normalDaCalota(x: number, y: number, w: number, raio: number, alto: number): void {
  const a = x / (raio * raio)
  const b = y / (raio * raio)
  const c = w / (alto * alto)
  const n = 1 / Math.sqrt(a * a + b * b + c * c + 1e-12)
  NORMAL[0] = a * n
  NORMAL[1] = b * n
  NORMAL[2] = c * n
}

/** A meia largura da nervura a `r` do meio: ela afina para o alto, onde as doze se juntam. */
function meiaNervura(r: number): number {
  return NERVURA.meia * (0.72 + (0.28 * r) / CALOTA.raio)
}

/** As seis retas pelo meio em que as doze nervuras se deitam (cada reta leva duas nervuras opostas): seno e cosseno. */
const RETAS_DAS_NERVURAS = Array.from({ length: GOMOS / 2 }, (_, i) => [Math.sin((i + 0.5) * PASSO), Math.cos((i + 0.5) * PASSO)] as const)

/** A distância do ponto (x, y) da planta ao meio da nervura mais perto. Sem `atan2` nem seno: a conta roda por pixel. */
function aoMeioDaNervura(x: number, y: number): number {
  let perto = Infinity
  for (const [seno, cosseno] of RETAS_DAS_NERVURAS) {
    const q = x * seno - y * cosseno
    const a = q < 0 ? -q : q
    if (a < perto) perto = a
  }
  return perto
}

/**
 * A sombra que cada nervura faz na chapa, para baixo à direita: a distância (px do desenho), a força e a borda, as do
 * `projeta` que a nervura tinha. Ela é pintada na própria chapa: o `projeta` do motor mede a forma das doze nervuras no
 * quadro inteiro, e nas duas vistas guardadas a conta passava de um terço do tempo da peça.
 */
const SOMBRA_DA_NERVURA = { dist: 2.4, forca: 0.34, suave: 1.2 } as const
const DESVIO_DA_SOMBRA = desvioDaProjecao(SOMBRA_DA_NERVURA.dist)
/** Longe disto (px de chapa, além da meia nervura) a sombra não chega: ali a conta nem é feita. */
const ALCANCE_DA_SOMBRA = 14

/** Se o rebite de raio `rebite`, de ângulo `angulo` na emenda de raio `raio`, ficaria debaixo de uma nervura. */
function debaixoDaNervura(angulo: number, raio: number, rebite: number): boolean {
  const desvio = angulo - PASSO / 2
  const longe = Math.abs(desvio - Math.round(desvio / PASSO) * PASSO) * raio
  return longe < meiaNervura(raio) + rebite + 1
}

// ---------- o rasgo ----------

/** O rumo do rasgo na tela: para fora, ladeira abaixo. */
interface Rasgo {
  readonly ux: number
  readonly uy: number
}

/** O ponto (x, y) da planta no referencial do rasgo (ao comprido, para fora; e de través), em `NO_RASGO`. */
const NO_RASGO = new Float64Array(2)
function noRasgo(f: Rasgo, x: number, y: number): void {
  NO_RASGO[0] = x * f.ux + y * f.uy
  NO_RASGO[1] = y * f.ux - x * f.uy
}

/** A distância com sinal (negativa dentro) do ponto de `NO_RASGO` ao retângulo do rasgo crescido `mais` px. */
function doRasgo(mais: number): number {
  const a = NO_RASGO[1] < 0 ? -NO_RASGO[1] : NO_RASGO[1]
  const qx = Math.abs(NO_RASGO[0] - (FENDA.de + FENDA.ate) / 2) - (FENDA.ate - FENDA.de) / 2 - mais
  const qy = a - FENDA.meia - mais
  return qx > 0 || qy > 0 ? modulo(Math.max(qx, 0), Math.max(qy, 0)) : Math.max(qx, qy)
}

/** Onde o rasgo (com a moldura e a folga) aparece na tela: fora dali a conta dele não é feita. */
function caixaDoRasgo(olhar: Olhar, f: Rasgo, folga: number): Caixa {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  const fora = FENDA.moldura + folga
  const n = 10
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      const ao = FENDA.de - fora + ((FENDA.ate - FENDA.de + 2 * fora) * i) / n
      const a = (FENDA.meia + fora) * ((2 * j) / n - 1)
      const x = ao * f.ux - a * f.uy
      const y = ao * f.uy + a * f.ux
      const Y = y - olhar * tetoDaCalota(Math.min(CALOTA.raio, modulo(x, y)))
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, Y)
      y1 = Math.max(y1, Y)
    }
  }
  return [x0 - folga, y0 - folga - olhar * FENDA.sobe, x1 + folga, y1 + folga]
}

// ---------- o pé ----------

/** Quanto a coroa do pé entra por baixo da beira da calota (px): o bastante para o contorno e o bisel de dentro sumirem. */
const MIOLO_DO_PE = 8

/** A coroa entre os raios `dentro` e `fora`, em volta de (cx, cy). */
function coroa(cx: number, cy: number, fora: number, dentro: number): Forma {
  return {
    b: [cx - fora, cy - fora, cx + fora, cy + fora],
    d(x, y) {
      const r = modulo(x - cx, y - cy)
      return Math.max(r - fora, dentro - r)
    },
  }
}

/** O anel de ferro do pé: na 3/4 a parede de fora; o alto deitado, no escuro rente à calota; e os parafusos. */
function porOPe(b: Bancada, olhar: Olhar, ferro: EscalaDeTons, semente: number): void {
  const sobe = olhar * CALOTA.base
  if (olhar === 1) {
    por(b, paredeRedonda(0, -sobe, 0, PE.raio), (X, Y, s, p) => {
      const z = Math.sqrt(Math.max(0, PE.raio * PE.raio - X * X)) - Y
      let t = 0.05 + 0.12 * passoSuave(PE.raio * 0.5, -PE.raio * 0.85, X) + 0.08 * passoSuave(CALOTA.base - 2.6, CALOTA.base, z) - 0.04 * passoSuave(2.4, 0, z)
      t += batida(X, z * 2, p) * 0.6
      tingir(s, ferro, t)
      sujar(s, FERRUGEM, 0.5 * escorrido(X, Y, 0.5, p))
    }, { contorno: 0.3, semente })
  }
  const raioDosParafusos = (CALOTA.raio + PE.raio) / 2
  const passo = (Math.PI * 2) / PE.parafusos
  // Só a coroa que fica de fora da calota: pintado como disco, o miolo (escondido) custava um quarto do tempo da peça.
  por(b, coroa(0, -sobe, PE.raio, CALOTA.raio - MIOLO_DO_PE), (X, Y, s, p) => {
    const y = Y + sobe
    const r = modulo(X, y)
    const rr = Math.max(r, 1)
    const rumo = -(X * 0.79 + y * 0.61) / rr
    // O anel escurece do lado da sombra: claro por igual ele cercava a cúpula como o aro de uma roda.
    let t = 0.11 + 0.11 * rumo + batida(X, y, p) * 0.9
    t += 0.14 * rumo * passoSuave(PE.raio - 3.2, PE.raio - 0.7, r)
    t -= 0.13 * passoSuave(CALOTA.raio + 4.5, CALOTA.raio - 0.5, r)
    // Os parafusos, pintados no anel: a cabeça acesa do lado da luz e a sombrinha do outro.
    const angulo = Math.atan2(y, X)
    const du = r - raioDosParafusos
    const dv = (angulo - (Math.round(angulo / passo - 0.5) + 0.5) * passo) * r
    const rho = modulo(du, dv) / PE.parafuso
    if (rho < 1.45) {
      const [ex, ey] = [X / rr, y / rr]
      const paraLuz = ((du * ex - dv * ey) * LUZ[0] + (du * ey + dv * ex) * LUZ[1]) / (PE.parafuso * Math.max(1, rho))
      if (rho < 1) t += 0.1 + 0.34 * paraLuz
      else if (paraLuz < 0) t += 0.3 * paraLuz * (1 - (rho - 1) / 0.45)
    }
    tingir(s, ferro, t)
    sujar(s, FERRUGEM, 0.42 * escorrido(angulo * 70, (r - CALOTA.raio) * 4, 0.38, p))
  }, { bisel: 1.1, contorno: 0.26, semente: semente + 1 })
}

// ---------- os gomos ----------

/** O rumo do meio de cada gomo (de -6 a 6 voltas, o -6 e o 6 são o mesmo): a conta por pixel não chama cosseno. */
const MEIO_DO_GOMO = Array.from({ length: GOMOS + 1 }, (_, i) => [Math.cos((i - GOMOS / 2) * PASSO), Math.sin((i - GOMOS / 2) * PASSO)] as const)

/**
 * A chapa grande, batida à mão: só a mancha larga (a `batida` tem quatro ruídos; aqui, na maior peça, um). O grão fino
 * saiu: na escala funda da chapa ele mexia menos de 0,002 na luz, e custava um ruído por pixel da calota inteira.
 */
function mancha(x: number, y: number, p: Peca): number {
  return ruido(x * 0.016 + p.su, y * 0.019 + p.sv) * 0.17
}

/** A calota (sem o rasgo, se houver). */
function formaDosGomos(olhar: Olhar, f: Rasgo | undefined): Forma {
  const sil = silhuetaDaCalota(calota(olhar))
  if (f === undefined) return sil
  const ver = olharACalota(olhar, CALOTA.raio, CALOTA.alto, CALOTA.base)
  const [x0, y0, x1, y1] = caixaDoRasgo(olhar, f, 2)
  return {
    b: sil.b,
    d(X, Y) {
      const d = sil.d(X, Y)
      if (d > 1.5 || X < x0 || X > x1 || Y < y0 || Y > y1) return d
      ver(X, Y)
      noRasgo(f, NA_CALOTA.x, NA_CALOTA.y)
      return Math.max(d, -doRasgo(0))
    },
  }
}

/**
 * Quanto a emenda `i` muda o tom no ponto a `ao` px de chapa abaixo da linha de rebites e a `angulo` na volta: o degrau
 * da chapa de cima (aceso onde ele olha para a luz), a sombra dele na chapa de baixo, e os rebites.
 */
function naEmenda(i: number, ao: number, angulo: number, r: number, ex: number, ey: number, t: number): number {
  const { cos, sen } = LADEIRA[i]
  // A luz que pega uma face virada para baixo da ladeira (o degrau) e uma de lado (a beira do rebite).
  const ladeira = (ex * LUZ[0] + ey * LUZ[1]) * cos - LUZ[2] * sen
  const deLado = -ey * LUZ[0] + ex * LUZ[1]
  let muda = 0
  const e = ao - LAPELA
  if (e < 0 && e > -1.7) muda += (0.06 + 0.24 * Math.max(0, ladeira + 0.3)) * (1 - Math.abs(e + 0.85) / 0.85)
  else if (e >= 0 && e < 3.4) muda -= (0.1 + 0.16 * Math.max(0, -ladeira)) * (1 - e / 3.4) * (0.45 + t)
  const { rebites, rebite, fase } = EMENDAS[i]
  const passo = (Math.PI * 2) / rebites
  const centro = (Math.round(angulo / passo - fase) + fase) * passo
  const dv = (angulo - centro) * r
  const rho2 = (ao * ao + dv * dv) / (rebite * rebite)
  if (rho2 > 2.6 || debaixoDaNervura(centro, EMENDAS[i].raio, rebite)) return muda
  const rho = Math.sqrt(rho2)
  // A cabeça abaulada, sem tinta no alto (o ferro aparece): clara mesmo no lado escuro da cúpula, com a meia-lua acesa
  // para a luz; fora dela, a sombra do lado contrário, mais longa que a cabeça. Assim cada rebite se lê na mesa.
  const paraLuz = ((ao * ladeira + dv * deLado) / rebite) * (rho < 1 ? 1 : 1 / rho)
  if (rho < 1) {
    NA_CABECA[0] = passoSuave(1, 0.75, rho)
    NA_CABECA[1] = paraLuz
    return Math.max(t + muda, 0.5) + 0.1 + 0.36 * paraLuz - 0.14 * (1 - Math.sqrt(1 - rho2)) - t
  }
  if (paraLuz < 0) muda += 0.5 * paraLuz * (1 - (rho - 1) / 0.62)
  else muda -= 0.05 * (1 - (rho - 1) / 0.62)
  return muda
}

/**
 * A chapa dos gomos: a luz da calota com cada gomo um nada chato, as emendas, as mossas, o desgaste, a ferrugem e a
 * sombra das `nervuras` (a forma delas nesta vista).
 */
function pinturaDosGomos(olhar: Olhar, tons: EscalaDeTons, semente: number, nervuras: Forma): Pintura {
  const { raio: R, alto: H } = CALOTA
  const ver = olharACalota(olhar, R, H, CALOTA.base)
  const [A, B] = [1 / (R * R), 1 / (H * H)]
  const brilho = BRILHO[olhar]
  return (X, Y, s, p) => {
    ver(X, Y)
    const { x, y, w } = NA_CALOTA
    const r = modulo(x, y)
    const rr = r > 0.01 ? r : 0.01
    const [ex, ey] = [x / rr, y / rr]
    const angulo = Math.atan2(y, x)
    const volta = Math.round(angulo / PASSO)
    const desvio = angulo - volta * PASSO
    const gomo = (volta + GOMOS) % GOMOS
    // A normal da calota, puxada de través para a do meio do gomo.
    const [mx0, my0] = MEIO_DO_GOMO[volta + GOMOS / 2]
    const hx = ex * (1 - GOMO_CHATO) + mx0 * GOMO_CHATO
    const hy = ey * (1 - GOMO_CHATO) + my0 * GOMO_CHATO
    const h = r * A
    const v = w * B
    const n = 1 / Math.sqrt((hx * hx + hy * hy) * h * h + v * v + 1e-12)
    const [nx, ny, nz] = [hx * h * n, hy * h * n, v * n]
    const direta = nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]
    const noBrilho = nx * brilho[0] + ny * brilho[1] + nz * brilho[2]
    const rebatida = nx * REBATIDA[0] + ny * REBATIDA[1] + nz * REBATIDA[2]
    // A luz grande e macia: o claro no quarto de cima à esquerda, o vinho fundo no meio e, embaixo à direita, o escuro
    // (de cima, o último terço do raio; na 3/4, o lado de baixo à direita); o reflexo do céu, pequeno, fica no claro.
    const rampa = rampaDaLuz(olhar, direta)
    let t = rampa + 0.03 * passoSuave(0.84, 0.97, noBrilho) + 0.05 * passoSuave(0.93, 0.995, noBrilho)
    if (rebatida > 0) t += 0.05 * rebatida * passoSuave(R * 0.7, R, r)
    // Cada chapa (gomo e fiada) tem a sua mão de tinta.
    const fiada = r > EMENDAS[0].raio ? 0 : r > EMENDAS[1].raio ? 1 : r > EMENDAS[2].raio ? 2 : 3
    t += (hash(gomo, fiada, semente) - 0.5) * 0.08
    // O lugar na chapa: de través no gomo e descendo do alto.
    const desce = modulo(r, H - w)
    const deTraves = desvio * r + gomo * 61
    t += mancha(deTraves * 1.1, desce, p) * (0.5 + t * 0.9)
    let beira = 0
    NA_CABECA[0] = 0
    let fonte = 0.55 * passoSuave(R * 0.9, R, r)
    for (let i = 0; i < EMENDAS.length; i += 1) {
      const ao = (r - EMENDAS[i].raio) * LADEIRA[i].inclina
      if (ao > -REBITE_MAIOR * 1.62 - 0.5 && ao < LAPELA + 3.5) {
        t += naEmenda(i, ao, angulo, r, ex, ey, t)
        beira = Math.max(beira, 1 - Math.abs(ao - LAPELA) / 3.5)
      }
      // A ferrugem nasce na emenda e desce com a água.
      if (ao > LAPELA - 2 && ao < LAPELA + ESCORRE) fonte = Math.max(fonte, 0.6 * (1 - Math.max(0, ao - LAPELA) / ESCORRE) * (0.55 + 0.45 * hash(gomo, i, semente + 3)))
    }
    for (const [mx, my, tamanho] of MOSSAS) {
      const dx = (x - mx) / tamanho
      const dy = (y - my) / tamanho
      if (dx < -2 || dx > 2 || dy < -2 || dy > 2) continue
      const longe = modulo(dx, dy * 1.15) + ruido(x * 0.23 + p.su, y * 0.23 + p.sv) * 0.6
      if (longe > 1.35) continue
      // O fundo virado para a luz clareia; a beira contra ela escurece.
      const tomba = -(dx * LUZ[0] + dy * LUZ[1])
      t += tomba * 0.28 * passoSuave(1.35, 0.75, longe) - 0.09 * passoSuave(0.8, 0.1, longe)
    }
    // O pé da calota, encostado no anel, não vê o céu: na 3/4 a faixa de meia casa junto do anel desce até o escuro.
    // Terceira crítica: ela desce inteira no lado da sombra (embaixo à direita, a sombra própria do domo junto do anel)
    // e pela metade no lado da luz, para o pé da esquerda não cair no mesmo escuro.
    const faixa = FAIXA_DO_PE[olhar]
    if (w < faixa) t -= olhar === 0 ? 0.12 * (1 - w / faixa) * (0.4 + t) : t * passoSuave(faixa, 0, w) * (0.5 + 0.5 * passoSuave(0.5, -0.2, direta))
    tingir(s, tons, t)
    if (NA_CABECA[0] > 0) {
      // A cabeça do rebite: o ferro sem tinta, aceso do lado da luz. Terceira crítica: no escuro de baixo à direita ela
      // apaga um quinto, para os anéis de pontos claros não clarearem o lado da sombra (segue mais clara que a chapa).
      const q = 0.62 * NA_CABECA[0]
      const luz = (0.62 + 0.3 * NA_CABECA[1]) * (0.8 + 0.2 * passoSuave(0, 0.45, rampa))
      s[0] += (FERRO_DO_REBITE[0] * luz - s[0]) * q
      s[1] += (FERRO_DO_REBITE[1] * luz - s[1]) * q
      s[2] += (FERRO_DO_REBITE[2] * luz - s[2]) * q
    }
    // A tinta que caiu e mostra o ferro: mais nas beiras das chapas e rente às nervuras.
    const daNervura = r * Math.sin(PASSO / 2 - Math.abs(desvio))
    beira = Math.max(beira, passoSuave(9, 2, daNervura))
    // Longe das beiras a tinta quase nunca cai: ali o ruído nem é lido.
    if (beira > 0.12) sujar(s, FERRO_GASTO, 0.32 * passoSuave(0.22, 0.55, ruido(deTraves * 0.07 + p.su, desce * 0.06 + p.sv) + 0.32 * beira - 0.2))
    fonte = Math.max(fonte, 0.62 * passoSuave(TAMBOR.raio + 44, TAMBOR.raio, r), 0.36 * passoSuave(8, 2, daNervura) * passoSuave(40, 80, r))
    if (fonte > 0.06) sujar(s, FERRUGEM, 0.55 * escorrido(deTraves * 1.2, desce, fonte, p))
    // A sombra das nervuras, como o `projeta` do motor a faria (por último: a conta da forma reescreve `NA_CALOTA`).
    if (daNervura < meiaNervura(r) + ALCANCE_DA_SOMBRA) {
      const k = passoSuave(0, 1, 0.5 - nervuras.d(X - DESVIO_DA_SOMBRA.x, Y - DESVIO_DA_SOMBRA.y) / (2 * SOMBRA_DA_NERVURA.suave))
      if (k > 0) {
        const m = 1 - SOMBRA_DA_NERVURA.forca * k
        s[0] *= m
        s[1] *= m
        s[2] *= m
      }
    }
  }
}

// ---------- as nervuras ----------

/** As doze nervuras numa forma só: a calota crescida, cortada a meia largura de cada meridiano. */
function formaDasNervuras(olhar: Olhar, f: Rasgo | undefined): Forma {
  const [R, H] = [CALOTA.raio + NERVURA.sobe, CALOTA.alto + NERVURA.sobe]
  const sil = silhuetaDaCalota(calota(olhar, NERVURA.sobe))
  // As nervuras do lado de lá passariam da beira da cúpula como chifres: cortadas rente à silhueta da chapa.
  const daChapa = silhuetaDaCalota(calota(olhar))
  const ver = olharACalota(olhar, R, H, CALOTA.base)
  return {
    b: sil.b,
    d(X, Y) {
      const d = Math.max(sil.d(X, Y), daChapa.d(X, Y) - 0.6)
      if (d > 2) return d
      ver(X, Y)
      const { x, y } = NA_CALOTA
      const r = modulo(x, y)
      let e = Math.max(d, aoMeioDaNervura(x, y) - meiaNervura(r), TAMBOR.raio - 1.5 - r)
      if (f !== undefined) {
        noRasgo(f, x, y)
        e = Math.max(e, -doRasgo(FENDA.moldura - 1))
      }
      return e
    },
  }
}

/** A nervura abaulada: a normal tomba de través, e a ferrugem escorre mais no pé. */
function pinturaDasNervuras(olhar: Olhar, ferro: EscalaDeTons): Pintura {
  const [R, H] = [CALOTA.raio + NERVURA.sobe, CALOTA.alto + NERVURA.sobe]
  const ver = olharACalota(olhar, R, H, CALOTA.base)
  return (X, Y, s, p) => {
    ver(X, Y)
    const { x, y, w } = NA_CALOTA
    const r = modulo(x, y)
    const angulo = Math.atan2(y, x) - PASSO / 2
    const volta = Math.round(angulo / PASSO)
    const centro = volta * PASSO + PASSO / 2
    const u = Math.max(-1, Math.min(1, (r * Math.sin(angulo - volta * PASSO)) / meiaNervura(r)))
    normalDaCalota(x, y, w, R, H)
    const nx = NORMAL[0] - Math.sin(centro) * u * 0.75
    const ny = NORMAL[1] + Math.cos(centro) * u * 0.75
    const nz = NORMAL[2]
    const direta = (nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]) / Math.sqrt(nx * nx + ny * ny + nz * nz)
    const desce = modulo(r, H - w)
    // A nervura segue a luz da calota: acesa no quarto de cima, quase some no escuro de baixo (clara ali, as doze liam
    // como raios de roda). Terceira crítica: a mesma rampa dos gomos, para o degradê atravessar as nervuras e, no
    // último terço de baixo à direita, elas caírem no mesmo escuro da chapa.
    tingir(s, ferro, 0.02 + 0.34 * (rampaDaLuz(olhar, direta) / TOPO_DA_LUZ) + batida(desce, u * 6 + volta * 29, p) * 0.4)
    sujar(s, FERRUGEM, 0.45 * escorrido(u * 4 + volta * 37, desce, 0.25 + 0.35 * passoSuave(R * 0.75, R, r), p))
  }
}

// ---------- o rasgo ----------

/**
 * O que aparece pelo rasgo: as faces de dentro da moldura que olham para quem vê (de cima, só a da boca de baixo, que
 * olha para o alto; na 3/4, também a do lado de cá) e, para dentro, o escuro da casa de máquinas.
 */
function porODentroDoRasgo(b: Bancada, olhar: Olhar, f: Rasgo, ferro: EscalaDeTons, semente: number): void {
  const ver = olharACalota(olhar, CALOTA.raio, CALOTA.alto, CALOTA.base)
  // Cortado rente à silhueta da chapa: na 3/4, com o rasgo do lado de lá (giro 90), o ponto acima da cúpula cai no
  // horizonte da calota, que fica dentro do rasgo, e o escuro subia como uma caixa acima da beira.
  const daChapa = silhuetaDaCalota(calota(olhar))
  const forma: Forma = {
    b: caixaDoRasgo(olhar, f, 2),
    d(X, Y) {
      const fora = daChapa.d(X, Y)
      ver(X, Y)
      noRasgo(f, NA_CALOTA.x, NA_CALOTA.y)
      return Math.max(fora, doRasgo(2))
    },
  }
  // A face da boca de baixo fica em pé na chapa, virada ladeira acima: olha para o alto e pega a luz de cima.
  const sobe = declive(FENDA.ate)
  const [cos, sen] = [1 / Math.sqrt(1 + sobe * sobe), sobe / Math.sqrt(1 + sobe * sobe)]
  const daBoca = LUZ[2] * sen - (f.ux * LUZ[0] + f.uy * LUZ[1]) * cos
  // As faces dos lados (normal de través, para dentro do rasgo): só a que olha para a frente aparece, e só na 3/4.
  const lados: readonly Ponto[] = [[f.uy, -f.ux], [-f.uy, f.ux]]
  const faces = [
    { longe: () => FENDA.ate - NO_RASGO[0], aparece: 1, luz: daBoca },
    ...lados.map(([nx, ny], i) => ({
      longe: () => FENDA.meia + (i === 0 ? -NO_RASGO[1] : NO_RASGO[1]),
      aparece: olhar === 1 && ny > 0.3 ? ny : 0,
      luz: nx * LUZ[0] + ny * LUZ[1],
    })),
  ]
  por(b, forma, (X, Y, s, p) => {
    ver(X, Y)
    noRasgo(f, NA_CALOTA.x, NA_CALOTA.y)
    const [ao, a] = [NO_RASGO[0], NO_RASGO[1]]
    // O fundo: o escuro mais fundo lá em cima, e um nada menos perto da boca de baixo.
    let t = 0.035 * passoSuave(FENDA.de + 30, FENDA.ate, ao)
    for (const face of faces) {
      const largura = FENDA.grossura * face.aparece
      const longe = face.longe()
      if (longe < largura) t = Math.max(t, (0.07 + 0.24 * Math.max(0, face.luz + 0.15)) * (0.45 + 0.55 * (1 - longe / largura)))
    }
    tingir(s, ferro, t + batida(ao * 1.3, a * 1.3, p) * 0.15)
  }, { contorno: 0, semente })
}

/** O parafuso da moldura mais perto do ponto de `NO_RASGO`: cinco em cada lado comprido e um no meio de cada ponta. */
function doParafusoDaMoldura(): number {
  const [ao, a] = [NO_RASGO[0], NO_RASGO[1]]
  const de = FENDA.de - FENDA.moldura / 2
  const ate = FENDA.ate + FENDA.moldura / 2
  const passo = (ate - de) / 4
  const j = Math.max(0, Math.min(4, Math.round((ao - de) / passo)))
  const nosLados = modulo(ao - de - j * passo, Math.abs(a) - FENDA.meia - FENDA.moldura / 2)
  const nasPontas = modulo(Math.min(Math.abs(ao - de), Math.abs(ao - ate)), a)
  return Math.min(nosLados, nasPontas)
}

/** A moldura grossa de ferro em volta do rasgo, com a beira de dentro no escuro do corte e os parafusos. */
function porAMoldura(b: Bancada, olhar: Olhar, f: Rasgo, ferro: EscalaDeTons, semente: number): void {
  const [R, H] = [CALOTA.raio + FENDA.sobe, CALOTA.alto + FENDA.sobe]
  const sil = silhuetaDaCalota(calota(olhar, FENDA.sobe))
  const ver = olharACalota(olhar, R, H, CALOTA.base)
  const forma: Forma = {
    b: caixaDoRasgo(olhar, f, 5),
    d(X, Y) {
      ver(X, Y)
      noRasgo(f, NA_CALOTA.x, NA_CALOTA.y)
      return Math.max(sil.d(X, Y), doRasgo(FENDA.moldura), -doRasgo(0))
    },
  }
  por(b, forma, (X, Y, s, p) => {
    ver(X, Y)
    const { x, y, w } = NA_CALOTA
    noRasgo(f, x, y)
    normalDaCalota(x, y, w, R, H)
    const direta = NORMAL[0] * LUZ[0] + NORMAL[1] * LUZ[1] + NORMAL[2] * LUZ[2]
    let t = 0.06 + 0.34 * passoSuave(-0.25, 1, direta) + batida(NO_RASGO[0] * 1.4, NO_RASGO[1] * 1.4, p) * 0.7
    const parafuso = doParafusoDaMoldura()
    if (parafuso < 2.4) t += 0.16 * (1 - parafuso / 2.4) - 0.04
    t -= 0.12 * passoSuave(2.2, 0, doRasgo(0))
    tingir(s, ferro, t)
    sujar(s, FERRUGEM, 0.5 * escorrido(NO_RASGO[1] * 1.3, NO_RASGO[0] * 1.3, 0.4, p))
  }, { bisel: 1.3, contorno: 0.3, semente, projeta: { dist: 2.6, forca: 0.36, suave: 1.3 } })
}

// ---------- o lanternim ----------

/** A normal do ponto de uma esfera achado por `olharAEsfera`. */
const NA_ESFERA = new Float64Array(3)
function olharAEsfera(olhar: Olhar, [cx, cy, cz]: Vetor, raio: number): (X: number, Y: number) => void {
  const a = 1 + olhar
  return (X, Y) => {
    const dx = X - cx
    const ey = Y - cy
    const b = olhar * ey - cz
    const c = dx * dx + ey * ey + cz * cz - raio * raio
    const z = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a
    NA_ESFERA[0] = dx / raio
    NA_ESFERA[1] = (ey + olhar * z) / raio
    NA_ESFERA[2] = (z - cz) / raio
  }
}

/** Uma bola de ferro (o pináculo, a esfera do mastro): a luz de cima à esquerda e um brilho pequeno. */
function porABola(b: Bancada, olhar: Olhar, centro: Vetor, raio: number, ferro: EscalaDeTons, semente: number, cai: number): void {
  const ver = olharAEsfera(olhar, centro, raio)
  const brilho = BRILHO[olhar]
  por(b, bola(olhar, centro, raio), (X, Y, s, p) => {
    ver(X, Y)
    const direta = NA_ESFERA[0] * LUZ[0] + NA_ESFERA[1] * LUZ[1] + NA_ESFERA[2] * LUZ[2]
    const noBrilho = NA_ESFERA[0] * brilho[0] + NA_ESFERA[1] * brilho[1] + NA_ESFERA[2] * brilho[2]
    tingir(s, ferro, 0.04 + 0.36 * passoSuave(-0.3, 1, direta) + 0.24 * passoSuave(0.9, 0.99, noBrilho) + batida(X * 2, Y * 2, p) * 0.5)
    sujar(s, FERRUGEM, 0.4 * escorrido(X * 2, Y * 2, 0.3, p))
  }, { bisel: raio * 0.3, contorno: 0.3, semente, projeta: { dist: cai, forca: 0.34, suave: 1 + cai * 0.2 } })
}

/** O lanternim: na 3/4 o tambor com as frestas; o chapéu de ferro de oito chapas; e o pináculo. */
function porOLanternim(b: Bancada, olhar: Olhar, chapa: EscalaDeTons, ferro: EscalaDeTons, semente: number): void {
  if (olhar === 1) {
    const passo = (Math.PI * 2) / TAMBOR.frestas
    por(b, paredeRedonda(0, -ALTO_DO_TAMBOR, -PE_DO_TAMBOR, TAMBOR.raio), (X, Y, s, p) => {
      const frente = Math.sqrt(Math.max(0, TAMBOR.raio * TAMBOR.raio - X * X))
      const z = frente - Y
      const volta = Math.atan2(frente, X)
      let t = 0.2 + 0.55 * passoSuave(TAMBOR.raio * 0.8, -TAMBOR.raio * 0.85, X) + batida(volta * 30, z * 1.4, p) * 0.6
      t -= 0.16 * passoSuave(ALTO_DO_TAMBOR - 5, ALTO_DO_TAMBOR, z)
      // As frestas de respiro: escuras, com o peitoril aceso embaixo.
      const deLado = Math.abs(volta - (Math.round(volta / passo - 0.5) + 0.5) * passo) * TAMBOR.raio
      if (deLado < 3.2 && z > PE_DO_TAMBOR + 5.5 && z < ALTO_DO_TAMBOR - 4) t = 0.01 + batida(X * 2, z * 2, p) * 0.15
      else if (deLado < 4.4 && z > PE_DO_TAMBOR + 3.8 && z <= PE_DO_TAMBOR + 5.5) t += 0.2
      tingir(s, chapa, t)
      sujar(s, FERRUGEM, 0.45 * escorrido(volta * 40, ALTO_DO_TAMBOR - z, 0.4, p))
    }, { contorno: 0.3, semente, projeta: { dist: 2.4, forca: 0.3, suave: 1.4 } })
  }
  const ver = olharACalota(olhar, CHAPEU.raio, CHAPEU.sobe, ALTO_DO_TAMBOR)
  const chapeu: Domo = { ...calota(olhar), base: ALTO_DO_TAMBOR, raio: CHAPEU.raio, alto: CHAPEU.sobe }
  por(b, silhuetaDaCalota(chapeu), (X, Y, s, p) => {
    ver(X, Y)
    const { x, y, w } = NA_CALOTA
    normalDaCalota(x, y, w, CHAPEU.raio, CHAPEU.sobe)
    const direta = NORMAL[0] * LUZ[0] + NORMAL[1] * LUZ[1] + NORMAL[2] * LUZ[2]
    const r = modulo(x, y)
    const angulo = Math.atan2(y, x) + 0.2
    const daJunta = r * Math.abs(Math.sin(angulo - Math.round(angulo / (Math.PI / 4)) * (Math.PI / 4)))
    // O chapéu é pintado como a calota; só a aba (o aro de ferro que segura as oito chapas) fica no ferro.
    const naAba = r > CHAPEU.raio - 3.2
    let t = 0.04 + 0.62 * passoSuave(-0.3, 1, direta) + batida(x * 1.5, y * 1.5, p) * 0.6
    if (naAba) t = 0.06 + 0.3 * passoSuave(-0.3, 1, direta) + 0.12 * -((x * 0.79 + y * 0.61) / Math.max(r, 1))
    else t -= 0.16 * passoSuave(1.3, 0, daJunta) * passoSuave(6, 12, r)
    tingir(s, naAba ? ferro : chapa, t)
    sujar(s, FERRUGEM, 0.42 * escorrido(angulo * 30, r * 1.5, 0.32, p))
  }, { bisel: 1.2, contorno: 0.28, semente: semente + 1, projeta: { dist: 6, forca: 0.32, suave: 2.6 } })
  porABola(b, olhar, [0, 0, ALTO_DO_CHAPEU + CHAPEU.pinaculo * 0.6], CHAPEU.pinaculo, ferro, semente + 2, 3)
}

// ---------- o mastro ----------

/** Onde cai na chapa (ou no chapéu) a sombra do ponto do eixo do lanternim a `z` px do chão. */
function sombraNaChapa(z: number): Vetor {
  const passo = modulo(SOMBRA_X, SOMBRA_Y)
  const chao = (rho: number): number => {
    const noChapeu = rho < CHAPEU.raio ? ALTO_DO_TAMBOR + CHAPEU.sobe * Math.sqrt(1 - (rho * rho) / (CHAPEU.raio * CHAPEU.raio)) : 0
    return Math.max(tetoDaCalota(rho), noChapeu)
  }
  let [lo, hi] = [0, z]
  for (let i = 0; i < 24; i += 1) {
    const meio = (lo + hi) / 2
    if (z - meio > chao(meio * passo)) lo = meio
    else hi = meio
  }
  const t = (lo + hi) / 2
  return [SOMBRA_X * t, SOMBRA_Y * t, z - t]
}

/** A haste com os dois colares, a esfera e a ponta; antes de tudo, a sombra que eles pintam no chapéu e na chapa. */
function porOMastro(b: Bancada, olhar: Olhar, ferro: EscalaDeTons, semente: number): void {
  const pe = ALTO_DO_CHAPEU + CHAPEU.pinaculo * 1.1
  const centro: Vetor = [0, 0, pe + MASTRO.alto + 2.5 + MASTRO.esfera - 1]
  const naTelaDe = ([x, y, z]: Vetor): Ponto => [x, y - olhar * z]
  const pontos = Array.from({ length: 9 }, (_, i) => naTelaDe(sombraNaChapa(pe + ((centro[2] - pe) * i) / 8)))
  const [bx, by] = naTelaDe(sombraNaChapa(centro[2]))
  const sombra = uniao(cadeia(pontos, MASTRO.raio + 0.7), elipse(bx, by, MASTRO.esfera * 1.05, MASTRO.esfera * (olhar === 1 ? 1.2 : 0.95)))
  por(b, sombra, (_X, _Y, s) => {
    s[0] = ESCURO_DA_SOMBRA[0]
    s[1] = ESCURO_DA_SOMBRA[1]
    s[2] = ESCURO_DA_SOMBRA[2]
  }, { contorno: 0, alfa: SOMBRA_DO_MASTRO[olhar], suave: olhar === 0 ? 2.6 : 4, semente: semente + 9 })
  const q: Praca = { ...b, olhar, ux: 1, uy: 0, anda: 0 }
  const metal: Metal = { tons: ferro, brilho: 0.82, ferrugem: 0.3 }
  porOTorneado(q, novoEixo(olhar, [0, 0, pe - 2], [0, 0, 1]), [
    { de: 0, ate: 5, r0: 6.2, r1: 5.4, anel: true },
    { de: 4.5, ate: MASTRO.alto, r0: MASTRO.raio, r1: MASTRO.raio * 0.82 },
    { de: MASTRO.alto - 2, ate: MASTRO.alto + 2.5, r0: 3.8, r1: 3.8, anel: true },
  ], metal, semente, { altura: 3, forca: 0.24 })
  porABola(b, olhar, centro, MASTRO.esfera, ferro, semente + 5, 4)
  porOTorneado(q, novoEixo(olhar, [0, 0, centro[2] + MASTRO.esfera - 1.5], [0, 0, 1]), [{ de: 0, ate: MASTRO.ponta, r0: 1.5, r1: 0.35 }], metal, semente + 6, { altura: 2, forca: 0.2 })
}

// ---------- a 3/4 a 45 graus e as sombras no chão ----------

/**
 * Na 3/4 a cúpula é vista a 45 graus. A conta de `Olhar` 1 sobe na tela o ponto a z px do chão z px e deixa a planta
 * inteira: o pé saía um círculo e a calota subia por cima dele, um ovo mais alto que largo. Encolher a tela na vertical
 * por 1/√2 dá a vista de verdade a 45 graus (os mesmos pontos à vista e a mesma luz): o pé vira a elipse que aparece
 * embaixo, e a meia esfera fica com 0,82 da largura de altura. Encolhida no meio, porém, ela não passava do alto da
 * pegada, e a 3/4 do programa pede que o objeto suba acima dela: o desenho inteiro sobe `SOBE_NA_3X4` px (um terço de
 * casa), e o alto da calota passa do alto da pegada. Os outros domos do programa continuam como eram.
 */
const ACHATA_NA_3X4 = Math.SQRT1_2
const SOBE_NA_3X4 = 20

/** A peça da 3/4 encolhida na vertical por `q` e erguida `sobe` px: a forma e a pintura leem o ponto de antes. */
function achatada(peca: PecaNaVista, q: number, sobe: number): PecaNaVista {
  const f = peca.forma
  const forma: Forma = { b: [f.b[0], f.b[1] * q - sobe, f.b[2], f.b[3] * q - sobe], d: (x, y) => f.d(x, (y + sobe) / q) * q }
  const textura = peca.o.textura
  if (textura === undefined) return { ...peca, forma }
  return { ...peca, forma, o: { ...peca.o, textura: (u, v, x, y, p, s, escala) => textura(u, v, x, (y + sobe) / q, p, s, escala) } }
}

/**
 * As sombras no chão (px do desenho): o encosto do pé, o corpo da calota arrastado para baixo à direita e o pé de novo,
 * um nada deslocado. São pintadas como uma peça de cada vista, e não na lista de sombras do motor (que vale para as duas):
 * a da vista de cima sobrava em volta da elipse do pé na 3/4. A conta é a do motor: a mais forte vale, elas não somam.
 */
const CORPO_NO_CHAO = capsula(0, 0, SOMBRA_X * (CALOTA.base + CALOTA.alto) * 0.62, SOMBRA_Y * (CALOTA.base + CALOTA.alto) * 0.62, PE.raio - 6)
/** A borda de cada uma (px), a força, e o desvio da do pé deslocada. */
const SOMBRA_DO_PE = { suave: 1.3, forca: 0.42 } as const
const SOMBRA_DO_CORPO = { suave: 8, forca: 0.3 } as const
const SOMBRA_DESLOCADA = { suave: 2.2, forca: 0.36, dx: 2.4, dy: 1.9 } as const
/** Debaixo do pé a sombra não aparece em vista nenhuma: a peça nem passa por ali (era um quarto do tempo da cúpula). */
const SOMBRA_ESCONDIDA = PE.raio - 4

function porAsSombrasNoChao(b: Bancada, semente: number): void {
  const fora = PE.raio + SOMBRA_DESLOCADA.suave + 3
  const corpo = CORPO_NO_CHAO.b
  const forma: Forma = {
    b: [Math.min(-fora, corpo[0] - 9), Math.min(-fora, corpo[1] - 9), Math.max(fora, corpo[2] + 9), Math.max(fora, corpo[3] + 9)],
    d(x, y) {
      const r = modulo(x, y)
      const pe = r - PE.raio - SOMBRA_DO_PE.suave
      const doPeDeslocado = modulo(x - SOMBRA_DESLOCADA.dx, y - SOMBRA_DESLOCADA.dy) - PE.raio - SOMBRA_DESLOCADA.suave
      const longe = Math.min(pe, doPeDeslocado)
      return Math.max(longe < 0 ? longe : Math.min(longe, CORPO_NO_CHAO.d(x, y) - SOMBRA_DO_CORPO.suave), SOMBRA_ESCONDIDA - r)
    },
  }
  const forca = (d: number, { suave, forca: f }: { readonly suave: number; readonly forca: number }): number => f * passoSuave(0, 1, 0.5 - d / (2 * suave))
  por(b, forma, (X, Y, s) => {
    const r = modulo(X, Y)
    s[0] = ESCURO_DA_SOMBRA[0]
    s[1] = ESCURO_DA_SOMBRA[1]
    s[2] = ESCURO_DA_SOMBRA[2]
    s[5] = Math.max(
      forca(r - PE.raio, SOMBRA_DO_PE),
      forca(modulo(X - SOMBRA_DESLOCADA.dx, Y - SOMBRA_DESLOCADA.dy) - PE.raio, SOMBRA_DESLOCADA),
      forca(CORPO_NO_CHAO.d(X, Y), SOMBRA_DO_CORPO),
    )
  }, { contorno: 0, metal: 0, semente })
}

/** O que fica na lista de sombras do motor: só o encosto do miolo, escondido debaixo da cúpula nas duas vistas. */
function sombrasDaCupula(k: number): Sombra[] {
  return [contato(naEscala(disco(0, -SOBE_NA_3X4, 80), k), 0.3)]
}

// ---------- a peça ----------

/** O que muda de uma versão para outra. */
export interface VersaoDaCupula {
  readonly fenda: boolean
  readonly mastro: boolean
}
export const INTEIRA: VersaoDaCupula = { fenda: false, mastro: false }
export const COM_FENDA: VersaoDaCupula = { fenda: true, mastro: false }
export const COM_MASTRO: VersaoDaCupula = { fenda: false, mastro: true }

/** A cúpula na versão pedida. */
export function montarCupula(v: VersaoDaCupula): MontarMovel {
  return (c: ContextoDoMovel, cena) => {
    const k = Math.min(c.w, c.h) / LADO
    const chapa = tonsDaChapa(c.m.chapas.rgb)
    const ferro = tonsDe(c.m.nervuras.rgb)
    // O pixel escuro demais é levantado para o escuro da própria chapa: o lado da sombra continua vinho. Inteiro: o motor
    // lê a luz do piso numa tabela por canal de 8 bits, e uma fração ali vira NaN (o contorno saía preto).
    const piso: Rgb = [Math.round(chapa[0]), Math.round(chapa[1]), Math.round(chapa[2])]
    montarNasDuasVistas(c, cena, (quartos) => {
      const [ux, uy] = naTela(quartos, -1, 0)
      const f: Rasgo | undefined = v.fenda ? { ux, uy } : undefined
      return {
        pecas(olhar) {
          const pecas: PecaNaVista[] = []
          const b: Bancada = { k, pecas }
          porAsSombrasNoChao(b, 70990)
          porOPe(b, olhar, ferro, 71000)
          if (f !== undefined) porODentroDoRasgo(b, olhar, f, ferro, 71050)
          // As nervuras não levam `projeta`: a sombra delas sai na pintura da chapa (ver `SOMBRA_DA_NERVURA`).
          const nervuras = formaDasNervuras(olhar, f)
          por(b, formaDosGomos(olhar, f), pinturaDosGomos(olhar, chapa, 71100, nervuras), { bisel: 1.2, contorno: 0.26, semente: 71100 })
          por(b, nervuras, pinturaDasNervuras(olhar, ferro), { bisel: 0.9, contorno: 0.3, semente: 71200 })
          if (f !== undefined) porAMoldura(b, olhar, f, ferro, 71500)
          porOLanternim(b, olhar, chapa, ferro, 71600)
          if (v.mastro) porOMastro(b, olhar, ferro, 71700)
          return olhar === 1 ? pecas.map((p) => achatada(p, ACHATA_NA_3X4, SOBE_NA_3X4 * k)) : pecas
        },
        sombras: sombrasDaCupula(k),
        corDoPiso: piso,
      }
    })
  }
}

export const montarCupulaBlindada: MontarMovel = montarCupula(INTEIRA)
