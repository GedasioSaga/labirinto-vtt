/**
 * A ARTE DOS FIOS (28/11), toda nossa e em SVG: a parede de pedra das peças
 * giratórias e, nela, um painel elétrico de latão escovado (ou de ferro com
 * ferrugem) cravado de rebites, com a placa de baquelite e a grade; à esquerda,
 * o amperímetro (o ponteiro é da tela) e o cabo que entra no painel. No modo
 * girar cada casa é um soquete com quatro parafusos; no de pares, um ilhós de
 * latão por onde o fio passa. A base é uma imagem só, em cache por lado, modo e
 * metal; as peças, os fios, a corrente e as faíscas são da camada da tela.
 *
 * Unidades do quadro (1600 x 1000), como os outros puzzles.
 */
import { FILTROS_DA_PAREDE, parede } from '../giratorias/arte'
import type { MaterialDosFios, ModoDosFios } from '../tipos'

export const LARGURA_DO_QUADRO = 1600
export const ALTURA_DO_QUADRO = 1000
/** A grade no painel: o canto de cima à esquerda e o lado (quadrada), em unidades do quadro. */
export const GRADE = { x: 330, y: 60, lado: 880 } as const
/** A chapa do painel, em volta da grade. */
export const PLACA = { x: 282, y: 16, largura: 976, altura: 968 } as const
/** O amperímetro: o centro do ponteiro e o raio do mostrador. */
export const MOSTRADOR = { x: 150, y: 250, raio: 100 } as const
/** O ponteiro vai de -ANGULO (nada ligado) a +ANGULO (tudo ligado), em graus. */
export const ANGULO_DO_PONTEIRO = 58

/** O metal das peças e do painel. */
export const CORES_DO_METAL_DOS_FIOS: Readonly<Record<MaterialDosFios, { claro: string; meio: string; escuro: string; brilho: string; bloco: [string, string] }>> = {
  latao: { claro: '#e8c27a', meio: '#a97c35', escuro: '#4d3413', brilho: '#fff0c4', bloco: ['#4a3426', '#1d130d'] },
  ferro: { claro: '#c9ced4', meio: '#7d838b', escuro: '#2a2d31', brilho: '#f4f7fa', bloco: ['#3a3d42', '#151719'] },
}

/** Cada cor de fio: o isolante de pano, o claro e o escuro dele, e a luz da corrente (o halo e o miolo). */
export const CORES_DOS_FIOS_NA_TELA: readonly { isolante: string; claro: string; escuro: string; luz: string; miolo: string }[] = [
  { isolante: '#b8402e', claro: '#e0735e', escuro: '#5e1d14', luz: '#ff6a4f', miolo: '#ffe4dc' },
  { isolante: '#3d6fb8', claro: '#78a3e6', escuro: '#1b335a', luz: '#5aa2ff', miolo: '#e2efff' },
  { isolante: '#3f8f55', claro: '#76c28b', escuro: '#1b4426', luz: '#55e07c', miolo: '#e2ffe8' },
  { isolante: '#d1a43a', claro: '#f0cf78', escuro: '#6a4f12', luz: '#ffd24a', miolo: '#fff7d6' },
  { isolante: '#7f55b0', claro: '#ad8ad8', escuro: '#3a2156', luz: '#b98cff', miolo: '#f1e6ff' },
  { isolante: '#c96a2e', claro: '#ec9b62', escuro: '#5f2c0c', luz: '#ff9a4a', miolo: '#fff0e0' },
]
/** A corrente sem cor (as cores desligadas) e a do curto. */
export const LUZ_SEM_COR = { luz: '#ffc86b', miolo: '#fff6dc' } as const
export const LUZ_DO_CURTO = { luz: '#ff4a1c', miolo: '#fff1e6' } as const

const SVG = 'xmlns="http://www.w3.org/2000/svg"'

function emUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function num(valor: number): string {
  return String(Math.round(valor * 10) / 10)
}

