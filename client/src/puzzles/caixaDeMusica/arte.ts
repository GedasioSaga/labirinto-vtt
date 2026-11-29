/**
 * A ARTE DA CAIXA DE MÚSICA (29/11), toda nossa e em SVG, nas unidades do
 * quadro (1600 x 1000), como os outros puzzles. A base (`urlDaCaixaDeMusica`)
 * é a mesa, a tampa aberta com o forro de veludo e a folha da partitura, o
 * corpo da caixa, o poço do mecanismo, o tambor de latão (sem os pinos), o
 * bloco do pente e o vão da gaveta secreta. O que se mexe (os pinos, as lâminas, as
 * notas da partitura, a manivela e a frente da gaveta) é da tela, por cima.
 *
 * O tambor fica de pé: a altura são as lâminas do pente (a mais grave
 * embaixo) e a volta são os passos, da esquerda para a direita, como a
 * partitura; cada coluna da partitura fica em cima da coluna do tambor.
 * Nada de filtro de desfoque: as sombras são camadas translúcidas, que pintam
 * rápido. As URLs ficam em cache.
 */
import type { MaterialDaCaixaDeMusica } from '../tipos'

export const LARGURA_DO_QUADRO = 1600
export const ALTURA_DO_QUADRO = 1000
/** A coluna dos controles, à direita da caixa (a mesma dos outros puzzles). */
export const PAINEL = { x: 1296, y: 118, largura: 268 } as const

/** A caixa inteira (tampa aberta em cima, corpo embaixo) e as paredes dela. */
const CAIXA = { x: 20, y: 18, largura: 1236, altura: 962 } as const
const PAREDE = 30
/** A emenda das dobradiças entre a tampa e o corpo. */
const EMENDA_Y = 352
/**
 * O tambor: no máximo 948 de largo e 480 de alto; a coluna e a linha têm teto para a caixa pequena não virar botão gigante.
 * Com 948, a folha do tambor largo (12 e 16 passos) ainda sobra 34 de cada lado dentro do friso da tampa (com 1024, ela
 * passava do friso, e a pausa do último passo caía embaixo da barra final).
 */
const TAMBOR_LARGURA_MAX = 948
const COLUNA_MAX = 112
const TAMBOR_ALTURA_MAX = 480
const LINHA_MAX = 84
const TAMBOR_CENTRO_Y = 652
/** O pente à esquerda do tambor: o bloco e o comprimento das lâminas até a ponta, que encosta no tambor. */
const BLOCO_DO_PENTE = 44
const LAMINA = 78
/** A folha da partitura sobra isto de cada lado do tambor. */
const MARGEM_DA_FOLHA = 34
/** A folha não passa do friso de latão da tampa: no tambor largo (12 e 16 passos), a sobra da direita encolhe. */
const FOLGA_DO_FRISO = 18

export interface Retangulo {
  x: number
  y: number
  largura: number
  altura: number
}

export interface GeometriaDaCaixa {
  passos: number
  notas: number
  coluna: number
  linha: number
  /** A janela do tambor (onde ficam os furos). */
  tambor: Retangulo
  /** O bloco do pente (as lâminas vão dele até a borda do tambor). */
  pente: Retangulo
  /** A folha da partitura na tampa e a pauta dentro dela. */
  folha: Retangulo
  pauta: { y: number; espaco: number }
  /** O eixo da manivela, do lado direito da caixa, e a gaveta secreta, no meio da frente (abre quando a melodia bate). */
  manivela: { x: number; y: number; braco: number }
  gaveta: Retangulo
}

const cacheDaGeometria = new Map<string, GeometriaDaCaixa>()

