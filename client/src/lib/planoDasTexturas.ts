import type { Drawing, PinceladaDeTextura, Region, RegionPoint } from '../types/map'
import { formaDoBalde, type FormaDoBalde } from './baldeDeTextura'
import { caixaDoCaminho, caixasSeTocam, type Caixa } from './texturas'

/**
 * PLANO DA PINTURA DAS TEXTURAS (`lib/texturas.ts`): de passos do mapa para
 * camadas na tela, sem canvas (o teste confere a conta; `pixi/texturasRaster.ts`
 * só executa).
 *
 * Cada CAMADA é uma textura repetida (`TilingSprite`) vista através de uma
 * máscara (o quanto ela cobre em cada ponto). As camadas são compostas uma
 * por cima da outra, como a tinta: o passo de depois cobre o de antes na
 * força dele. Um passo entra numa camada já existente da MESMA textura quando
 * nenhuma camada de outra textura criada depois dela encosta nele — a ordem
 * entre coisas que não se tocam não muda o resultado. Assim o mapa típico
 * (floresta aqui, areia ali) tem uma camada por textura, e repintar campo por
 * cima da floresta abre uma camada nova só onde precisa.
 *
 * A borracha tira, na força dela, de todas as camadas que já existiam. O
 * passo `sala` é uma borracha na forma da sala, com força cheia.
 */

/** Uma camada: textura e o retângulo de mundo que a máscara dela cobre (já na grade de pixels). */
export interface CamadaDoPlano {
  textura: string
  caixa: Caixa
  /** Com sangria (`Opcoes.sangria`): a parte da caixa que é do mapa, onde a textura precisa existir. Sem ela, a caixa toda. */
  noMapa?: Caixa
  /** Tamanho da máscara, em pixels. */
  largura: number
  altura: number
}

/** `outros`: os outros pedaços da MESMA pincelada (`emUmaDemao`), pintados juntos. */
export type FormaDoPasso = { tipo: 'caminho'; pontos: RegionPoint[]; raio: number; outros?: RegionPoint[][] } | { tipo: 'balde'; forma: FormaDoBalde }

export interface PassoDoPlano {
  /** Índice da camada em que a tinta cai; `null` = borracha. */
  camada: number | null
  /** Borracha: as camadas que já existiam quando ela passou (e encostam nela). */
  apagaDe: number[]
  forca: number
  forma: FormaDoPasso
  /** Onde o passo pinta, com a margem da borda macia (mundo, na grade de pixels). */
  caixa: Caixa
}

export interface PlanoDasTexturas {
  /** Pixels de máscara por px de mundo (o mesmo para todas as camadas). */
  escala: number
  camadas: CamadaDoPlano[]
  passos: PassoDoPlano[]
}

/**
 * Borda macia do pincel: o miolo vai até `MIOLO` do raio, e a borda esfuma
 * até perto de `ALCANCE` (o resto é a cauda da gaussiana, que some). A
 * margem da caixa é o alcance: nada da pincelada cai fora dela.
 */
export const MIOLO_DO_PINCEL = 0.8
export const ALCANCE_DO_PINCEL = 1.15

/**
 * Teto de memória das máscaras: a soma dos pixels de todas (4 bytes cada, na
 * placa e na tela 2D). Três texturas de 2048 × 2048: dá para pintar o
 * continente inteiro de bioma em bioma, e o celular aguenta.
 */
export const ORCAMENTO_DAS_MASCARAS = 2048 * 2048 * 3
/** Lado máximo de uma máscara (o mesmo teto da textura do relevo). */
export const LADO_MAXIMO_DA_MASCARA = 2048
/** Mais fino que 1 pixel de máscara por px de mundo não acrescenta nada (a borda já é macia). */
export const ESCALA_MAXIMA = 1
/** Camadas demais pesam no quadro (cada uma é uma passada de máscara): a partir daqui, a mesma textura volta para a camada dela. */
export const CAMADAS_MAXIMAS = 24

/**
 * SANGRIA (a imagem exportada, M43): a máscara é lida com suavização e o Pixi corta meio
 * pixel dela em cada ponta. A imagem começa e acaba na beira do mapa, e o chão que vai até
 * lá saía com o fundo cinza na primeira e na última linha. Como no papel impresso, a tinta
 * que encosta na beira passa uns pixels da máscara para fora, onde a imagem já não mostra.
 */
