import { bola, chapa, cheio, COR, duasFolhas, em, espelho, folha, giros, gota, L, linha, ponto, talo, volta, type Tinta } from './traco'

/** AS QUINZE PLANTAS, desenhadas por código. Cada função devolve o miolo do SVG. */

/** Vida: quatro pétalas em forma de coração, armadas em cruz. */
export function florVitalis(): string {
  const c = COR.vitalis
  const petala = cheio('M0 -6 C-18 -26 -52 -46 -46 -72 C-41 -94 -13 -95 0 -75 C13 -95 41 -94 46 -72 C52 -46 18 -26 0 -6 Z', c) + linha('M0 -34 V-52', c[3], 7)
  const brilhos = volta(128, 104, giros(4), (g) => (g === 0 || g === 270 ? linha('M-33 -66 Q-32 -80 -20 -81', c[2], 8) : linha('M33 -66 Q32 -80 20 -81', c[2], g === 90 ? 8 : 0)))
  return talo('M128 190 V244') + duasFolhas(236, 66, 0.86) + volta(128, 104, giros(4), petala) + brilhos + bola(128, 104, 19, COR.amarelo, 7) + ponto(122, 98, 5, COR.amarelo[2])
}

/** Purificação: a raiz clara de duas pernas, com a gota limpa que ela solta. */
export function raizPurifica(): string {
  const c = COR.raiz
  const fio = (d: string): string => linha(d, c[1], 19) + linha(d, c[0], 6)
  return em(128, 78, -50, folha(), 0.92) + em(128, 78, 50, folha(), 0.92) + em(128, 80, 0, folha(), 1.08)
    + fio('M90 122 C70 118 56 128 38 122') + fio('M166 132 C186 130 196 116 216 118') + fio('M92 168 C78 172 70 170 58 178')
    + cheio('M102 82 C78 98 74 128 84 150 C92 170 78 196 54 222 C48 232 60 238 70 231 C98 212 116 190 125 170 C136 194 156 218 190 235 C201 239 206 228 198 219 C174 194 164 172 171 148 C180 122 176 96 154 82 C140 72 116 72 102 82 Z', c)
    + linha('M100 108 Q114 116 130 110 M142 128 Q154 132 164 126 M94 142 Q106 150 118 146', c[3], 7)
    + linha('M92 126 Q88 110 100 98', c[2], 9)
    + em(128, 218, 0, gota(COR.agua), 0.8)
}

/** Contra venenos: o lírio de lado, com as pétalas viradas para fora e os estames à mostra. */
export function lirioAmarelo(): string {
  const c = COR.amarelo
  const tras = cheio('M128 152 C92 124 80 74 90 24 C116 48 132 92 128 152 Z', [c[3], c[1], c[2], c[3]])
  const frente = cheio('M128 184 C92 178 66 148 56 112 C50 92 34 82 14 88 C20 56 58 48 82 72 C108 98 124 136 128 184 Z', c) + linha('M44 74 Q62 70 76 88', c[2], 8) + linha('M84 104 Q104 128 112 152', c[3], 6)
  const estame = (x: number, y: number): string => linha(`M128 150 Q${(128 + x) / 2 + (x - 128) * 0.1} 104 ${x} ${y}`, c[1], 6) + `<ellipse cx="${x}" cy="${y - 5}" rx="7" ry="11" fill="${COR.miolo[0]}" stroke="${COR.miolo[1]}" stroke-width="4"/>`
  return talo('M128 200 V246') + em(128, 244, -58, folha(), 0.95) + espelho(tras) + cheio('M128 156 C100 110 104 54 128 12 C152 54 156 110 128 156 Z', c)
    + linha('M116 56 Q112 80 114 100', c[2], 7) + estame(106, 84) + estame(150, 84) + estame(128, 66) + espelho(frente)
    + cheio('M106 170 C112 196 120 208 128 214 C136 208 144 196 150 170 C142 184 134 190 128 192 C122 190 114 184 106 170 Z', COR.folha)
}