/** Onde fica cada coisa para uma grade de `passos` x `notas`. */
export function geometriaDaCaixa(passos: number, notas: number): GeometriaDaCaixa {
  const chave = `${passos}x${notas}`
  const guardada = cacheDaGeometria.get(chave)
  if (guardada !== undefined) return guardada
  const coluna = Math.min(COLUNA_MAX, TAMBOR_LARGURA_MAX / passos)
  const linha = Math.min(LINHA_MAX, TAMBOR_ALTURA_MAX / notas)
  const largura = coluna * passos
  const altura = linha * notas
  // O mecanismo (pente + tambor) fica no meio do poço.
  const mecanismo = BLOCO_DO_PENTE + LAMINA + largura
  const xDoPente = CAIXA.x + PAREDE + (CAIXA.largura - 2 * PAREDE - mecanismo) / 2
  const tambor = { x: xDoPente + BLOCO_DO_PENTE + LAMINA, y: TAMBOR_CENTRO_Y - altura / 2, largura, altura }
  const folhaX = Math.max(CAIXA.x + PAREDE + FOLGA_DO_FRISO, tambor.x - MARGEM_DA_FOLHA)
  const folhaFim = Math.min(CAIXA.x + CAIXA.largura - PAREDE - FOLGA_DO_FRISO, tambor.x + largura + MARGEM_DA_FOLHA)
  const geometria: GeometriaDaCaixa = {
    passos,
    notas,
    coluna,
    linha,
    tambor,
    pente: { x: xDoPente, y: tambor.y - 10, largura: BLOCO_DO_PENTE, altura: altura + 20 },
    folha: { x: folhaX, y: 62, largura: folhaFim - folhaX, altura: 262 },
    pauta: { y: 146, espaco: 21 },
    manivela: { x: CAIXA.x + CAIXA.largura + 4, y: TAMBOR_CENTRO_Y, braco: 64 },
    gaveta: { x: CAIXA.x + CAIXA.largura / 2 - 150, y: CAIXA.y + CAIXA.altura - 56, largura: 300, altura: 40 },
  }
  cacheDaGeometria.set(chave, geometria)
  return geometria
}

interface Paleta {
  madeira: [string, string, string]
  veio: string
  veludo: [string, string]
  latao: [string, string, string]
  sombra: string
}

/** A nogueira é quente, com veludo verde-garrafa; o ébano é quase preto, com veludo cor de vinho. O latão é o mesmo. */
const PALETAS: Readonly<Record<MaterialDaCaixaDeMusica, Paleta>> = {
  nogueira: { madeira: ['#7a4e2c', '#5a3820', '#2e1c0f'], veio: 'rgba(28, 14, 6, 0.32)', veludo: ['#24402f', '#11241a'], latao: ['#f2d48a', '#c69a4c', '#6d4d1e'], sombra: 'rgba(0, 0, 0, 0.42)' },
  ebano: { madeira: ['#3a302b', '#221b18', '#0c0908'], veio: 'rgba(110, 90, 70, 0.16)', veludo: ['#5a2128', '#2a0d12'], latao: ['#f4dc9c', '#c9a052', '#6a4a1c'], sombra: 'rgba(0, 0, 0, 0.5)' },
}

function svg(conteudo: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARGURA_DO_QUADRO} ${ALTURA_DO_QUADRO}" preserveAspectRatio="none">${conteudo}</svg>`)}`
}

/** Os veios da madeira: linhas onduladas e finas, sempre as mesmas (sem sorteio, para a URL não mudar). */
function veios(r: Retangulo, cor: string, quantos: number): string {
  let caminhos = ''
  for (let i = 0; i < quantos; i++) {
    const y = r.y + ((i + 0.5) / quantos) * r.altura
    const onda = 3 + (i % 3) * 2
    caminhos += `<path d="M${r.x} ${y.toFixed(1)} C${(r.x + r.largura * 0.3).toFixed(1)} ${(y - onda).toFixed(1)} ${(r.x + r.largura * 0.62).toFixed(1)} ${(y + onda).toFixed(1)} ${r.x + r.largura} ${(y - onda * 0.4).toFixed(1)}" stroke="${cor}" stroke-width="${i % 4 === 0 ? 2.2 : 1.1}" fill="none"/>`
  }
  return caminhos
}

