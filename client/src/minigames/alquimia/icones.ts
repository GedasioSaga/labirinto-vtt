/**
 * OS ÍCONES DA ALQUIMIA no programa (docs/design/alquimia/ICONES.md): as quatro plantas e os dois frascos das receitas de hoje, em SVG
 * de 256 x 256 com fundo transparente. O desenho é o de `docs/design/alquimia/icones/icones.js`, que tem os outros nove
 * ingredientes e as outras quatro formas; receita nova traz para cá os que ela usa.
 *
 * Cor chapada, contorno no tom escuro do próprio material, um brilho. Não usa `id`, gradiente nem recorte: dá para pôr quantos
 * quiser na mesma página. Cada função devolve o MIOLO do SVG: quem monta a tela usa `svgDoIcone`, e o Acervo grava o miolo em PNG.
 */

/** [cheio, contorno, brilho, sombra] */
type Tinta = readonly string[]

export type NomeDoIcone = 'Flor Vitalis' | 'Raiz Purifica' | 'Lírio Amarelo' | 'Água' | 'Poção' | 'Antídoto'

/** O quadro em que os ícones foram desenhados. */
export const LADO_DO_DESENHO = 256

const COR = {
  folha: ['#6ea45a', '#2a4d2a', '#b8d994', '#4e8142'],
  vitalis: ['#ea808b', '#7a273a', '#fbc6c4', '#cc5b6e'],
  raiz: ['#e2d1a8', '#6a522e', '#fcf4da', '#bda574'],
  amarelo: ['#f1c840', '#7c5810', '#fff2ae', '#d29f26'],
  miolo: ['#8b5625', '#45260b', '#cb904d', '#693c16'],
  agua: ['#66b6e4', '#1c5280', '#d4f1fe', '#4191c6'],
  vidro: ['#c9dcda', '#4a6668', '#ffffff', '#9fbbba'],
  cortica: ['#c99c64', '#67421b', '#efce9d', '#a27640'],
  papel: ['#f0e6cb', '#7a6a48', '#fffaf0', '#d6c8a4'],
}
const L = 9
const cheio = (d: string, c: Tinta, extra = ''): string => `<path d="${d}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${L}" stroke-linejoin="round" ${extra}/>`
const chapa = (d: string, cor: string, extra = ''): string => `<path d="${d}" fill="${cor}" ${extra}/>`
const linha = (d: string, cor: string, w: number, extra = ''): string => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
const bola = (x: number, y: number, r: number, c: Tinta, w = L): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${w}"/>`
const ponto = (x: number, y: number, r: number, cor: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`
const bloco = (x: number, y: number, w: number, h: number, r: number, c: Tinta): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${L}"/>`
const em = (x: number, y: number, giro: number, s: string, k = 1): string => `<g transform="translate(${x} ${y}) rotate(${giro})${k === 1 ? '' : ` scale(${k})`}">${s}</g>`
const espelho = (s: string): string => `${s}<g transform="translate(256 0) scale(-1 1)">${s}</g>`
/** `s` repetido nos giros dados, em volta de (x, y). */
const volta = (x: number, y: number, giros: readonly number[], s: string | ((giro: number) => string)): string => giros.map((g) => em(x, y, g, typeof s === 'function' ? s(g) : s)).join('')
const giros = (n: number, de = 0): number[] => Array.from({ length: n }, (_, i) => de + (i * 360) / n)
const talo = (d: string, c = COR.folha): string => linha(d, c[1], 21) + linha(d, c[0], 8)
/** Uma folha que nasce na origem e aponta para cima. */
const folha = (c: Tinta = COR.folha): string => cheio('M0 0 C-24 -14 -26 -44 0 -66 C26 -44 24 -14 0 0 Z', c) + linha('M0 -10 V-44', c[1], 5) + linha('M-10 -26 Q-10 -38 -4 -46', c[2], 5)
/** Duas folhas no pé, uma de cada lado do talo. */
const duasFolhas = (y: number, abre = 62, k = 0.8, c = COR.folha): string => em(128, y, -abre, folha(c), k) + em(128, y, abre, folha(c), k)
const gota = (c: Tinta): string => cheio('M0 -34 C-8 -16 -22 -4 -22 12 A22 22 0 0 0 22 12 C22 -4 8 -16 0 -34 Z', c) + linha('M-10 14 A11 11 0 0 0 -2 23', c[2], 6)

/** Vida: quatro pétalas em forma de coração, armadas em cruz. */
function florVitalis(): string {
  const c = COR.vitalis
  const petala = cheio('M0 -6 C-18 -26 -52 -46 -46 -72 C-41 -94 -13 -95 0 -75 C13 -95 41 -94 46 -72 C52 -46 18 -26 0 -6 Z', c) + linha('M0 -34 V-52', c[3], 7)
  const brilhos = volta(128, 104, giros(4), (g) => (g === 0 || g === 270 ? linha('M-33 -66 Q-32 -80 -20 -81', c[2], 8) : linha('M33 -66 Q32 -80 20 -81', c[2], g === 90 ? 8 : 0)))
  return talo('M128 190 V244') + duasFolhas(236, 66, 0.86) + volta(128, 104, giros(4), petala) + brilhos + bola(128, 104, 19, COR.amarelo, 7) + ponto(122, 98, 5, COR.amarelo[2])
}

/** Purificação: a raiz clara de duas pernas, com a gota limpa que ela solta. */
function raizPurifica(): string {
  const c = COR.raiz
  const fio = (d: string) => linha(d, c[1], 19) + linha(d, c[0], 6)
  return em(128, 78, -50, folha(), 0.92) + em(128, 78, 50, folha(), 0.92) + em(128, 80, 0, folha(), 1.08)
    + fio('M90 122 C70 118 56 128 38 122') + fio('M166 132 C186 130 196 116 216 118') + fio('M92 168 C78 172 70 170 58 178')
    + cheio('M102 82 C78 98 74 128 84 150 C92 170 78 196 54 222 C48 232 60 238 70 231 C98 212 116 190 125 170 C136 194 156 218 190 235 C201 239 206 228 198 219 C174 194 164 172 171 148 C180 122 176 96 154 82 C140 72 116 72 102 82 Z', c)
    + linha('M100 108 Q114 116 130 110 M142 128 Q154 132 164 126 M94 142 Q106 150 118 146', c[3], 7)
    + linha('M92 126 Q88 110 100 98', c[2], 9)
    + em(128, 218, 0, gota(COR.agua), 0.8)
}

/** Contra venenos: o lírio de lado, com as pétalas viradas para fora e os estames à mostra. */
function lirioAmarelo(): string {
  const c = COR.amarelo
  const tras = cheio('M128 152 C92 124 80 74 90 24 C116 48 132 92 128 152 Z', [c[3], c[1], c[2], c[3]])
  const frente = cheio('M128 184 C92 178 66 148 56 112 C50 92 34 82 14 88 C20 56 58 48 82 72 C108 98 124 136 128 184 Z', c) + linha('M44 74 Q62 70 76 88', c[2], 8) + linha('M84 104 Q104 128 112 152', c[3], 6)
  const estame = (x: number, y: number) => linha(`M128 150 Q${(128 + x) / 2 + (x - 128) * 0.1} 104 ${x} ${y}`, c[1], 6) + `<ellipse cx="${x}" cy="${y - 5}" rx="7" ry="11" fill="${COR.miolo[0]}" stroke="${COR.miolo[1]}" stroke-width="4"/>`
  return talo('M128 200 V246') + em(128, 244, -58, folha(), 0.95) + espelho(tras) + cheio('M128 156 C100 110 104 54 128 12 C152 54 156 110 128 156 Z', c)
    + linha('M116 56 Q112 80 114 100', c[2], 7) + estame(106, 84) + estame(150, 84) + estame(128, 66) + espelho(frente)
    + cheio('M106 170 C112 196 120 208 128 214 C136 208 144 196 150 170 C142 184 134 190 128 192 C122 190 114 184 106 170 Z', COR.folha)
}

/** Mistura duas cores '#rrggbb': `t` = quanto da segunda. */
function misturar(a: string, b: string, t: number): string {
  const canal = (h: string, i: number): number => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return '#' + [0, 1, 2].map((i) => Math.round(canal(a, i) * (1 - t) + canal(b, i) * t).toString(16).padStart(2, '0')).join('')
}
/** As quatro cores de um líquido, tiradas de uma só: qualquer '#rrggbb' serve. */
const daCor = (cor: string): Tinta => [cor, misturar(cor, '#160f18', 0.62), misturar(cor, '#ffffff', 0.56), misturar(cor, '#160f18', 0.26)]
const VIDRO_CHEIO = 'fill-opacity=".34"'
const rolha = (x: number, y: number, l: number, h: number): string => cheio(`M${x - l} ${y} H${x + l} L${x + l * 0.84} ${y + h} H${x - l * 0.84} Z`, COR.cortica) + linha(`M${x - l * 0.55} ${y + 9} V${y + h - 12}`, COR.cortica[2], 5)
const bolhas = (c: Tinta, lista: readonly (readonly [number, number, number])[]): string => lista.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c[2]}" stroke-width="5"/>`).join('')
const BALAO = 'M103 46 V84 A79 79 0 1 0 153 84 V46 Z'
const boca = (x: number, y: number, w: number): string => bloco(x, y, w, 19, 9, COR.vidro)