/** Paralisia: o cipó que se enrola em espiral, com a neblina passando por ele. */
export function lianaDaNeblina(): string {
  const c = COR.liana
  const espiral = Array.from({ length: 34 }, (_, i) => {
    const t = i / 33
    const a = -0.9 + t * Math.PI * 3.3
    const r = 12 + 64 * t
    return `${(150 + r * Math.cos(a)).toFixed(1)} ${(94 + r * Math.sin(a)).toFixed(1)}`
  })
  const cipo = `M${espiral.join(' L')} C78 146 116 168 96 204 C86 224 60 236 26 238`
  const nevoa = (d: string): string => linha(d, COR.nevoa[1], 23) + linha(d, COR.nevoa[0], 12)
  return em(92, 40, -62, folha(c), 0.78) + em(214, 142, 118, folha(c), 0.72) + em(104, 176, 82, folha(c), 0.78) + em(66, 232, -20, folha(c), 0.8)
    + linha(cipo, c[1], 27) + linha(cipo, c[0], 13) + linha(`M${espiral.slice(15, 25).join(' L')}`, c[2], 5)
    + nevoa('M22 176 C46 160 62 190 88 176') + nevoa('M130 214 C152 196 172 226 196 210 C214 198 236 206 232 222 C228 234 214 230 216 220') + linha('M142 208 Q154 202 164 209', COR.nevoa[2], 5)
}

/** Energia e calor: o sol, com as pétalas em labareda. */
export function florSolar(): string {
  const c = COR.solar
  const labareda = (cor: Tinta): string => cheio('M-17 -30 C-24 -58 -14 -80 8 -102 C6 -82 26 -62 17 -30 Z', cor)
  const semente = giros(6).map((g) => ponto(Math.round(1280 + 150 * Math.cos((g * Math.PI) / 180)) / 10, Math.round(1080 + 150 * Math.sin((g * Math.PI) / 180)) / 10, 5, COR.miolo[2])).join('')
  return talo('M128 196 V246') + duasFolhas(242, 60, 0.74) + volta(128, 108, giros(9, 20), labareda([c[3], c[1], c[2], c[3]]))
    + `<g transform="translate(128 108) scale(.84) translate(-128 -108)">${volta(128, 108, giros(9), labareda(COR.amarelo))}</g>`
    + bola(128, 108, 36, COR.miolo) + semente + ponto(128, 108, 5, COR.miolo[2]) + linha('M103 100 A27 27 0 0 1 118 84', COR.miolo[2], 6)
}

/** Mente e percepção: as pétalas nascem do lado de fora de uma lua crescente, com a estrela no vão. */
export function florLunar(): string {
  const c = COR.lunar
  // As pétalas encurtam do meio da lua para as pontas dela: sem isso a flor vira uma engrenagem.
  const petala = (ponta: number): string => cheio(`M-22 -56 C-25 ${26 - ponta} -13 ${10 - ponta} 0 ${-ponta} C13 ${10 - ponta} 25 ${26 - ponta} 22 -56 Z`, [c[3], c[1], c[2], c[3]])
  const petalas = [[0, 108], [38, 105], [76, 98], [112, 88]].flatMap(([g, ponta]) => (g === 0 ? [[225, ponta]] : [[225 - g, ponta], [225 + g, ponta]]))
  return talo('M124 190 C122 212 126 230 128 246') + duasFolhas(242, 62, 0.76) + petalas.map(([g, ponta]) => em(134, 104, g, petala(ponta))).join('')
    + cheio('M123.4 32.8 A72 72 0 1 0 205.2 114.6 A58 58 0 1 1 123.4 32.8 Z', COR.lua) + linha('M82 132 A60 60 0 0 0 162 160', COR.lua[3], 9)
    + cheio('M170 30 C174 56 181 63 207 68 C181 73 174 80 170 106 C166 80 159 73 133 68 C159 63 166 56 170 30 Z', COR.branca) + ponto(216, 34, 7, c[2]) + ponto(232, 60, 5, c[2])
}

