/**
 * O ESPELHO E O FUSÍVEL QUE FALTAM EM BITMAP (29/11): o PNG do item do acervo
 * (pasta Peça de puzzle). O desenho é o da tela: o espelho de bronze ou de prata
 * velha no disco do eixo, e o fusível de vidro com as pontas de latão ou de
 * ferro e o filamento. Num quadrado transparente, inclinado de leve e com a
 * sombra embaixo: o que o jogador leva na mochila é o que falta na grade.
 *
 * Só no navegador (canvas). As falhas vêm com a frase pronta.
 */
import { CORES_DO_METAL } from './espelhos/arte'
import { CORES_DO_METAL_DOS_FIOS } from './fios/arte'
import type { MaterialDosEspelhos, MaterialDosFios } from './tipos'

/** O lado do PNG: o mesmo das placas do relevo e das peças desenhadas. */
const LADO_DO_PNG = 256
export const FALHA_AO_DESENHAR_A_PECA_QUE_FALTA = 'não foi possível desenhar a peça que falta'

interface Metal {
  claro: string
  meio: string
  escuro: string
  brilho: string
}

function gradienteDoMetal(id: string, metal: Metal): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metal.brilho}"/><stop offset="0.35" stop-color="${metal.claro}"/><stop offset="0.75" stop-color="${metal.meio}"/><stop offset="1" stop-color="${metal.escuro}"/></linearGradient>`
}

/** O espelho como na grade (o disco do eixo e a lâmina comprida), deitado em diagonal. */
export function svgDoEspelhoQueFalta(material: MaterialDosEspelhos): string {
  const metal = CORES_DO_METAL[material]
  const face = material === 'prata' ? ['#ffffff', '#c9d3dc', '#8d99a5'] : ['#fff4d8', '#e8c88c', '#a7834a']
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${LADO_DO_PNG}" height="${LADO_DO_PNG}">
<defs>${gradienteDoMetal('m', metal)}<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${face[0]}"/><stop offset="0.5" stop-color="${face[1]}"/><stop offset="1" stop-color="${face[2]}"/></linearGradient>
<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
<g transform="translate(50 54) rotate(-32)" opacity="0.45" filter="url(#s)"><rect x="-44" y="-7" width="88" height="18" rx="4" fill="#000"/><circle r="23" cy="4" fill="#000"/></g>
<g transform="translate(50 50) rotate(-32)">
<circle r="23" fill="url(#m)" stroke="${metal.escuro}" stroke-width="2.5"/><circle r="8" fill="${metal.escuro}"/>
<rect x="-44" y="-9" width="88" height="18" rx="4" fill="url(#m)" stroke="${metal.escuro}" stroke-width="2"/>
<rect x="-40" y="-5.5" width="80" height="11" rx="2.5" fill="url(#f)"/>
<path d="M-36 -3H12" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>
</g></svg>`
}

/** O fusível como no soquete (o tubo de vidro, as pontas de metal e o filamento), deitado em diagonal. */
export function svgDoFusivelQueFalta(material: MaterialDosFios): string {
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${LADO_DO_PNG}" height="${LADO_DO_PNG}">
<defs>${gradienteDoMetal('m', metal)}<filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
<g transform="translate(51 55) rotate(-38)" opacity="0.45" filter="url(#s)"><rect x="-15" y="-40" width="30" height="80" rx="6" fill="#000"/></g>
<g transform="translate(50 50) rotate(-38)">
<rect x="-14" y="-28" width="28" height="56" rx="6" fill="#d9e6ea" fill-opacity="0.32" stroke="#eef6f8" stroke-opacity="0.8" stroke-width="1.8"/>
<path d="M0 -24L-5 -15L5 -6L-5 3L5 12L-5 21L0 24" fill="none" stroke="#6b5844" stroke-width="1.8" stroke-linejoin="round"/>
<rect x="-16" y="-40" width="32" height="14" rx="3.5" fill="url(#m)" stroke="${metal.escuro}" stroke-width="2"/>
<rect x="-16" y="26" width="32" height="14" rx="3.5" fill="url(#m)" stroke="${metal.escuro}" stroke-width="2"/>
<path d="M-10 -36H10M-10 30H10" stroke="${metal.brilho}" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
<path d="M-9 -22V22" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity="0.5"/>
</g></svg>`
}

function emBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) {
        reject(new Error(FALHA_AO_DESENHAR_A_PECA_QUE_FALTA))
        return
      }
      blob.arrayBuffer().then((bytes) => resolve(new Uint8Array(bytes)), reject)
    }, 'image/png')
  })
}

/** O SVG desenhado num canvas do tamanho do PNG e devolvido em bytes de PNG. */
export async function pngDoSvg(svg: string): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const imagem = new Image(LADO_DO_PNG, LADO_DO_PNG)
    imagem.src = url
    await imagem.decode()
    const canvas = document.createElement('canvas')
    canvas.width = LADO_DO_PNG
    canvas.height = LADO_DO_PNG
    const contexto = canvas.getContext('2d')
    if (contexto === null) throw new Error(FALHA_AO_DESENHAR_A_PECA_QUE_FALTA)
    contexto.drawImage(imagem, 0, 0, LADO_DO_PNG, LADO_DO_PNG)
    return await emBytes(canvas)
  } catch (erro) {
    throw erro instanceof Error && erro.message === FALHA_AO_DESENHAR_A_PECA_QUE_FALTA ? erro : new Error(FALHA_AO_DESENHAR_A_PECA_QUE_FALTA)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * O fusível de rosca do painel de lampiões (29/11, 2ª leva): o corpo de
 * porcelana com a janelinha de mica, a tampa e a rosca de metal, deitado na
 * diagonal como o de vidro.
 */
export function svgDoFusivelDeRosca(material: MaterialDosFios): string {
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${LADO_DO_PNG}" height="${LADO_DO_PNG}">
<defs>${gradienteDoMetal('m', metal)}<linearGradient id="p" x1="0" x2="1"><stop offset="0" stop-color="#bdb5a2"/><stop offset="0.42" stop-color="#f7f2e6"/><stop offset="1" stop-color="#a99f8b"/></linearGradient><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter></defs>
<g transform="translate(51 55) rotate(-38)" opacity="0.45" filter="url(#s)"><rect x="-19" y="-36" width="38" height="74" rx="9" fill="#000"/></g>
<g transform="translate(50 50) rotate(-38)">
<rect x="-12" y="14" width="24" height="20" rx="3" fill="url(#m)" stroke="${metal.escuro}" stroke-width="1.6"/>
<path d="M-12 19H12M-12 24H12M-12 29H12" stroke="${metal.escuro}" stroke-width="1.6" opacity="0.8"/>
<circle cx="0" cy="37" r="3.6" fill="${metal.escuro}"/>
<path d="M-18 -20Q-18 -28 -10 -28H10Q18 -28 18 -20V10Q18 16 10 16H-10Q-18 16 -18 10Z" fill="url(#p)" stroke="#6f6656" stroke-width="1.6"/>
<rect x="-17" y="-36" width="34" height="12" rx="4" fill="url(#m)" stroke="${metal.escuro}" stroke-width="1.6"/>
<circle cx="0" cy="-6" r="9" fill="#e6d8b9" fill-opacity="0.6" stroke="#8a7b62" stroke-width="1.3"/>
<path d="M-6 -6Q0 -13 6 -6" fill="none" stroke="#6b5844" stroke-width="1.4"/>
<path d="M-13 -20V8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
</g>
</svg>`
}
