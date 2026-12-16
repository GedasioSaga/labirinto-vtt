/**
 * O DESENHO DAS PLATAFORMAS (mecânica 3b, `types/mapa/plataformas.ts`), um só para o mestre (`plataformasNoEditor.ts`)
 * e a jogadora (`player/vista/plataformasNaCena.ts`). Recebe a vista de um piso (`vistaNoPiso`, `regras/plataforma.ts`):
 * a plataforma ali (tábuas, chapa ou gaiola) ou o vão dela (o poço escuro com os trilhos).
 *
 * A VIAGEM (até 5 s, o teto da animação de ambiente): no piso de partida, descendo, a plataforma encolhe e escurece,
 * a sombra cresce e o vão aparece por baixo; subindo, ela cresce e some para cima. No de chegada, o contrário. Só um
 * Graphics, repintado a cada quadro SÓ enquanto alguma anda (`requestAnimationFrame`); parada, nada roda. Com
 * movimento reduzido (`animar: false`) a viagem pula para o fim.
 */
import type { Graphics } from 'pixi.js'
import type { AparenciaDaPlataforma, PlataformaVista } from '../types/mapa/plataformas'
import { pontoNaPlataforma, progressoDaViagem } from '../regras/plataforma'
import { easeInOutCubic } from '../transicoes/curvas'

/** As cores de cada aparência: o tampo, a linha das tábuas/chapas e a borda. */
const CORES: Readonly<Record<AparenciaDaPlataforma, { tampo: number; linha: number; borda: number }>> = {
  madeira: { tampo: 0x8a6236, linha: 0x5e3f1e, borda: 0x3d2810 },
  metal: { tampo: 0x7f8a93, linha: 0x5b646c, borda: 0x2f353a },
  gaiola: { tampo: 0x5a636b, linha: 0x9aa4ad, borda: 0x23282c },
}
const COR_DO_VAO = 0x0a0a0c
const COR_DA_BOCA = 0x2b2b30
const COR_DO_TRILHO = 0x8d939a
const COR_DO_REBITE = 0xc9cfd4
/** As faixas de aviso na beira da chapa de metal (preto e amarelo). */
const COR_DO_AVISO = 0xd8b23a
/** Quanto a plataforma encolhe ao descer (fração do tamanho) e cresce ao subir. */
const ESCALA_LONGE = 0.55
const ESCALA_PERTO = 1.35
/** O quanto escurece lá embaixo (0 a 1) e a sombra em volta no fim da descida. */
const ESCURO_LONGE = 0.75
const SOMBRA_MAXIMA = 0.4
/** O traço da borda e das linhas em fração da casa, com piso em px do mundo. */
const TRACO = { borda: 0.06, linha: 0.025, minimo: 1 } as const
/** Tábuas e chapas: quantas por casa. */
const TABUAS_POR_CASA = 4
const CHAPAS_POR_CASA = 1
/** A gaiola: as barras da grade por casa. */
const BARRAS_POR_CASA = 3
/**
 * A seta de sobe/desce: a largura e a altura em fração da casa, a folga da beira em bordas, o alfa do miolo, e a cor
 * (creme, lida em madeira, chapa e gaiola).
 */
const SETA = { largura: 0.34, altura: 0.2, folga: 2.5, alfa: 0.9 } as const
const COR_DA_SETA = 0xf2e6c4
/** O vão: o alfa da boca e do fundo do poço. */
const VAO = { alfaDaBoca: 0.95, alfaDoFundo: 0.97 } as const
/** Os trilhos do poço: a grossura em vezes o traço da linha, o recuo da beira em bordas, e o alfa. */
const TRILHO = { grossura: 1.6, recuo: 2.2, alfa: 0.45 } as const
/** A sombra em volta, lá embaixo: a folga em fração da casa na sombra máxima, e a cor (a mesma do escuro). */
const FOLGA_DA_SOMBRA = 0.18
const COR_DA_SOMBRA = 0x000000
/** A chapa de metal: a faixa de aviso (altura em bordas, alfa), o raio do rebite em fração da casa e o recuo dele em bordas. */
const CHAPA = { aviso: 1.6, alfaDoAviso: 0.8, rebite: 0.045, recuoDoRebite: 3 } as const
/** A gaiola: a grade (grossura em vezes o traço da linha, alfa) e a borda (em vezes o traço da borda). */
const GAIOLA = { grade: 1.4, alfaDaGrade: 0.85, borda: 1.8 } as const
/** Abaixo deste alfa a plataforma não se desenha (já sumiu). */
const ALFA_INVISIVEL = 0.01
/** O esmaecido da plataforma "Oculta para jogadores", na tela do mestre. */
const ALFA_DA_OCULTA = 0.5

