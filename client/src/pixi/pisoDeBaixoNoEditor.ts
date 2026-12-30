import { Color, Container, Graphics } from 'pixi.js'
import type { AlturaDoPiso, FloorPiece, MapData } from '../types/map'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { desenhadoLigado } from '../lib/estiloDoMapa'
import type { Caixa } from '../lib/texturas'
import type { ModoDoAndarDeBaixo } from '../stores/andarDeBaixoNoEditorStore'
import { assinarTexturas } from '../texturas/catalogo'
import { assinarDesenhado } from '../texturas/desenhado/carregador'
import type { PintarAndar, PinturaDoAndar } from './andarDeBaixo/pinturaDoAndar'
import type { TrensNoMapa } from './ferrovia/trensNoMapa'
import { relevoDoMapa } from './relevo/relevoDoMapa'
import { relevoSoCores, type RelevoPintado } from './relevo/relevoNoPalco'
import { BORRAO_EM_CASAS, chaveDaPintura, type ChaveDaPintura, detalheServe, mesmaChave, planoDaPintura, type PlanoDaPintura, planoDoDetalhe } from './andarDeBaixo/plano'

/**
 * TERRENO ALTO NO EDITOR (pedido de 14/11/2026): ao desenhar o 1º piso (a
 * muralha), o mestre vê o andar de baixo por baixo, para acertar um em cima do
 * outro. Desde 23/12/2026 ("mesmo tendo textura o andar de cima fica sem nada")
 * ele aparece como é: texturas pintadas, terreno, água, paredes e móveis
 * (`andarDeBaixo/pinturaDoAndar.ts`), Nítido ou Borrado como o mestre escolheu
 * neste computador (`stores/andarDeBaixoNoEditorStore.ts`), ou escondido.
 *
 * O que o separa do andar em edição é ficar mais escuro (`BRILHO_NO_EDITOR`) e
 * sem cor viva (já na pintura), e não virar uma mancha.
 *
 * Desempenho: nada disto é redesenhado a cada quadro. A pintura sai em fatias,
 * fora do palco, e só é refeita quando o andar de baixo muda. Enquanto ela não
 * chega, aparece uma PLANTA simples (o relevo em cores lisas, chão, salas e paredes). As fichas ficam à
 * parte: a do térreo que anda refaz só o desenho delas. Os trens de lá passam entre o chão e elas (`ferrovia/trensNoMapa.ts`). No Nítido de um mapa
 * grande a pintura inteira tem poucos px por casa: com a mão parada, a parte à
 * vista é pintada por cima na definição da tela (o DETALHE).
 *
 * Memória: aqui não entra filtro nem `cacheAsTexture`. Do tamanho do mapa, cada
 * um pede ao Pixi texturas de até 4096 px que ele nunca devolve. Em "Não ver" e
 * de volta ao térreo, a pintura e o detalhe são soltos.
 */

/**
 * O brilho do andar de baixo NO EDITOR, pela altura do que está em edição. A jogadora vê mais escuro
 * (`EFEITO_DA_ALTURA`, `lib/terrenoAlto.ts`); aqui o piso é outro: mesmo em Alta, o mestre tem de ler o que há embaixo.
 */
const BRILHO_NO_EDITOR: Readonly<Record<AlturaDoPiso, number>> = { baixa: 0.8, media: 0.72, alta: 0.64 }
const COR_DA_PAREDE = 0xd9d2c3
const COR_DA_FICHA = 0xe0a44a
const COR_DO_BURACO = 0x1d1d1d
const PASSOS_DA_ELIPSE = 24
/** A ficha do Borrado: anéis transparentes, do maior ao menor, no lugar do borrão. */
const ANEIS_DA_FICHA_BORRADA = [1.2, 1.05, 0.9, 0.75] as const
const ALFA_DO_ANEL = 0.4
/** A folga antes de pintar: a troca de andar já é um quadro pesado, e uma rajada de mudanças vira uma pintura só. */
export const FOLGA_DA_PINTURA_MS = 200
/** Quanto a câmera fica parada antes de o detalhe ser pintado. */
export const FOLGA_DO_DETALHE_MS = 250
/** Arte que não chegou a tempo: pinta de novo daqui a pouco, no máximo estas vezes. */
const FOLGA_DA_PINTURA_INCOMPLETA_MS = 5000
const TENTATIVAS_DA_PINTURA = 3

