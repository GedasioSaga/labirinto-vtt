import { hasLineOfSight, MIN_HIT_DISTANCE, PARALLEL_EPSILON, type Segment } from '../lib/linhaDeVisao'
import { temCanhoesDeBordo } from '../lib/mobilia/dirigivel'
import type { MapData, Prop } from '../types/map'
import type { CanhaoDoObjeto, EfeitoDoCanhao, ModeloDoCanhao } from '../types/mapa/objetos'
import { distanciaAteQuemSegura, type TrechoDoTiro } from './muretaDoCanhao'
import { canhaoDoCasco, naveDoCanhao } from './veiculo/canhoesDeBordo'

export { bocaDoCanhao, bocaNoDesenho, frenteDaPeca } from './bocaDoCanhao'
export { pegosPelasBalas } from './paradaDoTiro'
export type { TrechoDoTiro } from './muretaDoCanhao'

/**
 * O CANHÃO QUE ATIRA (ideia 18 da imersão; protótipo aprovado em `docs/design/imersao/canhao/`, números de
 * `modelos.js`, `contas.js` e `regras.js`). Puro: o mestre e a jogadora fazem a mesma conta. Quem desenha é
 * `lib/canhao/desenhoDoTiro.ts`, com `components/canhao/PalcoDoCanhao.tsx`; quem guarda o tiro em voo é `stores/canhaoStore.ts`; o fio é `net/canhaoNoHost.ts`.
 *
 * - O mestre marca "Canhão que atira" num objeto-canhão (`Prop.canhao`): especialidade, alcance, dano, tremor, lado e
 *   quem pega. Cada número é opção; ausente = o do modelo.
 * - A mira vale dentro do anel do alcance e da abertura do cano; fora dele ela para na beira e diz por quê.
 * - Onde a bala cai é sorteado no clique: quanto mais firme a mira (parada), menos espalha.
 * - PAREDE (25/12/2026): só o arco passa por cima. Os outros param na primeira parede do caminho, e a área não a atravessa.
 *   Quem lê as paredes do mapa é `regras/paradaDoTiro.ts`; aqui a conta é sobre os trechos.
 * - DO AR (30/12/2026): o canhão de bordo (`veiculo/canhoesDeBordo.ts`) soma a altura no alcance e passa por cima dos muros; a bala desce, e
 *   só o muro que está perto do alvo a segura. Do ar ela não arromba porta. Pousado, tudo como no chão.
 * - O dano NUNCA sai sozinho: a regra só PROPÕE quem foi atingido e quanto; quem aplica é o mestre, na carta.
 * - A faixa do aviso do canhão inimigo vai à jogadora só nos pedaços que caem na luz dela (`pedacosNaLuz`).
 */

export const MODELOS_DO_CANHAO: readonly ModeloDoCanhao[] = ['muralha', 'morteiro', 'orgao', 'antiaereo', 'jato', 'gigante']

/** Como a bala vai: reta (para na parede), em arco (passa por cima), leque de canos, rajada ou jato de fogo. */
export type FormaDoTiro = 'reta' | 'arco' | 'leque' | 'rajada' | 'jato'

export interface FichaDoModelo {
  readonly nome: string
  /** A especialidade numa frase, para a ficha do mestre. */
  readonly especialidade: string
  readonly forma: FormaDoTiro
  /** O alcance, em casas: mais perto que `min` não vale; `max` é o padrão do teto (o mestre muda). */
  readonly min: number
  readonly max: number
  /** Quanto o cano vira para os lados, em graus (360 = volta inteira). */
  readonly abertura: number
  /** O raio da área da queda, em casas (0 = só a casa da bala). */
  readonly area: number
  readonly dano: number
  /** Balas por tiro (o órgão solta 9 em leque; o antiaéreo, uma rajada de 3). */
  readonly balas: number
  /** O tremor de fábrica da queda (0 a 3). */
  readonly tremor: 0 | 1 | 2 | 3
  /** Velocidade da bala na reta, em casas/s; ou o voo em arco: `voo` s mais `vooPorCasa` s por casa. */
  readonly velocidade: number
  readonly voo: number
  readonly vooPorCasa: number
  /** O peso da mira: giro máximo (graus/s), passo máximo (casas/s), quanto leva para firmar (s), o espalho solta e firme. */
  readonly vAng: number
  readonly vDist: number
  readonly fecha: number
  readonly abre: number
  readonly firme: number
  /** A volta de entrada da mira, em s. */
  readonly entrada: number
}

const CASA = 1