/** A chapa: latão escovado (fios finos de luz) ou ferro com manchas de ferrugem, o degrau da borda e os rebites. */
function chapa(material: MaterialDosFios): string {
  const { x, y, largura, altura } = PLACA
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  const textura: string[] = []
  if (material === 'latao') {
    for (let i = 0; i < 120; i++) {
      const ly = y + 6 + i * ((altura - 12) / 120)
      textura.push(`<path d="M${x + 8},${num(ly)}H${x + largura - 8}" stroke="${i % 3 === 0 ? '#fff3cf' : '#3d2a0e'}" stroke-width="${i % 5 === 0 ? 1.4 : 0.8}" opacity="${num(0.05 + ((i * 37) % 7) * 0.012)}"/>`)
    }
  } else {
    const manchas = [
      [0.12, 0.18, 70],
      [0.82, 0.12, 54],
      [0.9, 0.7, 90],
      [0.2, 0.86, 64],
      [0.55, 0.95, 48],
      [0.04, 0.55, 40],
    ] as const
    for (const [fx, fy, r] of manchas) textura.push(`<circle cx="${num(x + fx * largura)}" cy="${num(y + fy * altura)}" r="${r}" fill="url(#fi-ferrugem)"/>`)
  }
  const rebites: string[] = []
  const passoX = (largura - 44) / 10
  const passoY = (altura - 44) / 10
  for (let i = 0; i <= 10; i++) {
    for (const [rx, ry] of [
      [x + 22 + i * passoX, y + 22],
      [x + 22 + i * passoX, y + altura - 22],
      [x + 22, y + 22 + i * passoY],
      [x + largura - 22, y + 22 + i * passoY],
    ]) {
      rebites.push(`<circle cx="${num(rx ?? 0)}" cy="${num((ry ?? 0) + 1.5)}" r="7.5" fill="#000" opacity="0.4"/><circle cx="${num(rx ?? 0)}" cy="${num(ry ?? 0)}" r="7" fill="url(#fi-rebite)"/>`)
    }
  }
  return [
    `<rect x="${x - 10}" y="${y - 4}" width="${largura + 20}" height="${altura + 18}" rx="14" fill="#000" opacity="0.55" filter="url(#grt-sombra)"/>`,
    `<rect x="${x}" y="${y}" width="${largura}" height="${altura}" rx="12" fill="url(#fi-chapa)"/>`,
    ...textura,
    `<rect x="${x + 3}" y="${y + 3}" width="${largura - 6}" height="${altura - 6}" rx="10" fill="none" stroke="${metal.brilho}" stroke-width="2" opacity="0.35"/>`,
    `<rect x="${x}" y="${y}" width="${largura}" height="${altura}" rx="12" fill="none" stroke="${metal.escuro}" stroke-width="3"/>`,
    ...rebites,
  ].join('')
}

/** A placa de baquelite com a grade: soquetes com parafusos (girar) ou ilhós de latão (pares). */
function grade(lado: number, modo: ModoDosFios, material: MaterialDosFios): string {
  const { x, y, lado: largura } = GRADE
  const passo = largura / lado
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  const partes: string[] = [
    `<rect x="${x - 18}" y="${y - 18}" width="${largura + 36}" height="${largura + 36}" rx="10" fill="#0b0806"/>`,
    `<rect x="${x - 14}" y="${y - 14}" width="${largura + 28}" height="${largura + 28}" rx="8" fill="url(#fi-baquelite)"/>`,
    `<path d="M${x - 14},${y + largura + 14}V${y - 14}H${x + largura + 14}" fill="none" stroke="#000" stroke-width="5" opacity="0.7"/>`,
    `<path d="M${x + largura + 14},${y - 14}V${y + largura + 14}H${x - 14}" fill="none" stroke="#6d5a4a" stroke-width="2" opacity="0.4"/>`,
  ]
  for (let linha = 0; linha < lado; linha++) {
    for (let coluna = 0; coluna < lado; coluna++) {
      const cx = x + coluna * passo
      const cy = y + linha * passo
      if (modo === 'girar') {
        const f = passo * 0.05
        const l = passo - f * 2
        partes.push(
          `<rect x="${num(cx + f)}" y="${num(cy + f)}" width="${num(l)}" height="${num(l)}" rx="${num(passo * 0.08)}" fill="#120c09"/>`,
          `<path d="M${num(cx + f)},${num(cy + f + l)}V${num(cy + f)}H${num(cx + f + l)}" fill="none" stroke="#000" stroke-width="3" opacity="0.8"/>`,
          `<path d="M${num(cx + f + l)},${num(cy + f)}V${num(cy + f + l)}H${num(cx + f)}" fill="none" stroke="#5a4a3d" stroke-width="1.5" opacity="0.5"/>`,
        )
        for (const [px, py] of [
          [0.14, 0.14],
          [0.86, 0.14],
          [0.14, 0.86],
          [0.86, 0.86],
        ] as const) {
          const sx = cx + px * passo
          const sy = cy + py * passo
          const r = Math.max(2.5, passo * 0.035)
          partes.push(`<circle cx="${num(sx)}" cy="${num(sy)}" r="${num(r)}" fill="url(#fi-rebite)"/><path d="M${num(sx - r * 0.7)},${num(sy)}H${num(sx + r * 0.7)}" stroke="${metal.escuro}" stroke-width="${num(r * 0.35)}"/>`)
        }
      } else {
        const r = passo * 0.13
        partes.push(
          `<rect x="${num(cx + 2)}" y="${num(cy + 2)}" width="${num(passo - 4)}" height="${num(passo - 4)}" rx="${num(passo * 0.06)}" fill="none" stroke="#000" stroke-width="2" opacity="0.45"/>`,
          `<circle cx="${num(cx + passo / 2)}" cy="${num(cy + passo / 2)}" r="${num(r)}" fill="#070504" stroke="url(#fi-anel)" stroke-width="${num(passo * 0.05)}"/>`,
        )
      }
    }
  }
  return partes.join('')
}

