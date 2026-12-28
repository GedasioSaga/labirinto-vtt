/**
 * AS MINIATURAS DO FUNDO DA CENA (26/12/2026), para a escolha do painel (`components/fundo/FundoDaCena.tsx`): o próprio
 * desenho em pequeno, na cor de fábrica e de dia. Só o painel do mestre importa este arquivo: a página da jogadora não
 * carrega os 15 desenhos por causa dele.
 *
 * Os fundos macios (`pixi/fundo/fundoMacio.ts`) quem calcula é a placa: desenhá-los aqui pediria outro contexto de vídeo e
 * várias texturas de 2048 para uma figura de 180 x 135. Então a deles é uma foto pequena, tirada do próprio programa. A dos
 * fundos pintados também: montar sete planos na abertura do painel custaria segundos.
 */
import type { IdDaPaisagem } from '../../types/map'
import { FICHA_DO_FUNDO } from '../../regras/fundoDaCena'
import { fundoGrande } from '../../regras/fundosGrandes'
import type { IdDoFundo } from '../../types/mapa/vista'
import { paisagemPronta } from './arteDaVista'
import type { CriarPlano } from './fundos/grandes/plano'
import { PLANOS } from './fundos/grandes/planos'
import { pintarLadrilho } from './fundos/ladrilho'
import urlCampo from './fundos/miniaturas/campo.webp'
import urlCidade from './fundos/miniaturas/cidade.webp'
import urlDeserto from './fundos/miniaturas/deserto.webp'
import urlEstrelas from './fundos/miniaturas/estrelas.webp'
import urlFundoDoMar from './fundos/miniaturas/fundoDoMar.webp'
import urlMarAberto from './fundos/miniaturas/marAberto.webp'
import urlMarDeTempestade from './fundos/miniaturas/marDeTempestade.webp'
import urlMata from './fundos/miniaturas/mata.webp'
import urlNeve from './fundos/miniaturas/neve.webp'
import urlNuvens from './fundos/miniaturas/nuvens.webp'
import urlPonte from './fundos/miniaturas/ponteSobreOAbismo.webp'
import urlTrilhos from './fundos/miniaturas/trilhos.webp'
import urlTunel from './fundos/miniaturas/tunel.webp'
import urlTunelCongelado from './fundos/miniaturas/tunelCongelado.webp'
import { respiro, tela } from './fundos/pincel'

const LARGURA_DA_MINIATURA = 180
const ALTURA_DA_MINIATURA = 135
/** O desenho sai com menos pontos por casa: a miniatura mostra só um pedaço dele. */
const PONTOS_POR_CASA = 20
/** O pedaço do ladrilho à vista, em casas: o meio, onde passa a rua, o rio, o trilho. */
const CORTE = { x: 12, y: 9, w: 16, h: 12 } as const
/** Quanto da vista do alto a miniatura mostra. */
const CORTE_DA_VISTA = 0.7

type Miniatura = Promise<HTMLCanvasElement | null>
const prontas = new Map<string, Miniatura>()
/** Uma de cada vez: dezoito desenhos juntos disputariam a mão do mestre. */
let fila: Promise<unknown> = Promise.resolve()

function naFila(id: string, desenhar: () => Miniatura): Miniatura {
  const guardada = prontas.get(id)
  if (guardada !== undefined) return guardada
  const nova = fila.then(respiro).then(desenhar)
  prontas.set(id, nova)
  nova.catch(() => prontas.delete(id))
  fila = nova.catch(() => null)
  return nova
}

function reduzir(imagem: CanvasImageSource, x: number, y: number, w: number, h: number): HTMLCanvasElement | null {
  const t = tela(LARGURA_DA_MINIATURA, ALTURA_DA_MINIATURA)
  if (t === null) return null
  t.x.imageSmoothingQuality = 'high'
  t.x.drawImage(imagem, x, y, w, h, 0, 0, LARGURA_DA_MINIATURA, ALTURA_DA_MINIATURA)
  return t.c
}

/** O fundo pintado sem foto mostra um pedaço do próprio plano, de um mapa pequeno. */
const LADO_DO_PLANO = 48
/** O pedaço à vista, em casas, e os pontos por casa (o dobro do que aparece, para reduzir macio). */
const CORTE_DO_PLANO = { x: 6, y: 9, w: 36, h: 27 } as const
const PONTOS_DO_PLANO = 10

async function miniaturaDoPlano(fundo: IdDoFundo, criar: CriarPlano): Miniatura {
  const plano = await criar(LADO_DO_PLANO, FICHA_DO_FUNDO[fundo].cor, 100)
  const { x, y, w, h } = CORTE_DO_PLANO
  const t = tela(w * PONTOS_DO_PLANO, h * PONTOS_DO_PLANO)
  if (t === null) return null
  t.x.scale(PONTOS_DO_PLANO, PONTOS_DO_PLANO)
  t.x.translate(-x, -y)
  await plano.pintarRegiao(t.x, PONTOS_DO_PLANO, CORTE_DO_PLANO)
  return reduzir(t.c, 0, 0, t.c.width, t.c.height)
}

const FOTOS: Partial<Readonly<Record<IdDoFundo, string>>> = {
  nuvens: urlNuvens, estrelas: urlEstrelas, marAberto: urlMarAberto, marDeTempestade: urlMarDeTempestade, fundoDoMar: urlFundoDoMar, deserto: urlDeserto, neve: urlNeve,
  campo: urlCampo, mata: urlMata, cidade: urlCidade, trilhos: urlTrilhos, tunel: urlTunel, tunelCongelado: urlTunelCongelado, ponteSobreOAbismo: urlPonte,
}

async function miniaturaDaFoto(url: string): Miniatura {
  const foto = new Image()
  foto.src = url
  await foto.decode()
  return reduzir(foto, 0, 0, foto.naturalWidth, foto.naturalHeight)
}

export const miniaturaDoFundo = (fundo: IdDoFundo): Miniatura =>
  naFila(fundo, async () => {
    const grande = fundoGrande(fundo)
    const foto = grande ? FOTOS[fundo] : undefined
    if (foto !== undefined) {
      try {
        return await miniaturaDaFoto(foto)
      } catch (erro: unknown) {
        // A figura não pode faltar no painel: o desenho em pequeno, ou o ladrilho de antes, ainda diz qual fundo é.
        console.warn('[fundo] a foto da miniatura não abriu; fica o desenho', erro)
      }
    }
    const plano = grande ? PLANOS[fundo] : undefined
    if (plano !== undefined) return miniaturaDoPlano(fundo, plano)
    const c = await pintarLadrilho({ fundo, hora: 'dia' }, PONTOS_POR_CASA)
    const { x, y, w, h } = CORTE
    return c === null ? null : reduzir(c, x * PONTOS_POR_CASA, y * PONTOS_POR_CASA, w * PONTOS_POR_CASA, h * PONTOS_POR_CASA)
  })

export const miniaturaDaVistaDoAlto = (id: IdDaPaisagem): Miniatura =>
  naFila(id, async () => {
    const pintura = paisagemPronta(id)
    if (pintura === null) return null
    const { width: w, height: h } = pintura
    const lado = Math.min(w, (h * 4) / 3) * CORTE_DA_VISTA
    return reduzir(pintura, (w - lado) / 2, (h - lado * 0.75) / 2, lado, lado * 0.75)
  })
