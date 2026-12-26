/**
 * OS SÍMBOLOS DOS ROLOS, desenhados em código no traço do programa: cor cheia, luz de cima à esquerda e contorno da própria cor,
 * mais escuro. Cada um vira uma imagem só (data URI): a fita do rolo repete a mesma imagem dezenas de vezes sem custo.
 */
import type { SimboloDoCassino } from '../../../regras/cassino/maquinas'

const estrela = (r: number, dentro: number, y = 52): string =>
  Array.from({ length: 10 }, (_, i) => {
    const raio = i % 2 === 0 ? r : dentro
    const a = (Math.PI / 5) * i - Math.PI / 2
    return `${(50 + raio * Math.cos(a)).toFixed(1)},${(y + raio * Math.sin(a)).toFixed(1)}`
  }).join(' ')

const DESENHOS: Readonly<Record<SimboloDoCassino, string>> = {
  cereja: `<g fill="none" stroke="#4d6b2c" stroke-width="4.5" stroke-linecap="round"><path d="M34 62C36 42 46 26 62 17"/><path d="M66 66C66 46 66 30 62 17"/></g>
    <path d="M62 17C70 8 84 8 92 15 84 25 71 26 62 17Z" fill="#7da345" stroke="#4d6b2c" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="32" cy="70" r="19" fill="#cf2f36" stroke="#7e1620" stroke-width="3.5"/><circle cx="67" cy="74" r="19" fill="#b9262f" stroke="#7e1620" stroke-width="3.5"/>
    <path d="M22 64a12 12 0 0 1 9-8M57 68a12 12 0 0 1 9-8" fill="none" stroke="#f6a9a4" stroke-width="4.5" stroke-linecap="round"/>`,
  limao: `<path d="M12 57C16 34 40 22 62 27 72 29 82 24 89 30 94 36 86 44 86 53 84 76 60 88 38 81 28 78 22 82 15 76 9 70 13 64 12 57Z" fill="#f2cf3b" stroke="#a37a12" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M24 55C28 42 41 34 55 35" fill="none" stroke="#fdf0a4" stroke-width="6" stroke-linecap="round"/><path d="M52 73c10 0 19-6 23-15" fill="none" stroke="#d3a51f" stroke-width="4" stroke-linecap="round"/>`,
  sino: `<path d="M50 12c5 0 8 4 7 9 15 4 22 17 23 32 1 12 4 17 9 22H11c5-5 8-10 9-22 1-15 8-28 23-32-1-5 2-9 7-9Z" fill="#e9b233" stroke="#8a5c10" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M31 62c0-17 4-28 14-33" fill="none" stroke="#fce69b" stroke-width="6" stroke-linecap="round"/><path d="M13 75h74" stroke="#8a5c10" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="82" r="8" fill="#b67c1a" stroke="#8a5c10" stroke-width="3"/>`,
  ferradura: `<path d="M28 85C14 66 13 38 30 22c12-11 28-11 40 0 17 16 16 44 2 63l-14-6c10-15 12-34 3-44-6-7-16-7-22 0-9 10-7 29 3 44Z" fill="#8f9aa6" stroke="#46505b" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M24 55c0-13 4-23 12-29" fill="none" stroke="#d9e1e8" stroke-width="4.5" stroke-linecap="round"/><g fill="#39424b"><circle cx="26" cy="64" r="2.8"/><circle cx="24" cy="48" r="2.8"/><circle cx="31" cy="33" r="2.8"/><circle cx="69" cy="33" r="2.8"/><circle cx="76" cy="48" r="2.8"/><circle cx="74" cy="64" r="2.8"/></g>`,
  bar: `<rect x="7" y="30" width="86" height="40" rx="9" fill="#2a3350" stroke="#141a2d" stroke-width="3.5"/><rect x="13" y="36" width="74" height="28" rx="5" fill="none" stroke="#d9a33a" stroke-width="2.5"/>
    <text x="50" y="59.5" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="26" letter-spacing="1.5" fill="#f6e3b0">BAR</text>`,
  sete: `<path d="M20 17h62v15C66 47 56 64 53 87H31c3-22 12-39 26-53H34v9H20Z" fill="#d42b33" stroke="#7a121b" stroke-width="4" stroke-linejoin="round"/><path d="M27 24h47" stroke="#ff9c92" stroke-width="5" stroke-linecap="round"/><path d="M66 40C54 54 47 67 44 80" fill="none" stroke="#f0585a" stroke-width="4" stroke-linecap="round"/>`,
  diamante: `<path d="M27 20h46l19 23-42 43L8 43Z" fill="#58b8dc" stroke="#1f6686" stroke-width="3.5" stroke-linejoin="round"/><path d="M27 20 34 43 50 86 66 43 73 20" fill="#8fd8ef" stroke="#1f6686" stroke-width="2.5" stroke-linejoin="round"/><path d="M8 43h84" stroke="#1f6686" stroke-width="2.5"/><path d="M34 43 50 20 66 43Z" fill="#d5f3fb" stroke="#1f6686" stroke-width="2.5" stroke-linejoin="round"/>`,
  estrela: `<polygon points="${estrela(42, 18)}" fill="#f1bb35" stroke="#93600f" stroke-width="4" stroke-linejoin="round"/><polygon points="${estrela(25, 11)}" fill="#fbe08a"/>`,
  moeda: `<circle cx="50" cy="50" r="38" fill="#e3a92f" stroke="#875a10" stroke-width="3.5"/><circle cx="50" cy="50" r="28" fill="none" stroke="#a87418" stroke-width="3"/><path d="M50 32l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1Z" fill="#a87418"/><path d="M20 42a32 32 0 0 1 22-22" fill="none" stroke="#fdeaa6" stroke-width="5" stroke-linecap="round"/>`,
  garrafa: `<path d="M42 10h16v20c12 5 17 13 17 24v28c0 5-3 8-8 8H33c-5 0-8-3-8-8V54c0-11 5-19 17-24Z" fill="#4c7a4a" stroke="#234023" stroke-width="3.5" stroke-linejoin="round"/><rect x="40" y="7" width="20" height="11" rx="3" fill="#b9864f" stroke="#6b451f" stroke-width="3"/><rect x="27" y="52" width="46" height="24" fill="#f0e2bd" stroke="#8c7443" stroke-width="2.5"/><path d="M36 60l28 9M36 69l28-9" stroke="#5b4a2b" stroke-width="3.5" stroke-linecap="round"/><path d="M34 47c1-6 4-9 9-12" fill="none" stroke="#a8cf9f" stroke-width="4" stroke-linecap="round"/>`,
  ancora: `<g fill="none" stroke="#223a4c" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"><path d="M50 31v52M33 43h34M17 58c2 17 15 27 33 27s31-10 33-27"/></g><circle cx="50" cy="21" r="9" fill="none" stroke="#223a4c" stroke-width="13"/>
    <g fill="none" stroke="#6d93ad" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"><path d="M50 31v52M33 43h34M17 58c2 17 15 27 33 27s31-10 33-27"/></g><circle cx="50" cy="21" r="9" fill="none" stroke="#6d93ad" stroke-width="6"/>`,
  papagaio: `<path d="M38 66C34 80 28 88 22 93c12 1 22-5 28-17Z" fill="#2f6fb0" stroke="#173b63" stroke-width="3" stroke-linejoin="round"/><path d="M40 17c17-9 38 2 38 25 0 21-13 36-32 38-13-4-20-18-18-34 1-13 4-23 12-29Z" fill="#d6373a" stroke="#7a1620" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M55 40c14 5 17 22 4 35-14 0-20-12-17-23 2-8 7-13 13-12Z" fill="#f0bd3a" stroke="#8f6212" stroke-width="3"/><path d="M34 22C22 21 15 29 18 42c7-1 12-4 14-9Z" fill="#3a3530" stroke="#1d1916" stroke-width="3" stroke-linejoin="round"/><circle cx="45" cy="29" r="8" fill="#fff6e4"/><circle cx="44" cy="29" r="3.6" fill="#1d1916"/>`,
  bussola: `<circle cx="50" cy="52" r="37" fill="#c08a35" stroke="#6b4412" stroke-width="3.5"/><circle cx="50" cy="52" r="27" fill="#f4ead0" stroke="#8a6224" stroke-width="3"/><path d="M42 12h16v8H42Z" fill="#c08a35" stroke="#6b4412" stroke-width="3" stroke-linejoin="round"/><path d="M66 34 55 57 45 47Z" fill="#c8303a"/><path d="M34 70 45 47 55 57Z" fill="#3c4c5a"/><circle cx="50" cy="52" r="4" fill="#6b4412"/>`,
  caveira: `<path d="M50 10c24 0 37 16 37 35 0 12-5 20-13 25v13c0 4-3 6-6 6H32c-3 0-6-2-6-6V70c-8-5-13-13-13-25 0-19 13-35 37-35Z" fill="#efe6d2" stroke="#5e5240" stroke-width="3.5" stroke-linejoin="round"/><path d="M22 38c3-10 10-17 20-19" fill="none" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="34" cy="49" rx="10.5" ry="11.5" fill="#2b2620"/><ellipse cx="66" cy="49" rx="10.5" ry="11.5" fill="#2b2620"/><path d="M50 57l6 12H44Z" fill="#2b2620"/><path d="M40 76v12M50 76v12M60 76v12" stroke="#5e5240" stroke-width="3.5" stroke-linecap="round"/>`,
  mapa: `<path d="M12 22c12 6 20 6 32 1s22-5 44 2v52c-20-7-31-6-43-1s-21 5-33-1Z" fill="#ecd7a4" stroke="#7c5b28" stroke-width="3.5" stroke-linejoin="round"/><path d="M24 62c6-12 14-4 20-14s15-9 20-6" fill="none" stroke="#7c5b28" stroke-width="4" stroke-dasharray="6 6" stroke-linecap="round"/><path d="M62 52l13 13M75 52 62 65" stroke="#c8303a" stroke-width="6" stroke-linecap="round"/><circle cx="25" cy="64" r="4" fill="#7c5b28"/>`,
  bau: `<path d="M12 47c0-20 9-29 22-29h32c13 0 22 9 22 29Z" fill="#8f5a2c" stroke="#4b2a10" stroke-width="3.5" stroke-linejoin="round"/><rect x="12" y="47" width="76" height="36" rx="4" fill="#7a4821" stroke="#4b2a10" stroke-width="3.5"/><path d="M28 19v64M72 19v64" stroke="#d9a33a" stroke-width="7"/><path d="M12 47h76" stroke="#d9a33a" stroke-width="6"/><rect x="41" y="40" width="18" height="20" rx="3" fill="#f0c45a" stroke="#7c5412" stroke-width="3"/><circle cx="50" cy="49" r="3" fill="#4b2a10"/>`,
}