function retangulo(r: Retangulo, extra: string): string {
  return `<rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${r.largura.toFixed(1)}" height="${r.altura.toFixed(1)}" ${extra}/>`
}

/** As tachas de latão que prendem a folha. */
function tacha(x: number, y: number): string {
  return `<circle cx="${x}" cy="${y + 2}" r="9" fill="rgba(0,0,0,0.35)"/><circle cx="${x}" cy="${y}" r="8" fill="url(#cm-latao-bola)"/><circle cx="${x - 2.5}" cy="${y - 2.5}" r="2.4" fill="rgba(255,248,220,0.8)"/>`
}

function desenharCaixa(material: MaterialDaCaixaDeMusica, g: GeometriaDaCaixa, comPartitura: boolean): string {
  const p = PALETAS[material]
  const tampa: Retangulo = { x: CAIXA.x, y: CAIXA.y, largura: CAIXA.largura, altura: EMENDA_Y - CAIXA.y }
  const forro: Retangulo = { x: tampa.x + PAREDE, y: tampa.y + PAREDE, largura: tampa.largura - 2 * PAREDE, altura: tampa.altura - PAREDE - 12 }
  const corpo: Retangulo = { x: CAIXA.x, y: EMENDA_Y + 8, largura: CAIXA.largura, altura: CAIXA.y + CAIXA.altura - EMENDA_Y - 8 }
  const poco: Retangulo = { x: corpo.x + PAREDE, y: corpo.y + PAREDE - 6, largura: corpo.largura - 2 * PAREDE, altura: corpo.altura - 2 * PAREDE - 30 }
  const t = g.tambor
  const pente = g.pente
  const defs = `<defs>
    <radialGradient id="cm-mesa" cx="42%" cy="46%" r="78%"><stop offset="0" stop-color="#3a2a1e"/><stop offset="0.62" stop-color="#1c140e"/><stop offset="1" stop-color="#0a0705"/></radialGradient>
    <linearGradient id="cm-madeira" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.madeira[0]}"/><stop offset="0.55" stop-color="${p.madeira[1]}"/><stop offset="1" stop-color="${p.madeira[2]}"/></linearGradient>
    <linearGradient id="cm-veludo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.veludo[0]}"/><stop offset="1" stop-color="${p.veludo[1]}"/></linearGradient>
    <linearGradient id="cm-tambor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.latao[2]}"/><stop offset="0.16" stop-color="${p.latao[1]}"/><stop offset="0.4" stop-color="${p.latao[0]}"/><stop offset="0.58" stop-color="${p.latao[1]}"/><stop offset="0.9" stop-color="${p.latao[2]}"/><stop offset="1" stop-color="#3a2a10"/></linearGradient>
    <linearGradient id="cm-tampa-do-tambor" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${p.latao[2]}"/><stop offset="0.45" stop-color="${p.latao[0]}"/><stop offset="1" stop-color="${p.latao[2]}"/></linearGradient>
    <linearGradient id="cm-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5d646b"/><stop offset="0.5" stop-color="#b9c0c6"/><stop offset="1" stop-color="#6c737a"/></linearGradient>
    <radialGradient id="cm-latao-bola" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="${p.latao[0]}"/><stop offset="0.6" stop-color="${p.latao[1]}"/><stop offset="1" stop-color="${p.latao[2]}"/></radialGradient>
    <linearGradient id="cm-papel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#efe5cc"/><stop offset="0.7" stop-color="#e2d4b2"/><stop offset="1" stop-color="#cdb98f"/></linearGradient>
  </defs>`

  // A mesa e a sombra da caixa sobre ela.
  let s = `${defs}<rect width="${LARGURA_DO_QUADRO}" height="${ALTURA_DO_QUADRO}" fill="url(#cm-mesa)"/>`
  s += `<rect x="${CAIXA.x + 18}" y="${CAIXA.y + 26}" width="${CAIXA.largura}" height="${CAIXA.altura}" rx="18" fill="${p.sombra}"/>`
  s += `<rect x="${CAIXA.x + 8}" y="${CAIXA.y + 12}" width="${CAIXA.largura}" height="${CAIXA.altura}" rx="18" fill="${p.sombra}"/>`

  // A tampa aberta: a moldura de madeira, o forro de veludo e o friso de latão.
  s += retangulo(tampa, `rx="16" fill="url(#cm-madeira)"`)
  s += veios(tampa, p.veio, 9)
  s += retangulo(forro, `rx="8" fill="url(#cm-veludo)"`)
  s += retangulo({ x: forro.x + 10, y: forro.y + 10, largura: forro.largura - 20, altura: forro.altura - 20 }, `rx="5" fill="none" stroke="${p.latao[1]}" stroke-opacity="0.55" stroke-width="2"`)
  // A folha da partitura, presa por quatro tachas (ou a moldura vazia, quando ela está em outro lugar).
  const f = g.folha
  if (comPartitura) {
    s += retangulo({ x: f.x + 6, y: f.y + 8, largura: f.largura, altura: f.altura }, `fill="rgba(0,0,0,0.35)"`)
    s += retangulo(f, `fill="url(#cm-papel)"`)
    s += retangulo({ x: f.x + 14, y: f.y + 14, largura: f.largura - 28, altura: f.altura - 28 }, `fill="none" stroke="rgba(92,64,30,0.28)" stroke-width="1.5"`)
    s += `<path d="M${f.x + f.largura - 46} ${f.y} l46 0 0 40 z" fill="rgba(150,118,70,0.18)"/>`
    s += tacha(f.x + 16, f.y + 16) + tacha(f.x + f.largura - 16, f.y + 16) + tacha(f.x + 16, f.y + f.altura - 16) + tacha(f.x + f.largura - 16, f.y + f.altura - 16)
  } else {
    s += retangulo(f, `rx="4" fill="rgba(0,0,0,0.18)" stroke="${p.latao[1]}" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="10 8"`)
  }

  // As dobradiças na emenda.
  for (const x of [CAIXA.x + 180, CAIXA.x + CAIXA.largura - 240]) {
    s += `<rect x="${x}" y="${EMENDA_Y - 12}" width="60" height="30" rx="5" fill="url(#cm-tampa-do-tambor)"/><rect x="${x}" y="${EMENDA_Y + 1}" width="60" height="4" fill="rgba(0,0,0,0.35)"/>`
  }

  // O corpo: madeira, o poço forrado e a borda de latão.
  s += retangulo(corpo, `rx="16" fill="url(#cm-madeira)"`)
  s += veios(corpo, p.veio, 13)
  s += retangulo(poco, `rx="8" fill="url(#cm-veludo)"`)
  s += retangulo(poco, `rx="8" fill="none" stroke="rgba(0,0,0,0.5)" stroke-width="10"`)
  s += retangulo({ x: poco.x - 4, y: poco.y - 4, largura: poco.largura + 8, altura: poco.altura + 8 }, `rx="10" fill="none" stroke="${p.latao[1]}" stroke-opacity="0.6" stroke-width="2"`)

  // O tambor de pé: a sombra no veludo, o corpo com a curva da luz, as tampas de cima e de baixo e o eixo.
  s += `<ellipse cx="${(t.x + t.largura / 2).toFixed(1)}" cy="${(t.y + t.altura + 26).toFixed(1)}" rx="${(t.largura / 2 + 24).toFixed(1)}" ry="20" fill="rgba(0,0,0,0.45)"/>`
  s += retangulo(t, `fill="url(#cm-tambor)"`)
  // Os sulcos de cada lâmina (os riscos dos passos giram com o tambor: são da tela).
  for (let linha = 1; linha < g.notas; linha++) s += `<line x1="${t.x}" y1="${(t.y + linha * g.linha).toFixed(1)}" x2="${t.x + t.largura}" y2="${(t.y + linha * g.linha).toFixed(1)}" stroke="rgba(60,40,12,0.28)" stroke-width="1.2"/>`
  for (const [y, alto] of [[t.y - 16, 18], [t.y + t.altura - 2, 18]] as const) {
    s += `<rect x="${t.x - 10}" y="${y}" width="${t.largura + 20}" height="${alto}" rx="7" fill="url(#cm-tampa-do-tambor)"/>`
    s += `<rect x="${t.x - 10}" y="${y + alto - 4}" width="${t.largura + 20}" height="4" rx="2" fill="rgba(0,0,0,0.3)"/>`
  }
  // O eixo que sai do tambor até a manivela, por dentro da parede direita.
  s += `<rect x="${t.x + t.largura + 10}" y="${TAMBOR_CENTRO_Y - 9}" width="${CAIXA.x + CAIXA.largura - (t.x + t.largura + 10)}" height="18" fill="url(#cm-aco)"/>`
  s += `<rect x="${CAIXA.x + CAIXA.largura - 6}" y="${TAMBOR_CENTRO_Y - 22}" width="20" height="44" rx="6" fill="url(#cm-tampa-do-tambor)"/>`

  // O bloco do pente, de aço, aparafusado no poço (as lâminas vêm por cima, da tela).
  s += retangulo({ x: pente.x + 6, y: pente.y + 8, largura: pente.largura, altura: pente.altura }, `rx="5" fill="rgba(0,0,0,0.45)"`)
  s += retangulo(pente, `rx="5" fill="url(#cm-aco)"`)
  for (const y of [pente.y + 18, pente.y + pente.altura - 18]) s += `<circle cx="${pente.x + pente.largura / 2}" cy="${y}" r="7" fill="#4a5056"/><path d="M${pente.x + pente.largura / 2 - 5} ${y} h10" stroke="#2a2e33" stroke-width="2"/>`

  // O vão da gaveta secreta, no meio da frente: escuro, com o friso de latão (a frente da gaveta vem da tela, por cima).
  s += retangulo({ x: g.gaveta.x - 6, y: g.gaveta.y - 6, largura: g.gaveta.largura + 12, altura: g.gaveta.altura + 12 }, `rx="6" fill="#120b06" stroke="${p.latao[1]}" stroke-opacity="0.55" stroke-width="2"`)
  return s
}