const SANGRIA_EM_PIXELS = 2
/** Quanto um ponto pode estar da beira e ainda ser nela, em px de mundo (o resto das contas do contorno). */
const FOLGA_DA_BEIRA = 0.01

interface Opcoes {
  orcamento?: number
  ladoMaximo?: number
  /**
   * Os passos que são do CHÃO, e não da ferramenta (`pixi/pinturaDeCima.ts`): as peças desenhadas de novo entre as pinceladas, e o
   * que as corta. A borracha tira só tinta, e o corte do Chão, só Chão: um não apaga nem se junta ao outro.
   */
  doChao?: ReadonlySet<string>
  /** O retângulo do mapa: a pintura que encosta nele passa um pouco para fora. Só a imagem exportada pede. */
  sangria?: Caixa
}

function unir(a: Caixa, b: Caixa): Caixa {
  return { minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY) }
}

function area(c: Caixa): number {
  return Math.max(0, c.maxX - c.minX) * Math.max(0, c.maxY - c.minY)
}

/** A caixa nos pixels da máscara (a grade parte da origem do mundo: camadas e passos casam pixel a pixel). */
function naGrade(c: Caixa, escala: number): Caixa {
  return {
    minX: Math.floor(c.minX * escala) / escala,
    minY: Math.floor(c.minY * escala) / escala,
    maxX: Math.ceil(c.maxX * escala) / escala,
    maxY: Math.ceil(c.maxY * escala) / escala,
  }
}

/** Para onde sai o lado `a`–`b` que corre pela beira do mapa; `null` = o lado não está na beira. */
function paraForaDaBeira(a: RegionPoint, b: RegionPoint, mapa: Caixa, quanto: number): RegionPoint | null {
  const naBeira = (p: number, q: number, beira: number) => Math.abs(p - beira) <= FOLGA_DA_BEIRA && Math.abs(q - beira) <= FOLGA_DA_BEIRA
  if (naBeira(a.x, b.x, mapa.minX)) return { x: -quanto, y: 0 }
  if (naBeira(a.x, b.x, mapa.maxX)) return { x: quanto, y: 0 }
  if (naBeira(a.y, b.y, mapa.minY)) return { x: 0, y: -quanto }
  if (naBeira(a.y, b.y, mapa.maxY)) return { x: 0, y: quanto }
  return null
}

/** O contorno com cada lado da beira puxado para fora. Os pontos dele ficam: do lado de dentro a forma é a mesma. */
function contornoComSangria(pontos: readonly RegionPoint[], mapa: Caixa, quanto: number): RegionPoint[] {
  return pontos.flatMap((a, i) => {
    const b = pontos[(i + 1) % pontos.length]
    const fora = paraForaDaBeira(a, b, mapa, quanto)
    return fora === null ? [a] : [a, { x: a.x + fora.x, y: a.y + fora.y }, { x: b.x + fora.x, y: b.y + fora.y }]
  })
}

function formaComSangria(forma: FormaDoPasso, mapa: Caixa, quanto: number): FormaDoPasso {
  // O pincel já passa da beira sozinho.
  if (forma.tipo === 'caminho') return forma
  const { contorno, recortes, caixa } = forma.forma
  return {
    tipo: 'balde',
    forma: {
      contorno: contornoComSangria(contorno, mapa, quanto),
      recortes: recortes.map((r) => (r.tipo === 'area' ? { ...r, pontos: contornoComSangria(r.pontos, mapa, quanto) } : r)),
      caixa: caixaComSangria(caixa, mapa, quanto),
    },
  }
}

/** A caixa que chega à beira passa dela pelo menos o tanto da sangria. */
function caixaComSangria(c: Caixa, mapa: Caixa, quanto: number): Caixa {
  return {
    minX: c.minX <= mapa.minX + FOLGA_DA_BEIRA ? Math.min(c.minX, mapa.minX - quanto) : c.minX,
    minY: c.minY <= mapa.minY + FOLGA_DA_BEIRA ? Math.min(c.minY, mapa.minY - quanto) : c.minY,
    maxX: c.maxX >= mapa.maxX - FOLGA_DA_BEIRA ? Math.max(c.maxX, mapa.maxX + quanto) : c.maxX,
    maxY: c.maxY >= mapa.maxY - FOLGA_DA_BEIRA ? Math.max(c.maxY, mapa.maxY + quanto) : c.maxY,
  }
}

