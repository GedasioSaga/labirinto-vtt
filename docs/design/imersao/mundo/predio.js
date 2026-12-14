/*
 * O JOGADOR MUDA O MUNDO, protótipo: o prédio de mentira.
 * Os andares, o que cada coisa vira em cada estado, e a conta de vista e de passagem. Não guarda nada: quem guarda é o mundo.js.
 */
;(function () {
  'use strict'

  const COLS = 7
  const LINS = 13

  const FORA = [
    [0, 0, 7, 0],
    [7, 0, 7, 13],
    [0, 0, 0, 13],
  ]

  const ANDARES = [
    {
      id: 'S',
      nome: 'Subsolo',
      paredes: [...FORA, [0, 13, 7, 13], [0, 5, 3, 5], [4, 5, 7, 5], [0, 8, 1, 8], [2, 8, 5, 8], [6, 8, 7, 8], [4, 8, 4, 13]],
      salas: [
        { nome: 'Máquinas', vaga: [5, 3], na: 'nas Máquinas', x: 0, y: 0, l: 7, a: 5, chao: 'pedra', rot: [5.1, 4.55] },
        { nome: 'Corredor', vaga: [3, 6], na: 'no Corredor', x: 0, y: 5, l: 7, a: 3, chao: 'pedra', rot: [2.2, 6.6] },
        { nome: 'Galeria', vaga: [3, 9], na: 'na Galeria', x: 0, y: 8, l: 4, a: 5, chao: 'terra', rot: [2, 12.5] },
        { nome: 'Doca', vaga: [4, 8], na: 'na Doca', x: 4, y: 8, l: 3, a: 5, chao: 'agua', rot: [5.5, 9.3] },
      ],
      moveis: ['gerador', 'escada', 'caixas', 'barco'],
    },
    {
      id: 'T',
      nome: 'Térreo',
      paredes: [...FORA, [0, 13, 3, 13], [4, 13, 7, 13], [0, 4, 1, 4], [2, 4, 5, 4], [6, 4, 7, 4], [3, 0, 3, 4], [0, 10, 3, 10], [4, 10, 7, 10]],
      salas: [
        { nome: 'Cozinha', vaga: [0, 1], na: 'na Cozinha', x: 0, y: 0, l: 3, a: 4, chao: 'ladrilho', rot: [1.5, 2.85] },
        { nome: 'Escada', vaga: [3, 2], na: 'na Escada', x: 3, y: 0, l: 4, a: 4, chao: 'madeira', rot: [4, 2.9] },
        { nome: 'Salão', vaga: [5, 5], na: 'no Salão', x: 0, y: 4, l: 7, a: 6, chao: 'madeira', rot: [3.5, 4.7] },
        { nome: 'Entrada', vaga: [2, 11], na: 'na Entrada', x: 0, y: 10, l: 7, a: 3, chao: 'pedra', rot: [1.4, 12.4] },
      ],
      moveis: ['fogao', 'escada', 'mesa', 'bancos'],
    },
    {
      id: 'A',
      nome: 'Andar 1',
      paredes: [...FORA, [0, 13, 7, 13], [0, 4, 3, 4], [4, 4, 7, 4], [0, 10, 1, 10], [2, 10, 7, 10], [4, 10, 4, 11], [4, 12, 4, 13]],
      salas: [
        { nome: 'Patamar', vaga: [4, 2], na: 'no Patamar', x: 0, y: 0, l: 7, a: 4, chao: 'madeira', rot: [1.25, 0.6] },
        { nome: 'Sala da lente', vaga: [1, 5], na: 'na Sala da lente', x: 0, y: 4, l: 7, a: 6, chao: 'clara', rot: [1.75, 9.5] },
        { nome: 'Quarto', vaga: [1, 11], na: 'no Quarto', x: 0, y: 10, l: 4, a: 3, chao: 'madeira', rot: [2.1, 10.7] },
        { nome: 'Sala secreta', vaga: [4, 12], na: 'na Sala secreta', x: 4, y: 10, l: 3, a: 3, chao: 'escura', rot: [5.5, 10.7] },
      ],
      moveis: ['escada', 'lente', 'cama', 'arca'],
    },
  ]

  const ESTADOS = {
    energia: { nome: 'Energia', valores: ['Ligada', 'Emergência', 'Desligada'] },
    mare: { nome: 'Maré', valores: ['Baixa', 'Alta'] },
  }

  /** O que cada coisa vira em cada valor. É o "Depende do estado" que o programa já tem em cada porta, luz, passagem e ficha. */
  const COISAS = [
    luz('lS1', 'S', 'Luz das máquinas', 3.5, 3.4, 6.2, 'quente', ['acesa', 'apagada', 'apagada']),
    luz('lS2', 'S', 'Luz vermelha', 4.4, 6.4, 5, 'vermelha', ['apagada', 'acesa', 'apagada']),
    porta('pS1', 'S', 'Grade da galeria', [1, 8], [2, 8], 'grade', ['trancada', 'fechada', 'aberta']),
    porta('pS2', 'S', 'Porta da doca', [5, 8], [6, 8], 'folha', null, ['fechada', 'trancada']),
    pino('eS', 'S', 'Elevador', 6.5, 6.5, ['livre', 'pede', 'trancada']),
    pino('bS', 'S', 'Barco', 5.5, 10.4, null, ['trancada', 'livre']),

    luz('lT1', 'T', 'Luz do salão', 3.5, 7, 6.4, 'quente', ['acesa', 'apagada', 'apagada']),
    luz('lT2', 'T', 'Luz da cozinha', 1.5, 1.7, 3.6, 'quente', ['acesa', 'apagada', 'apagada']),
    luz('lT3', 'T', 'Luz vermelha', 4.6, 5.2, 5.4, 'vermelha', ['apagada', 'acesa', 'apagada']),
    porta('pT1', 'T', 'Porta da cozinha', [1, 4], [2, 4], 'folha', ['fechada', 'fechada', 'trancada']),
    porta('pT2', 'T', 'Porta da rua', [3, 13], [4, 13], 'folha', ['fechada', 'fechada', 'trancada']),
    pino('eT', 'T', 'Elevador', 6.5, 6.5, ['livre', 'pede', 'trancada']),

    luz('lA1', 'A', 'Lente do farol', 3.5, 7, 7, 'lente', ['acesa', 'apagada', 'apagada']),
    luz('lA2', 'A', 'Luz do patamar', 3.2, 1.6, 5, 'quente', ['acesa', 'apagada', 'apagada']),
    luz('lA3', 'A', 'Luz vermelha', 5.4, 5.2, 5, 'vermelha', ['apagada', 'acesa', 'apagada']),
    // A vela não depende de energia: é ela que deixa ver a passagem abrir, de dentro do Quarto.
    luz('lA4', 'A', 'Vela do quarto', 0.6, 12.4, 4.6, 'quente', null),
    porta('pA1', 'A', 'Porta de ferro', [3, 4], [4, 4], 'folha', ['aberta', 'aberta', 'fechada']),
    porta('pA2', 'A', 'Porta do quarto', [1, 10], [2, 10], 'folha', null),
    porta('pA3', 'A', 'Passagem secreta', [4, 11], [4, 12], 'secreta', ['fechada', 'fechada', 'aberta']),

    npc('nilo', 'Nilo', '#8a949c', { Ligada: ['A', 1, 2, 'o patamar'], Emergência: ['T', 3, 8, 'o salão'], Desligada: ['S', 4, 2, 'o gerador'] }),
    npc('dora', 'Dora', '#b98a5a', { Ligada: ['T', 5, 8, 'o salão'], Emergência: ['T', 5, 8, 'o salão'], Desligada: ['T', 4, 11, 'a entrada'] }),
  ]

  function porValor(estado, efeitos) {
    return Object.fromEntries(ESTADOS[estado].valores.map((valor, i) => [valor, efeitos[i]]))
  }
  function regraDe(energia, mare) {
    const regra = {}
    if (energia) regra.energia = porValor('energia', energia)
    if (mare) regra.mare = porValor('mare', mare)
    return regra
  }
  function luz(id, andar, nome, x, y, raio, cor, energia) {
    return { id, tipo: 'luz', andar, nome, x, y, raio, cor, regra: regraDe(energia) }
  }
  function porta(id, andar, nome, a, b, folha, energia, mare) {
    return { id, tipo: 'porta', andar, nome, a, b, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, folha, regra: regraDe(energia, mare) }
  }
  function pino(id, andar, nome, x, y, energia, mare) {
    return { id, tipo: 'pino', andar, nome, x, y, regra: regraDe(energia, mare) }
  }
  function npc(id, nome, cor, postos) {
    const regra = {}
    for (const [valor, [andar, cx, cy, onde]] of Object.entries(postos)) regra[valor] = { andar, x: cx + 0.5, y: cy + 0.5, onde }
    return { id, tipo: 'npc', nome, cor, regra: { energia: regra } }
  }

  /** A escada do andar: é por ela que se muda de andar, e é ela que diz se alguém ficou preso. */
  const ESCADA = { x: 5.5, y: 1.5 }

  const andar = (id) => ANDARES.find((a) => a.id === id)
  const salaDe = (o) => andar(o.andar).salas.find((s) => o.x >= s.x && o.x <= s.x + s.l && o.y >= s.y && o.y <= s.y + s.a)

  // ------------------------------------------------------------------ vista

  /** Distância do raio (origem, direção) até o segmento, ou Infinity. */
  function bate(ox, oy, dx, dy, [x1, y1, x2, y2]) {
    const ex = x2 - x1
    const ey = y2 - y1
    const det = dx * ey - dy * ex
    if (Math.abs(det) < 1e-9) return Infinity
    const t = ((x1 - ox) * ey - (y1 - oy) * ex) / det
    const u = ((x1 - ox) * dy - (y1 - oy) * dx) / det
    return t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 ? t : Infinity
  }

  /** O polígono do que se vê a partir do ponto. */
  function poligono(ox, oy, segs) {
    const angulos = []
    for (const [x1, y1, x2, y2] of segs) {
      for (const [px, py] of [[x1, y1], [x2, y2]]) {
        const a = Math.atan2(py - oy, px - ox)
        angulos.push(a - 1e-4, a, a + 1e-4)
      }
    }
    angulos.sort((a, b) => a - b)
    return angulos.map((a) => {
      const dx = Math.cos(a)
      const dy = Math.sin(a)
      let t = 30
      for (const s of segs) t = Math.min(t, bate(ox, oy, dx, dy, s))
      return [ox + dx * t, oy + dy * t]
    })
  }

  /** Dá para traçar uma linha reta entre os dois pontos sem bater em nada? */
  function linhaLivre(x1, y1, x2, y2, segs) {
    const dist = Math.hypot(x2 - x1, y2 - y1)
    if (dist < 1e-6) return true
    const dx = (x2 - x1) / dist
    const dy = (y2 - y1) / dist
    return !segs.some((s) => bate(x1, y1, dx, dy, s) < dist - 0.02)
  }

  // ------------------------------------------------------------------ passagem, de casa em casa

  /** Alguma destas linhas separa as duas casas vizinhas? */
  function separa(linhas, cx, cy, nx, ny) {
    const mx = (cx + nx) / 2 + 0.5
    const my = (cy + ny) / 2 + 0.5
    return linhas.some(([ax, ay, bx, by]) => (cx !== nx ? ax === bx && Math.abs(ax - mx) < 0.01 && my > ay && my < by : ay === by && Math.abs(ay - my) < 0.01 && mx > ax && mx < bx))
  }

  /** As casas que se alcança a partir de (x, y), com estas linhas barrando o passo. Cada uma lembra de qual casa veio. */
  function casasAlcancadas(x, y, linhas) {
    const ini = [Math.floor(x), Math.floor(y)]
    const veio = new Map([[ini.join(), null]])
    const fila = [ini]
    while (fila.length > 0) {
      const [cx, cy] = fila.shift()
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const nx = cx + dx
        const ny = cy + dy
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= LINS || veio.has(`${nx},${ny}`) || separa(linhas, cx, cy, nx, ny)) continue
        veio.set(`${nx},${ny}`, [cx, cy])
        fila.push([nx, ny])
      }
    }
    return veio
  }

  window.Predio = { COLS, LINS, ANDARES, ESTADOS, COISAS, ESCADA, andar, salaDe, poligono, linhaLivre, casasAlcancadas }
})()