interface Pose {
  escala: number
  escuro: number
  alfa: number
  sombra: number
  /** Desenha o vão por baixo (a plataforma ainda não cobre o poço). */
  vao: boolean
}

/** Onde está a plataforma na viagem, no instante `agora`. Sem viagem (ou com movimento reduzido): parada no fim. */
export function poseDaPlataforma(p: PlataformaVista, agora: number, animar: boolean): Pose {
  const v = p.viagem
  const parada: Pose = p.estado === 'aqui' ? { escala: 1, escuro: 0, alfa: 1, sombra: 0, vao: false } : { escala: 1, escuro: 0, alfa: 0, sombra: 0, vao: true }
  if (v === undefined || !animar) return parada
  const t = progressoDaViagem(v.inicio, v.ms, agora)
  if (t >= 1) return parada
  const e = easeInOutCubic(t)
  // Saindo: de 0 (inteira) a 1 (sumiu). Chegando: o mesmo caminho ao contrário.
  const ida = v.fase === 'sai' ? e : 1 - e
  if (v.sentido === 'desce' ? v.fase === 'sai' : v.fase === 'chega') {
    // Lá embaixo: menor, escura, e a sombra em volta cresce.
    return { escala: 1 - (1 - ESCALA_LONGE) * ida, escuro: ESCURO_LONGE * ida, alfa: 1 - ida * ida, sombra: SOMBRA_MAXIMA * ida, vao: true }
  }
  // Lá em cima: maior e some no ar; o vão aparece por baixo.
  return { escala: 1 + (ESCALA_PERTO - 1) * ida, escuro: 0, alfa: 1 - ida, sombra: 0, vao: true }
}

/** A pose de uma ficha levada pela plataforma: o meio da plataforma (px do mundo), a escala, o escuro e o alfa dela. */
export interface PoseDaFicha {
  cx: number
  cy: number
  escala: number
  escuro: number
  alfa: number
}

/** Alguma plataforma da lista ainda anda no instante `agora` (com movimento reduzido, nenhuma)? */
export function algumaAnda(lista: readonly PlataformaVista[] | undefined, agora: number, animar: boolean): boolean {
  return animar && (lista ?? []).some((p) => p.viagem !== undefined && progressoDaViagem(p.viagem.inicio, p.viagem.ms, agora) < 1)
}

/**
 * A ficha com o centro em cima de uma plataforma que anda vai na MESMA pose dela (PLANO.md 3b: "a plataforma e as
 * fichas encolhem e escurecem"): encolhe ou cresce em volta do meio da plataforma, escurece e some junto. Assim a
 * ficha nunca fica sobre o poço sem a plataforma embaixo. Fora de viagem (ou com movimento reduzido): `null`.
 */
export function poseDaFichaNaViagem(lista: readonly PlataformaVista[] | undefined, ficha: { x: number; y: number }, agora: number, animar: boolean): PoseDaFicha | null {
  if (!animar) return null
  for (const p of lista ?? []) {
    const v = p.viagem
    if (v === undefined || progressoDaViagem(v.inicio, v.ms, agora) >= 1 || !pontoNaPlataforma(p, ficha)) continue
    const pose = poseDaPlataforma(p, agora, true)
    return { cx: p.x + p.largura / 2, cy: p.y + p.altura / 2, escala: pose.escala, escuro: pose.escuro, alfa: pose.alfa }
  }
  return null
}