interface PassoBruto {
  /** Pincel e borracha: o id da pincelada inteira, sem o número do pedaço (`<id>~<n>`). */
  pincelada?: string
  textura: string | null
  forca: number
  forma: FormaDoPasso
  caixa: Caixa
  doChao: boolean
}

/**
 * A MESMA PINCELADA NUMA DEMÃO SÓ. O recorte do jogador parte o caminho em pedaços, e a área feita por forma pode ter mais de um caminho: pintados um
 * de cada vez, os pedaços que se cruzam somavam a força duas vezes e apareciam como listras. Seguidos, do mesmo id e iguais, são um passo só.
 */
function emUmaDemao(brutos: readonly PassoBruto[]): PassoBruto[] {
  const juntos: PassoBruto[] = []
  for (const passo of brutos) {
    const antes = juntos[juntos.length - 1]
    if (
      antes === undefined || passo.pincelada === undefined || antes.pincelada !== passo.pincelada || antes.forma.tipo !== 'caminho' || passo.forma.tipo !== 'caminho' ||
      antes.forma.raio !== passo.forma.raio || antes.textura !== passo.textura || antes.forca !== passo.forca || antes.doChao !== passo.doChao
    ) {
      juntos.push(passo)
      continue
    }
    juntos[juntos.length - 1] = { ...antes, forma: { ...antes.forma, outros: [...(antes.forma.outros ?? []), passo.forma.pontos] }, caixa: unir(antes.caixa, passo.caixa) }
  }
  return juntos
}

/**
 * O plano dos passos. `disponivel` diz quais texturas esta tela tem (a do
 * pacote que ainda não chegou fica de fora; a borracha vale sempre).
 * `null` = nada a pintar.
 */