/** A poção: o balão redondo com a rolha. */
function pocao(c: Tinta): string {
  return cheio(BALAO, COR.vidro, VIDRO_CHEIO) + chapa('M63 140 Q95 126 128 140 T193 140 A67 67 0 1 1 63 140 Z', c[0]) + chapa('M66 176 A67 67 0 0 0 190 176 Q160 208 128 208 T66 176 Z', c[3])
    + linha('M65 140 Q95 127 128 140 T191 140', c[2], 7) + bolhas(c, [[150, 176, 10], [118, 192, 7], [166, 152, 6]]) + linha(BALAO, COR.vidro[1], L) + linha('M70 150 A60 60 0 0 1 98 108', '#ffffff', 9) + rolha(128, 10, 21, 38) + boca(93, 40, 70)
}

/** A água: o frasco em gota, com a tampa de vidro. */
function agua(): string {
  const c = COR.agua
  const corpo = 'M110 60 V82 C110 108 46 130 46 180 C46 220 82 240 128 240 C174 240 210 220 210 180 C210 130 146 108 146 82 V60 Z'
  return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M66 150 Q96 138 128 150 T190 150 C196 160 199 170 199 180 C199 212 168 229 128 229 C88 229 57 212 57 180 C57 170 60 160 66 150 Z', c[0])
    + linha('M68 150 Q97 139 128 150 T188 150', c[2], 7) + `<g transform="translate(128 196) scale(.86)">${chapa('M0 -30 C-8 -14 -20 -4 -20 10 A20 20 0 0 0 20 10 C20 -4 8 -14 0 -30 Z', c[2])}</g>`
    + linha(corpo, COR.vidro[1], L) + linha('M66 172 Q72 144 100 124', '#ffffff', 9) + bola(128, 28, 19, COR.vidro) + ponto(121, 21, 6, '#ffffff') + boca(96, 48, 64)
}

