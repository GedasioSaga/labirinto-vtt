import { CanvasSource, Rectangle, Texture } from 'pixi.js'

/**
 * O BONECO DA GENTE DE FUNDO (R0.3 da rotina de NPC, `docs/planos/imersao/ROTINA-ARQUITETURA.md`): o figurante do
 * protótipo (`docs/design/imersao/rotina/arte.js`, `figurante`), com as mesmas camadas — sombra no chão, ombros e
 * peito na cor da roupa com o brilho de cima e o contorno, cabeça na cor da pele, cabelo por cima e o contorno da
 * cabeça. Nunca um disco: o conselho pediu gente que se lê como gente até em 10 px.
 *
 * As texturas nascem UMA vez, num atlas só (8 roupas x 5 peles, uma célula por aparência), e todo boneco é um sprite
 * dele: o mestre e a jogadora reaproveitam as mesmas texturas, e o Pixi junta tudo num lote só.
 */

/** As 8 roupas e os 6 cabelos do protótipo (`gente.js`), e as 5 peles (`arte.js`). */
const ROUPAS = ['#9a5b45', '#5f7f55', '#4f6f93', '#a88a46', '#7b5d86', '#8a4c58', '#4e7f7a', '#8e8a7c'] as const
const CABELOS = ['#3a2c22', '#5a4330', '#2a2624', '#7d6240', '#8f8578', '#4a3026'] as const
const PELES = ['#e6bf98', '#c99a6d', '#a8744d', '#7d5236', '#f1d2b3'] as const
/** Quantas aparências o atlas tem: o `APARENCIAS_DO_FIGURANTE` do fio (`lib/nevoa/genteParaJogador.ts`). */
export const APARENCIAS_DO_BONECO = ROUPAS.length * PELES.length

/** O boneco ocupa 0,9 casa; o ponto dos pés (0,45 ; 0,47) é o meio da casa, como no protótipo. */
export const LADO_DO_BONECO_CASAS = 0.9
export const ANCORA_X = 0.45 / LADO_DO_BONECO_CASAS
export const ANCORA_Y = 0.47 / LADO_DO_BONECO_CASAS
/** Pixels de cada célula do atlas: nítido até uns 70 px por casa na tela, e o atlas inteiro fica em 512 x 320. */
const PX_DO_CARIMBO = 64

/** A marca "?" e "!" sobre a cabeça: 1 casa de largo, de 1,4 a 0,4 casa acima do meio da ficha. */
export const LADO_DA_MARCA_CASAS = 1
const TOPO_DA_MARCA = -1.4
export const ANCORA_Y_DA_MARCA = -TOPO_DA_MARCA / LADO_DA_MARCA_CASAS
const LATAO = '#f3ba66'
const BRASA = '#e2645a'
const TINTA_ESCURA = '#15110c'

export type SinalDaMarca = '?' | '!'

/** Roupa, pele e cabelo de uma aparência (0 a 39); fora da faixa, dá a volta. */
export function coresDaAparencia(aparencia: number): { roupa: string; pele: string; cabelo: string } {
  const a = ((Math.trunc(aparencia) % APARENCIAS_DO_BONECO) + APARENCIAS_DO_BONECO) % APARENCIAS_DO_BONECO
  const roupa = ROUPAS[a % ROUPAS.length] ?? ROUPAS[0]
  const pele = PELES[Math.floor(a / ROUPAS.length) % PELES.length] ?? PELES[0]
  const cabelo = CABELOS[(a * 5 + Math.floor(a / ROUPAS.length)) % CABELOS.length] ?? CABELOS[0]
  return { roupa, pele, cabelo }
}

/** O carimbo de uma aparência, nas camadas do protótipo, com a origem no ponto dos pés e 1 unidade = 1 casa. */
function desenharBoneco(q: CanvasRenderingContext2D, aparencia: number): void {
  const { roupa, pele, cabelo } = coresDaAparencia(aparencia)
  const volta = Math.PI * 2
  // sombra no chão
  q.fillStyle = 'rgba(0,0,0,.38)'
  q.beginPath()
  q.ellipse(0, 0.31, 0.25, 0.07, 0, 0, volta)
  q.fill()
  // ombros e peito, com o brilho de cima e o contorno
  q.beginPath()
  q.moveTo(-0.26, 0.32)
  q.bezierCurveTo(-0.27, 0.06, -0.17, -0.03, 0, -0.03)
  q.bezierCurveTo(0.17, -0.03, 0.27, 0.06, 0.26, 0.32)
  q.closePath()
  q.fillStyle = roupa
  q.fill()
  const brilho = q.createLinearGradient(0, -0.03, 0, 0.32)
  brilho.addColorStop(0, 'rgba(255,255,255,.22)')
  brilho.addColorStop(1, 'rgba(0,0,0,.18)')
  q.fillStyle = brilho
  q.fill()
  q.strokeStyle = 'rgba(12,10,8,.85)'
  q.lineWidth = 0.045
  q.stroke()
  // cabeça, com o cabelo por cima e o contorno
  q.fillStyle = pele
  q.beginPath()
  q.arc(0, -0.18, 0.13, 0, volta)
  q.fill()
  q.fillStyle = cabelo
  q.beginPath()
  q.arc(0, -0.18, 0.135, Math.PI * 0.92, Math.PI * 2.08)
  q.quadraticCurveTo(0, -0.22, -0.125, -0.15)
  q.closePath()
  q.fill()
  q.strokeStyle = 'rgba(12,10,8,.85)'
  q.lineWidth = 0.04
  q.beginPath()
  q.arc(0, -0.18, 0.135, 0, volta)
  q.stroke()
}