const imagens = new Map<SimboloDoCassino, string>()

/** Quanto cada rastro pinta: o símbolo escuro pinta menos, para todos tirarem a mesma luz do vidro. Medido símbolo a símbolo. */
const FORCA_DO_RASTRO: Readonly<Record<SimboloDoCassino, number>> = {
  cereja: 0.32, limao: 0.8, sino: 0.4, ferradura: 0.38, bar: 0.46, sete: 0.3, diamante: 0.56, estrela: 0.74,
  moeda: 0.34, garrafa: 0.26, ancora: 0.25, papagaio: 0.34, bussola: 0.42, caveira: 0.52, mapa: 0.67, bau: 0.3,
}

/** A imagem do símbolo, sempre a mesma: quem compara a referência sabe se mudou. */
export function imagemDoSimbolo(simbolo: SimboloDoCassino): string {
  const pronta = imagens.get(simbolo)
  if (pronta !== undefined) return pronta
  const nova = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">${DESENHOS[simbolo]}</svg>`)}`
  imagens.set(simbolo, nova)
  return nova
}

const LADO_DO_RASTRO = 64
const rastros = new Map<SimboloDoCassino, string>()

/**
 * O símbolo de quem passa correndo: só o rastro claro da cor dele, coluna a coluna. A 21 símbolos por segundo, desenho nítido vira
 * pisca-pisca no vidro inteiro; o rastro quase não muda a luz de um para o outro. Enquanto não está pronto, vale o desenho nítido.
 */