/** Os 6 canhões do protótipo (`modelos.js:9-64`), com o nome que a ficha mostra. */
export const MODELO_DO_CANHAO: Readonly<Record<ModeloDoCanhao, FichaDoModelo>> = {
  muralha: { nome: 'Canhão de muralha', especialidade: 'Tiro reto e longo. Para na parede e arromba porta.', forma: 'reta', min: 2.5, max: 17, abertura: 60, area: 0.5, dano: 160, balas: 1, tremor: 2, velocidade: 25, voo: 0, vooPorCasa: 0, vAng: 62, vDist: 11, fecha: 0.9, abre: 1.75, firme: 1.05, entrada: 0.78 },
  morteiro: { nome: 'Morteiro', especialidade: 'Atira por cima do muro e cai numa área larga.', forma: 'arco', min: 6, max: 14, abertura: 360, area: 2.1, dano: 130, balas: 1, tremor: 2, velocidade: 0, voo: 0.95, vooPorCasa: 0.03, vAng: 48, vDist: 5.5, fecha: 1.2, abre: 3.4, firme: 0.75, entrada: 0.78 },
  orgao: { nome: 'Canhão órgão', especialidade: 'Nove canos de uma vez, em leque, de perto.', forma: 'leque', min: 0.8, max: 6, abertura: 120, area: 0, dano: 46, balas: 9, tremor: 1, velocidade: 22, voo: 0, vooPorCasa: 0, vAng: 120, vDist: 30, fecha: 0.6, abre: 27, firme: 17, entrada: 0.7 },
  antiaereo: { nome: 'Antiaéreo', especialidade: 'Rajada rápida que pega quem corre ou voa.', forma: 'rajada', min: 2, max: 13, abertura: 360, area: 0.4, dano: 28, balas: 3, tremor: 1, velocidade: 30, voo: 0, vooPorCasa: 0, vAng: 300, vDist: 34, fecha: 0.45, abre: 2.6, firme: 1.85, entrada: 0.5 },
  jato: { nome: 'Canhão de jato', especialidade: 'Jorro de fogo curto que segue a mira.', forma: 'jato', min: 0.8, max: 5.5, abertura: 140, area: 0.55, dano: 70, balas: 1, tremor: 0, velocidade: 0, voo: 0.25, vooPorCasa: 0, vAng: 95, vDist: 9, fecha: 0.5, abre: 0.9, firme: 0.3, entrada: 0.7 },
  gigante: { nome: 'Gigante', especialidade: 'O mais longe e o maior estrago. Demora a firmar.', forma: 'arco', min: 9, max: 19, abertura: 48, area: 4.2, dano: 200, balas: 1, tremor: 3, velocidade: 0, voo: 1.3, vooPorCasa: 0.025, vAng: 19, vDist: 5.5, fecha: 1.9, abre: 4.2, firme: 1, entrada: 0.78 },
}

/** O teto do alcance que a ficha deixa escolher, em casas. */
export const ALCANCE_DO_CANHAO = { min: 2, max: 40 } as const
/** O teto do dano por bala que a ficha deixa escolher. */
export const DANO_DO_CANHAO = { min: 0, max: 999 } as const

/** A RECARGA (25/12/2026), em s: opção desligada de fábrica; ligada, começa em `padrao`. */
export const RECARGA_DO_CANHAO = { min: 1, max: 120, padrao: 6 } as const
/** A MUNIÇÃO (25/12/2026): opção desligada de fábrica; ligada, começa com este nome de item. */
export const MUNICAO_DO_CANHAO = { padrao: 'Bala de canhão', letras: 60 } as const

/** Os efeitos do tiro com liga e desliga e força (25/12/2026), na ordem da ficha. O tremor já tem a escolha dele. */
export const EFEITOS_DO_CANHAO: readonly EfeitoDoCanhao[] = ['som', 'aviso', 'fumaca', 'clarao', 'coice', 'vista']
/** Os que viajam com cada tiro: a vista que abre é só de quem está com o canhão na mão. */
export const EFEITOS_DO_TIRO: readonly EfeitoDoCanhao[] = EFEITOS_DO_CANHAO.filter((qual) => qual !== 'vista')
export type ForcaDosEfeitos = Readonly<Record<EfeitoDoCanhao, number>>

/** O tremor por nível (`contas.js:151-153`): força em px, duração em s e até onde se sente, em casas. */
export const TREMOR_DO_CANHAO = {
  forca: [0, 3, 7, 12],
  duracao: [0, 0.3, 0.5, 1.2],
  alcance: [1, 7, 16, 999],
} as const

/** A folga da recusa da mira (`contas.js:86-102`), em casas. */
const FOLGA_DA_MIRA = 0.3
/** O espalho cresce com a distância: 55% no pé do canhão, 100% no alcance máximo (`contas.js:105-108`). */
const ESPALHO_PERTO = 0.55
/** O sorteio da queda puxa para o centro (`regras.js:250-259`). */
const PUXA_PARA_O_CENTRO = 0.62
/** A bala para isto antes da parede, em casas: a queda fica do lado de quem atirou. */
const RECUO_DA_PAREDE_CASAS = 0.15
/** A mira a menos disto de uma parede está em cima dela, em casas: a metade da parede mais grossa do desenho e um pouco mais. */
const EM_CIMA_DA_PAREDE_CASAS = 0.35
/** A bala desviada segue até isto depois da parede da mira, em casas: na parede torta, um dos lados fica mais longe. */
const SEGUE_ATE_A_PAREDE_CASAS = 2
/** A porta e a parede que a segura podem estar na mesma linha: até isto de diferença, em casas, foi na porta que a bala bateu. */
const FOLGA_DA_PORTA_CASAS = 0.05
/** O raio de uma ficha de tamanho 1, em casas. */
const RAIO_DA_FICHA = 0.5
/** O raio de uma bala miúda (órgão, rajada) que pega quem está perto da queda, em casas. */
const RAIO_DA_BALA_MIUDA = 0.45
/** Os canos do órgão abrem no leque em graus (o espalho do órgão é em graus). */
const RUIDO_DO_LEQUE_GRAUS = 2.5