/** Sangue: a rosa cheia e escura, de talo com espinho, e a gota que cai. */
export function florRubra(): string {
  const c = COR.rubra
  const petala = cheio('M-34 -22 C-60 -56 -36 -90 0 -90 C36 -90 60 -56 34 -22 Z', c)
  return talo('M128 150 C130 190 124 214 128 246') + cheio('M136 206 L160 196 L139 222 Z', COR.folha) + em(130, 226, 66, folha(), 0.86) + volta(128, 96, giros(5, 36), petala)
    + volta(128, 96, [36, 324], linha('M-30 -58 Q-26 -74 -10 -76', c[2], 8))
    + cheio('M128 46 C164 42 182 72 176 102 C170 132 142 146 114 138 C84 130 72 102 82 76 C90 56 106 47 128 46 Z', [c[3], c[1], c[2], c[3]])
    + linha('M96 104 C92 76 116 62 138 68 C160 76 160 104 142 114 C124 122 108 108 114 94 C120 82 136 86 134 98', c[1], 8) + linha('M96 80 Q106 62 124 60', c[2], 7)
    + em(56, 206, 0, gota(c), 1.12)
}

/** Sono: a campânula que pende do talo, de olho fechado. */
export function florDoSono(): string {
  const c = COR.sono
  return em(190, 214, 118, folha(), 0.86) + em(188, 168, -52, folha(), 0.62) + talo('M188 246 C194 190 200 120 180 72 C162 30 104 24 98 64')
    + cheio('M98 58 C66 62 50 102 44 150 C40 166 28 176 16 180 C34 200 56 196 68 184 C80 200 116 200 128 184 C140 196 162 200 180 180 C168 176 156 166 152 150 C146 102 130 62 98 58 Z', c)
    + cheio('M98 48 C82 50 72 62 70 78 C80 74 88 76 98 84 C108 76 116 74 126 78 C124 62 114 50 98 48 Z', COR.folha)
    + linha('M66 126 Q98 154 130 126', c[1], 9) + linha('M78 138 L70 152 M98 142 V158 M118 138 L126 152', c[1], 7) + linha('M58 144 Q60 118 68 102', c[2], 8)
}

/** Despertar: a corneta que se abre, tocando. */
export function florDespertar(): string {
  const c = COR.despertar
  const boca = 'M128 60 C146 44 170 48 178 64 C202 62 220 78 212 96 C220 116 198 130 176 126 C162 140 142 140 128 130 C114 140 94 140 80 126 C58 130 36 116 44 96 C36 78 54 62 78 64 C86 48 110 44 128 60 Z'
  const toque = (d: string): string => linha(d, COR.amarelo[1], 21) + linha(d, COR.amarelo[0], 9)
  const corneta = cheio('M112 244 C116 200 108 158 62 112 H194 C148 158 140 200 144 244 Z', c) + linha('M96 142 Q112 172 118 206', c[2], 8) + linha('M150 160 Q142 180 140 206', c[3], 8)
    + cheio('M106 206 C108 226 110 240 114 254 H142 C146 240 148 226 150 206 C140 214 134 218 128 230 C122 218 116 214 106 206 Z', COR.folha)
    + cheio(boca, c) + linha('M58 88 Q62 76 78 76', c[2], 8)
    + `<ellipse cx="128" cy="96" rx="42" ry="19" fill="${c[1]}"/><ellipse cx="128" cy="101" rx="31" ry="12" fill="${COR.amarelo[0]}"/>`
    + toque('M128 32 V8') + toque('M72 36 L58 16') + toque('M184 36 L198 16')
  return `<g transform="translate(122 134) rotate(36) scale(.96) translate(-128 -128)">${corneta}</g>`
}

