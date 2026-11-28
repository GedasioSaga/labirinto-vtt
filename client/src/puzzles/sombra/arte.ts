/**
 * A ARTE DA SOMBRA PROJETADA (28/11), toda nossa e em SVG: a parede de pedra
 * das peças giratórias, apagada (a sala é escura; quem acende é o lampião), a
 * moldura lavrada na pedra onde a figura precisa aparecer, o bilhete com a
 * figura, a bancada de madeira com um trilho por fileira e o lampião.
 *
 * As figuras de fábrica são silhuetas numa caixa de 100 x 100 e cobrem a
 * largura toda: cada recorte é uma faixa vertical dela, e nenhuma faixa sai
 * vazia. Unidades do quadro (1600 x 1000), como os outros puzzles; as URLs
 * ficam em cache.
 */
import { FILTROS_DA_PAREDE, parede } from '../giratorias/arte'
import { CASAS_DA_LUZ, CASAS_DO_TRILHO } from '../tipos'
import type { FiguraDaSombra, MaterialDaSombra } from '../tipos'

export const LARGURA_DO_QUADRO = 1600
export const ALTURA_DO_QUADRO = 1000

/** Onde a figura fecha na parede (a moldura), em unidades do quadro. */
export const MOLDURA = { x: 610, y: 64, lado: 372 } as const
/** O bilhete com a figura pronta, à direita da moldura. */
export const BILHETE = { x: 1150, y: 110, largura: 236, altura: 286 } as const
/** A bancada: a borda de cima, o meio dos trilhos e o passo entre as casas. */
export const BANCADA_Y = 588
export const MEIO_X = 800
export const PASSO_NA_BANCADA = 132
/** A base (o pé) do recorte em cada fileira: 0 = a do fundo. */
export const PE_DA_FILEIRA: readonly number[] = [650, 712, 774, 836]
/** O trilho do lampião, na frente de tudo: o lampião fica abaixo da fileira da frente e não cobre recorte nenhum. */
export const TRILHO_DA_LUZ_Y = 958
/** O tamanho do recorte na bancada, em relação à sombra dele (pequeno o bastante para o de trás aparecer por cima do da frente). */
export const ESCALA_DO_RECORTE = 0.27

/** As silhuetas (caixa 100 x 100, y para baixo), cada uma tocando as duas bordas. */
export const SILHUETAS: Readonly<Record<Exclude<FiguraDaSombra, 'imagem'>, string>> = {
  corvo: [
    'M0 79C24 74 60 83 100 76L100 84C60 91 24 81 0 87Z',
    'M60 83L73 95L70 96L58 85Z',
    'M27 59C26 45 42 38 57 41C68 43 74 51 72 60C70 68 58 72 45 70C34 68 28 65 27 59Z',
    'M55 44C57 35 63 30 70 31C77 32 80 38 78 44C76 50 68 52 62 51Z',
    'M76 38L93 42L77 45Z',
    'M30 57L6 70L11 62L1 63L27 50Z',
    'M45 69L43 80L46 80L49 70Z',
    'M55 69L56 80L59 80L59 69Z',
  ].join(''),
  gato: [
    'M0 80H100V100H0Z',
    'M33 81C27 66 31 50 43 44C53 40 63 45 66 57C69 69 67 77 63 81Z',
    'M36 35A13 13 0 1 1 62 35A13 13 0 1 1 36 35Z',
    'M37 31L39 13L49 25Z',
    'M61 31L59 13L50 25Z',
    'M62 79C79 81 90 73 88 60C87 53 81 51 78 56C83 58 83 67 76 71C69 74 64 73 59 75Z',
  ].join(''),
  lobo: [
    'M0 100L0 83C12 75 26 78 35 71C47 64 63 69 73 75C85 79 94 77 100 81L100 100Z',
    'M29 74C27 59 33 47 44 41L53 39C59 45 61 58 58 74Z',
    'M43 45C42 34 47 26 53 21L56 11L59 19C65 14 72 8 79 4L82 7C77 15 71 21 65 25C63 32 59 40 52 45Z',
    'M51 24L49 11L57 19Z',
    'M30 72C19 72 10 68 5 59C12 64 21 64 30 64Z',
  ].join(''),
  chave: [
    'M3 50A17 17 0 1 1 37 50A17 17 0 1 1 3 50ZM12 50A8 8 0 1 0 28 50A8 8 0 1 0 12 50Z',
    'M35 46H91V54H35Z',
    'M41 41H45V59H41ZM48 42H51V58H48Z',
    'M75 54H93V71H86V62H82V69H75Z',
    'M90 44L99 50L90 56Z',
  ].join(''),
}

const SVG = 'xmlns="http://www.w3.org/2000/svg"'

function emUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function n(valor: number): string {
  return String(Math.round(valor * 10) / 10)
}

/** O x de uma casa do trilho (0 a 6) ou do lampião (0 a 4) na bancada. */
export function xDaCasa(casa: number, total: number): number {
  return MEIO_X + (casa - (total - 1) / 2) * PASSO_NA_BANCADA
}