/** Os objetos do catálogo que viram canhão, e a especialidade que cada um sugere. */
const MODELO_PELA_PECA: Readonly<Record<string, ModeloDoCanhao>> = {
  canhaoGiratorioDuplo: 'muralha', casamata: 'muralha', canhaoDeMuralha: 'muralha', canhaoLongo: 'muralha', canhaoDeCasamata: 'muralha', canhao: 'muralha', torreaoComCanhao: 'muralha',
  torretaEmDomo: 'muralha', cupulaBlindada: 'gigante', canhaoDeBarragem: 'gigante', canhaoColossal: 'gigante', canhaoColossalDeFrente: 'gigante',
  morteiroDeCerco: 'morteiro', canhaoOrgao: 'orgao', canhaoAntiaereo: 'antiaereo', canhaoDeJato: 'jato',
}

const RECUSAS_DA_MIRA =['Longe demais', 'Perto demais', 'Não vira tanto'] as const
export type RecusaDaMira = (typeof RECUSAS_DA_MIRA)[number]

/** A bala seguinte sai isto depois da anterior, em s: o leque quase junto, a rajada em toques. */
const ENTRE_BALAS_DO_LEQUE_S = 0.035
const ENTRE_BALAS_DA_RAJADA_S = 0.1
/** Depois do tiro, a mira solta (`regras.js:232` do protótipo). */
export const FIRMEZA_DEPOIS_DO_TIRO = 0.15
/** O mesmo canhão não atira de novo antes disto, nem antes de a última bala cair, em s. */
export const FOLEGO_DO_CANHAO_S = 0.4

export interface Ponto {
  readonly x: number
  readonly y: number
}

/** O canhão com os números resolvidos (o do mestre por cima do modelo). */
export interface CanhaoResolvido extends FichaDoModelo {
  readonly modelo: ModeloDoCanhao
  readonly lado: CanhaoDoObjeto['lado']
  readonly quem: CanhaoDoObjeto['quem']
  /** Em s; 0 = desligada. */
  readonly recarga: number
  /** O nome do item que cada tiro da jogadora gasta; `null` = desligada. */
  readonly municao: string | null
  readonly efeitos: ForcaDosEfeitos
  /** A parede segura a bala (menos no arco) e o estrago da área. */
  readonly paraNaParede: boolean
  /** A porta em que a bala bate abre arrombada. Não vale no arco, que passa por cima. */
  readonly arrombaPorta: boolean
  /** De quantas casas acima do chão ele atira. 0 = do chão. */
  readonly altura: number
}

export function ehPecaDeCanhao(mobilia: string | undefined): boolean {
  return mobilia !== undefined && MODELO_PELA_PECA[mobilia] !== undefined
}

/** O canhão que a ficha do mestre oferece ao ligar "Canhão que atira" nesta peça. */
export function canhaoPadraoDaPeca(mobilia: string | undefined): CanhaoDoObjeto {
  return { modelo: (mobilia !== undefined ? MODELO_PELA_PECA[mobilia] : undefined) ?? 'muralha', lado: 'grupo', quem: 'todos' }
}

/** Esta peça atira? O dirigível de guerra parado guarda o ajuste dos canhões de bordo, mas ele mesmo não é um canhão. */
export function canhaoLigado(p: Pick<Prop, 'canhao' | 'mobilia'>): p is Pick<Prop, 'canhao' | 'mobilia'> & { canhao: CanhaoDoObjeto } {
  return p.canhao !== undefined && p.canhao.desligado !== true && !temCanhoesDeBordo(p.mobilia)
}

const prender = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)

/** O menor alcance que a ficha aceita para o modelo: uma casa além do mínimo dele, nunca abaixo do piso geral. */
export function alcanceMinimoDaFicha(modelo: ModeloDoCanhao): number {
  return Math.max(ALCANCE_DO_CANHAO.min, MODELO_DO_CANHAO[modelo].min + CASA)
}

/** A força de cada efeito, de 0 a 1; o que falta vale 1. A mesma leitura na ficha, no arquivo e no fio. */
export function forcaDosEfeitos(efeitos: CanhaoDoObjeto['efeitos']): ForcaDosEfeitos {
  const forca = (qual: EfeitoDoCanhao) => prender(efeitos?.[qual] ?? 1, 0, 1)
  return { som: forca('som'), aviso: forca('aviso'), fumaca: forca('fumaca'), clarao: forca('clarao'), coice: forca('coice'), vista: forca('vista') }
}