/** Contra o calor: pétalas de gota d'água, abertas em cima da folha que boia. */
export function florAquatica(): string {
  const c = COR.agua
  const v = COR.vitoriaRegia
  const petala = (g: number): string => cheio('M0 0 C-10 -32 -29 -56 -29 -82 A29 29 0 0 1 29 -82 C29 -56 10 -32 0 0 Z', c) + (g <= 0 ? linha('M-15 -80 A15 15 0 0 1 -4 -95', c[2], 8) : linha('M-13 -84 A14 14 0 0 1 -2 -97', c[2], 7))
  return cheio('M128 136 C190 136 240 158 240 188 C240 220 190 242 128 242 C66 242 16 220 16 188 C16 158 66 136 128 136 Z', v) + linha('M128 190 L44 204 M128 190 L82 230 M128 190 L174 230 M128 190 L212 204', v[3], 7) + linha('M34 180 Q46 160 78 152', v[2], 8)
    + volta(128, 188, [-74, 74], petala) + volta(128, 188, [-37, 37], petala) + em(128, 188, 0, petala(0), 1.16)
    + bola(128, 184, 17, COR.amarelo, 7) + ponto(122, 179, 4.5, COR.amarelo[2])
}

/** Resistência: a flor lapidada na rocha, cada pétala com a face clara e a escura. */
export function florDePedra(): string {
  const c = COR.pedra
  const petala = (g: number): string => {
    const claraNaEsquerda = g <= 180
    const [a, b] = claraNaEsquerda ? [c[2], c[3]] : [c[3], c[2]]
    return chapa('M0 -20 L-31 -54 L-22 -92 L0 -106 Z', a) + chapa('M0 -20 L31 -54 L22 -92 L0 -106 Z', b) + chapa('M0 -44 L-31 -54 L-22 -92 L0 -78 Z', c[0]) + chapa('M0 -44 L31 -54 L22 -92 L0 -78 Z', c[0], 'opacity=".55"')
      + linha('M0 -20 L-31 -54 L-22 -92 L0 -106 L22 -92 L31 -54 Z', c[1], L) + linha('M0 -30 V-102', c[1], 4)
  }
  const m = COR.liana
  return talo('M128 196 L122 220 L128 246', m) + cheio('M126 238 L88 228 L66 200 L104 204 Z', m) + cheio('M130 240 L166 232 L190 204 L152 206 Z', m) + volta(128, 112, giros(6), petala)
    + cheio('M128 82 L154 97 V127 L128 142 L102 127 V97 Z', c) + chapa('M128 87 L149 99 L128 112 L107 99 Z', c[2]) + chapa('M128 112 L149 99 V125 L128 137 Z', c[3]) + linha('M128 112 V136 M128 112 L107 99 M128 112 L149 99', c[1], 4)
}

/** Potencializa o que enfraquece: o cata-vento branco, de miolo roxo que sobe pelas pétalas. */
export function florBranca(): string {
  const c = COR.branca
  const v = COR.veneno
  const petala = cheio('M0 -4 C-38 -18 -54 -62 -20 -104 C-6 -88 44 -78 40 -40 C37 -18 18 -8 0 -4 Z', c) + linha('M2 -26 Q-4 -50 -10 -72', v[0], 7) + linha('M14 -28 Q18 -42 16 -56', v[2], 6) + linha('M-28 -44 Q-32 -62 -22 -80', c[3], 6)
  return talo('M128 184 C132 210 126 226 128 246') + duasFolhas(240, 64, 0.8) + volta(128, 110, giros(5), petala)
    + bola(128, 110, 23, v, 8) + ponto(128, 110, 8, v[1]) + linha('M113 104 A16 16 0 0 1 122 95', v[2], 5)
}