function desenharVao(g: Graphics, p: PlataformaVista, grid: number): void {
  const borda = Math.max(TRACO.minimo, grid * TRACO.borda)
  g.rect(p.x, p.y, p.largura, p.altura)
  g.fill({ color: COR_DA_BOCA, alpha: VAO.alfaDaBoca })
  g.rect(p.x + borda, p.y + borda, p.largura - 2 * borda, p.altura - 2 * borda)
  g.fill({ color: COR_DO_VAO, alpha: VAO.alfaDoFundo })
  // Os trilhos do poço, nas duas laterais.
  const trilho = Math.max(TRACO.minimo, grid * TRACO.linha * TRILHO.grossura)
  for (const x of [p.x + borda * TRILHO.recuo, p.x + p.largura - borda * TRILHO.recuo]) {
    g.moveTo(x, p.y + borda).lineTo(x, p.y + p.altura - borda)
  }
  g.stroke({ width: trilho, color: COR_DO_TRILHO, alpha: TRILHO.alfa })
}

/**
 * As SETAS de sobe e desce, como as luzes de chamada de um elevador: um triângulo na beira de cima (há parada acima)
 * e outro na de baixo (há parada abaixo), no meio da largura, onde a ficha de pé numa casa não as cobre.
 */
function desenharSetas(g: Graphics, p: PlataformaVista, t: { x: number; y: number; w: number; h: number; casa: number; borda: number; alfa: number; cor: number }): void {
  if (p.sobe !== true && p.desce !== true) return
  const meia = Math.min(t.w, t.casa) * SETA.largura / 2
  const altura = Math.min(t.h / 4, t.casa * SETA.altura)
  const folga = t.borda * SETA.folga
  const cx = t.x + t.w / 2
  if (p.sobe === true) g.poly([cx - meia, t.y + folga + altura, cx + meia, t.y + folga + altura, cx, t.y + folga])
  if (p.desce === true) g.poly([cx - meia, t.y + t.h - folga - altura, cx + meia, t.y + t.h - folga - altura, cx, t.y + t.h - folga])
  g.fill({ color: COR_DA_SETA, alpha: t.alfa * SETA.alfa })
  g.stroke({ width: Math.max(TRACO.minimo, t.casa * TRACO.linha), color: t.cor, alpha: t.alfa })
}

function desenharTampo(g: Graphics, p: PlataformaVista, grid: number, pose: Pose, alfaExtra: number): void {
  const cx = p.x + p.largura / 2
  const cy = p.y + p.altura / 2
  const w = p.largura * pose.escala
  const h = p.altura * pose.escala
  const x = cx - w / 2
  const y = cy - h / 2
  const alfa = pose.alfa * alfaExtra
  if (alfa <= ALFA_INVISIVEL) return
  const cores = CORES[p.aparencia]
  const casa = grid * pose.escala
  const borda = Math.max(TRACO.minimo, casa * TRACO.borda)
  const linha = Math.max(TRACO.minimo, casa * TRACO.linha)
  if (pose.sombra > 0) {
    const folga = casa * FOLGA_DA_SOMBRA * (pose.sombra / SOMBRA_MAXIMA)
    g.rect(x - folga, y - folga, w + 2 * folga, h + 2 * folga)
    g.fill({ color: COR_DA_SOMBRA, alpha: pose.sombra * alfaExtra })
  }
  g.rect(x, y, w, h)
  g.fill({ color: cores.tampo, alpha: alfa })
  if (p.aparencia === 'madeira') {
    const passo = casa / TABUAS_POR_CASA
    for (let yy = y + passo; yy < y + h - passo / 2; yy += passo) g.moveTo(x + borda, yy).lineTo(x + w - borda, yy)
    g.stroke({ width: linha, color: cores.linha, alpha: alfa })
  } else if (p.aparencia === 'metal') {
    const passo = casa / CHAPAS_POR_CASA
    for (let xx = x + passo; xx < x + w - passo / 2; xx += passo) g.moveTo(xx, y + borda).lineTo(xx, y + h - borda)
    for (let yy = y + passo; yy < y + h - passo / 2; yy += passo) g.moveTo(x + borda, yy).lineTo(x + w - borda, yy)
    g.stroke({ width: linha, color: cores.linha, alpha: alfa })
    const aviso = borda * CHAPA.aviso
    g.rect(x + borda, y + borda, w - 2 * borda, aviso)
    g.rect(x + borda, y + h - borda - aviso, w - 2 * borda, aviso)
    g.fill({ color: COR_DO_AVISO, alpha: alfa * CHAPA.alfaDoAviso })
    const r = Math.max(TRACO.minimo, casa * CHAPA.rebite)
    const recuo = borda * CHAPA.recuoDoRebite
    for (const [rx, ry] of [[x + recuo, y + recuo], [x + w - recuo, y + recuo], [x + recuo, y + h - recuo], [x + w - recuo, y + h - recuo]] as const) g.circle(rx, ry, r)
    g.fill({ color: COR_DO_REBITE, alpha: alfa })
  } else {
    const passo = casa / BARRAS_POR_CASA
    for (let xx = x + passo; xx < x + w - passo / 2; xx += passo) g.moveTo(xx, y).lineTo(xx, y + h)
    for (let yy = y + passo; yy < y + h - passo / 2; yy += passo) g.moveTo(x, yy).lineTo(x + w, yy)
    g.stroke({ width: linha * GAIOLA.grade, color: cores.linha, alpha: alfa * GAIOLA.alfaDaGrade })
  }
  g.rect(x, y, w, h)
  g.stroke({ width: borda * (p.aparencia === 'gaiola' ? GAIOLA.borda : 1), color: cores.borda, alpha: alfa })
  desenharSetas(g, p, { x, y, w, h, casa, borda, alfa, cor: cores.borda })
  if (pose.escuro > 0) {
    g.rect(x, y, w, h)
    g.fill({ color: COR_DA_SOMBRA, alpha: pose.escuro * alfaExtra })
  }
}