/** Só o que não é 1, para o arquivo e o fio; tudo em 1 = `undefined`. */
export function efeitosMudados(forca: ForcaDosEfeitos, quais = EFEITOS_DO_CANHAO): CanhaoDoObjeto['efeitos'] {
  const mudados = quais.filter((qual) => forca[qual] !== 1)
  return mudados.length === 0 ? undefined : Object.fromEntries(mudados.map((qual) => [qual, forca[qual]]))
}

/** `efeitos` como vem do disco ou do fio: só número, cada um no seu lugar. */
export function lerEfeitos(bruto: unknown): CanhaoDoObjeto['efeitos'] {
  if (typeof bruto !== 'object' || bruto === null) return undefined
  const lido: Record<string, unknown> = { ...bruto }
  const numeros = EFEITOS_DO_CANHAO.flatMap((qual) => {
    const v = lido[qual]
    return typeof v === 'number' && Number.isFinite(v) ? [[qual, v] as const] : []
  })
  return efeitosMudados(forcaDosEfeitos(Object.fromEntries(numeros)))
}

/** `altura`: as casas acima do chão de onde ele atira, que somam no alcance. */
export function resolverCanhao(c: CanhaoDoObjeto, altura = 0): CanhaoResolvido {
  const m = MODELO_DO_CANHAO[c.modelo]
  const doChao = c.alcance !== undefined ? prender(c.alcance, alcanceMinimoDaFicha(c.modelo), ALCANCE_DO_CANHAO.max) : m.max
  const max = altura > 0 ? Math.min(doChao + altura, Math.max(doChao, ALCANCE_DO_CANHAO.max)) : doChao
  const dano = c.dano !== undefined ? prender(Math.round(c.dano), DANO_DO_CANHAO.min, DANO_DO_CANHAO.max) : m.dano
  const recarga = c.recarga !== undefined ? prender(c.recarga, RECARGA_DO_CANHAO.min, RECARGA_DO_CANHAO.max) : 0
  const municao = c.municao?.trim() ?? ''
  return { ...m, max, dano, tremor: c.tremor ?? m.tremor, modelo: c.modelo, lado: c.lado, quem: c.quem, recarga, municao: municao === '' ? null : municao, efeitos: forcaDosEfeitos(c.efeitos), paraNaParede: c.paraNaParede !== false, arrombaPorta: c.arrombaPorta !== false, altura }
}

/** O canhão desta peça, com a altura do de bordo que está no ar. */
export const canhaoDaPeca = (p: { readonly canhao: CanhaoDoObjeto; readonly alturaDoTiro?: number }): CanhaoResolvido => resolverCanhao(p.canhao, p.alturaDoTiro)

const anguloEntre = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

export interface MiraNoMapa {
  /** Onde a mira fica de fato (presa na beira quando o pedido passa dela). */
  readonly ponto: Ponto
  readonly recusa: RecusaDaMira | null
  /** A distância do ponto ao canhão, em casas. */
  readonly casas: number
}

/** A mira no ponto pedido: dentro do anel `min..max` e da abertura; fora, presa na beira com o motivo. */
export function mirar(c: CanhaoResolvido, origem: Ponto, frente: number, pedido: Ponto, grid: number): MiraNoMapa {
  const dx = pedido.x - origem.x
  const dy = pedido.y - origem.y
  const casas = Math.hypot(dx, dy) / grid
  let angulo = casas > 0 ? Math.atan2(dy, dx) : frente
  let recusa: RecusaDaMira | null = null
  const meia = (c.abertura * Math.PI) / 360
  if (c.abertura < 360) {
    const desvio = anguloEntre(angulo, frente)
    if (Math.abs(desvio) > meia) {
      if (Math.abs(desvio) > meia + FOLGA_DA_MIRA / Math.max(casas, CASA)) recusa = 'Não vira tanto'
      angulo = frente + Math.sign(desvio) * meia
    }
  }
  let dist = casas
  if (casas > c.max) {
    if (casas > c.max + FOLGA_DA_MIRA) recusa ??= 'Longe demais'
    dist = c.max
  } else if (casas < c.min) {
    if (casas < c.min - FOLGA_DA_MIRA) recusa ??= 'Perto demais'
    dist = c.min
  }
  return { ponto: { x: origem.x + Math.cos(angulo) * dist * grid, y: origem.y + Math.sin(angulo) * dist * grid }, recusa, casas: dist }
}

/** Quanto a bala pode desviar do ponto: em casas (no leque, em graus). `firmeza` de 0 (mexendo) a 1 (firme). */
export function espalhamento(c: FichaDoModelo, casas: number, firmeza: number): number {
  const q = prender(firmeza, 0, 1)
  const suave = q * q * (3 - 2 * q)
  return (c.abre + (c.firme - c.abre) * suave) * (ESPALHO_PERTO + (1 - ESPALHO_PERTO) * Math.min(casas / c.max, 1))
}