export interface EntradaDoPisoDeBaixo {
  /** O mapa recortado no andar de baixo (`mapaDoPiso`). */
  readonly mapa: MapData
  /** O número desse andar. */
  readonly piso: number
  /** A altura do andar em edição, que está acima dele. */
  readonly altura: AlturaDoPiso
  readonly modo: ModoDoAndarDeBaixo
}

/** O que acabou de ser pintado: o andar inteiro, ou só a parte à vista. */
export type PinturaPronta = 'andar' | 'detalhe'

export interface PisoDeBaixoNoEditor {
  /** Vai no mundo do editor, logo acima do fundo e abaixo do chão do piso em edição. */
  readonly camada: Container
  /** `null` = não há andar por baixo (o térreo): a memória dele é devolvida. */
  atualizar(entrada: EntradaDoPisoDeBaixo | null): void
  /** Some até o próximo `atualizar`, com a pintura guardada ("Exportar imagem"). */
  esconder(): void
  /** A câmera andou: `vista` em px do mundo, e `pxNaTela` = px físicos da tela por px do mundo. */
  ajustarAVista(vista: Caixa, pxNaTela: number): void
  /** Quem pinta o andar com tudo o que ele tem. Sem ninguém, fica a planta simples. `aoPintar` recebe quanto demorou. */
  ligarPintor(pintar: PintarAndar, aoPintar?: (ms: number, oQue: PinturaPronta) => void): void
}

/** Lugar e tamanho de cada ficha, achatados: duas listas iguais aqui dão a mesma camada de fichas. */
function assinaturaDasFichas(tokens: MapData['tokens']): number[] {
  return tokens.flatMap((t) => [t.x, t.y, t.size])
}

function mesmaLista(a: readonly unknown[] | null, b: readonly unknown[]): boolean {
  return a !== null && a.length === b.length && a.every((v, i) => v === b[i])
}

function raioDaFicha(tamanho: number, grade: number): number {
  return (Math.max(0.25, tamanho) * grade * 0.8) / 2
}

const borraoDe = ({ modo, altura }: EntradaDoPisoDeBaixo): number => (modo === 'nitido' ? 0 : BORRAO_EM_CASAS[altura])

