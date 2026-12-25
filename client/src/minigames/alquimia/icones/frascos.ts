import { bola, chapa, cheio, COR, em, folha, giros, gota, L, linha, ponto, volta, bloco, bolhas, daCor, rolha, VIDRO_CHEIO, type Tinta } from './traco'

/** OS FRASCOS, as falhas e o pergaminho, desenhados por código. O que recebe `c` toma a cor da mistura. */

const BALAO = 'M103 46 V84 A79 79 0 1 0 153 84 V46 Z'
const boca = (x: number, y: number, w: number): string => bloco(x, y, w, 19, 9, COR.vidro)

/** A poção: o balão redondo com a rolha. */
export function pocao(c: Tinta): string {
  return cheio(BALAO, COR.vidro, VIDRO_CHEIO) + chapa('M63 140 Q95 126 128 140 T193 140 A67 67 0 1 1 63 140 Z', c[0]) + chapa('M66 176 A67 67 0 0 0 190 176 Q160 208 128 208 T66 176 Z', c[3])
    + linha('M65 140 Q95 127 128 140 T191 140', c[2], 7) + bolhas(c, [[150, 176, 10], [118, 192, 7], [166, 152, 6]]) + linha(BALAO, COR.vidro[1], L) + linha('M70 150 A60 60 0 0 1 98 108', '#ffffff', 9) + rolha(128, 10, 21, 38) + boca(93, 40, 70)
}

/** O frasco vazio: o mesmo balão, sem rolha e sem líquido. */
export function frascoVazio(): string {
  return cheio(BALAO, COR.vidro, VIDRO_CHEIO) + linha('M76 196 A66 66 0 0 0 180 196', COR.vidro[3], 7) + linha('M70 150 A60 60 0 0 1 98 108', '#ffffff', 9) + linha('M182 182 A60 60 0 0 0 188 156', '#ffffff', 6) + linha('M114 64 V80', '#ffffff', 6) + boca(93, 34, 70)
}

/** A água: o frasco em gota, com a tampa de vidro. */
export function agua(): string {
  const c = COR.agua
  const corpo = 'M110 60 V82 C110 108 46 130 46 180 C46 220 82 240 128 240 C174 240 210 220 210 180 C210 130 146 108 146 82 V60 Z'
  return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M66 150 Q96 138 128 150 T190 150 C196 160 199 170 199 180 C199 212 168 229 128 229 C88 229 57 212 57 180 C57 170 60 160 66 150 Z', c[0])
    + linha('M68 150 Q97 139 128 150 T188 150', c[2], 7) + `<g transform="translate(128 196) scale(.86)">${chapa('M0 -30 C-8 -14 -20 -4 -20 10 A20 20 0 0 0 20 10 C20 -4 8 -14 0 -30 Z', c[2])}</g>`
    + linha(corpo, COR.vidro[1], L) + linha('M66 172 Q72 144 100 124', '#ffffff', 9) + bola(128, 28, 19, COR.vidro) + ponto(121, 21, 6, '#ffffff') + boca(96, 48, 64)
}

/** O antídoto: o tubo alto e estreito, lacrado com cera, com a folha no rótulo. */
export function antidoto(c: Tinta): string {
  const corpo = 'M108 58 V78 C108 88 82 92 82 112 V222 Q82 242 102 242 H154 Q174 242 174 222 V112 C174 92 148 88 148 78 V58 Z'
  return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M93 118 Q110 110 128 118 T163 118 V220 Q163 231 152 231 H104 Q93 231 93 220 Z', c[0]) + linha('M95 118 Q111 111 128 118 T161 118', c[2], 6) + linha(corpo, COR.vidro[1], L)
    + cheio('M78 142 H178 V208 H78 Z', COR.papel) + em(128, 204, 0, folha(c), 0.84) + linha('M98 124 V132', '#ffffff', 7)
    + cheio('M100 20 Q100 10 110 10 H146 Q156 10 156 20 V60 Q156 78 148 78 Q141 78 141 64 Q134 64 134 74 Q134 88 126 88 Q118 88 118 72 Q118 64 111 64 Q108 72 104 72 Q100 70 100 60 Z', daCor('#b5413f')) + linha('M111 22 V46', '#f2a79b', 7)
}