export function planoDasTexturas(
  passos: readonly PinceladaDeTextura[] | undefined,
  regioes: readonly Region[],
  desenhos: readonly Drawing[],
  disponivel: (textura: string) => boolean,
  opcoes: Opcoes = {},
): PlanoDasTexturas | null {
  if (passos === undefined || passos.length === 0) return null
  const soltos: PassoBruto[] = []
  for (const passo of passos) {
    const doChao = opcoes.doChao?.has(passo.id) === true
    if (passo.tipo === 'balde') {
      if (!disponivel(passo.textura)) continue
      const forma = formaDoBalde(passo.alvo, regioes, desenhos)
      if (forma === null) continue
      soltos.push({ textura: passo.textura, forca: passo.forca, forma: { tipo: 'balde', forma }, caixa: forma.caixa, doChao })
      continue
    }
    // SALA POR CIMA (`salasPorCimaDasTexturas`): a sala que nasceu aqui apaga, na
    // forma inteira dela, a textura dos passos de antes — o chão da sala e o que
    // está desenhado nele aparecem. Sem recortes: as salas de depois têm o passo
    // delas. Sala apagada, sem fundo ou fora do recorte não tira nada.
    if (passo.tipo === 'sala') {
      const forma = formaDoBalde({ tipo: 'regiao', id: passo.regiao }, regioes, [])
      if (forma === null) continue
      soltos.push({ textura: null, forca: 1, forma: { tipo: 'balde', forma: { ...forma, recortes: [] } }, caixa: forma.caixa, doChao })
      continue
    }
    // ESVAZIAR (Alt + clique do Balde): uma borracha na forma inteira do alvo, com força cheia, como a sala.
    if (passo.tipo === 'esvaziar') {
      const forma = formaDoBalde(passo.alvo, regioes, desenhos)
      if (forma === null) continue
      soltos.push({ textura: null, forca: 1, forma: { tipo: 'balde', forma: { ...forma, recortes: [] } }, caixa: forma.caixa, doChao })
      continue
    }
    if (passo.tipo === 'pincel' && !disponivel(passo.textura)) continue
    soltos.push({
      ...(passo.id.includes('~') ? { pincelada: passo.id.slice(0, passo.id.indexOf('~')) } : {}),
      textura: passo.tipo === 'pincel' ? passo.textura : null,
      forca: passo.forca,
      forma: { tipo: 'caminho', pontos: passo.pontos, raio: passo.raio },
      caixa: caixaDoCaminho(passo.pontos, passo.raio * ALCANCE_DO_PINCEL),
      doChao,
    })
  }

  const brutos = emUmaDemao(soltos)

  // Camadas (em mundo, antes da grade): onde cada passo de tinta cai.
  const camadas: { textura: string; caixa: Caixa; doChao: boolean }[] = []
  const destino: (number | null)[] = []
  const apagaDe: number[][] = []
  for (const passo of brutos) {
    if (passo.textura === null) {
      destino.push(null)
      apagaDe.push(camadas.flatMap((camada, i) => (camada.doChao === passo.doChao && caixasSeTocam(camada.caixa, passo.caixa) ? [i] : [])))
      continue
    }
    apagaDe.push([])
    let alvo = -1
    for (let i = camadas.length - 1; i >= 0; i -= 1) {
      if (camadas[i].textura === passo.textura && camadas[i].doChao === passo.doChao) {
        alvo = i
        break
      }
      if (caixasSeTocam(camadas[i].caixa, passo.caixa)) break
    }
    if (alvo < 0 && camadas.length >= CAMADAS_MAXIMAS) alvo = camadas.map((c) => c.doChao === passo.doChao && c.textura === passo.textura).lastIndexOf(true)
    if (alvo < 0) {
      camadas.push({ textura: passo.textura, caixa: passo.caixa, doChao: passo.doChao })
      alvo = camadas.length - 1
    } else {
      camadas[alvo].caixa = unir(camadas[alvo].caixa, passo.caixa)
    }
    destino.push(alvo)
  }
  // Borracha sem nenhuma camada antes dela não muda nada; camada sem tinta não existe.
  if (camadas.length === 0) return null

  const ladoMaximo = opcoes.ladoMaximo ?? LADO_MAXIMO_DA_MASCARA
  const orcamento = opcoes.orcamento ?? ORCAMENTO_DAS_MASCARAS
  const somaDasAreas = camadas.reduce((soma, c) => soma + area(c.caixa), 0)
  const maiorLado = Math.max(...camadas.map((c) => Math.max(c.caixa.maxX - c.caixa.minX, c.caixa.maxY - c.caixa.minY)))
  const { sangria } = opcoes
  // Dois pixels de folga no lado: a caixa ainda cresce até um pixel em cada ponta ao cair na grade (`naGrade`); com sangria, mais os dela.
  const folgaDoLado = 2 + (sangria === undefined ? 0 : SANGRIA_EM_PIXELS * 2)
  const escala = Math.min(ESCALA_MAXIMA, (ladoMaximo - folgaDoLado) / Math.max(1, maiorLado), Math.sqrt(orcamento / Math.max(1, somaDasAreas)))
  const quanto = SANGRIA_EM_PIXELS / escala
  const daMascara = (c: Caixa) => naGrade(sangria === undefined ? c : caixaComSangria(c, sangria, quanto), escala)

  return {
    escala,
    camadas: camadas.map((c) => {
      const caixa = daMascara(c.caixa)
      return {
        textura: c.textura,
        caixa,
        ...(sangria === undefined ? {} : { noMapa: naGrade(c.caixa, escala) }),
        largura: Math.max(1, Math.round((caixa.maxX - caixa.minX) * escala)),
        altura: Math.max(1, Math.round((caixa.maxY - caixa.minY) * escala)),
      }
    }),
    passos: brutos.map((passo, i) => ({ camada: destino[i], apagaDe: apagaDe[i], forca: passo.forca, forma: sangria === undefined ? passo.forma : formaComSangria(passo.forma, sangria, quanto), caixa: daMascara(passo.caixa) })),
  }
}

/** Pixels de todas as máscaras do plano (o que a medida de desempenho e o teste de memória leem). */
export function pixelsDoPlano(plano: PlanoDasTexturas): number {
  return plano.camadas.reduce((soma, c) => soma + c.largura * c.altura, 0)
}