/** A firmeza depois de `dt` s: sobe parada (menos de 1 casa/s), cai mexendo (`contas.js:140-143`). */
export function firmezaDepois(q: number, dt: number, casasPorSegundo: number, c: FichaDoModelo): number {
  const sobe = casasPorSegundo < CASA ? dt / c.fecha : -Math.min(6, (casasPorSegundo - CASA) * 0.3) * dt
  return prender(q + sobe, 0, 1)
}

/** O tempo de voo até a queda, em s. */
export function tempoDeVoo(c: FichaDoModelo, casas: number): number {
  if (c.forma === 'arco' || c.forma === 'jato') return c.voo + c.vooPorCasa * casas
  return casas / c.velocidade
}

/**
 * Onde cada bala cai. `sorte` devolve [0, 1) (o mestre sorteia; o teste passa uma fixa). Um ponto por bala: 9 no órgão
 * (leque com ruído), 3 na rajada, 1 nos outros. A queda nunca passa do alcance máximo.
 */
export function quedasDoTiro(c: CanhaoResolvido, origem: Ponto, mira: MiraNoMapa, firmeza: number, sorte: () => number, grid: number): Ponto[] {
  const rumo = Math.atan2(mira.ponto.y - origem.y, mira.ponto.x - origem.x)
  const espalho = espalhamento(c, mira.casas, firmeza)
  if (c.forma === 'leque') {
    const abre = (espalho * Math.PI) / 180
    return Array.from({ length: c.balas }, (_, i) => {
      const t = c.balas === 1 ? 0 : i / (c.balas - 1) - 0.5
      const a = rumo + t * abre + ((sorte() - 0.5) * 2 * RUIDO_DO_LEQUE_GRAUS * Math.PI) / 180
      return { x: origem.x + Math.cos(a) * mira.casas * grid, y: origem.y + Math.sin(a) * mira.casas * grid }
    })
  }
  return Array.from({ length: c.balas }, () => {
    const a = sorte() * Math.PI * 2
    const r = espalho * Math.pow(sorte(), PUXA_PARA_O_CENTRO) * grid
    const p = { x: mira.ponto.x + Math.cos(a) * r, y: mira.ponto.y + Math.sin(a) * r }
    const casas = Math.hypot(p.x - origem.x, p.y - origem.y) / grid
    if (casas <= c.max) return p
    const k = c.max / casas
    return { x: origem.x + (p.x - origem.x) * k, y: origem.y + (p.y - origem.y) * k }
  })
}

/** Quanto cada bala espera depois da primeira, em s. */
export function atrasoDaBala(forma: FormaDoTiro, i: number): number {
  if (forma === 'leque') return i * ENTRE_BALAS_DO_LEQUE_S
  if (forma === 'rajada') return i * ENTRE_BALAS_DA_RAJADA_S
  return 0
}

/** O pavio do canhão inimigo, em s: a bala demora isto a mais, e quem está embaixo do círculo vê, entende e corre. */
const PAVIO_DO_TIRO_RETO_S = 0.8
const PAVIO_MINIMO_S = 0.35
const PAVIO_POR_CASA_S = 0.35
const AREA_SEM_PAVIO_A_MAIS = 2.1

export function pavioDoInimigo(c: Pick<CanhaoResolvido, 'lado' | 'forma' | 'area'>): number {
  if (c.lado !== 'inimigo') return 0
  return c.forma === 'arco' ? PAVIO_MINIMO_S + Math.max(0, c.area - AREA_SEM_PAVIO_A_MAIS) * PAVIO_POR_CASA_S : PAVIO_DO_TIRO_RETO_S
}

/** A que distância de `de`, em px, a primeira parede corta o caminho até `ate`; `null` = caminho livre. */
export function distanciaAteAParede(de: Ponto, ate: Ponto, paredes: readonly Segment[]): number | null {
  const dx = ate.x - de.x
  const dy = ate.y - de.y
  const longe = Math.hypot(dx, dy)
  if (longe < MIN_HIT_DISTANCE) return null
  let perto = Number.POSITIVE_INFINITY
  for (const s of paredes) {
    // A janela que só segura o olhar de longe não segura a bala.
    if (s.soDePerto !== undefined) continue
    const ex = s.x2 - s.x1
    const ey = s.y2 - s.y1
    const denom = dx * ey - dy * ex
    if (Math.abs(denom) < PARALLEL_EPSILON) continue
    const t = ((s.x1 - de.x) * ey - (s.y1 - de.y) * ex) / denom
    const u = ((s.x1 - de.x) * dy - (s.y1 - de.y) * dx) / denom
    if (t * longe > MIN_HIT_DISTANCE && t <= 1 && u >= 0 && u <= 1) perto = Math.min(perto, t)
  }
  return perto <= 1 ? perto * longe : null
}

