/**
 * ÍCONES DA ALQUIMIA (22/12/2026): os 15 ingredientes, a água, as 6 formas de frasco cheio e o frasco vazio, em SVG de
 * 256 x 256 com fundo transparente. O traço é o dos ícones de item do esgoto, que o dono aprovou: cor chapada, contorno
 * no tom escuro do próprio material, um brilho, poucas linhas de dentro.
 *
 * Cada flor se reconhece pela SILHUETA antes da cor, e a silhueta conta o tema: a Vitalis é uma cruz de quatro corações,
 * a do Sono pende do talo de olho fechado, a Despertar é uma corneta, a de Pedra é lapidada, a do Olho olha de volta.
 *
 * O arquivo cria o global `IconesDaAlquimia`: na página por uma tag script comum, no Node ou no Vite por um import dele.
 * Não usa `id`, gradiente nem recorte: dá para pôr quantos quiser na mesma página sem um pisar no outro. Lista e
 * exemplos em `../ICONES.md`.
 */
;(function (raiz) {
  'use strict'

  // ---------- as cores: [cheio, contorno, brilho, sombra] ----------
  const COR = {
    folha: ['#6ea45a', '#2a4d2a', '#b8d994', '#4e8142'],
    vitalis: ['#ea808b', '#7a273a', '#fbc6c4', '#cc5b6e'],
    raiz: ['#e2d1a8', '#6a522e', '#fcf4da', '#bda574'],
    amarelo: ['#f1c840', '#7c5810', '#fff2ae', '#d29f26'],
    liana: ['#86a78c', '#2f4c3b', '#c9dfc4', '#62836a'],
    nevoa: ['#cdd3e6', '#666e90', '#f4f6fc', '#a7afca'],
    solar: ['#f2952f', '#83400e', '#ffd682', '#d36f18'],
    miolo: ['#8b5625', '#45260b', '#cb904d', '#693c16'],
    lunar: ['#b5c1ea', '#3a4375', '#f2f5ff', '#8693c9'],
    lua: ['#eef0fb', '#3a4375', '#ffffff', '#b9c3e6'],
    rubra: ['#ba313b', '#521018', '#ee827d', '#8d1f2c'],
    sono: ['#8d6bc0', '#3b2461', '#ccb4ec', '#6c4b9e'],
    despertar: ['#dd5fa2', '#6b1b4a', '#fab9d9', '#b54182'],
    vitoriaRegia: ['#57a07c', '#1d4b3a', '#a8dcbd', '#3e8163'],
    agua: ['#66b6e4', '#1c5280', '#d4f1fe', '#4191c6'],
    pedra: ['#a59f93', '#47423a', '#dcd7ca', '#7b756a'],
    branca: ['#f0ede6', '#6a6276', '#ffffff', '#cfc9d5'],
    veneno: ['#7d5a9b', '#3a2352', '#c3a6da', '#5e4079'],
    azul: ['#4c73d5', '#1b2d6b', '#aec5f9', '#3554ad'],
    cinza: ['#837d7b', '#332e2d', '#bcb5b0', '#605a58'],
    brasa: ['#f48c36', '#96380f', '#ffe3a0', '#db5b1e'],
    olho: ['#31998f', '#0e423d', '#9fe0d1', '#21746b'],
    iris: ['#ecb43c', '#6f4a0c', '#fff0b4', '#c58a1e'],
    esclera: ['#f4efe0', '#0e423d', '#ffffff', '#d3ccb8'],
    vidro: ['#c9dcda', '#4a6668', '#ffffff', '#9fbbba'],
    cortica: ['#c99c64', '#67421b', '#efce9d', '#a27640'],
    corda: ['#d8bd86', '#6a4c22', '#f5e4bb', '#b0905a'],
    pano: ['#cbad7e', '#634721', '#efdbb4', '#a68653'],
    latao: ['#dcb64c', '#775616', '#f7e59b', '#b38c2d'],
    papel: ['#f0e6cb', '#7a6a48', '#fffaf0', '#d6c8a4'],
  }

  // ---------- o traço ----------
  const L = 9
  const cheio = (d, c, extra = '') => `<path d="${d}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${L}" stroke-linejoin="round" ${extra}/>`
  const chapa = (d, cor, extra = '') => `<path d="${d}" fill="${cor}" ${extra}/>`
  const linha = (d, cor, w, extra = '') => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
  const bola = (x, y, r, c, w = L) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${w}"/>`
  const ponto = (x, y, r, cor) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}"/>`
  const bloco = (x, y, w, h, r, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${L}"/>`
  const em = (x, y, giro, s, k = 1) => `<g transform="translate(${x} ${y}) rotate(${giro})${k === 1 ? '' : ` scale(${k})`}">${s}</g>`
  const espelho = (s) => `${s}<g transform="translate(256 0) scale(-1 1)">${s}</g>`
  /** `s` repetido nos giros dados, em volta de (x, y). */
  const volta = (x, y, giros, s) => giros.map((g) => em(x, y, g, typeof s === 'function' ? s(g) : s)).join('')
  const giros = (n, de = 0) => Array.from({ length: n }, (_, i) => de + (i * 360) / n)

  // ---------- o talo e a folha ----------
  const talo = (d, c = COR.folha) => linha(d, c[1], 21) + linha(d, c[0], 8)
  /** Uma folha que nasce na origem e aponta para cima. */
  const folha = (c = COR.folha) => cheio('M0 0 C-24 -14 -26 -44 0 -66 C26 -44 24 -14 0 0 Z', c) + linha('M0 -10 V-44', c[1], 5) + linha('M-10 -26 Q-10 -38 -4 -46', c[2], 5)
  /** Duas folhas no pé, uma de cada lado do talo. */
  const duasFolhas = (y, abre = 62, k = 0.8, c = COR.folha) => em(128, y, -abre, folha(c), k) + em(128, y, abre, folha(c), k)
  const gota = (c) => cheio('M0 -34 C-8 -16 -22 -4 -22 12 A22 22 0 0 0 22 12 C22 -4 8 -16 0 -34 Z', c) + linha('M-10 14 A11 11 0 0 0 -2 23', c[2], 6)

  // ---------- os ingredientes ----------

  /** Vida: quatro pétalas em forma de coração, armadas em cruz. */
  function florVitalis() {
    const c = COR.vitalis
    const petala = cheio('M0 -6 C-18 -26 -52 -46 -46 -72 C-41 -94 -13 -95 0 -75 C13 -95 41 -94 46 -72 C52 -46 18 -26 0 -6 Z', c) + linha('M0 -34 V-52', c[3], 7)
    const brilhos = volta(128, 104, giros(4), (g) => (g === 0 || g === 270 ? linha('M-33 -66 Q-32 -80 -20 -81', c[2], 8) : linha('M33 -66 Q32 -80 20 -81', c[2], g === 90 ? 8 : 0)))
    return talo('M128 190 V244') + duasFolhas(236, 66, 0.86) + volta(128, 104, giros(4), petala) + brilhos + bola(128, 104, 19, COR.amarelo, 7) + ponto(122, 98, 5, COR.amarelo[2])
  }

  /** Purificação: a raiz clara de duas pernas, com a gota limpa que ela solta. */
  function raizPurifica() {
    const c = COR.raiz
    const fio = (d) => linha(d, c[1], 19) + linha(d, c[0], 6)
    return em(128, 78, -50, folha(), 0.92) + em(128, 78, 50, folha(), 0.92) + em(128, 80, 0, folha(), 1.08)
      + fio('M90 122 C70 118 56 128 38 122') + fio('M166 132 C186 130 196 116 216 118') + fio('M92 168 C78 172 70 170 58 178')
      + cheio('M102 82 C78 98 74 128 84 150 C92 170 78 196 54 222 C48 232 60 238 70 231 C98 212 116 190 125 170 C136 194 156 218 190 235 C201 239 206 228 198 219 C174 194 164 172 171 148 C180 122 176 96 154 82 C140 72 116 72 102 82 Z', c)
      + linha('M100 108 Q114 116 130 110 M142 128 Q154 132 164 126 M94 142 Q106 150 118 146', c[3], 7)
      + linha('M92 126 Q88 110 100 98', c[2], 9)
      + em(128, 218, 0, gota(COR.agua), 0.8)
  }

  /** Contra venenos: o lírio de lado, com as pétalas viradas para fora e os estames à mostra. */
  function lirioAmarelo() {
    const c = COR.amarelo
    const tras = cheio('M128 152 C92 124 80 74 90 24 C116 48 132 92 128 152 Z', [c[3], c[1], c[2], c[3]])
    const frente = cheio('M128 184 C92 178 66 148 56 112 C50 92 34 82 14 88 C20 56 58 48 82 72 C108 98 124 136 128 184 Z', c) + linha('M44 74 Q62 70 76 88', c[2], 8) + linha('M84 104 Q104 128 112 152', c[3], 6)
    const estame = (x, y) => linha(`M128 150 Q${(128 + x) / 2 + (x - 128) * 0.1} 104 ${x} ${y}`, c[1], 6) + `<ellipse cx="${x}" cy="${y - 5}" rx="7" ry="11" fill="${COR.miolo[0]}" stroke="${COR.miolo[1]}" stroke-width="4"/>`
    return talo('M128 200 V246') + em(128, 244, -58, folha(), 0.95) + espelho(tras) + cheio('M128 156 C100 110 104 54 128 12 C152 54 156 110 128 156 Z', c)
      + linha('M116 56 Q112 80 114 100', c[2], 7) + estame(106, 84) + estame(150, 84) + estame(128, 66) + espelho(frente)
      + cheio('M106 170 C112 196 120 208 128 214 C136 208 144 196 150 170 C142 184 134 190 128 192 C122 190 114 184 106 170 Z', COR.folha)
  }

  /** Paralisia: o cipó que se enrola em espiral, com a neblina passando por ele. */
  function lianaDaNeblina() {
    const c = COR.liana
    const espiral = Array.from({ length: 34 }, (_, i) => {
      const t = i / 33
      const a = -0.9 + t * Math.PI * 3.3
      const r = 12 + 64 * t
      return `${(150 + r * Math.cos(a)).toFixed(1)} ${(94 + r * Math.sin(a)).toFixed(1)}`
    })
    const cipo = `M${espiral.join(' L')} C78 146 116 168 96 204 C86 224 60 236 26 238`
    const nevoa = (d) => linha(d, COR.nevoa[1], 23) + linha(d, COR.nevoa[0], 12)
    return em(92, 40, -62, folha(c), 0.78) + em(214, 142, 118, folha(c), 0.72) + em(104, 176, 82, folha(c), 0.78) + em(66, 232, -20, folha(c), 0.8)
      + linha(cipo, c[1], 27) + linha(cipo, c[0], 13) + linha(`M${espiral.slice(15, 25).join(' L')}`, c[2], 5)
      + nevoa('M22 176 C46 160 62 190 88 176') + nevoa('M130 214 C152 196 172 226 196 210 C214 198 236 206 232 222 C228 234 214 230 216 220') + linha('M142 208 Q154 202 164 209', COR.nevoa[2], 5)
  }

  /** Energia e calor: o sol, com as pétalas em labareda. */
  function florSolar() {
    const c = COR.solar
    const labareda = (cor) => cheio('M-17 -30 C-24 -58 -14 -80 8 -102 C6 -82 26 -62 17 -30 Z', cor)
    const semente = giros(6).map((g) => ponto((128 + 15 * Math.cos((g * Math.PI) / 180)).toFixed(1), (108 + 15 * Math.sin((g * Math.PI) / 180)).toFixed(1), 5, COR.miolo[2])).join('')
    return talo('M128 196 V246') + duasFolhas(242, 60, 0.74) + volta(128, 108, giros(9, 20), labareda([c[3], c[1], c[2], c[3]]))
      + `<g transform="translate(128 108) scale(.84) translate(-128 -108)">${volta(128, 108, giros(9), labareda(COR.amarelo))}</g>`
      + bola(128, 108, 36, COR.miolo) + semente + ponto(128, 108, 5, COR.miolo[2]) + linha('M103 100 A27 27 0 0 1 118 84', COR.miolo[2], 6)
  }

  /** Mente e percepção: as pétalas nascem do lado de fora de uma lua crescente, com a estrela no vão. */
  function florLunar() {
    const c = COR.lunar
    // As pétalas encurtam do meio da lua para as pontas dela: sem isso a flor vira uma engrenagem.
    const petala = (ponta) => cheio(`M-22 -56 C-25 ${26 - ponta} -13 ${10 - ponta} 0 ${-ponta} C13 ${10 - ponta} 25 ${26 - ponta} 22 -56 Z`, [c[3], c[1], c[2], c[3]])
    const petalas = [[0, 108], [38, 105], [76, 98], [112, 88]].flatMap(([g, ponta]) => (g === 0 ? [[225, ponta]] : [[225 - g, ponta], [225 + g, ponta]]))
    return talo('M124 190 C122 212 126 230 128 246') + duasFolhas(242, 62, 0.76) + petalas.map(([g, ponta]) => em(134, 104, g, petala(ponta))).join('')
      + cheio('M123.4 32.8 A72 72 0 1 0 205.2 114.6 A58 58 0 1 1 123.4 32.8 Z', COR.lua) + linha('M82 132 A60 60 0 0 0 162 160', COR.lua[3], 9)
      + cheio('M170 30 C174 56 181 63 207 68 C181 73 174 80 170 106 C166 80 159 73 133 68 C159 63 166 56 170 30 Z', COR.branca) + ponto(216, 34, 7, c[2]) + ponto(232, 60, 5, c[2])
  }

  /** Sangue: a rosa cheia e escura, de talo com espinho, e a gota que cai. */
  function florRubra() {
    const c = COR.rubra
    const petala = cheio('M-34 -22 C-60 -56 -36 -90 0 -90 C36 -90 60 -56 34 -22 Z', c)
    return talo('M128 150 C130 190 124 214 128 246') + cheio('M136 206 L160 196 L139 222 Z', COR.folha) + em(130, 226, 66, folha(), 0.86) + volta(128, 96, giros(5, 36), petala)
      + volta(128, 96, [36, 324], linha('M-30 -58 Q-26 -74 -10 -76', c[2], 8))
      + cheio('M128 46 C164 42 182 72 176 102 C170 132 142 146 114 138 C84 130 72 102 82 76 C90 56 106 47 128 46 Z', [c[3], c[1], c[2], c[3]])
      + linha('M96 104 C92 76 116 62 138 68 C160 76 160 104 142 114 C124 122 108 108 114 94 C120 82 136 86 134 98', c[1], 8) + linha('M96 80 Q106 62 124 60', c[2], 7)
      + em(56, 206, 0, gota(c), 1.12)
  }

  /** Sono: a campânula que pende do talo, de olho fechado. */
  function florDoSono() {
    const c = COR.sono
    return em(190, 214, 118, folha(), 0.86) + em(188, 168, -52, folha(), 0.62) + talo('M188 246 C194 190 200 120 180 72 C162 30 104 24 98 64')
      + cheio('M98 58 C66 62 50 102 44 150 C40 166 28 176 16 180 C34 200 56 196 68 184 C80 200 116 200 128 184 C140 196 162 200 180 180 C168 176 156 166 152 150 C146 102 130 62 98 58 Z', c)
      + cheio('M98 48 C82 50 72 62 70 78 C80 74 88 76 98 84 C108 76 116 74 126 78 C124 62 114 50 98 48 Z', COR.folha)
      + linha('M66 126 Q98 154 130 126', c[1], 9) + linha('M78 138 L70 152 M98 142 V158 M118 138 L126 152', c[1], 7) + linha('M58 144 Q60 118 68 102', c[2], 8)
  }

  /** Despertar: a corneta que se abre, tocando. */
  function florDespertar() {
    const c = COR.despertar
    const boca = 'M128 60 C146 44 170 48 178 64 C202 62 220 78 212 96 C220 116 198 130 176 126 C162 140 142 140 128 130 C114 140 94 140 80 126 C58 130 36 116 44 96 C36 78 54 62 78 64 C86 48 110 44 128 60 Z'
    const toque = (d) => linha(d, COR.amarelo[1], 21) + linha(d, COR.amarelo[0], 9)
    const corneta = cheio('M112 244 C116 200 108 158 62 112 H194 C148 158 140 200 144 244 Z', c) + linha('M96 142 Q112 172 118 206', c[2], 8) + linha('M150 160 Q142 180 140 206', c[3], 8)
      + cheio('M106 206 C108 226 110 240 114 254 H142 C146 240 148 226 150 206 C140 214 134 218 128 230 C122 218 116 214 106 206 Z', COR.folha)
      + cheio(boca, c) + linha('M58 88 Q62 76 78 76', c[2], 8)
      + `<ellipse cx="128" cy="96" rx="42" ry="19" fill="${c[1]}"/><ellipse cx="128" cy="101" rx="31" ry="12" fill="${COR.amarelo[0]}"/>`
      + toque('M128 32 V8') + toque('M72 36 L58 16') + toque('M184 36 L198 16')
    return `<g transform="translate(122 134) rotate(36) scale(.96) translate(-128 -128)">${corneta}</g>`
  }

  /** Contra o calor: pétalas de gota d'água, abertas em cima da folha que boia. */
  function florAquatica() {
    const c = COR.agua
    const v = COR.vitoriaRegia
    const petala = (g) => cheio('M0 0 C-10 -32 -29 -56 -29 -82 A29 29 0 0 1 29 -82 C29 -56 10 -32 0 0 Z', c) + (g <= 0 ? linha('M-15 -80 A15 15 0 0 1 -4 -95', c[2], 8) : linha('M-13 -84 A14 14 0 0 1 -2 -97', c[2], 7))
    return cheio('M128 136 C190 136 240 158 240 188 C240 220 190 242 128 242 C66 242 16 220 16 188 C16 158 66 136 128 136 Z', v) + linha('M128 190 L44 204 M128 190 L82 230 M128 190 L174 230 M128 190 L212 204', v[3], 7) + linha('M34 180 Q46 160 78 152', v[2], 8)
      + volta(128, 188, [-74, 74], petala) + volta(128, 188, [-37, 37], petala) + em(128, 188, 0, petala(0), 1.16)
      + bola(128, 184, 17, COR.amarelo, 7) + ponto(122, 179, 4.5, COR.amarelo[2])
  }

  /** Resistência: a flor lapidada na rocha, cada pétala com a face clara e a escura. */
  function florDePedra() {
    const c = COR.pedra
    const petala = (g) => {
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
  function florBranca() {
    const c = COR.branca
    const v = COR.veneno
    const petala = cheio('M0 -4 C-38 -18 -54 -62 -20 -104 C-6 -88 44 -78 40 -40 C37 -18 18 -8 0 -4 Z', c) + linha('M2 -26 Q-4 -50 -10 -72', v[0], 7) + linha('M14 -28 Q18 -42 16 -56', v[2], 6) + linha('M-28 -44 Q-32 -62 -22 -80', c[3], 6)
    return talo('M128 184 C132 210 126 226 128 246') + duasFolhas(240, 64, 0.8) + volta(128, 110, giros(5), petala)
      + bola(128, 110, 23, v, 8) + ponto(128, 110, 8, v[1]) + linha('M113 104 A16 16 0 0 1 122 95', v[2], 5)
  }

  /** Concentração: o lírio-d'água azul, o da meditação, com o halo atrás. */
  function lirioAzul() {
    const c = COR.azul
    const petala = (cor, brilho) => cheio('M0 0 C-36 -38 -36 -98 0 -140 C36 -98 36 -38 0 0 Z', cor) + (brilho ? linha('M-14 -54 Q-16 -82 -4 -106', c[2], 8) : '')
    const escura = [c[3], c[1], c[2], c[3]]
    return `<circle cx="128" cy="100" r="82" fill="none" stroke="${c[1]}" stroke-width="17"/><circle cx="128" cy="100" r="82" fill="none" stroke="${c[2]}" stroke-width="7"/>`
      + em(128, 204, -30, petala(escura), 0.98) + em(128, 204, 30, petala(escura), 0.98) + em(128, 206, -84, petala(escura), 0.82) + em(128, 206, 84, petala(escura), 0.82)
      + em(128, 206, 0, petala(c), 1.04) + em(128, 210, -58, petala(c, true), 0.92) + em(128, 210, 58, petala(c), 0.92) + em(128, 212, -25, petala(c, true), 0.66) + em(128, 212, 25, petala(c), 0.66)
      + em(128, 214, 0, petala([c[2], c[1], c[2], c[3]]), 0.52)
      + linha('M42 232 H214', c[1], 19) + linha('M42 232 H214', COR.agua[0], 7)
  }

  /** Queimadura e volta à vida: as pétalas queimadas na ponta, a brasa ainda viva no miolo. */
  function florDeCinzas() {
    const c = COR.cinza
    const b = COR.brasa
    const petala = cheio('M-10 -18 C-34 -40 -40 -66 -30 -92 L-16 -78 L-8 -104 L4 -84 L18 -98 L22 -74 L34 -70 C36 -48 26 -30 10 -18 Z', c) + linha('M-28 -86 L-16 -71 L-7 -92 L5 -76 L16 -88 L20 -69 L30 -64', b[0], 7) + linha('M-2 -34 Q-6 -48 -4 -60', c[3], 6)
    const fagulha = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${cheio('M0 -15 L11 0 L0 15 L-11 0 Z', b)}</g>`
    return talo('M124 176 C126 206 132 226 128 246', c) + em(128, 238, -62, folha(c), 0.8) + volta(120, 118, giros(6, -60).filter((g) => g !== 60), petala)
      + bola(120, 118, 27, b) + ponto(120, 118, 12, b[2]) + linha('M103 112 A18 18 0 0 1 112 101', b[2], 6)
      + em(204, 62, 74, cheio('M-14 10 L-8 -14 L2 -4 L12 -16 L15 9 Z', c)) + fagulha(188, 24, 0.85) + fagulha(226, 100, 0.7) + fagulha(230, 34, 0.55)
  }

  /** Visão: a flor que olha. As pétalas são os cílios. */
  function florDoOlho() {
    const c = COR.olho
    const cilio = cheio('M-15 -40 C-20 -66 -12 -86 0 -104 C12 -86 20 -66 15 -40 Z', c)
    return talo('M128 176 V246') + duasFolhas(242, 60, 0.76) + volta(128, 112, [-78, 78, -52, 52, -26, 26, 0], cilio) + `<g transform="translate(128 112) scale(.86) translate(-128 -112)">${volta(128, 112, [128, 232, 154, 206, 180], cilio)}</g>`
      + volta(128, 112, [-52, -26, 0], linha('M-5 -64 Q-6 -78 0 -88', c[2], 6))
      + cheio('M18 114 C58 56 198 56 238 114 C198 172 58 172 18 114 Z', COR.esclera) + linha('M44 104 C70 78 100 72 124 72', COR.esclera[3], 6)
      + bola(128, 113, 37, COR.iris, 8) + volta(128, 113, giros(10), linha('M0 -20 V-28', COR.iris[3], 5)) + `<ellipse cx="128" cy="113" rx="11" ry="25" fill="${c[1]}"/>` + ponto(114, 97, 8, '#ffffff')
  }

  // ---------- os frascos ----------

  /** Mistura duas cores '#rrggbb': `t` = quanto da segunda. */
  function misturar(a, b, t) {
    const canal = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
    return '#' + [0, 1, 2].map((i) => Math.round(canal(a, i) * (1 - t) + canal(b, i) * t).toString(16).padStart(2, '0')).join('')
  }
  /** As quatro cores de um líquido, tiradas de uma só: qualquer '#rrggbb' serve. */
  const daCor = (cor) => [cor, misturar(cor, '#160f18', 0.62), misturar(cor, '#ffffff', 0.56), misturar(cor, '#160f18', 0.26)]

  const VIDRO_CHEIO = 'fill-opacity=".34"'
  const rolha = (x, y, l, h) => cheio(`M${x - l} ${y} H${x + l} L${x + l * 0.84} ${y + h} H${x - l * 0.84} Z`, COR.cortica) + linha(`M${x - l * 0.55} ${y + 9} V${y + h - 12}`, COR.cortica[2], 5)
  const bolhas = (c, lista) => lista.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c[2]}" stroke-width="5"/>`).join('')

  const BALAO = 'M103 46 V84 A79 79 0 1 0 153 84 V46 Z'
  const boca = (x, y, w) => bloco(x, y, w, 19, 9, COR.vidro)

  /** A poção: o balão redondo com a rolha. */
  function pocao(c) {
    return cheio(BALAO, COR.vidro, VIDRO_CHEIO) + chapa('M63 140 Q95 126 128 140 T193 140 A67 67 0 1 1 63 140 Z', c[0]) + chapa('M66 176 A67 67 0 0 0 190 176 Q160 208 128 208 T66 176 Z', c[3])
      + linha('M65 140 Q95 127 128 140 T191 140', c[2], 7) + bolhas(c, [[150, 176, 10], [118, 192, 7], [166, 152, 6]]) + linha(BALAO, COR.vidro[1], L) + linha('M70 150 A60 60 0 0 1 98 108', '#ffffff', 9) + rolha(128, 10, 21, 38) + boca(93, 40, 70)
  }

  /** O frasco vazio: o mesmo balão, sem rolha e sem líquido. */
  function frascoVazio() {
    return cheio(BALAO, COR.vidro, VIDRO_CHEIO) + linha('M76 196 A66 66 0 0 0 180 196', COR.vidro[3], 7) + linha('M70 150 A60 60 0 0 1 98 108', '#ffffff', 9) + linha('M182 182 A60 60 0 0 0 188 156', '#ffffff', 6) + linha('M114 64 V80', '#ffffff', 6) + boca(93, 34, 70)
  }

  /** A água: o frasco em gota, com a tampa de vidro. */
  function agua() {
    const c = COR.agua
    const corpo = 'M110 60 V82 C110 108 46 130 46 180 C46 220 82 240 128 240 C174 240 210 220 210 180 C210 130 146 108 146 82 V60 Z'
    return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M66 150 Q96 138 128 150 T190 150 C196 160 199 170 199 180 C199 212 168 229 128 229 C88 229 57 212 57 180 C57 170 60 160 66 150 Z', c[0])
      + linha('M68 150 Q97 139 128 150 T188 150', c[2], 7) + `<g transform="translate(128 196) scale(.86)">${chapa('M0 -30 C-8 -14 -20 -4 -20 10 A20 20 0 0 0 20 10 C20 -4 8 -14 0 -30 Z', c[2])}</g>`
      + linha(corpo, COR.vidro[1], L) + linha('M66 172 Q72 144 100 124', '#ffffff', 9) + bola(128, 28, 19, COR.vidro) + ponto(121, 21, 6, '#ffffff') + boca(96, 48, 64)
  }

  /** O antídoto: o tubo alto e estreito, lacrado com cera, com a folha no rótulo. */
  function antidoto(c) {
    const corpo = 'M108 58 V78 C108 88 82 92 82 112 V222 Q82 242 102 242 H154 Q174 242 174 222 V112 C174 92 148 88 148 78 V58 Z'
    return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M93 118 Q110 110 128 118 T163 118 V220 Q163 231 152 231 H104 Q93 231 93 220 Z', c[0]) + linha('M95 118 Q111 111 128 118 T161 118', c[2], 6) + linha(corpo, COR.vidro[1], L)
      + cheio('M78 142 H178 V208 H78 Z', COR.papel) + em(128, 204, 0, folha(c), 0.84) + linha('M98 124 V132', '#ffffff', 7)
      + cheio('M100 20 Q100 10 110 10 H146 Q156 10 156 20 V60 Q156 78 148 78 Q141 78 141 64 Q134 64 134 74 Q134 88 126 88 Q118 88 118 72 Q118 64 111 64 Q108 72 104 72 Q100 70 100 60 Z', daCor('#b5413f')) + linha('M111 22 V46', '#f2a79b', 7)
  }

  /** O óleo: a galheta baixa, de bico e asa, com a gota grossa. */
  function oleo(c) {
    const corpo = 'M96 62 V98 C92 126 26 138 26 188 C26 228 56 240 88 240 H142 C174 240 204 228 204 188 C204 138 138 126 134 98 V62 Z'
    const asa = 'M140 76 C196 62 236 96 226 134 C220 158 204 164 190 160'
    return linha(asa, COR.vidro[1], 25) + linha(asa, COR.vidro[0], 9) + cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M47 158 Q80 146 114 158 T183 158 C190 167 193 177 193 188 C193 218 170 229 142 229 H88 C60 229 37 218 37 188 C37 177 40 167 47 158 Z', c[0])
      + linha('M49 158 Q81 147 114 158 T181 158', c[2], 7) + chapa('M44 206 Q114 224 186 206 C178 224 160 229 142 229 H88 C70 229 52 224 44 206 Z', c[3]) + linha(corpo, COR.vidro[1], L) + linha('M48 184 Q54 152 84 134', '#ffffff', 9)
      + cheio('M148 66 H92 L52 40 Q46 30 58 30 L100 42 H140 Q148 42 148 50 Z', COR.vidro) + rolha(122, 10, 16, 32) + em(28, 78, 0, gota(c), 0.72)
  }

  /** O tônico: a garrafa quadrada de farmácia, com o rótulo de duas setas para cima. */
  function tonico(c) {
    const corpo = 'M100 58 V84 H72 Q50 84 50 106 V220 Q50 242 72 242 H184 Q206 242 206 220 V106 Q206 84 184 84 H156 V58 Z'
    return cheio(corpo, COR.vidro, VIDRO_CHEIO) + chapa('M61 112 Q94 102 128 112 T195 112 V220 Q195 231 184 231 H72 Q61 231 61 220 Z', c[0]) + linha('M63 112 Q95 103 128 112 T193 112', c[2], 7) + linha(corpo, COR.vidro[1], L)
      + cheio('M78 134 H178 V214 H78 Z', COR.papel) + linha('M104 172 L128 150 L152 172 M104 198 L128 176 L152 198', c[1], 17) + linha('M104 172 L128 150 L152 172 M104 198 L128 176 L152 198', c[0], 7) + linha('M66 128 V206', '#ffffff', 7)
      + bloco(88, 16, 80, 46, 9, COR.latao) + linha('M108 26 V52 M128 26 V52 M148 26 V52', COR.latao[3], 6) + linha('M98 28 V48', COR.latao[2], 6)
  }

  /** A bomba de gás: a esfera de vidro presa na corda, com o pavio e o gás que gira dentro. */
  function bombaDeGas(c) {
    const corda = (d) => linha(d, COR.corda[1], 23) + linha(d, COR.corda[0], 10)
    return corda('M128 66 C128 44 146 46 150 30') + em(154, 18, 0, cheio('M0 -14 L6 -4 L17 0 L6 5 L0 16 L-6 5 L-17 0 L-6 -4 Z', COR.brasa), 0.9)
      + bola(128, 158, 84, c) + chapa('M50 176 A80 80 0 0 0 206 176 Q176 210 128 210 T50 176 Z', c[3]) + linha('M88 176 C86 140 128 122 152 142 C172 160 154 186 134 180 C118 174 124 156 136 160', c[2], 10)
      + corda('M56 114 C86 144 170 144 200 114') + corda('M52 196 C86 176 170 176 204 196') + linha('M62 156 A66 66 0 0 1 66 142', '#ffffff', 9)
      + bloco(98, 60, 60, 26, 9, COR.cortica) + linha('M108 69 H132', COR.cortica[2], 5)
      + linha('M36 92 C18 82 26 62 42 68 C54 74 46 86 40 80', c[1], 19) + linha('M36 92 C18 82 26 62 42 68 C54 74 46 86 40 80', c[2], 8) + linha('M214 78 C232 68 224 48 208 54', c[1], 19) + linha('M214 78 C232 68 224 48 208 54', c[2], 8)
  }

  /** O pó: o saquinho de pano aberto, com o monte aparecendo e um punhado no chão. */
  function poEmSaquinho(c) {
    const p = COR.pano
    return cheio('M48 116 C38 96 60 86 78 94 C96 76 160 76 178 94 C196 86 218 96 208 116 Z', [p[3], p[1], p[2], p[3]])
      + cheio('M62 118 C78 74 104 46 126 46 C150 46 178 76 194 118 Z', c) + linha('M92 90 Q104 68 122 62', c[2], 9) + ponto(146, 82, 5, c[3]) + ponto(130, 98, 5, c[3]) + ponto(162, 102, 5, c[3]) + ponto(112, 100, 4, c[2])
      + cheio('M44 114 C62 126 194 126 212 114 C214 134 202 146 190 152 C226 190 220 240 178 240 H78 C36 240 30 190 66 152 C54 146 42 134 44 114 Z', p) + linha('M64 206 Q62 182 82 164', p[2], 9) + linha('M112 172 Q106 196 112 216 M150 172 Q160 196 154 218', p[3], 7)
      + linha('M66 152 Q128 170 190 152', c[1], 21) + linha('M66 152 Q128 170 190 152', c[0], 9) + linha('M150 162 Q168 184 164 198 M156 160 Q184 174 190 188', c[1], 15) + linha('M150 162 Q168 184 164 198 M156 160 Q184 174 190 188', c[0], 5)
      + cheio('M196 240 C202 222 216 216 224 222 C236 224 244 232 246 240 Z', c)
  }

  // ---------- a lista ----------

  const INGREDIENTES = {
    'Flor Vitalis': [florVitalis, 'vitalis', 'vida'],
    'Raiz Purifica': [raizPurifica, 'raiz', 'purifica toxinas'],
    'Lírio Amarelo': [lirioAmarelo, 'amarelo', 'combate venenos'],
    'Liana da Neblina': [lianaDaNeblina, 'liana', 'paralisia'],
    'Flor Solar': [florSolar, 'solar', 'energia e calor'],
    'Flor Lunar': [florLunar, 'lunar', 'mente e percepção'],
    'Flor Rubra': [florRubra, 'rubra', 'sangue'],
    'Flor do Sono': [florDoSono, 'sono', 'sono'],
    'Flor Despertar': [florDespertar, 'despertar', 'tira sono e paralisia'],
    'Flor Aquática': [florAquatica, 'agua', 'contra o calor'],
    'Flor de Pedra': [florDePedra, 'pedra', 'resistência'],
    'Flor Branca': [florBranca, 'branca', 'potencializa o que enfraquece'],
    'Lírio Azul': [lirioAzul, 'azul', 'concentração'],
    'Flor de Cinzas': [florDeCinzas, 'cinza', 'queimadura e regeneração'],
    'Flor do Olho': [florDoOlho, 'olho', 'visão'],
    'Água': [agua, 'agua', 'base'],
    'Frasco vazio': [frascoVazio, 'vidro', 'recipiente'],
  }
  /** As seis formas cheias e a cor que elas têm quando ninguém diz outra. */
  const FRASCOS = {
    'Poção': [pocao, '#d2464e'],
    'Antídoto': [antidoto, '#5fa65a'],
    'Óleo': [oleo, '#d9a033'],
    'Tônico': [tonico, '#4c86cf'],
    'Bomba de gás': [bombaDeGas, '#8f76b8'],
    'Pó em saquinho': [poEmSaquinho, '#c9813f'],
  }

  /** O SVG do item `nome`. `cor` ('#rrggbb') só vale nas seis formas cheias; `lado` = o tamanho em px (sem ele, 256). */
  function icone(nome, cor, lado) {
    const frasco = FRASCOS[nome]
    const ingrediente = INGREDIENTES[nome]
    if (frasco === undefined && ingrediente === undefined) throw new Error(`Ícone de alquimia desconhecido: ${nome}`)
    if (cor !== undefined && cor !== null && !/^#[0-9a-f]{6}$/i.test(cor)) throw new Error(`Cor fora do formato #rrggbb: ${cor}`)
    const dentro = frasco === undefined ? ingrediente[0]() : frasco[0](daCor(cor || frasco[1]))
    const l = lado || 256
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${l}" height="${l}">${dentro}</svg>`
  }

  /** A cor que representa o ingrediente (o líquido na bancada, o realce da mochila). */
  const corDoIngrediente = (nome) => COR[INGREDIENTES[nome][1]][0]

  raiz.IconesDaAlquimia = {
    icone,
    corDoIngrediente,
    ingredientes: Object.keys(INGREDIENTES),
    frascos: Object.keys(FRASCOS),
    temas: Object.fromEntries(Object.entries(INGREDIENTES).map(([nome, [, , tema]]) => [nome, tema])),
  }
})(globalThis)
