/**
 * O ATLAS DAS BORDAS VIVAS (22/12/2026, itens 6 e 7): os desenhos das peças miúdas (capim, seixo, folha) juntos em folhas,
 * para um bloco inteiro sair num desenho da placa. São as mesmas peças vistas de cima do painel (`carimbos/pintados/`).
 *
 * Cada desenho entra quando alguém o pede: a célula nasce transparente, os trabalhadores pintam, e a folha vai para a placa
 * de uma vez por leva. Um mapa comum cabe numa folha; o que junta mata, neve e cripta abre outra. Todos os desenhos da
 * página dividem o mesmo atlas; sem ninguém usando, ele sai da memória.
 */
import { CanvasSource, Rectangle, Texture } from 'pixi.js'
import { ALFA_DA_SOMBRA, QUADRO_DA_SOMBRA, type ArteEmTela } from '../../carimbos/arte'
import { carimboDoCatalogo } from '../../carimbos/catalogo'

const LADO_DA_FOLHA = 2048
/** Cada folha são uns 16 MB na placa. Cheias as três, a peça que faltar não é desenhada. */
const FOLHAS = 3
/** Nítida até uns 200% de zoom numa casa de 64 px. */
const TEXELS_POR_CASA = 128
const CELULA = { minima: 96, maxima: 256, passo: 32 } as const
/** Os desenhos que chegam a menos disto entram juntos: cada ida à placa leva a tela inteira. */
const ESPERA_DA_LEVA_MS = 120

export interface DesenhoNoAtlas {
  readonly textura: Texture
  /** O lado do quadro do desenho, em casas, na escala 1 (com a folga em volta da peça). */
  readonly casas: number
}

export interface AtlasDasBordas {
  /** O desenho `variante` (0 a 7, um a cada 45 graus) do carimbo; `null` = não existe, ou o atlas encheu. */
  desenho: (carimbo: string, variante: number) => DesenhoNoAtlas | null
  /** Quando tudo o que foi pedido até aqui já está pintado. A tela não espera; a imagem exportada, sim. */
  pronto: () => Promise<void>
}

interface AtlasAberto extends AtlasDasBordas {
  destruir: () => void
}

function pintarNaCelula(g: CanvasRenderingContext2D, arte: ArteEmTela, celula: Rectangle): void {
  g.clearRect(celula.x, celula.y, celula.width, celula.height)
  g.save()
  g.beginPath()
  g.rect(celula.x, celula.y, celula.width, celula.height)
  g.clip()
  g.imageSmoothingQuality = 'high'
  const k = celula.width / arte.quadro.lado
  // A pedra e a touceira têm altura: a sombra delas cai no chão da própria célula.
  if (arte.sombra !== null) {
    const s = QUADRO_DA_SOMBRA
    g.globalAlpha = ALFA_DA_SOMBRA
    g.drawImage(arte.sombra, celula.x + (s.esquerda - arte.quadro.esquerda) * k, celula.y + (s.topo - arte.quadro.topo) * k, s.largura * k, s.altura * k)
    g.globalAlpha = 1
  }
  g.drawImage(arte.corpo, celula.x, celula.y, celula.width, celula.height)
  g.restore()
}

/** Uma tela com as células arrumadas em prateleiras, uma altura de célula por prateleira. */
interface Folha {
  readonly fonte: CanvasSource
  readonly g: CanvasRenderingContext2D
  lugar: (lado: number) => Rectangle | null
}

function abrirFolha(): Folha | null {
  const tela = document.createElement('canvas')
  tela.width = LADO_DA_FOLHA
  tela.height = LADO_DA_FOLHA
  const g = tela.getContext('2d')
  if (g === null) return null
  const prateleiras = new Map<number, { x: number; y: number }>()
  let livre = 0
  return {
    fonte: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear', addressMode: 'clamp-to-edge' }),
    g,
    lugar(lado) {
      let p = prateleiras.get(lado)
      if (p === undefined || p.x + lado > LADO_DA_FOLHA) {
        if (livre + lado > LADO_DA_FOLHA) return null
        p = { x: 0, y: livre }
        livre += lado
        prateleiras.set(lado, p)
      }
      const celula = new Rectangle(p.x, p.y, lado, lado)
      p.x += lado
      return celula
    },
  }
}

function abrirAtlas(): AtlasAberto {
  const folhas: Folha[] = []
  const mudadas = new Set<Folha>()
  const desenhos = new Map<string, DesenhoNoAtlas | null>()
  const pintando = new Set<Promise<void>>()
  let relogio: ReturnType<typeof setTimeout> | null = null
  let fechado = false

  function lugar(lado: number): { folha: Folha; celula: Rectangle } | null {
    for (const folha of folhas) {
      const celula = folha.lugar(lado)
      if (celula !== null) return { folha, celula }
    }
    const nova = folhas.length < FOLHAS ? abrirFolha() : null
    const celula = nova?.lugar(lado) ?? null
    if (nova === null || celula === null) return null
    folhas.push(nova)
    return { folha: nova, celula }
  }

  function mandarParaAPlaca(): void {
    if (relogio !== null) clearTimeout(relogio)
    relogio = null
    for (const mudada of mudadas) mudada.fonte.update()
    mudadas.clear()
  }

  function chegou(arte: ArteEmTela | null, folha: Folha, celula: Rectangle): void {
    if (arte === null || fechado) return
    pintarNaCelula(folha.g, arte, celula)
    mudadas.add(folha)
    relogio ??= setTimeout(mandarParaAPlaca, ESPERA_DA_LEVA_MS)
  }

  return {
    desenho(carimbo, variante) {
      const chave = `${carimbo}|${variante}`
      const guardado = desenhos.get(chave)
      if (guardado !== undefined) return guardado
      const definicao = carimboDoCatalogo(carimbo)
      let novo: DesenhoNoAtlas | null = null
      if (definicao !== null && 'pintar' in definicao) {
        const casas = definicao.casas * definicao.quadro.lado
        const lado = Math.min(CELULA.maxima, Math.max(CELULA.minima, CELULA.passo * Math.ceil((casas * TEXELS_POR_CASA) / CELULA.passo)))
        const onde = lugar(lado)
        if (onde !== null) {
          const { folha, celula } = onde
          novo = { textura: new Texture({ source: folha.fonte, frame: celula }), casas }
          const pintura = definicao
            .pintar(variante, lado, (esboco) => chegou(esboco, folha, celula))
            .then(
              (arte) => chegou(arte, folha, celula),
              (erro: unknown) => console.warn('[bordas] o desenho falhou', chave, erro),
            )
            .finally(() => pintando.delete(pintura))
          pintando.add(pintura)
        }
      }
      desenhos.set(chave, novo)
      return novo
    },
    async pronto() {
      await Promise.all(pintando)
      if (!fechado) mandarParaAPlaca()
    },
    destruir() {
      fechado = true
      if (relogio !== null) clearTimeout(relogio)
      for (const d of desenhos.values()) d?.textura.destroy(false)
      for (const folha of folhas) folha.fonte.destroy()
    },
  }
}

let aberto: AtlasAberto | null = null
let usos = 0

/** Pega o atlas da página. Quem pega larga (`largar`) quando sai: o último a sair apaga a luz. */
export function pegarAtlas(): { readonly atlas: AtlasDasBordas; readonly largar: () => void } {
  aberto ??= abrirAtlas()
  usos += 1
  let meu = true
  return {
    atlas: aberto,
    largar: () => {
      if (!meu) return
      meu = false
      usos -= 1
      if (usos > 0) return
      aberto?.destruir()
      aberto = null
    },
  }
}