/** O óleo: a galheta baixa, de bico e asa, com a gota grossa. */
export function oleo(c: Tinta): string {
  const corpo = 'M96 62 V98 C92 126 26 138 26 188 C26 228 56 240 88 240 H142 C174 240 204 228 204 188 C204 138 138 126 134 98 V62 Z'
  const asa = 'M140 76 C196 62 236 96 226 134 C220 158 204 164 190 160'
  return linha(asa, COR.vidro[1], 25) + linha(asa, COR.vidro[0], 9) + cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M47 158 Q80 146 114 158 T183 158 C190 167 193 177 193 188 C193 218 170 229 142 229 H88 C60 229 37 218 37 188 C37 177 40 167 47 158 Z', c[0])
    + linha('M49 158 Q81 147 114 158 T181 158', c[2], 7) + chapa('M44 206 Q114 224 186 206 C178 224 160 229 142 229 H88 C70 229 52 224 44 206 Z', c[3]) + linha(corpo, COR.vidro[1], L) + linha('M48 184 Q54 152 84 134', '#ffffff', 9)
    + cheio('M148 66 H92 L52 40 Q46 30 58 30 L100 42 H140 Q148 42 148 50 Z', COR.vidro) + rolha(122, 10, 16, 32) + em(28, 78, 0, gota(c), 0.72)
}

/** O tônico: a garrafa quadrada de farmácia, com o rótulo de duas setas para cima. */
export function tonico(c: Tinta): string {
  const corpo = 'M100 58 V84 H72 Q50 84 50 106 V220 Q50 242 72 242 H184 Q206 242 206 220 V106 Q206 84 184 84 H156 V58 Z'
  return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M61 112 Q94 102 128 112 T195 112 V220 Q195 231 184 231 H72 Q61 231 61 220 Z', c[0]) + linha('M63 112 Q95 103 128 112 T193 112', c[2], 7) + linha(corpo, COR.vidro[1], L)
    + cheio('M78 134 H178 V214 H78 Z', COR.papel) + linha('M104 172 L128 150 L152 172 M104 198 L128 176 L152 198', c[1], 17) + linha('M104 172 L128 150 L152 172 M104 198 L128 176 L152 198', c[0], 7) + linha('M66 128 V206', '#ffffff', 7)
    + bloco(88, 16, 80, 46, 9, COR.latao) + linha('M108 26 V52 M128 26 V52 M148 26 V52', COR.latao[3], 6) + linha('M98 28 V48', COR.latao[2], 6)
}

/** A bomba de gás: a esfera de vidro presa na corda, com o pavio e o gás que gira dentro. */
export function bombaDeGas(c: Tinta): string {
  const corda = (d: string): string => linha(d, COR.corda[1], 23) + linha(d, COR.corda[0], 10)
  return corda('M128 66 C128 44 146 46 150 30') + em(154, 18, 0, cheio('M0 -14 L6 -4 L17 0 L6 5 L0 16 L-6 5 L-17 0 L-6 -4 Z', COR.brasa), 0.9)
    + bola(128, 158, 84, c) + chapa('M50 176 A80 80 0 0 0 206 176 Q176 210 128 210 T50 176 Z', c[3]) + linha('M88 176 C86 140 128 122 152 142 C172 160 154 186 134 180 C118 174 124 156 136 160', c[2], 10)
    + corda('M56 114 C86 144 170 144 200 114') + corda('M52 196 C86 176 170 176 204 196') + linha('M62 156 A66 66 0 0 1 66 142', '#ffffff', 9)
    + bloco(98, 60, 60, 26, 9, COR.cortica) + linha('M108 69 H132', COR.cortica[2], 5)
    + linha('M36 92 C18 82 26 62 42 68 C54 74 46 86 40 80', c[1], 19) + linha('M36 92 C18 82 26 62 42 68 C54 74 46 86 40 80', c[2], 8) + linha('M214 78 C232 68 224 48 208 54', c[1], 19) + linha('M214 78 C232 68 224 48 208 54', c[2], 8)
}