/** Concentração: o lírio-d'água azul, o da meditação, com o halo atrás. */
export function lirioAzul(): string {
  const c = COR.azul
  const petala = (cor: Tinta, brilho = false): string => cheio('M0 0 C-36 -38 -36 -98 0 -140 C36 -98 36 -38 0 0 Z', cor) + (brilho ? linha('M-14 -54 Q-16 -82 -4 -106', c[2], 8) : '')
  const escura = [c[3], c[1], c[2], c[3]]
  return `<circle cx="128" cy="100" r="82" fill="none" stroke="${c[1]}" stroke-width="17"/><circle cx="128" cy="100" r="82" fill="none" stroke="${c[2]}" stroke-width="7"/>`
    + em(128, 204, -30, petala(escura), 0.98) + em(128, 204, 30, petala(escura), 0.98) + em(128, 206, -84, petala(escura), 0.82) + em(128, 206, 84, petala(escura), 0.82)
    + em(128, 206, 0, petala(c), 1.04) + em(128, 210, -58, petala(c, true), 0.92) + em(128, 210, 58, petala(c), 0.92) + em(128, 212, -25, petala(c, true), 0.66) + em(128, 212, 25, petala(c), 0.66)
    + em(128, 214, 0, petala([c[2], c[1], c[2], c[3]]), 0.52)
    + linha('M42 232 H214', c[1], 19) + linha('M42 232 H214', COR.agua[0], 7)
}

/** Queimadura e volta à vida: as pétalas queimadas na ponta, a brasa ainda viva no miolo. */
export function florDeCinzas(): string {
  const c = COR.cinza
  const b = COR.brasa
  const petala = cheio('M-10 -18 C-34 -40 -40 -66 -30 -92 L-16 -78 L-8 -104 L4 -84 L18 -98 L22 -74 L34 -70 C36 -48 26 -30 10 -18 Z', c) + linha('M-28 -86 L-16 -71 L-7 -92 L5 -76 L16 -88 L20 -69 L30 -64', b[0], 7) + linha('M-2 -34 Q-6 -48 -4 -60', c[3], 6)
  const fagulha = (x: number, y: number, k: number): string => `<g transform="translate(${x} ${y}) scale(${k})">${cheio('M0 -15 L11 0 L0 15 L-11 0 Z', b)}</g>`
  return talo('M124 176 C126 206 132 226 128 246', c) + em(128, 238, -62, folha(c), 0.8) + volta(120, 118, giros(6, -60).filter((g) => g !== 60), petala)
    + bola(120, 118, 27, b) + ponto(120, 118, 12, b[2]) + linha('M103 112 A18 18 0 0 1 112 101', b[2], 6)
    + em(204, 62, 74, cheio('M-14 10 L-8 -14 L2 -4 L12 -16 L15 9 Z', c)) + fagulha(188, 24, 0.85) + fagulha(226, 100, 0.7) + fagulha(230, 34, 0.55)
}

/** Visão: a flor que olha. As pétalas são os cílios. */
export function florDoOlho(): string {
  const c = COR.olho
  const cilio = cheio('M-15 -40 C-20 -66 -12 -86 0 -104 C12 -86 20 -66 15 -40 Z', c)
  return talo('M128 176 V246') + duasFolhas(242, 60, 0.76) + volta(128, 112, [-78, 78, -52, 52, -26, 26, 0], cilio) + `<g transform="translate(128 112) scale(.86) translate(-128 -112)">${volta(128, 112, [128, 232, 154, 206, 180], cilio)}</g>`
    + volta(128, 112, [-52, -26, 0], linha('M-5 -64 Q-6 -78 0 -88', c[2], 6))
    + cheio('M18 114 C58 56 198 56 238 114 C198 172 58 172 18 114 Z', COR.esclera) + linha('M44 104 C70 78 100 72 124 72', COR.esclera[3], 6)
    + bola(128, 113, 37, COR.iris, 8) + volta(128, 113, giros(10), linha('M0 -20 V-28', COR.iris[3], 5)) + `<ellipse cx="128" cy="113" rx="11" ry="25" fill="${c[1]}"/>` + ponto(114, 97, 8, '#ffffff')
}
