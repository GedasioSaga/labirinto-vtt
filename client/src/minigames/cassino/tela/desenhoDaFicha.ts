/**
 * A FICHA QUE VOA, desenhada uma vez em cada ângulo e copiada depois: desenhar de novo cada ficha em cada quadro não caberia no
 * tempo dele. As cores são as da bandeja (`corpos.tsx`) e as do balcão: ouro, vermelha e verde.
 */

/** Metade de uma virada, em quadros: a outra metade é igual. */
export const ANGULOS = 14
export const LADO_DO_QUADRO = 96
const RAIO = 42

const CORES = [
  { face: '#e3ab38', luz: '#ffe08a', beira: '#7c5412', aro: '#f7dc8c' },
  { face: '#c3303a', luz: '#f07a78', beira: '#5a1018', aro: '#fff1dc' },
  { face: '#2f7a4c', luz: '#74c08c', beira: '#143a24', aro: '#fff1dc' },
] as const

let prontos: HTMLCanvasElement[][] | null = null

function desenhar(cor: (typeof CORES)[number], ouro: boolean, passo: number): HTMLCanvasElement {
  const tela = document.createElement('canvas')
  tela.width = tela.height = LADO_DO_QUADRO
  const c = tela.getContext('2d')
  if (c === null) return tela
  const angulo = (passo / ANGULOS) * Math.PI
  const fino = Math.max(0.05, Math.abs(Math.cos(angulo)))
  // De lado aparece a borda; ela vai para um lado na ida e para o outro na volta.
  const borda = 9 * Math.sin(angulo) * (Math.cos(angulo) >= 0 ? 1 : -1)
  c.translate(LADO_DO_QUADRO / 2, LADO_DO_QUADRO / 2)
  c.fillStyle = cor.beira
  c.beginPath()
  c.ellipse(0, borda / 2, RAIO, RAIO * fino, 0, 0, Math.PI * 2)
  c.fill()
  c.fillRect(-RAIO, Math.min(borda / 2, -borda / 2), RAIO * 2, Math.abs(borda))
  c.translate(0, -borda / 2)
  c.scale(1, fino)
  const luz = c.createLinearGradient(-RAIO * 0.6, -RAIO, RAIO * 0.4, RAIO)
  luz.addColorStop(0, cor.luz)
  luz.addColorStop(0.45, cor.face)
  luz.addColorStop(1, cor.face)
  c.fillStyle = luz
  c.beginPath()
  c.arc(0, 0, RAIO - 1, 0, Math.PI * 2)
  c.fill()
  c.lineWidth = 3
  c.strokeStyle = cor.beira
  c.stroke()
  c.strokeStyle = cor.aro
  if (!ouro) {
    c.lineWidth = 9
    c.setLineDash([(Math.PI * 2 * 35) / 12, (Math.PI * 2 * 35) / 12])
    c.beginPath()
    c.arc(0, 0, 35, 0, Math.PI * 2)
    c.stroke()
    c.setLineDash([])
  }
  c.lineWidth = 3.5
  c.beginPath()
  c.arc(0, 0, ouro ? 31 : 23, 0, Math.PI * 2)
  c.stroke()
  // A estrela do meio, como a do letreiro.
  c.fillStyle = ouro ? '#fff0b8' : cor.aro
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 16 : 7
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  c.closePath()
  c.fill()
  return tela
}

/** Por cor, os quadros da virada. Desenhados na primeira vez que alguém os pede. */
export function quadrosDaFicha(): readonly (readonly HTMLCanvasElement[])[] {
  prontos ??= CORES.map((cor, i) => Array.from({ length: ANGULOS }, (_, passo) => desenhar(cor, i === 0, passo)))
  return prontos
}

/** Copia uma ficha no lugar: `virada` conta meias voltas, `inclina` é o ângulo no plano da tela. O contexto fica com a transformação mexida. */
export function porFicha(c: CanvasRenderingContext2D, cor: number, virada: number, x: number, y: number, raio: number, inclina: number, dpr: number): void {
  const quadros = quadrosDaFicha()[cor]
  const quadro = quadros[Math.floor((((virada % 1) + 1) % 1) * ANGULOS)]
  const [cos, sen] = [Math.cos(inclina) * dpr, Math.sin(inclina) * dpr]
  c.setTransform(cos, sen, -sen, cos, x * dpr, y * dpr)
  const lado = (raio * LADO_DO_QUADRO) / RAIO
  c.drawImage(quadro, -lado / 2, -lado / 2, lado, lado)
}