/** O ponto a `px` de `de`, na reta que passa por `ate`. */
function naReta(de: Ponto, ate: Ponto, px: number): Ponto {
  const k = px / (Math.hypot(ate.x - de.x, ate.y - de.y) || 1)
  return { x: de.x + (ate.x - de.x) * k, y: de.y + (ate.y - de.y) * k }
}

/** A bala que segue até `ate` bate nesta porta, sem parede antes dela? */
export function bateNaPorta(origem: Ponto, ate: Ponto, porta: Segment, paredes: readonly TrechoDoTiro[], grid: number): boolean {
  const naPorta = distanciaAteAParede(origem, ate, [porta])
  if (naPorta === null) return false
  const parou = distanciaAteQuemSegura(origem, ate, paredes, grid)
  return parou !== null && Math.abs(naPorta - parou) <= FOLGA_DA_PORTA_CASAS * grid
}

/**
 * A MIRA EM CIMA DA PAREDE É UM TIRO NELA (25/12/2026): o espalhamento abre a bala para os lados, mas não a faz cair antes da
 * parede ou da porta em que a mira está. Na porta fechada ela também não escapa para o batente (no leque, a do meio). A
 * secreta é parede: nada muda ali, e ela não se denuncia.
 */
function rumosDoTiro(c: CanhaoResolvido, origem: Ponto, mira: Ponto, miradas: readonly Ponto[], paredes: readonly TrechoDoTiro[], grid: number): readonly Ponto[] {
  // Do ar a bala cai em cima do ponto: mirar na parede não é um tiro nela.
  if (c.altura > 0) return miradas
  const naMira = naReta(origem, mira, Math.hypot(mira.x - origem.x, mira.y - origem.y) + EM_CIMA_DA_PAREDE_CASAS * grid)
  const parede = c.forma === 'arco' || !c.paraNaParede ? null : distanciaAteQuemSegura(origem, naMira, paredes, grid)
  if (parede === null) return miradas
  const porta = paredes.find((s) => s.porta === true && bateNaPorta(origem, naMira, s, paredes, grid))
  const segue = Math.min(parede + SEGUE_ATE_A_PAREDE_CASAS * grid, (c.max + EM_CIMA_DA_PAREDE_CASAS) * grid)
  return miradas.map((mirada, i) => {
    const rumo = naReta(origem, mirada, Math.max(segue, Math.hypot(mirada.x - origem.x, mirada.y - origem.y)))
    const presaNaPorta = porta !== undefined && (c.forma !== 'leque' || i === Math.floor(c.balas / 2))
    if (presaNaPorta && !bateNaPorta(origem, rumo, porta, paredes, grid)) return naMira
    return distanciaAteQuemSegura(origem, rumo, paredes, grid) === null ? mirada : rumo
  })
}

/** A altura do muro que segura a bala que vem do ar, em casas. */
const MURO_CASAS = 2.5

/** A bala do ar desce em linha reta até o chão: só o muro do trecho em que ela já passa mais baixo que ele a segura. */
function paradaVindoDoAr(altura: number, origem: Ponto, ate: Ponto, paredes: readonly TrechoDoTiro[], grid: number): Ponto {
  const baixo = Math.hypot(ate.x - origem.x, ate.y - origem.y) * Math.max(0, 1 - MURO_CASAS / altura)
  const parede = distanciaAteAParede(naReta(origem, ate, baixo), ate, paredes)
  return parede === null ? ate : naReta(origem, ate, Math.max(0, baixo + parede - RECUO_DA_PAREDE_CASAS * grid))
}

/** Onde a bala para de verdade a caminho de `ate`: o arco passa por cima; as outras, na parede que segura (a mureta da peça não, `muretaDoCanhao.ts`), se a ficha deixa. */
export function paradaDaBala(c: Pick<CanhaoResolvido, 'forma' | 'paraNaParede'> & Partial<Pick<CanhaoResolvido, 'altura'>>, origem: Ponto, ate: Ponto, paredes: readonly TrechoDoTiro[], grid: number): Ponto {
  if (c.altura !== undefined && c.altura > 0 && c.forma !== 'arco' && c.paraNaParede) return paradaVindoDoAr(c.altura, origem, ate, paredes, grid)
  const parede = c.forma === 'arco' || !c.paraNaParede ? null : distanciaAteQuemSegura(origem, ate, paredes, grid)
  if (parede === null) return ate
  return naReta(origem, ate, Math.max(0, parede - RECUO_DA_PAREDE_CASAS * grid))
}

export interface TiroSolto {
  readonly quedas: Ponto[]
  /** Onde cada bala cairia sem parede no caminho. Só o mestre sabe: nunca viaja. */
  readonly miradas: Ponto[]
  /** Até onde cada bala segue na reta: a mirada, levada até a parede em que a mira está. É quem diz em que porta ela bateu. Só o mestre sabe: nunca viaja. */
  readonly rumos: readonly Ponto[]
  readonly voo: number
  /** Do disparo à última bala no chão, em s. */
  readonly ultimaQueda: number
  /** Do disparo ao próximo tiro possível, em s. */
  readonly espera: number
}