export const rastroDoSimbolo = (simbolo: SimboloDoCassino): string => rastros.get(simbolo) ?? imagemDoSimbolo(simbolo)

/**
 * Pinta os rastros antes da primeira puxada, em pixels prontos: borrar com filtro na hora de trocar segurava a tela por mais de
 * 200 ms. Cada um some para cima e para baixo, porque na fita ele cobre duas casas e passa aos poucos para a cor vizinha
 * (`.cas-fita[data-corre]`).
 */
export async function prepararRastros(simbolos: readonly SimboloDoCassino[]): Promise<void> {
  for (const simbolo of simbolos) {
    if (rastros.has(simbolo)) continue
    const desenho = new Image()
    desenho.src = imagemDoSimbolo(simbolo)
    await desenho.decode()
    const tela = document.createElement('canvas')
    tela.width = tela.height = LADO_DO_RASTRO
    const c = tela.getContext('2d', { willReadFrequently: true })
    if (c === null) return
    c.drawImage(desenho, 0, 0, LADO_DO_RASTRO, LADO_DO_RASTRO)
    const pixels = c.getImageData(0, 0, LADO_DO_RASTRO, LADO_DO_RASTRO)
    esticarEmRastro(pixels.data, LADO_DO_RASTRO, FORCA_DO_RASTRO[simbolo])
    c.putImageData(pixels, 0, 0)
    rastros.set(simbolo, tela.toDataURL())
  }
}

/** Troca cada coluna pela cor média dela, forte no meio da altura e sumindo até as pontas. */
function esticarEmRastro(dados: Uint8ClampedArray, lado: number, forca: number): void {
  for (let x = 0; x < lado; x++) {
    const soma = [0, 0, 0, 0]
    for (let i = x * 4; i < dados.length; i += lado * 4) {
      for (let cor = 0; cor < 3; cor++) soma[cor] += dados[i + cor] * dados[i + 3]
      soma[3] += dados[i + 3]
    }
    if (soma[3] === 0) continue
    for (let y = 0; y < lado; y++) {
      const i = (y * lado + x) * 4
      for (let cor = 0; cor < 3; cor++) dados[i + cor] = soma[cor] / soma[3]
      dados[i + 3] = (soma[3] / lado) * forca * (1 - Math.abs((2 * (y + 0.5)) / lado - 1))
    }
  }
}