/** O antídoto: o tubo alto e estreito, lacrado com cera, com a folha no rótulo. */
function antidoto(c: Tinta): string {
  const corpo = 'M108 58 V78 C108 88 82 92 82 112 V222 Q82 242 102 242 H154 Q174 242 174 222 V112 C174 92 148 88 148 78 V58 Z'
  return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M93 118 Q110 110 128 118 T163 118 V220 Q163 231 152 231 H104 Q93 231 93 220 Z', c[0]) + linha('M95 118 Q111 111 128 118 T161 118', c[2], 6) + linha(corpo, COR.vidro[1], L)
    + cheio('M78 142 H178 V208 H78 Z', COR.papel) + em(128, 204, 0, folha(c), 0.84) + linha('M98 124 V132', '#ffffff', 7)
    + cheio('M100 20 Q100 10 110 10 H146 Q156 10 156 20 V60 Q156 78 148 78 Q141 78 141 64 Q134 64 134 74 Q134 88 126 88 Q118 88 118 72 Q118 64 111 64 Q108 72 104 72 Q100 70 100 60 Z', daCor('#b5413f')) + linha('M111 22 V46', '#f2a79b', 7)
}

/** A cor do líquido quando ninguém diz outra. */
const COR_DO_FRASCO = { Poção: '#d2464e', Antídoto: '#5fa65a' } as const

const DESENHO: Readonly<Record<NomeDoIcone, (cor?: string) => string>> = {
  'Flor Vitalis': florVitalis,
  'Raiz Purifica': raizPurifica,
  'Lírio Amarelo': lirioAmarelo,
  Água: agua,
  Poção: (cor = COR_DO_FRASCO.Poção) => pocao(daCor(cor)),
  Antídoto: (cor = COR_DO_FRASCO.Antídoto) => antidoto(daCor(cor)),
}

export function ehIconeDaAlquimia(nome: string): nome is NomeDoIcone {
  return Object.hasOwn(DESENHO, nome)
}

/** O miolo do SVG. `cor` ('#rrggbb') só vale nos frascos cheios. */
export function mioloDoIcone(nome: NomeDoIcone, cor?: string): string {
  return DESENHO[nome](cor)
}

/** O SVG inteiro, para a página. Só desenho do código: nada do que alguém escreveu entra aqui. */
export function svgDoIcone(nome: NomeDoIcone, cor?: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LADO_DO_DESENHO} ${LADO_DO_DESENHO}">${mioloDoIcone(nome, cor)}</svg>`
}

/** O ícone como endereço de `<img>`: a tela não escreve HTML cru (guarda do repo público). */
export function urlDoIcone(nome: NomeDoIcone, cor?: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDoIcone(nome, cor))}`
}