/** O pó: o saquinho de pano aberto, com o monte aparecendo e um punhado no chão. */
export function poEmSaquinho(c: Tinta): string {
  const p = COR.pano
  return cheio('M48 116 C38 96 60 86 78 94 C96 76 160 76 178 94 C196 86 218 96 208 116 Z', [p[3], p[1], p[2], p[3]])
    + cheio('M62 118 C78 74 104 46 126 46 C150 46 178 76 194 118 Z', c) + linha('M92 90 Q104 68 122 62', c[2], 9) + ponto(146, 82, 5, c[3]) + ponto(130, 98, 5, c[3]) + ponto(162, 102, 5, c[3]) + ponto(112, 100, 4, c[2])
    + cheio('M44 114 C62 126 194 126 212 114 C214 134 202 146 190 152 C226 190 220 240 178 240 H78 C36 240 30 190 66 152 C54 146 42 134 44 114 Z', p) + linha('M64 206 Q62 182 82 164', p[2], 9) + linha('M112 172 Q106 196 112 216 M150 172 Q160 196 154 218', p[3], 7)
    + linha('M66 152 Q128 170 190 152', c[1], 21) + linha('M66 152 Q128 170 190 152', c[0], 9) + linha('M150 162 Q168 184 164 198 M156 160 Q184 174 190 188', c[1], 15) + linha('M150 162 Q168 184 164 198 M156 160 Q184 174 190 188', c[0], 5)
    + cheio('M196 240 C202 222 216 216 224 222 C236 224 244 232 246 240 Z', c)
}

/** A fumaça: o balão tapado às pressas com um pano, cheio de rolo cinza que escapa. */
export function fumaca(c: Tinta): string {
  const rolo = (x: number, y: number, r: number): string => bola(x, y, r, c, 7) + linha(`M${x - r * 0.5} ${y - r * 0.1} A${r * 0.55} ${r * 0.55} 0 0 1 ${x + r * 0.1} ${y - r * 0.55}`, c[2], 6)
  return cheio(BALAO, COR.vidro, VIDRO_CHEIO) + rolo(94, 176, 26) + rolo(160, 180, 28) + rolo(128, 200, 24) + rolo(122, 152, 27) + rolo(158, 140, 18)
    + linha(BALAO, COR.vidro[1], L) + linha('M70 150 A60 60 0 0 1 98 108', '#ffffff', 9)
    + linha('M96 44 C72 34 88 14 66 8 M160 42 C186 34 172 16 194 10', c[1], 19) + linha('M96 44 C72 34 88 14 66 8 M160 42 C186 34 172 16 194 10', c[0], 8)
    + cheio('M96 48 C100 26 156 26 160 48 L166 66 C146 74 110 74 90 66 Z', COR.pano) + linha('M112 40 L108 62 M130 37 V64 M146 41 L150 61', COR.pano[3], 5)
}

/** A gosma: o pote aberto que ela já encheu, e que escorre pela borda. */
export function gosma(c: Tinta): string {
  const pote = 'M62 92 H194 C202 128 206 200 190 232 Q186 242 172 242 H84 Q70 242 66 232 C50 200 54 128 62 92 Z'
  return cheio(pote, COR.vidro, VIDRO_CHEIO) + chapa('M66 104 H190 C198 140 200 198 184 226 Q180 232 170 232 H86 Q76 232 72 226 C56 198 58 140 66 104 Z', c[0]) + chapa('M62 190 Q128 226 194 190 C194 206 190 218 184 226 Q180 232 170 232 H86 Q76 232 72 226 C66 218 62 206 62 190 Z', c[3])
    + linha(pote, COR.vidro[1], L) + bolhas(c, [[104, 176, 9], [152, 192, 7], [146, 158, 11]]) + bloco(50, 78, 156, 22, 10, COR.vidro)
    + cheio('M58 84 C52 50 88 44 100 52 C112 30 154 32 160 54 C186 46 206 58 200 84 C202 104 196 126 188 126 C178 126 182 104 172 102 C160 100 164 146 150 146 C136 146 144 102 128 102 C112 102 120 124 108 124 C96 124 102 100 88 100 C74 100 80 168 68 168 C56 168 60 108 58 84 Z', c)
    + linha('M82 70 Q92 60 104 66 M136 52 Q146 48 152 56', c[2], 8)
}