/** O amperímetro: o aro, o mostrador gasto, as marcas, a faixa vermelha do fim e o vidro; o cabo desce até a entrada do painel. */
function amperimetro(material: MaterialDosFios): string {
  const { x, y, raio } = MOSTRADOR
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  const ponto = (graus: number, r: number) => {
    const a = ((graus - 90) * Math.PI) / 180
    return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const
  }
  const arco = (de: number, ate: number, r: number) => {
    const [x1, y1] = ponto(de, r)
    const [x2, y2] = ponto(ate, r)
    return `M${num(x1)},${num(y1)}A${r},${r} 0 0 1 ${num(x2)},${num(y2)}`
  }
  const marcas: string[] = []
  for (let k = 0; k <= 12; k++) {
    const graus = -ANGULO_DO_PONTEIRO + (k * ANGULO_DO_PONTEIRO * 2) / 12
    const [x1, y1] = ponto(graus, raio * (k % 3 === 0 ? 0.66 : 0.74))
    const [x2, y2] = ponto(graus, raio * 0.84)
    marcas.push(`<path d="M${num(x1)},${num(y1)}L${num(x2)},${num(y2)}" stroke="#2a1d12" stroke-width="${k % 3 === 0 ? 3 : 1.6}" stroke-linecap="round"/>`)
  }
  return [
    // O cabo: sai de baixo do amperímetro e entra no painel por um prensa-cabo de latão.
    `<path d="M${x},${y + raio + 30}C${x},${y + raio + 220} ${PLACA.x - 120},${PLACA.y + 560} ${PLACA.x + 6},${PLACA.y + 600}" fill="none" stroke="#000" stroke-width="30" opacity="0.4" transform="translate(4 8)"/>`,
    `<path d="M${x},${y + raio + 30}C${x},${y + raio + 220} ${PLACA.x - 120},${PLACA.y + 560} ${PLACA.x + 6},${PLACA.y + 600}" fill="none" stroke="#2b1a12" stroke-width="26"/>`,
    `<path d="M${x},${y + raio + 30}C${x},${y + raio + 220} ${PLACA.x - 120},${PLACA.y + 560} ${PLACA.x + 6},${PLACA.y + 600}" fill="none" stroke="#6b4632" stroke-width="10" stroke-dasharray="7 5" opacity="0.6"/>`,
    `<path d="M${x - 5},${y + raio + 30}C${x - 5},${y + raio + 210} ${PLACA.x - 124},${PLACA.y + 552} ${PLACA.x + 6},${PLACA.y + 592}" fill="none" stroke="#c89a7a" stroke-width="2.5" opacity="0.35"/>`,
    `<rect x="${PLACA.x - 26}" y="${PLACA.y + 578}" width="40" height="44" rx="6" fill="url(#fi-bisel)" stroke="${metal.escuro}" stroke-width="2"/>`,
    `<rect x="${x - 22}" y="${y + raio + 6}" width="44" height="34" rx="6" fill="url(#fi-bisel)" stroke="${metal.escuro}" stroke-width="2"/>`,
    // O aro e o mostrador.
    `<circle cx="${x + 4}" cy="${y + 8}" r="${raio + 18}" fill="#000" opacity="0.45" filter="url(#grt-sombra)"/>`,
    `<circle cx="${x}" cy="${y}" r="${raio + 16}" fill="url(#fi-bisel)" stroke="${metal.escuro}" stroke-width="3"/>`,
    `<circle cx="${x}" cy="${y}" r="${raio + 4}" fill="none" stroke="${metal.brilho}" stroke-width="2" opacity="0.45"/>`,
    `<circle cx="${x}" cy="${y}" r="${raio}" fill="url(#fi-mostrador)"/>`,
    `<path d="${arco(-ANGULO_DO_PONTEIRO, ANGULO_DO_PONTEIRO, raio * 0.84)}" fill="none" stroke="#2a1d12" stroke-width="2"/>`,
    `<path d="${arco(ANGULO_DO_PONTEIRO - 18, ANGULO_DO_PONTEIRO, raio * 0.79)}" fill="none" stroke="#a8321f" stroke-width="7" opacity="0.85"/>`,
    ...marcas,
    `<path d="M${num(x - raio * 0.38)},${num(y + raio * 0.36)}H${num(x + raio * 0.38)}" stroke="#2a1d12" stroke-width="1.5" opacity="0.5"/>`,
    `<ellipse cx="${x - raio * 0.32}" cy="${y - raio * 0.42}" rx="${raio * 0.5}" ry="${raio * 0.24}" fill="#fff" opacity="0.13" transform="rotate(-28 ${x - raio * 0.32} ${y - raio * 0.42})"/>`,
  ].join('')
}