/** `trens`: os do andar de baixo, que se movem sozinhos; saem junto com a camada. */
export function criarPisoDeBaixoNoEditor(trens?: Pick<TrensNoMapa, 'camada' | 'destruir'>): PisoDeBaixoNoEditor {
  const camada = new Container()
  camada.label = 'piso-de-baixo'
  camada.eventMode = 'none'
  camada.visible = false
  const planta = new Graphics()
  /** O relevo da planta: sem ele, num andar só de montanhas o mestre veria o vazio até a pintura chegar. */
  const relevoDaPlanta = new Container({ label: 'relevo-da-planta' })
  let coresDoRelevo: RelevoPintado | null = null
  const pintada = new Container()
  /** O buraco da pintura inteira debaixo do detalhe: os fios dela são mais grossos, e apareceriam em volta dos dele. */
  const furo = new Graphics()
  const fichas = new Graphics()
  camada.addChild(relevoDaPlanta, planta, pintada, ...(trens === undefined ? [] : [trens.camada]), fichas)
  let ultimaChaveDaPlanta: readonly unknown[] | null = null
  let ultimaChaveDasFichas: readonly unknown[] | null = null

  let pintar: PintarAndar | null = null
  let avisarPintura: ((ms: number, oQue: PinturaPronta) => void) | undefined
  let atual: EntradaDoPisoDeBaixo | null = null
  let vista: { readonly caixa: Caixa; readonly pxNaTela: number } | null = null
  let pintura: { feita: PinturaDoAndar; chave: ChaveDaPintura; mapa: string; piso: number; nitida: boolean } | null = null
  let detalhe: { feita: PinturaDoAndar; plano: PlanoDaPintura } | null = null
  /** O que está sendo pintado, ou esperando a folga. Trocar o objeto cancela o anterior (`vale`). */
  let pedido: { chave: ChaveDaPintura; timer: ReturnType<typeof setTimeout> | null; tentativa: number } | null = null
  let pedidoDoDetalhe: { timer: ReturnType<typeof setTimeout> | null } | null = null

  const cancelarDetalhe = (): void => {
    const timer = pedidoDoDetalhe?.timer ?? null
    if (timer !== null) clearTimeout(timer)
    pedidoDoDetalhe = null
  }
  const cancelarPedido = (): void => {
    const timer = pedido?.timer ?? null
    if (timer !== null) clearTimeout(timer)
    pedido = null
  }
  const soltarDetalhe = (): void => {
    if (detalhe === null) return
    if (pintura !== null) pintura.feita.no.mask = null
    pintada.removeChild(furo)
    detalhe.feita.soltar()
    detalhe = null
  }
  const soltarPintura = (): void => {
    cancelarDetalhe()
    soltarDetalhe()
    pintura?.feita.soltar()
    pintura = null
  }
  /** Roda `tarefa` depois da `folga`; o erro de pintura não derruba o editor. */
  const depois = (folga: number, tarefa: () => Promise<void>, aoFalhar: () => void): ReturnType<typeof setTimeout> =>
    setTimeout(() => {
      tarefa().catch((erro: unknown) => {
        // A planta simples (ou a pintura anterior) fica na tela; a próxima mudança tenta de novo.
        aoFalhar()
        console.warn('[andar-de-baixo] a pintura do andar de baixo falhou; fica o que já estava na tela', erro)
      })
    }, folga)

  const agendar = (chave: ChaveDaPintura, tentativa: number, folga: number): void => {
    cancelarPedido()
    cancelarDetalhe()
    const este: NonNullable<typeof pedido> = { chave, tentativa, timer: null }
    este.timer = depois(folga, () => pintarAgora(este), () => {
      if (pedido === este) pedido = null
    })
    pedido = este
  }
  const pintarAgora = async (este: NonNullable<typeof pedido>): Promise<void> => {
    este.timer = null
    if (pintar === null || atual === null) return
    const { mapa, piso, modo } = atual
    const inicio = performance.now()
    const feita = await pintar({ mapa, piso, plano: planoDaPintura(mapa, modo === 'nitido'), borrao: borraoDe(atual), vale: () => pedido === este })
    if (pedido !== este) {
      feita?.soltar()
      return
    }
    pedido = null
    if (feita === null) return
    soltarPintura()
    pintura = { feita, chave: este.chave, mapa: mapa.id, piso, nitida: modo === 'nitido' }
    pintada.addChild(feita.no)
    mostrarChao(atual)
    avisarPintura?.(performance.now() - inicio, 'andar')
    if (feita.incompleta && este.tentativa < TENTATIVAS_DA_PINTURA) agendar(este.chave, este.tentativa + 1, FOLGA_DA_PINTURA_INCOMPLETA_MS)
    else pedirDetalhe(0)
  }
  /** Pinta de novo se o que está na tela (ou a caminho) não é mais este andar. */
  const pedirPintura = (entrada: EntradaDoPisoDeBaixo): void => {
    if (pintar === null) return
    const chave = chaveDaPintura(entrada.mapa, entrada.piso, borraoDe(entrada))
    if (pedido !== null && mesmaChave(pedido.chave, chave)) return
    if (pintura !== null && mesmaChave(pintura.chave, chave)) {
      cancelarPedido()
      return
    }
    agendar(chave, 1, FOLGA_DA_PINTURA_MS)
  }

  /** Marca a pintura da parte à vista; andar de novo a cancela. Uma cena por vez: enquanto o andar inteiro é pintado, ela espera. */
  const pedirDetalhe = (folga: number): void => {
    cancelarDetalhe()
    if (pintura?.nitida !== true || pedido !== null) return
    const este: NonNullable<typeof pedidoDoDetalhe> = { timer: null }
    este.timer = depois(folga, () => pintarDetalhe(este), () => {
      if (pedidoDoDetalhe === este) pedidoDoDetalhe = null
    })
    pedidoDoDetalhe = este
  }
  const pintarDetalhe = async (este: NonNullable<typeof pedidoDoDetalhe>): Promise<void> => {
    este.timer = null
    if (pintar === null || atual === null || vista === null) return
    const { mapa, piso } = atual
    const plano = planoDoDetalhe(mapa, vista.caixa, vista.pxNaTela)
    if (plano === null) {
      soltarDetalhe()
      return
    }
    if (detalhe !== null && detalheServe(detalhe.plano, plano, mapa, vista.caixa)) return
    const inicio = performance.now()
    const feita = await pintar({ mapa, piso, plano, borrao: 0, vale: () => pedidoDoDetalhe === este })
    // Com arte faltando, a pintura inteira (que já a esperou) mostra mais: fica ela, e a próxima parada tenta de novo.
    if (pedidoDoDetalhe !== este || pintura === null || feita?.incompleta === true) {
      feita?.soltar()
      return
    }
    if (feita === null) return
    soltarDetalhe()
    detalhe = { feita, plano }
    furo.clear().rect(plano.origem.x, plano.origem.y, plano.largura / plano.escala, plano.altura / plano.escala).fill({ color: 0xffffff })
    pintada.addChild(furo, feita.no)
    pintura.feita.no.setMask({ mask: furo, inverse: true })
    avisarPintura?.(performance.now() - inicio, 'detalhe')
  }

  /** O chão do andar: a pintura dele, ou a planta simples enquanto ela não chega. */
  const mostrarChao = ({ mapa, piso, modo }: EntradaDoPisoDeBaixo): void => {
    // A pintura de um instante atrás serve até a nova ficar pronta; a de outro andar, de outra cena ou de outro modo, não.
    if (pintura !== null && (pintura.mapa !== mapa.id || pintura.piso !== piso || pintura.nitida !== (modo === 'nitido'))) soltarPintura()
    planta.visible = pintura === null
    const comRelevo = mapa.alturas !== undefined && contextoDeCamadas(mapa).mestreVe('terreno')
    const chave = pintura === null ? [mapa.floor, mapa.regions, mapa.walls, mapa.grid, mapa.floorStyle.fillColor, piso, comRelevo, ...(comRelevo ? mapa.alturas ?? [] : [])] : null
    if (chave !== null && mesmaLista(ultimaChaveDaPlanta, chave)) return
    ultimaChaveDaPlanta = chave
    coresDoRelevo?.destruir()
    coresDoRelevo = null
    if (chave === null) {
      planta.clear()
      return
    }
    desenharPlanta(planta, mapa)
    const relevo = comRelevo ? relevoDoMapa(mapa, piso) : null
    if (relevo === null) return
    coresDoRelevo = relevoSoCores(relevo)
    relevoDaPlanta.addChild(coresDoRelevo.base, coresDoRelevo.chao, coresDoRelevo.pedra)
  }

  const mostrarFichas = ({ mapa, modo }: EntradaDoPisoDeBaixo): void => {
    // Pelo lugar das fichas, não pela referência da lista: a ficha do PISO DE CIMA que o mestre arrasta
    // troca a lista inteira do mapa, mas não mexe na planta de baixo.
    const chave = [mapa.grid, modo, ...assinaturaDasFichas(mapa.tokens)]
    if (mesmaLista(ultimaChaveDasFichas, chave)) return
    ultimaChaveDasFichas = chave
    desenharFichas(fichas, mapa, modo === 'borrado')
  }

  const esconder = (): void => {
    atual = null
    camada.visible = false
    cancelarPedido()
    cancelarDetalhe()
  }

  const atualizar: PisoDeBaixoNoEditor['atualizar'] = (entrada) => {
    if (entrada === null || entrada.modo === 'oculto') {
      esconder()
      soltarPintura()
      return
    }
    const voltou = atual === null
    atual = entrada
    camada.visible = true
    camada.tint = Math.round(BRILHO_NO_EDITOR[entrada.altura] * 255) * 0x010101
    mostrarChao(entrada)
    mostrarFichas(entrada)
    pedirPintura(entrada)
    if (voltou) pedirDetalhe(FOLGA_DO_DETALHE_MS)
  }

  /** Arte nova no catálogo (o pacote chegou, a imagem do Desenhado abriu): o mapa é o mesmo, a pintura não. */
  const refazerPelaArte = (): void => {
    if (pintura !== null) pintura.chave = []
    if (atual === null) return
    cancelarPedido()
    pedirPintura(atual)
  }
  const pararDeOuvir = [assinarTexturas(refazerPelaArte), assinarDesenhado(() => { if (desenhadoLigado()) refazerPelaArte() })]
  // A camada mora no palco do editor, e o `app.destroy` dele a solta com os filhos: aqui só para o que está fora dele.
  camada.once('destroyed', () => {
    atual = null
    cancelarPedido()
    cancelarDetalhe()
    coresDoRelevo?.destruir()
    trens?.destruir()
    for (const parar of pararDeOuvir) parar()
  })

  return {
    camada,
    atualizar,
    esconder,
    ajustarAVista: (caixa, pxNaTela) => {
      vista = { caixa, pxNaTela }
      if (atual !== null) pedirDetalhe(FOLGA_DO_DETALHE_MS)
    },
    ligarPintor: (novo, aoPintar) => {
      pintar = novo
      avisarPintura = aoPintar
      if (atual !== null) pedirPintura(atual)
    },
  }
}