const cacheDasCaixas = new Map<string, string>()

/** A base inteira da caixa (mesa, tampa, corpo, tambor e pente), em cache por material, grade e partitura. */
export function urlDaCaixaDeMusica(material: MaterialDaCaixaDeMusica, passos: number, notas: number, comPartitura: boolean): string {
  const chave = `${material}:${passos}x${notas}:${comPartitura ? 'p' : '-'}`
  const guardada = cacheDasCaixas.get(chave)
  if (guardada !== undefined) return guardada
  const url = svg(desenharCaixa(material, geometriaDaCaixa(passos, notas), comPartitura))
  cacheDasCaixas.set(chave, url)
  return url
}

/** A linha da lâmina `nota` no tambor (0 = a mais grave, embaixo). */
export function linhaDaNota(nota: number, notas: number): number {
  return notas - 1 - nota
}

/**
 * Onde a nota fica na pauta: a posição diatônica a partir do Dó (0 = Dó, 1 =
 * Ré...). A pentatônica pula o Fá e o Si. A pauta é escrita uma oitava abaixo
 * do som, como na partitura de glockenspiel: o Dó fica na linha suplementar
 * de baixo, e o Dó agudo, no terceiro espaço.
 */
export function degrauNaPauta(nota: number, escala: 'pentatonica' | 'maior'): number {
  const degraus = escala === 'pentatonica' ? [0, 1, 2, 4, 5] : [0, 1, 2, 3, 4, 5, 6, 7]
  return degraus[nota] ?? 0
}