const cache = new Map<string, string>()

/** A parede com o painel, a grade e o amperímetro, no 16:10 do quadro (em cache por lado, modo e metal). */
export function urlDaBaseDosFios(lado: number, modo: ModoDosFios, material: MaterialDosFios): string {
  const chave = `${lado}:${modo}:${material}`
  const guardada = cache.get(chave)
  if (guardada !== undefined) return guardada
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  const chapaCores = material === 'latao' ? ['#d0a65c', '#9a7032', '#5e4119'] : ['#6a6f76', '#43474d', '#26282c']
  const svg = [
    `<svg ${SVG} viewBox="0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}" width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}">`,
    '<defs>',
    FILTROS_DA_PAREDE,
    `<linearGradient id="fi-chapa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${chapaCores[0]}"/><stop offset="0.55" stop-color="${chapaCores[1]}"/><stop offset="1" stop-color="${chapaCores[2]}"/></linearGradient>`,
    '<radialGradient id="fi-ferrugem" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#8a4a1e" stop-opacity="0.55"/><stop offset="0.6" stop-color="#6a3815" stop-opacity="0.25"/><stop offset="1" stop-color="#6a3815" stop-opacity="0"/></radialGradient>',
    '<linearGradient id="fi-baquelite" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2e2018"/><stop offset="0.6" stop-color="#1e1510"/><stop offset="1" stop-color="#140e0a"/></linearGradient>',
    `<radialGradient id="fi-rebite" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="${metal.brilho}"/><stop offset="0.45" stop-color="${metal.meio}"/><stop offset="1" stop-color="${metal.escuro}"/></radialGradient>`,
    `<linearGradient id="fi-anel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${metal.brilho}"/><stop offset="0.5" stop-color="${metal.meio}"/><stop offset="1" stop-color="${metal.escuro}"/></linearGradient>`,
    `<radialGradient id="fi-bisel" cx="0.38" cy="0.32" r="0.8"><stop offset="0" stop-color="${metal.brilho}"/><stop offset="0.35" stop-color="${metal.claro}"/><stop offset="0.75" stop-color="${metal.meio}"/><stop offset="1" stop-color="${metal.escuro}"/></radialGradient>`,
    '<radialGradient id="fi-mostrador" cx="0.45" cy="0.4" r="0.7"><stop offset="0" stop-color="#f3e8cc"/><stop offset="0.75" stop-color="#e0cfa6"/><stop offset="1" stop-color="#b39b6c"/></radialGradient>',
    '</defs>',
    parede(),
    chapa(material),
    grade(lado, modo, material),
    amperimetro(material),
    '</svg>',
  ].join('')
  const url = emUrl(svg)
  cache.set(chave, url)
  return url
}