/** Os pontos de `pontos` girados `graus` em volta de (`cx`, `cy`), achatados para o `poly` do Pixi. */
function girados(pontos: readonly { x: number; y: number }[], cx: number, cy: number, graus: number): number[] {
  const rad = (graus * Math.PI) / 180
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  return pontos.flatMap((p) => {
    const dx = p.x - cx
    const dy = p.y - cy
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos]
  })
}

/** Uma peça do chão, aproximada pela forma (sem borda irregular nem arredondamento: dura até a pintura chegar). */
function desenharPeca(g: Graphics, peca: FloorPiece, cor: number): void {
  const s = peca.shape
  const giro = peca.rotation ?? 0
  switch (s.kind) {
    case 'rect': {
      const cantos = [
        { x: s.cx - s.w / 2, y: s.cy - s.h / 2 },
        { x: s.cx + s.w / 2, y: s.cy - s.h / 2 },
        { x: s.cx + s.w / 2, y: s.cy + s.h / 2 },
        { x: s.cx - s.w / 2, y: s.cy + s.h / 2 },
      ]
      g.poly(girados(cantos, s.cx, s.cy, giro), true).fill({ color: cor })
      return
    }
    case 'ellipse': {
      const pontos = Array.from({ length: PASSOS_DA_ELIPSE }, (_, i) => {
        const a = (i / PASSOS_DA_ELIPSE) * Math.PI * 2
        return { x: s.cx + Math.cos(a) * s.rx, y: s.cy + Math.sin(a) * s.ry }
      })
      g.poly(girados(pontos, s.cx, s.cy, giro), true).fill({ color: cor })
      return
    }
    case 'polygon': {
      const lados = Math.max(3, Math.round(s.sides))
      const pontos = Array.from({ length: lados }, (_, i) => {
        const a = (i / lados) * Math.PI * 2 - Math.PI / 2
        return { x: s.cx + Math.cos(a) * s.radius, y: s.cy + Math.sin(a) * s.radius }
      })
      g.poly(girados(pontos, s.cx, s.cy, giro), true).fill({ color: cor })
      return
    }
    case 'corridor': {
      for (let i = 1; i < s.points.length; i += 1) {
        const a = s.points[i - 1]
        const b = s.points[i]
        if (a === undefined || b === undefined) continue
        g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: Math.max(1, (a.width + b.width) / 2), color: cor, cap: 'round', join: 'round' })
      }
      return
    }
    case 'blocos': {
      for (const c of s.cells) g.rect(c.col * s.cell, c.row * s.cell, s.cell, s.cell)
      if (s.cells.length > 0) g.fill({ color: cor })
      return
    }
    case 'poly': {
      if (s.points.length < 3) return
      const xs = s.points.map((p) => p.x)
      const ys = s.points.map((p) => p.y)
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2
      g.poly(girados(s.points, cx, cy, giro), true).fill({ color: cor })
      return
    }
  }
}