/** A marca do protótipo (`arte.js`, `marca`): o bico, a bola de latão (ou brasa) e o sinal, com a origem no meio da ficha. */
function desenharMarca(q: CanvasRenderingContext2D, sinal: SinalDaMarca): void {
  q.fillStyle = sinal === '!' ? BRASA : LATAO
  q.strokeStyle = TINTA_ESCURA
  q.lineWidth = 0.07
  q.beginPath()
  q.moveTo(-0.13, -0.72)
  q.lineTo(0, -0.5)
  q.lineTo(0.13, -0.72)
  q.closePath()
  q.fill()
  q.beginPath()
  q.arc(0, -0.98, 0.36, 0, Math.PI * 2)
  q.fill()
  q.stroke()
  q.fillStyle = TINTA_ESCURA
  q.font = "800 0.6px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"
  q.textAlign = 'center'
  q.textBaseline = 'middle'
  q.fillText(sinal, 0, -0.97)
}

interface TexturasDaGente {
  bonecos: readonly Texture[]
  marcas: Readonly<Record<SinalDaMarca, Texture>>
}

let prontas: TexturasDaGente | null = null

/** Um canvas 2D; sem documento (teste em node) ou sem contexto (jsdom), `null`. */
function novaTela(largura: number, altura: number): { tela: HTMLCanvasElement; q: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  const q = tela.getContext('2d')
  return q === null ? null : { tela, q }
}

/**
 * As texturas da gente, feitas na primeira vez que alguém aparece. Sem canvas (teste), todas são `Texture.WHITE`:
 * a camada monta e anda do mesmo jeito.
 */
export function texturasDaGente(): TexturasDaGente {
  if (prontas !== null) return prontas
  const colunas = ROUPAS.length
  const linhas = PELES.length
  const atlas = novaTela(colunas * PX_DO_CARIMBO, linhas * PX_DO_CARIMBO)
  const marcasTela = novaTela(PX_DO_CARIMBO * 2, PX_DO_CARIMBO)
  if (atlas === null || marcasTela === null) {
    prontas = { bonecos: Array.from({ length: APARENCIAS_DO_BONECO }, () => Texture.WHITE), marcas: { '?': Texture.WHITE, '!': Texture.WHITE } }
    return prontas
  }
  const escala = PX_DO_CARIMBO / LADO_DO_BONECO_CASAS
  for (let a = 0; a < APARENCIAS_DO_BONECO; a += 1) {
    const { q } = atlas
    q.save()
    q.translate((a % colunas) * PX_DO_CARIMBO, Math.floor(a / colunas) * PX_DO_CARIMBO)
    q.scale(escala, escala)
    q.translate(0.45, 0.47)
    desenharBoneco(q, a)
    q.restore()
  }
  const sinais: readonly SinalDaMarca[] = ['?', '!']
  sinais.forEach((sinal, i) => {
    const { q } = marcasTela
    q.save()
    q.translate(i * PX_DO_CARIMBO, 0)
    q.scale(PX_DO_CARIMBO / LADO_DA_MARCA_CASAS, PX_DO_CARIMBO / LADO_DA_MARCA_CASAS)
    q.translate(0.5, -TOPO_DA_MARCA)
    desenharMarca(q, sinal)
    q.restore()
  })
  const fonteDoAtlas = new CanvasSource({ resource: atlas.tela, scaleMode: 'linear', autoGenerateMipmaps: true })
  const fonteDasMarcas = new CanvasSource({ resource: marcasTela.tela, scaleMode: 'linear', autoGenerateMipmaps: true })
  const bonecos = Array.from(
    { length: APARENCIAS_DO_BONECO },
    (_, a) => new Texture({ source: fonteDoAtlas, frame: new Rectangle((a % colunas) * PX_DO_CARIMBO, Math.floor(a / colunas) * PX_DO_CARIMBO, PX_DO_CARIMBO, PX_DO_CARIMBO) }),
  )
  const marcas = {
    '?': new Texture({ source: fonteDasMarcas, frame: new Rectangle(0, 0, PX_DO_CARIMBO, PX_DO_CARIMBO) }),
    '!': new Texture({ source: fonteDasMarcas, frame: new Rectangle(PX_DO_CARIMBO, 0, PX_DO_CARIMBO, PX_DO_CARIMBO) }),
  }
  prontas = { bonecos, marcas }
  return prontas
}

/** O lado do carimbo em pixels de textura (para a escala do sprite). */
export const PX_DA_TEXTURA = PX_DO_CARIMBO

/**
 * O balanço do andar no instante `t` (s), o do protótipo: o corpo gira até 0,07 rad e sobe até 0,03 casa, num ritmo
 * de 9 rad/s com a fase do número de cada um. Parado (ou com "Menos movimento"), 0.
 */
export function balancoDoAndar(t: number, fase: number, andando: boolean): number {
  return andando ? Math.sin(t * 9 + fase) : 0
}