/** O cheiro: o tubo que ninguém quer destampar, com os três fios que saem dele assim mesmo. */
export function cheiro(c: Tinta): string {
  const fio = (d: string): string => linha(d, c[1], 21) + linha(d, c[0], 9)
  const corpo = 'M92 132 H164 V206 A36 36 0 0 1 92 206 Z'
  return fio('M88 104 C66 90 96 70 74 50 C62 38 72 26 66 14') + fio('M128 100 C108 84 148 66 128 44 C118 32 132 22 128 10') + fio('M168 104 C190 90 160 70 182 50 C194 38 184 26 190 14')
    + cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M101 162 Q114 154 128 162 T155 162 V206 A27 27 0 0 1 101 206 Z', c[0]) + linha('M103 162 Q115 155 128 162 T153 162', c[2], 6) + bolhas(c, [[120, 190, 7], [140, 206, 6]])
    + linha(corpo, COR.vidro[1], L) + linha('M104 146 V152', '#ffffff', 7) + bloco(80, 114, 96, 22, 9, COR.vidro)
}

/** A luz engarrafada: a flor branca acesa dentro do vidro, com a alça de corda. */
export function luzEngarrafada(c: Tinta): string {
  const corpo = 'M84 78 H172 C196 104 204 140 204 172 C204 216 174 242 128 242 C82 242 52 216 52 172 C52 140 60 104 84 78 Z'
  const petala = cheio('M0 -10 C-22 -22 -24 -46 0 -62 C24 -46 22 -22 0 -10 Z', COR.branca)
  return linha('M88 62 C84 12 172 12 168 62', COR.corda[1], 19) + linha('M88 62 C84 12 172 12 168 62', COR.corda[0], 8)
    + cheio(corpo, COR.vidro, VIDRO_CHEIO) + `<circle cx="128" cy="164" r="66" fill="${c[2]}" opacity=".55"/><circle cx="128" cy="164" r="48" fill="${c[2]}"/>`
    + volta(128, 164, giros(6), petala) + bola(128, 164, 15, COR.amarelo, 7)
    + linha(corpo, COR.vidro[1], L) + linha('M70 168 Q72 130 90 104', '#ffffff', 9) + bloco(78, 58, 100, 24, 9, COR.latao) + linha('M94 68 H130', COR.latao[2], 5)
}

/** O pergaminho: a receita enrolada nas pontas, com a fita e o lacre. */
export function pergaminho(): string {
  const p = COR.papel
  const tinta = COR.miolo[0]
  return cheio('M62 44 H194 V212 H62 Z', p) + linha('M88 78 H168 M88 102 H158 M88 126 H168 M88 150 H138', tinta, 7) + em(168, 176, -18, folha(), 0.7)
    + cheio('M44 28 H212 Q226 28 226 44 Q226 60 212 60 H44 Q30 60 30 44 Q30 28 44 28 Z', p) + linha('M48 40 H150', p[2], 7) + cheio('M44 196 H212 Q226 196 226 212 Q226 228 212 228 H44 Q30 228 30 212 Q30 196 44 196 Z', p) + linha('M48 208 H150', p[2], 7)
    + cheio('M92 200 L80 244 L98 234 L110 246 L114 200 Z', daCor('#b5413f')) + bola(103, 204, 21, daCor('#b5413f')) + linha('M95 204 L101 210 L112 198', '#f2a79b', 6)
}