export interface OpcoesDoDesenho {
  grid: number
  agora: number
  animar: boolean
  /** Ids que o mestre vê esmaecidos (a plataforma "Oculta para jogadores"). */
  esmaecidas?: ReadonlySet<string>
}

/** Pinta todas as plataformas da lista no instante `agora`. Devolve se alguma ainda anda (quem chama pede outro quadro). */
export function desenharPlataformas(g: Graphics, lista: readonly PlataformaVista[] | undefined, o: OpcoesDoDesenho): boolean {
  g.clear()
  for (const p of lista ?? []) {
    const pose = poseDaPlataforma(p, o.agora, o.animar)
    const alfaExtra = o.esmaecidas?.has(p.id) === true ? ALFA_DA_OCULTA : 1
    if (pose.vao) desenharVao(g, p, o.grid)
    desenharTampo(g, p, o.grid, pose, alfaExtra)
  }
  return algumaAnda(lista, o.agora, o.animar)
}

export interface DesenhoDasPlataformas {
  mostrar: (lista: readonly PlataformaVista[] | undefined, grid: number, opcoes: { animar: boolean; esmaecidas?: ReadonlySet<string> }) => void
  destruir: () => void
}

/**
 * O desenho com o relógio: repinta a cada quadro só enquanto alguma viagem anda e para sozinho no fim.
 * `aoDesenhar` conta as desenhadas e diz se alguma anda (o `data-*` do canvas, para as provas).
 */
export function criarDesenhoDasPlataformas(g: Graphics, aoDesenhar?: (quantas: number, andando: boolean) => void): DesenhoDasPlataformas {
  let lista: readonly PlataformaVista[] | undefined
  let grid = 1
  let animar = true
  let esmaecidas: ReadonlySet<string> | undefined
  let quadro: number | null = null
  let ultimoAndando: boolean | null = null

  const pintar = (): void => {
    quadro = null
    if (g.destroyed) return
    const andando = desenharPlataformas(g, lista, { grid, agora: Date.now(), animar, ...(esmaecidas === undefined ? {} : { esmaecidas }) })
    if (andando) quadro = requestAnimationFrame(pintar)
    if (andando !== ultimoAndando) {
      ultimoAndando = andando
      aoDesenhar?.(lista?.length ?? 0, andando)
    }
  }

  return {
    mostrar(novaLista, novaGrade, opcoes) {
      lista = novaLista
      grid = novaGrade
      animar = opcoes.animar
      esmaecidas = opcoes.esmaecidas
      ultimoAndando = null
      if (quadro !== null) cancelAnimationFrame(quadro)
      pintar()
    },
    destruir() {
      if (quadro !== null) cancelAnimationFrame(quadro)
      quadro = null
    },
  }
}