/** Do disparo ao próximo tiro possível, em s: o fôlego, a última queda e a recarga que a ficha tem AGORA. */
export function esperaDoCanhao(c: Pick<CanhaoResolvido, 'recarga'>, ultimaQueda: number): number {
  return Math.max(FOLEGO_DO_CANHAO_S, ultimaQueda, c.recarga)
}

/** Do disparo à última bala no chão, em s. */
export function ultimaQuedaDoTiro(t: { readonly forma: FormaDoTiro; readonly voo: number; readonly quedas: readonly Ponto[] }): number {
  return t.voo + atrasoDaBala(t.forma, Math.max(t.quedas.length - 1, 0))
}

/**
 * O gatilho, igual para o mestre e para a jogadora: onde as balas caem e quanto o canhão espera. O tempo é o da mira, com ou
 * sem parede no caminho: a bala que chegasse antes contaria à jogadora da parede que ela não conhece.
 */
export function soltarTiro(c: CanhaoResolvido, origem: Ponto, mira: Pick<MiraNoMapa, 'ponto' | 'casas'>, firmeza: number, sorte: () => number, grid: number, paredes: readonly TrechoDoTiro[] = []): TiroSolto {
  const miradas = quedasDoTiro(c, origem, { ...mira, recusa: null }, firmeza, sorte, grid)
  const rumos = rumosDoTiro(c, origem, mira.ponto, miradas, paredes, grid)
  const quedas = rumos.map((ate) => paradaDaBala(c, origem, ate, paredes, grid))
  const voo = tempoDeVoo(c, mira.casas) + pavioDoInimigo(c)
  const ultimaQueda = ultimaQuedaDoTiro({ forma: c.forma, voo, quedas })
  return { quedas, miradas, rumos, voo, ultimaQueda, espera: esperaDoCanhao(c, ultimaQueda) }
}

export interface FichaNoChao {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly size?: number
}

export interface Atingido {
  readonly id: string
  /** O dano PROPOSTO (soma das balas que pegaram). Quem aplica é o mestre. */
  readonly dano: number
  readonly balas: number
}

/** O ponto do segmento `a → b` mais perto de `p`. */
const maisPertoNoSegmento = (p: Ponto, a: Ponto, b: Ponto): Ponto => {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const l2 = vx * vx + vy * vy
  const t = l2 === 0 ? 0 : prender(((p.x - a.x) * vx + (p.y - a.y) * vy) / l2, 0, 1)
  return { x: a.x + vx * t, y: a.y + vy * t }
}

/**
 * Quem cada bala pega e o dano proposto. O jato queima tudo no caminho do jorro; as outras, quem está na área da queda. Com
 * "Para na parede", quem está atrás de uma parede não leva o estrago, nem do tiro em arco.
 */
export function atingidos(c: CanhaoResolvido, origem: Ponto, quedas: readonly Ponto[], fichas: readonly FichaNoChao[], grid: number, paredes: readonly Segment[] = []): Atingido[] {
  const raioDaBala = Math.max(c.area, RAIO_DA_BALA_MIUDA)
  const conta = new Map<string, number>()
  for (const q of quedas) {
    for (const f of fichas) {
      const raio = (raioDaBala + RAIO_DA_FICHA * (f.size ?? 1)) * grid
      const de = c.forma === 'jato' ? maisPertoNoSegmento(f, origem, q) : q
      if (Math.hypot(f.x - de.x, f.y - de.y) <= raio && (!c.paraNaParede || hasLineOfSight(de, f, paredes, 'luz'))) conta.set(f.id, (conta.get(f.id) ?? 0) + 1)
    }
  }
  return [...conta].map(([id, balas]) => ({ id, balas, dano: balas * c.dano }))
}

/** O tremor que uma queda dá a quem está a `casas` dela: px e duração. Fora do alcance do nível, nada. */
export function tremorDaQueda(nivel: 0 | 1 | 2 | 3, casas: number): { readonly px: number; readonly s: number } {
  const alcance = TREMOR_DO_CANHAO.alcance[nivel]
  if (nivel === 0 || casas > alcance) return { px: 0, s: 0 }
  const queda = Math.max(0, 1 - casas / alcance)
  return { px: TREMOR_DO_CANHAO.forca[nivel] * (0.35 + 0.65 * queda), s: TREMOR_DO_CANHAO.duracao[nivel] }
}

/**
 * O que a tela da jogadora sabe da peça (campo de fio, `Prop.canhaoNaTela`): que este canhão do grupo se pega, que é só
 * do mestre ou que um puzzle o tranca. O inimigo, o desligado e o de enfeite não dizem nada: seguem um objeto comum.
 */
export function marcaDoCanhao(p: Pick<Prop, 'id' | 'canhao' | 'mobilia'>, trancados: ReadonlySet<string>): Prop['canhaoNaTela'] {
  if (!canhaoLigado(p) || p.canhao.lado !== 'grupo') return undefined
  if (p.canhao.quem !== 'todos') return 'mestre'
  return trancados.has(p.id) ? 'trancado' : 'todos'
}