/** As cores do recorte: a face que o lampião acende, a sombra dela e o fio da borda. */
export const CORES_DO_RECORTE: Readonly<Record<MaterialDaSombra, { claro: string; escuro: string; borda: string }>> = {
  madeira: { claro: '#b07a46', escuro: '#5b3a20', borda: '#f0c48a' },
  ferro: { claro: '#8d939b', escuro: '#3a3e45', borda: '#e4e8ee' },
}

/** O trilho de uma fileira: o sulco na madeira e as marcas das casas. */
function trilho(y: number, total: number, largura: number): string {
  const x0 = xDaCasa(0, total) - 48
  const x1 = xDaCasa(total - 1, total) + 48
  const marcas = Array.from({ length: total }, (_, casa) => {
    const x = xDaCasa(casa, total)
    return `<rect x="${n(x - 2)}" y="${n(y - 9)}" width="4" height="18" rx="1.5" fill="#1a0f07" opacity=".7"/><rect x="${n(x - 1)}" y="${n(y - 8)}" width="1.4" height="16" fill="#d9a86a" opacity=".35"/>`
  }).join('')
  return [
    `<rect x="${n(x0)}" y="${n(y - largura / 2)}" width="${n(x1 - x0)}" height="${largura}" rx="${largura / 2}" fill="#140b05"/>`,
    `<rect x="${n(x0)}" y="${n(y - largura / 2)}" width="${n(x1 - x0)}" height="${largura}" rx="${largura / 2}" fill="none" stroke="#000" stroke-width="2" opacity=".55"/>`,
    `<path d="M${n(x0 + 6)} ${n(y + largura / 2 + 1.5)}H${n(x1 - 6)}" stroke="#e2b277" stroke-width="1.5" opacity=".35"/>`,
    marcas,
  ].join('')
}

function svgDaBase(pecas: number, luzMove: boolean): string {
  const { x, y, lado } = MOLDURA
  const fileiras = PE_DA_FILEIRA.slice(PE_DA_FILEIRA.length - pecas)
  // Os veios do tampo: traços longos e ondulados, de um lado ao outro.
  let veios = ''
  for (let i = 0; i < 26; i++) {
    const yy = BANCADA_Y + 18 + i * 15
    const onda = 3 + ((i * 7) % 5)
    veios += `M0 ${yy}C400 ${yy - onda} 900 ${yy + onda} 1600 ${yy - 1}`
  }
  return [
    `<svg ${SVG} viewBox="0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}" width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}">`,
    '<defs>',
    FILTROS_DA_PAREDE,
    '<linearGradient id="sb-tampo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2e18"/><stop offset=".12" stop-color="#3a2312"/><stop offset="1" stop-color="#1c1009"/></linearGradient>',
    '<linearGradient id="sb-borda" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a32"/><stop offset="1" stop-color="#3b2413"/></linearGradient>',
    '<linearGradient id="sb-papel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9dcc0"/><stop offset=".6" stop-color="#d8c6a1"/><stop offset="1" stop-color="#bfa77d"/></linearGradient>',
    '</defs>',
    parede(),
    // A sala é escura: a parede só aparece onde o lampião alcança (a luz é uma camada da tela, que corre com ele).
    `<rect width="${LARGURA_DO_QUADRO}" height="${BANCADA_Y}" fill="#07090c" opacity=".72"/>`,
    // A moldura lavrada na pedra: o rebaixo, a luz na aresta de baixo e a sombra na de cima.
    `<rect x="${x - 22}" y="${y - 22}" width="${lado + 44}" height="${lado + 44}" rx="6" fill="none" stroke="#000" stroke-width="16" opacity=".35"/>`,
    `<rect x="${x - 14}" y="${y - 14}" width="${lado + 28}" height="${lado + 28}" rx="4" fill="none" stroke="#6b6256" stroke-width="5" opacity=".55"/>`,
    `<path d="M${x - 16} ${y + lado + 16}H${x + lado + 16}V${y - 16}" fill="none" stroke="#a39682" stroke-width="2" opacity=".5"/>`,
    `<path d="M${x - 16} ${y + lado + 16}V${y - 16}H${x + lado + 16}" fill="none" stroke="#000" stroke-width="3" opacity=".6"/>`,
    `<rect x="${x}" y="${y}" width="${lado}" height="${lado}" fill="#cfc2a8" opacity=".05"/>`,
    // O bilhete preso na pedra: o papel, o prego e a legenda (a figura vai por cima, na tela).
    `<g transform="rotate(-2.5 ${BILHETE.x + BILHETE.largura / 2} ${BILHETE.y + BILHETE.altura / 2})">`,
    `<rect x="${BILHETE.x + 7}" y="${BILHETE.y + 10}" width="${BILHETE.largura}" height="${BILHETE.altura}" fill="#000" opacity=".45"/>`,
    `<rect x="${BILHETE.x}" y="${BILHETE.y}" width="${BILHETE.largura}" height="${BILHETE.altura}" fill="url(#sb-papel)"/>`,
    `<path d="M${BILHETE.x} ${BILHETE.y + BILHETE.altura}l18 -12l14 12l20 -9l16 9l22 -7l18 7l26 -10l22 10l18 -6l22 6l20 -8l20 8V${BILHETE.y + BILHETE.altura + 2}H${BILHETE.x}Z" fill="#000" opacity=".12"/>`,
    `<circle cx="${BILHETE.x + BILHETE.largura / 2}" cy="${BILHETE.y + 14}" r="6" fill="#2b2622"/><circle cx="${BILHETE.x + BILHETE.largura / 2 - 1.5}" cy="${BILHETE.y + 12.5}" r="2" fill="#8c8174"/>`,
    `<text x="${BILHETE.x + BILHETE.largura / 2}" y="${BILHETE.y + BILHETE.altura - 22}" text-anchor="middle" font-family="Georgia, serif" font-size="19" font-style="italic" fill="#3d2b18" opacity=".85">a sombra certa</text>`,
    '</g>',
    // A bancada: a borda de cima com a luz, o tampo com veio e os trilhos.
    `<rect x="0" y="${BANCADA_Y}" width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO - BANCADA_Y}" fill="url(#sb-tampo)"/>`,
    `<path d="${veios}" fill="none" stroke="#120904" stroke-width="1.6" opacity=".35"/>`,
    `<rect x="0" y="${BANCADA_Y - 10}" width="${LARGURA_DO_QUADRO}" height="16" fill="url(#sb-borda)"/>`,
    `<path d="M0 ${BANCADA_Y - 9}H${LARGURA_DO_QUADRO}" stroke="#e7b77a" stroke-width="2" opacity=".45"/>`,
    `<rect x="0" y="${BANCADA_Y + 6}" width="${LARGURA_DO_QUADRO}" height="26" fill="#000" opacity=".35"/>`,
    fileiras.map((pe) => trilho(pe + 6, CASAS_DO_TRILHO, 12)).join(''),
    luzMove ? trilho(TRILHO_DA_LUZ_Y + 18, CASAS_DA_LUZ, 16) : `<ellipse cx="${MEIO_X}" cy="${TRILHO_DA_LUZ_Y + 18}" rx="70" ry="13" fill="#140b05"/>`,
    '</svg>',
  ].join('')
}

