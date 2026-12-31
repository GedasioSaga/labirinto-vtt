/** O DESENHO PEQUENO de cada formato, como um mapa visto de muito alto. As cores vêm da folha de estilo, pela classe de cada traço. */
const NS = 'http://www.w3.org/2000/svg'
const [W, H] = [48, 38]

const roda = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`
const murada = (x, y, r) => [['casas', roda(x, y, r)], ['muro', roda(x, y, r)]]
const TUDO = `M0 0H${W}V${H}H0z`

/** De baixo para cima: `[classe, traço, grossura]`. */
const DESENHOS = {
  centro: [['terra', TUDO], ...murada(24, 19, 14.5), ['rua', `${roda(24, 19, 7.5)}M24 4.5v29M9.5 19h29`], ['pedra', roda(24, 19, 2.6)]],
  rio: [['terra', TUDO], ...murada(24, 19, 15), ['rua', 'M9 19h30M15 8c-3 7-3 15 0 22M34 8c3 7 3 15 0 22'], ['agua', 'M20-2c9 10-5 27 6 42', 7], ['ponte', 'M18.5 11h11M17 26.5h11']],
  volta: [['terra', TUDO], ['casas', 'M10-1c22 1 36 8 34 24s-14 16-22 16', 6], ['casas', 'M2 14c0 9-1 14 1 25', 6], ['agua', 'M-2 7c14-5 40-3 39 14S17 32 11 40', 5], ...murada(21, 19, 8.5), ['rua', 'M21 10.5v17M12.5 19h17'], ['pedra', roda(21, 19, 2)], ['ponte', 'M29 14l9-4M27 26l7 7']],
  circulos: [['terra', TUDO], ...murada(15, 14, 10.5), ...murada(35, 11, 7), ...murada(35, 28, 8), ...murada(15, 31.5, 5), ['agua', 'M25-2c-2 12 3 17-1 42', 3], ['pedra', `${roda(15, 14, 2.6)}${roda(35, 11, 1.8)}${roda(35, 28, 2)}`], ['ponte', 'M21.5 16h7']],
  degraus: [['terra', TUDO], ...[[19, 17, 17], [19, 16, 12.4], [19, 15, 8]].flatMap(([y, _r, r], k) => [['sombra', roda(25, 22 - k * 1.4, r)], ['casas', roda(23, y - k * 0.6, r)], ['muro', roda(23, y - k * 0.6, r)]]), ['pedra', roda(23, 17, 3.4)], ['ponte', 'M39 27l10 6']],
  fortaleza: [['agua', TUDO], ['terra', `${roda(3, 3, 11)}${roda(45, 3, 10)}${roda(3, 36, 11)}${roda(46, 36, 10)}`], ['casas', `${roda(3, 3, 8)}${roda(45, 3, 7)}${roda(3, 36, 8)}${roda(46, 36, 7)}`], ...murada(24, 19, 8.5), ['pedra', roda(24, 19, 2.8)], ['ponte', 'M18 13l-7-5M30 13l7-5M18 25l-7 5M30 25l7 5']],
  peninsula: [['agua', TUDO], ['terra', 'M-1-1h22c1 8 23 3 24 17s-16 19-25 15c-9-4-11 2-21 0z'], ['casas', 'M2 3h13c5 8 24 4 25 14s-13 13-20 10c-7-3-11 0-18-1z'], ['muro', 'M2 3h13c5 8 24 4 25 14s-13 13-20 10c-7-3-11 0-18-1'], ['rua', 'M2 14c10 2 24 1 38 3M20 9v18']],
  separados: [['agua', TUDO], ...['M3 3h13l3 11-14 4z', 'M20 2h12l-2 13-8-1z', 'M36 3h10v13l-12-1z', 'M3 22l13-4 4 9-6 9H3z', 'M23 18l9 1 1 9-10 8-4-6z', 'M36 19l10 1v15H28z'].flatMap((d) => [['casas', d], ['muro', d]]), ['ponte', 'M17 9h5M31 9h5M17 26l5 1M32 24l5 1M26 14v6']],
  ...dasObras(),
}

/** Os das obras grandes: a cidade fica atrás e a obra na frente, maior do que é. */
function dasObras() {
  const pontas = (n, fora, dentro, meia) => `M${Array.from({ length: n * 4 }, (_, k) => {
    const [a, r] = [((Math.floor(k / 4) + [-meia, -meia * 0.4, meia * 0.4, meia][k % 4]) / n) * Math.PI * 2 - Math.PI / 2, k % 4 === 1 || k % 4 === 2 ? fora : dentro]
    return `${(24 + Math.cos(a) * r * (k % 4 === 1 || k % 4 === 2 ? 1.12 : 1.08)).toFixed(1)} ${(19 + Math.sin(a) * r).toFixed(1)}`
  }).join('L')}z`
  return {
    barragem: [['terra', TUDO], ['casas', 'M2 4h13v11H2zM33 4h13v11H33zM2 26h11v9H2zM35 26h11v9H35z'], ['agua', 'M17-2v18H11v6h26v-6h-6V-2z'], ['agua', 'M24 22v18', 6], ['sombra', 'M8 21h32v4H8z'], ['pedra', 'M8 17h32v5H8z'], ['agua', 'M17 20v6M24 20v6M31 20v6', 2.4]],
    cheia: [['agua', TUDO], ['terra', `${roda(33, 12, 8)}`], ['muro', roda(33, 12, 5.4)], ['pedra', roda(33, 12, 2.8)], ['casas', 'M4 5h7v5H4zM14 4h6v5h-6zM5 14h6v5H5zM14 13h7v5h-7zM4 24h7v5H4zM14 23h6v5h-6zM24 24h7v5h-7zM34 25h8v5h-8zM14 32h7v4h-7zM26 32h6v4h-6z']],
    seca: [['terra', TUDO], ['casas', 'M3 4h12v12H3zM33 4h12v12H33zM3 23h12v11H3zM33 23h12v11H33z'], ['ponte', 'M20-2c7 12-4 26 5 42', 11], ['agua', 'M22-2c6 12-4 26 4 42', 2]],
    porto: [['agua', TUDO], ['terra', 'M0 27c14-4 34-4 48 0v11H0z'], ['casas', 'M3 31h8v5H3zM14 30h8v5h-8zM25 30h8v5h-8zM36 31h8v5h-8z'], ['ponte', 'M18 26v-8M24 25v-9M30 26v-8'], ['muro', 'M9 27C5 14 11 7 19 6M39 27c4-13-2-20-10-21'], ['pedra', `${roda(19.5, 6, 2.6)}${roda(28.5, 6, 2.6)}`]],
    bacia: [['agua', 'M0 0h9v38H0z'], ['terra', 'M8 0h40v38H8z'], ['casas', 'M12 3h32v32H12z'], ['agua', roda(28, 19, 10.5)], ['agua', 'M6 19h14', 4], ['muro', 'M11-1v40'], ['pedra', `${roda(28, 19, 3.4)}${roda(11, 15.5, 2.2)}${roda(11, 22.5, 2.2)}`], ['ponte', 'M28 30v-5M37 13l-4 3']],
    cidadela: [['terra', TUDO], ...murada(24, 19, 16), ['rua', 'M27 19h21'], ['sombra', roda(21.5, 20.5, 9.4)], ['terra', roda(20, 19, 9)], ['muro', `${roda(20, 19, 9)}${roda(20, 19, 6)}`], ['pedra', 'M17 16h6v6h-6z']],
    estrela: [['terra', TUDO], ['agua', pontas(6, 18.5, 12.5, 0.36)], ['terra', pontas(6, 16.4, 11, 0.32)], ['muro', pontas(6, 16.4, 11, 0.32)], ['casas', roda(24, 19, 9)], ['muro', roda(24, 19, 9)], ['pedra', roda(24, 19, 2.6)]],
    dentes: [['terra', TUDO], ['casas', roda(24, 19, 10)], ['muro', roda(24, 19, 10)], ['muro', pontas(11, 16.6, 13.4, 0.5)], ['pedra', roda(24, 19, 2.6)]],
    canais: [['terra', TUDO], ['casas', 'M3 3h11v9H3zM18 3h12v9H18zM34 3h11v9H34zM3 16h11v8H3zM18 16h12v8H18zM34 16h11v8H34zM3 28h11v8H3zM18 28h12v8H18zM34 28h11v8H34z'], ['agua', 'M0 14h48M0 26h48M16 0v38M32 0v38', 2.2], ['ponte', 'M9 12.4v3.2M39 24.4v3.2M24 12.4v3.2M14.4 20h3.2M30.4 31h3.2']],
  }
}

export function desenhoDoFormato(id) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
  svg.setAttribute('class', 'formato__mapa')
  svg.setAttribute('aria-hidden', 'true')
  for (const [classe, d, grossura] of DESENHOS[id]) {
    const p = document.createElementNS(NS, 'path')
    p.setAttribute('class', `m-${classe}${grossura ? ' m-traco' : ''}`)
    p.setAttribute('d', d)
    if (grossura) p.setAttribute('stroke-width', String(grossura))
    svg.append(p)
  }
  return svg
}

/** A cidade em miniatura, para escolher um bairro nela: a água, os bairros na cor do telhado e as muralhas. */
export function miniaturaDaCidade(estado, corDaPaleta) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', `0 0 ${estado.largura} ${estado.altura}`)
  svg.setAttribute('class', 'miniatura__mapa')
  svg.setAttribute('aria-hidden', 'true')
  const por = (classe, d, cor) => {
    if (!d) return
    const p = document.createElementNS(NS, 'path')
    p.setAttribute('class', classe)
    p.setAttribute('d', d)
    if (cor) p.style.fill = cor
    svg.append(p)
  }
  const emTraco = (pontos, fecha = 'z') => `M${pontos.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}${fecha}`
  por(estado.agua?.base === 'agua' ? 'm-agua' : 'm-terra', `M0 0H${estado.largura}V${estado.altura}H0z`)
  for (const f of estado.agua?.formas || []) por(f.faz === 'terra' ? 'm-terra' : 'm-agua', emTraco(f.p))
  const porCor = new Map()
  for (const b of estado.bairros) porCor.set(b.paleta, (porCor.get(b.paleta) || '') + emTraco(b.contorno))
  for (const [paleta, d] of porCor) por('miniatura__bairro', d, corDaPaleta(paleta))
  for (const m of estado.muralhas) por('miniatura__muro', emTraco(m.p, ''))
  return svg
}