/**
 * Os pedaços do segmento `de → ate` que caem na luz (`naLuz`), amostrados em `passos`. A faixa do aviso do canhão
 * inimigo vai à jogadora só assim: o canhão no escuro não aparece, nem o começo da faixa que sai dele.
 */
export function pedacosNaLuz(de: Ponto, ate: Ponto, naLuz: (p: Ponto) => boolean, passos = 32): Array<readonly [Ponto, Ponto]> {
  const pedacos: Array<readonly [Ponto, Ponto]> = []
  let inicio: Ponto | null = null
  let anterior: Ponto = de
  for (let i = 0; i <= passos; i++) {
    const t = i / passos
    const p = { x: de.x + (ate.x - de.x) * t, y: de.y + (ate.y - de.y) * t }
    if (naLuz(p)) {
      inicio ??= p
      anterior = p
    } else if (inicio !== null) {
      pedacos.push([inicio, anterior])
      inicio = null
    }
  }
  if (inicio !== null) pedacos.push([inicio, anterior])
  return pedacos
}

/** LEITOR TOLERANTE do disco: forma certa fica limpa; torta sai e a peça volta a ser só enfeite. */
export function lerCanhaoDoArquivo(prop: Prop): Prop {
  const bruto: unknown = prop.canhao
  if (bruto === undefined) return prop
  const { canhao: _fora, ...sem } = prop
  if (typeof bruto !== 'object' || bruto === null) return sem
  const lido: Record<string, unknown> = { ...bruto }
  if (typeof lido.modelo !== 'string' || !(MODELOS_DO_CANHAO as readonly string[]).includes(lido.modelo)) return sem
  const canhao: CanhaoDoObjeto = {
    modelo: lido.modelo as ModeloDoCanhao,
    lado: lido.lado === 'inimigo' ? 'inimigo' : 'grupo',
    quem: lido.quem === 'mestre' ? 'mestre' : 'todos',
  }
  const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
  if (numero(lido.alcance)) canhao.alcance = prender(lido.alcance, ALCANCE_DO_CANHAO.min, ALCANCE_DO_CANHAO.max)
  if (numero(lido.dano)) canhao.dano = prender(Math.round(lido.dano), DANO_DO_CANHAO.min, DANO_DO_CANHAO.max)
  if (lido.tremor === 0 || lido.tremor === 1 || lido.tremor === 2 || lido.tremor === 3) canhao.tremor = lido.tremor
  if (numero(lido.recarga)) canhao.recarga = prender(lido.recarga, RECARGA_DO_CANHAO.min, RECARGA_DO_CANHAO.max)
  if (typeof lido.municao === 'string' && lido.municao.trim() !== '') canhao.municao = lido.municao.trim().slice(0, MUNICAO_DO_CANHAO.letras)
  const efeitos = lerEfeitos(lido.efeitos)
  if (efeitos !== undefined) canhao.efeitos = efeitos
  if (lido.paraNaParede === false) canhao.paraNaParede = false
  if (lido.arrombaPorta === false) canhao.arrombaPorta = false
  if (lido.desligado === true) canhao.desligado = true
  return { ...sem, canhao }
}

function comCanhao(p: Prop, canhao: CanhaoDoObjeto | undefined): Prop {
  if (canhao !== undefined) return { ...p, canhao }
  const { canhao: _fora, ...sem } = p
  return sem
}

/**
 * O mapa com o canhão da peça `id` trocado (`undefined` tira o campo). `id` pode ser o da ficha com canhões de bordo, ou o de um deles: o ajuste
 * é um só para todos, e volta a não ocupar lugar no arquivo quando é o de fábrica. Sem a peça ou sem mudança, o mesmo mapa.
 */
export function comCanhaoNaPeca(map: MapData, id: string, canhao: CanhaoDoObjeto | undefined): MapData {
  const mudou = (antes: CanhaoDoObjeto | undefined, depois: CanhaoDoObjeto | undefined): boolean => JSON.stringify(antes ?? null) !== JSON.stringify(depois ?? null)
  const atual = map.props.find((p) => p.id === id)
  if (atual !== undefined) return mudou(atual.canhao, canhao) ? { ...map, props: map.props.map((p) => (p === atual ? comCanhao(p, canhao) : p)) } : map
  const nave = naveDoCanhao(map, id) ?? map.tokens.find((t) => t.id === id)
  if (nave?.corpo === undefined || !temCanhoesDeBordo(nave.corpo.objeto.mobilia)) return map
  const { corpo } = nave
  const novo = canhao === undefined || !mudou(canhaoDoCasco({}), canhao) ? undefined : canhao
  if (!mudou(corpo.objeto.canhao, novo)) return map
  return { ...map, tokens: map.tokens.map((t) => (t === nave ? { ...t, corpo: { ...corpo, objeto: comCanhao(corpo.objeto, novo) } } : t)) }
}