const bases = new Map<string, string>()

/** A parede apagada, a moldura, o bilhete e a bancada com os trilhos. */
export function urlDaBaseDaSombra(pecas: number, luzMove: boolean): string {
  const chave = `${pecas}|${luzMove ? 1 : 0}`
  const pronta = bases.get(chave)
  if (pronta !== undefined) return pronta
  const url = emUrl(svgDaBase(pecas, luzMove))
  bases.set(chave, url)
  return url
}

let lampiao: string | null = null

/**
 * O lampião (caixa 100 x 150, a base embaixo): o pé de latão, a gaiola de
 * ferro, o vidro com o brilho da chama e a alça. A chama mesma é uma camada da
 * tela, que tremula.
 */
export function urlDoLampiao(): string {
  if (lampiao !== null) return lampiao
  lampiao = emUrl(
    [
      `<svg ${SVG} viewBox="0 0 100 150">`,
      '<defs>',
      '<linearGradient id="l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a3c17"/><stop offset=".35" stop-color="#e7c46e"/><stop offset=".55" stop-color="#b98a3a"/><stop offset="1" stop-color="#4a3112"/></linearGradient>',
      '<radialGradient id="v" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#ffe9b0" stop-opacity=".95"/><stop offset=".45" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#7a3d10" stop-opacity=".25"/></radialGradient>',
      '<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1b1d21"/><stop offset=".4" stop-color="#5d636c"/><stop offset="1" stop-color="#15171a"/></linearGradient>',
      '</defs>',
      '<path d="M50 4C40 4 34 10 34 18" fill="none" stroke="url(#f)" stroke-width="4" stroke-linecap="round"/><path d="M50 4C60 4 66 10 66 18" fill="none" stroke="url(#f)" stroke-width="4" stroke-linecap="round"/>',
      '<path d="M30 30L36 18H64L70 30Z" fill="url(#l)"/><rect x="27" y="29" width="46" height="6" rx="2" fill="url(#f)"/>',
      '<path d="M31 35H69L72 112H28Z" fill="url(#v)"/>',
      '<path d="M37 37C35 60 35 86 37 108" fill="none" stroke="#fff6dc" stroke-width="2.2" opacity=".55"/>',
      '<g fill="url(#f)"><rect x="28" y="34" width="5" height="80" rx="1.5"/><rect x="67" y="34" width="5" height="80" rx="1.5"/><rect x="47.5" y="34" width="5" height="80" rx="1.5" opacity=".55"/></g>',
      '<path d="M22 112H78L84 126H16Z" fill="url(#l)"/><rect x="13" y="125" width="74" height="10" rx="3" fill="url(#l)"/><rect x="18" y="134" width="64" height="8" rx="3" fill="#2a1a0a"/>',
      '<path d="M24 114H76" stroke="#fff0c0" stroke-width="1.5" opacity=".6"/>',
      '</svg>',
    ].join(''),
  )
  return lampiao
}
