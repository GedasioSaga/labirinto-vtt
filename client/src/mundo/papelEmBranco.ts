/** O PAPEL EM BRANCO por cima do que o grupo não conhece, com a beira rasgada. O mesmo na tela da jogadora, no "Ver como a jogadora" e na imagem que sai dele. */
import { ALT, GROSSA, LARG } from '../regras/mundo/base'
import { type BeiraDoConhecido, opacidade } from '../regras/mundo/conhecido'
import { fazerGrao } from './pintor/chao'
import { novaTela, pincelDe } from './pintor/cores'

const LADO_DO_GRAO = 256, COR_DO_PAPEL = '#e4cda0'
export interface PapelDaBeira { tela: OffscreenCanvas; linha: Path2D }
/** Onde a folha está na tela de destino: `e` pixels por `u`, com o canto em `ox`, `oy`. `z` = o zoom, que afina o traço da beira. */
export interface LugarDaFolha { e: number; ox: number; oy: number; z: number }

function folhaDeGrao(): OffscreenCanvas {
  const t = novaTela(LADO_DO_GRAO, LADO_DO_GRAO), c = pincelDe(t)
  c.fillStyle = COR_DO_PAPEL; c.fillRect(0, 0, LADO_DO_GRAO, LADO_DO_GRAO); c.drawImage(fazerGrao('papel'), 0, 0)
  return t
}
export function papelDaBeira(beira: BeiraDoConhecido): PapelDaBeira {
  const { w, h } = GROSSA, tela = novaTela(w, h), c = pincelDe(tela), img = c.createImageData(w, h), linha = new Path2D()
  for (let k = 0; k < w * h; k += 1) img.data[k * 4 + 3] = opacidade(beira.campo[k]) * 255
  c.putImageData(img, 0, 0)
  for (const a of beira.linha) { linha.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) linha.lineTo(a[i], a[i + 1]); linha.closePath() }
  return { tela, linha }
}
/** Guarda a folha de trabalho entre um quadro e outro: criá-la a cada quadro engasgava o arrastar. */
export function criarPapelEmBranco(): (g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, papel: PapelDaBeira, largura: number, altura: number, onde: LugarDaFolha, alfa: number) => void {
  let folha: OffscreenCanvas | null = null, grao: OffscreenCanvas | null = null
  return (g, { tela, linha }, largura, altura, { e, ox, oy, z }, alfa) => {
    if (!folha || folha.width !== largura || folha.height !== altura) folha = new OffscreenCanvas(largura, altura)
    const q = folha.getContext('2d')
    if (!q) return
    grao ??= folhaDeGrao()
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'
    const p = q.createPattern(grao, 'repeat')
    p?.setTransform(new DOMMatrix([1, 0, 0, 1, ox % LADO_DO_GRAO, oy % LADO_DO_GRAO])); q.fillStyle = p ?? COR_DO_PAPEL; q.fillRect(0, 0, largura, altura)
    q.globalCompositeOperation = 'destination-in'; q.imageSmoothingQuality = 'high'; q.drawImage(tela, ox, oy, LARG * e, ALT * e)
    g.globalAlpha = alfa; g.drawImage(folha, 0, 0)
    g.setTransform(e, 0, 0, e, ox, oy); g.lineJoin = 'round'
    const riscar = (cor: string, w: number, traco: number[]): void => { g.strokeStyle = cor; g.lineWidth = w; g.setLineDash(traco); g.stroke(linha) }
    riscar('rgba(92,58,28,0.16)', 14, []); riscar('rgba(92,58,28,0.3)', 5, []); riscar('rgba(58,36,18,0.75)', 1.4 / z + 0.5, [7 / z, 4 / z])
    g.setLineDash([]); g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0)
  }
}