/** A planta simples do piso de baixo: chão na ordem (o buraco por cima), salas e paredes. */
function desenharPlanta(g: Graphics, mapa: MapData): void {
  g.clear()
  const corDoChao = new Color(mapa.floorStyle.fillColor).toNumber()
  for (const peca of mapa.floor) {
    if (peca.hidden === true) continue
    desenharPeca(g, peca, peca.op === 'subtract' ? COR_DO_BURACO : peca.fillColor === undefined ? corDoChao : new Color(peca.fillColor).toNumber())
  }
  for (const sala of mapa.regions) {
    if (sala.points.length < 3) continue
    const pontos = sala.points.flatMap((p) => [p.x, p.y])
    g.poly(pontos, true).fill({ color: new Color(sala.fillColor).toNumber(), alpha: 0.55 })
  }
  const largura = Math.max(2, mapa.grid * 0.12)
  for (const w of mapa.walls) g.moveTo(w.x1, w.y1).lineTo(w.x2, w.y2)
  if (mapa.walls.length > 0) g.stroke({ width: largura, color: COR_DA_PAREDE, cap: 'round' })
}

/** As fichas do piso de baixo, à parte do chão (`assinaturaDasFichas`); `macias` = sem borda dura, para o Borrado. */
function desenharFichas(g: Graphics, mapa: MapData, macias: boolean): void {
  g.clear()
  if (mapa.tokens.length === 0) return
  for (const fator of macias ? ANEIS_DA_FICHA_BORRADA : [1]) {
    for (const t of mapa.tokens) g.circle(t.x, t.y, raioDaFicha(t.size, mapa.grid) * fator)
    g.fill({ color: COR_DA_FICHA, alpha: macias ? ALFA_DO_ANEL : 1 })
  }
}
