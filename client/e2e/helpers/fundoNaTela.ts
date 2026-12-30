/**
 * A TELA DA JOGADORA PONTO A PONTO, com "Fundo no lugar do escuro" ligado e desligado (`fundo-todas-as-situacoes.spec.ts`).
 *
 * Cada ponto do mapa cai numa classe, pelo que a página dela recebeu (as props do `PlayerView`, só leitura), nunca pela cor:
 *   - `aVista`: o que ela vê agora (deste piso e, no alto, do de baixo);
 *   - `lembrado`: o que ela já viu deste piso;
 *   - `lembradoDeBaixo`: no alto, o chão de baixo que ela já viu daqui de cima e agora não vê (`anotarOQueVe` vai guardando);
 *   - `nunca`: dentro do mapa e fora das salas e do chão que ela conhece, o que ela nunca viu;
 *   - `nuncaNoChao`: o nunca visto por dentro de uma sala ou de um chão que ela conhece (pode ficar escuro, `escuroDeDentro.ts`);
 *   - `foraDoMapa`: além da borda do mapa.
 * A beira entre o conhecido e o nunca visto fica à parte: do lado de lá são `BEIRA_PX`, e do lado conhecido é a faixa em que o
 * desenho se desfaz no fundo (`BEIRA_EM_CASAS`; quem cobra ponto a ponto até a parede é `fundo-no-escuro.spec.ts`). O que mexe sozinho
 * na tela (duas fotos com a chave ligada que não batem) também sai da conta, em `mexeSozinho`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'

/** O mapa em que ela joga: no alto há dois, e o de baixo vem antes (`src/player/vista/seletorDoMapa.ts`). */
export const MAPA_DELA = 'canvas[data-camera]:not([data-vista-de-baixo] canvas)'

export interface Ponto {
  x: number
  y: number
}

export interface Classe {
  pontos: number
  mudaram: number
  /** Quase pretos na foto com a chave ligada e na desligada. */
  pretosLigada: number
  pretosDesligada: number
}

export type NomeDaClasse = 'aVista' | 'lembrado' | 'lembradoDeBaixo' | 'nunca' | 'nuncaNoChao' | 'foraDoMapa' | 'beira'

export type Conta = Record<NomeDaClasse, Classe> & { mexeSozinho: number }

/** O que a página dela tem agora: onde está a ficha, e se há vista do piso de baixo. */
export interface EstadoDela {
  ficha: Ponto | null
  piso: number
  mapa: string
  temVistaDeBaixo: boolean
  temFundo: boolean
}

/**
 * Roda na página dela: acha as props do `PlayerView` que mora no elemento. Só leitura. O React guarda duas cópias de cada nó, e o
 * elemento pode apontar para a velha: `atual` sobe as duas até a raiz e fica com a que está na tela (sem isto, o piso lido era o
 * de antes de ela subir).
 */
const LER_PROPS = `(el) => {
  const atual = (f) => {
    const alt = f.alternate
    if (alt === null) return f
    let a = f, b = alt
    for (;;) {
      const pa = a.return
      if (pa === null) break
      const pb = pa.alternate
      if (pb === null) { if (pa.return !== null) { a = b = pa.return; continue } break }
      if (pa.child === pb.child) {
        for (let c = pa.child; c; c = c.sibling) { if (c === a) return f; if (c === b) return alt }
        break
      }
      if (a.return !== b.return) { a = pa; b = pb; continue }
      let achou = false
      for (let c = pa.child; c; c = c.sibling) { if (c === a) { achou = true; a = pa; b = pb; break } if (c === b) { achou = true; b = pa; a = pb; break } }
      if (!achou) for (let c = pb.child; c; c = c.sibling) { if (c === a) { a = pb; b = pa; break } if (c === b) { b = pb; a = pa; break } }
    }
    return a.stateNode && a.stateNode.current === a ? f : alt
  }
  const chave = Object.keys(el).find((k) => k.indexOf('__reactFiber$') === 0)
  let no = chave === undefined ? null : el[chave]
  while (no !== null && no !== undefined) {
    const p = no.memoizedProps
    if (p !== null && typeof p === 'object' && 'vision' in p && 'map' in p && 'ownTokens' in p) return atual(no).memoizedProps
    no = no.return
  }
  return null
}`

export async function estadoDela(page: Page): Promise<EstadoDela> {
  return page.evaluate(({ seletor, ler }) => {
    const props = (0, eval)(ler)
    const canvas = document.querySelector(seletor)
    const p = canvas?.parentElement ? props(canvas.parentElement) : null
    const minhas = new Set(p?.ownTokens ?? [])
    const ficha = (p?.map.tokens ?? []).find((t: { id: string }) => minhas.has(t.id))
    return {
      ficha: ficha === undefined ? null : { x: ficha.x, y: ficha.y },
      piso: ficha?.piso ?? 0,
      mapa: String(p?.map.name ?? ''),
      temVistaDeBaixo: document.querySelector('[data-vista-de-baixo]') !== null,
      temFundo: (canvas?.parentElement?.dataset.fundoDaCena ?? '') !== '',
    }
  }, { seletor: MAPA_DELA, ler: LER_PROPS })
}

/** No alto, guarda na página o que ela vê do piso de baixo agora: vira `lembradoDeBaixo` quando ela sair dali. */
export async function anotarOQueVe(page: Page): Promise<void> {
  await page.evaluate((ler) => {
    const props = (0, eval)(ler)
    const baixo = document.querySelector('[data-vista-de-baixo]')
    const visao = baixo === null ? [] : (props(baixo)?.vision ?? [])
    const guardado = Reflect.get(window, '__vistoDeCima') ?? []
    Reflect.set(window, '__vistoDeCima', guardado.concat(visao))
  }, LER_PROPS)
}

export async function pontoNaTela(page: Page, p: Ponto): Promise<Ponto> {
  return page.evaluate(({ seletor, p }) => {
    const canvas = document.querySelector<HTMLCanvasElement>(seletor)
    const [cx, cy, e] = (canvas?.dataset.camera ?? '').split(' ').map(Number)
    if (canvas === null || cx === undefined || cy === undefined || e === undefined) throw new Error('sem o mapa dela na tela')
    const r = canvas.getBoundingClientRect()
    return { x: r.x + cx + p.x * e, y: r.y + cy + p.y * e }
  }, { seletor: MAPA_DELA, p })
}

export interface Fotos {
  ligada: string
  desligada: string
  /** A segunda com a chave ligada: diz o que mexe sozinho. */
  deNovo: string
  /**
   * No meio do passo (`ligada` é um quadro dele): a tela parada de antes, com a chave desligada; `desligada` é a de depois. O
   * escuro só mistura as duas, então a cor de cada ponto conhecido fica entre elas; passou disso, entrou coisa que não é do mapa.
   */
  antes?: string
}

/** Acima disto o ponto mudou; abaixo, é arredondamento do desenho. */
const IGUAL = 2
/** A beira, em px da tela, entre o que ela conhece e o que nunca viu. */
const BEIRA_PX = 3
/** A faixa, em casas, em que o conhecido se desfaz no fundo: a rampa de `AJUSTE_DA_PENUMBRA` (0,45 / 1,5 de desvio, cheia a uns 2 desvios no canto). */
const BEIRA_EM_CASAS = 0.6
/** O corpo da parede passa um pouco do que ela vê: a conta dos pretos do nunca visto só começa daqui. */
const LONGE_PX = 14
const QUASE_PRETO = 24

/** `semAFaixa` (px do mapa): o corredor por onde a ficha anda, no meio do passo. Conta as classes e, com `arquivo`, grava a folha: ligada, desligada e a diferença (vermelho = mudou o que não podia). */
export async function comparar(page: Page, fotos: Fotos, arquivo: string, noAlto: boolean, semAFaixa?: { y0: number; y1: number }): Promise<Conta> {
  const { conta, folha } = await page.evaluate(async ({ fotos, seletor, ler, igual, beiraPx, beiraEmCasas, longePx, quasePreto, noAlto, semAFaixa, comFolha }) => {
    const props = (0, eval)(ler)
    const canvas = document.querySelector<HTMLCanvasElement>(seletor)
    if (canvas === null || canvas.parentElement === null) throw new Error('sem o mapa dela na tela')
    const p = props(canvas.parentElement)
    if (p === null) throw new Error('sem as props do mapa dela')
    const [cx = 0, cy = 0, escala = 1] = (canvas.dataset.camera ?? '').split(' ').map(Number)
    const imagem = async (b64: string) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      return img
    }
    const [iLigada, iDesligada, iDeNovo, iAntes] = await Promise.all([fotos.ligada, fotos.desligada, fotos.deNovo, fotos.antes ?? fotos.desligada].map(imagem))
    if (iLigada === undefined || iDesligada === undefined || iDeNovo === undefined || iAntes === undefined) throw new Error('faltou foto')
    const w = iLigada.width
    const h = iLigada.height
    const novaTela = () => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const g = c.getContext('2d', { willReadFrequently: true })
      if (g === null) throw new Error('sem canvas 2d')
      return { c, g }
    }
    const pontosDe = (img: HTMLImageElement) => {
      const { g } = novaTela()
      g.drawImage(img, 0, 0)
      return g.getImageData(0, 0, w, h).data
    }
    const on = pontosDe(iLigada)
    const off = pontosDe(iDesligada)
    const on2 = pontosDe(iDeNovo)
    const antes = pontosDe(iAntes)
    type P = { x: number; y: number }
    /** 1 onde a forma cobre o ponto da tela. */
    const mascara = (poligonos: readonly P[][], celulas: { cell: number; cols: number; rows: number; bits: Uint8Array } | undefined) => {
      const { g } = novaTela()
      g.setTransform(escala, 0, 0, escala, cx, cy)
      g.fillStyle = '#fff'
      for (const anel of poligonos) {
        if (anel.length < 3) continue
        g.beginPath()
        anel.forEach((q, i) => (i === 0 ? g.moveTo(q.x, q.y) : g.lineTo(q.x, q.y)))
        g.closePath()
        g.fill()
      }
      if (celulas !== undefined) {
        const { cell, cols, rows, bits } = celulas
        for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
          const i = r * cols + c
          if (((bits[i >> 3] ?? 0) >> (i & 7)) & 1) g.fillRect(c * cell - 0.5, r * cell - 0.5, cell + 1, cell + 1)
        }
      }
      const d = g.getImageData(0, 0, w, h).data
      const m = new Uint8Array(w * h)
      for (let i = 0; i < m.length; i += 1) m[i] = (d[i * 4 + 3] ?? 0) > 127 ? 1 : 0
      return m
    }
    /** Os pontos a até `n` px de algum ponto com o valor `v`. */
    const crescer = (m: Uint8Array, n: number, v: number) => {
      const meio = new Uint8Array(w * h)
      const fim = new Uint8Array(w * h)
      for (let y = 0; y < h; y += 1) {
        let falta = -1
        for (let x = 0; x < w; x += 1) { if (m[y * w + x] === v) falta = n; else falta -= 1; if (falta >= 0) meio[y * w + x] = 1 }
        falta = -1
        for (let x = w - 1; x >= 0; x -= 1) { if (m[y * w + x] === v) falta = n; else falta -= 1; if (falta >= 0) meio[y * w + x] = 1 }
      }
      for (let x = 0; x < w; x += 1) {
        let falta = -1
        for (let y = 0; y < h; y += 1) { if (meio[y * w + x] === 1) falta = n; else falta -= 1; if (falta >= 0) fim[y * w + x] = 1 }
        falta = -1
        for (let y = h - 1; y >= 0; y -= 1) { if (meio[y * w + x] === 1) falta = n; else falta -= 1; if (falta >= 0) fim[y * w + x] = 1 }
      }
      return fim
    }
    const vista = mascara(p.vision ?? [], undefined)
    const lembrado = mascara((p.explored?.rings ?? []).map((r: { points: P[] }) => r.points), p.explored)
    const deBaixo = mascara(noAlto ? (Reflect.get(window, '__vistoDeCima') ?? []) : [], undefined)
    // O chão do piso de cima tapa o de baixo: só conta como chão de baixo o que passa dele.
    const chaoDeCima = mascara(noAlto ? p.map.regions.map((r: { points: P[] }) => r.points) : [], undefined)
    const doChao = (p.map.floor ?? []).map(({ shape: s }: { shape: { kind: string; cx: number; cy: number; w: number; h: number; points?: P[] } }) =>
      s.kind === 'rect' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x = 0, y = 0]) => ({ x: s.cx + (x * s.w) / 2, y: s.cy + (y * s.h) / 2 })) : (s.points ?? []))
    const chaoDela = mascara([...p.map.regions.map((r: { points: P[] }) => r.points), ...doChao], undefined)
    const conhecido = new Uint8Array(w * h)
    for (let i = 0; i < conhecido.length; i += 1) conhecido[i] = vista[i] || lembrado[i] ? 1 : 0
    const pertoDoConhecido = crescer(conhecido, beiraPx, 1)
    // No andar de cima o fundo não entra: ali vale a beira fina.
    const pertoDoNunca = crescer(conhecido, noAlto ? beiraPx : Math.max(beiraPx, Math.ceil(beiraEmCasas * p.map.grid * escala)), 0)
    const quaseConhecido = crescer(conhecido, longePx, 1)
    // O que é botão, texto ou janela por cima do mapa não conta: de 4 em 4 px, com os quatro cantos no canvas.
    const PASSO = 4
    const colunas = Math.ceil(w / PASSO) + 1
    const livre = new Uint8Array(colunas * (Math.ceil(h / PASSO) + 1))
    for (let y = 0; y < h; y += PASSO) for (let x = 0; x < w; x += PASSO) {
      if (document.elementFromPoint(x, y) instanceof HTMLCanvasElement) livre[(y / PASSO) * colunas + x / PASSO] = 1
    }
    const noMapa = (x: number, y: number) => {
      const c = Math.floor(x / PASSO)
      const l = Math.floor(y / PASSO)
      return [0, 1, 2].every((dy) => [0, 1, 2].every((dx) => livre[Math.max(0, l + dy - 1) * colunas + Math.max(0, c + dx - 1)] === 1))
    }
    const largura = p.map.width * p.map.grid
    const altura = p.map.height * p.map.grid
    const classe = () => ({ pontos: 0, mudaram: 0, pretosLigada: 0, pretosDesligada: 0 })
    const conta = { aVista: classe(), lembrado: classe(), lembradoDeBaixo: classe(), nunca: classe(), nuncaNoChao: classe(), foraDoMapa: classe(), beira: classe(), mexeSozinho: 0 }
    const { c: telaDif, g: gDif } = novaTela()
    const dif = gDif.createImageData(w, h)
    const CORES = { aVista: [70, 110, 70], lembrado: [60, 60, 100], lembradoDeBaixo: [110, 90, 50], nunca: [25, 25, 25], nuncaNoChao: [40, 25, 25], foraDoMapa: [45, 45, 45], beira: [90, 90, 90] } as const
    const claro = (d: Uint8ClampedArray, i: number) => Math.max(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0)
    const difere = (a: Uint8ClampedArray, b: Uint8ClampedArray, i: number) => [0, 1, 2].some((k) => Math.abs((a[i + k] ?? 0) - (b[i + k] ?? 0)) > igual)
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const k = y * w + x
      const i = k * 4
      dif.data[i + 3] = 255
      if (!noMapa(x, y)) continue
      if (difere(on, on2, i)) { conta.mexeSozinho += 1; dif.data[i] = 255; dif.data[i + 2] = 255; continue }
      const mx = (x + 0.5 - cx) / escala
      const my = (y + 0.5 - cy) / escala
      if (semAFaixa !== undefined && my > semAFaixa.y0 && my < semAFaixa.y1) continue
      const dentro = mx >= 0 && my >= 0 && mx <= largura && my <= altura
      const naBeira = dentro && (conhecido[k] === 1 ? pertoDoNunca[k] === 1 : pertoDoConhecido[k] === 1)
      // A beira do próprio mapa também: o ponto cortado é meio mapa, meio fora.
      const naBorda = Math.min(Math.abs(mx), Math.abs(my), Math.abs(mx - largura), Math.abs(my - altura)) * escala < beiraPx
      const nome = !dentro && !naBorda ? 'foraDoMapa' : naBeira || naBorda ? 'beira' : vista[k] === 1 ? 'aVista' : deBaixo[k] === 1 && chaoDeCima[k] !== 1 ? 'lembradoDeBaixo' : lembrado[k] === 1 ? 'lembrado' : chaoDela[k] === 1 ? 'nuncaNoChao' : 'nunca'
      const alvo = conta[nome]
      const mudou = [0, 1, 2].some((c) => (on[i + c] ?? 0) < Math.min(off[i + c] ?? 0, antes[i + c] ?? 0) - igual || (on[i + c] ?? 0) > Math.max(off[i + c] ?? 0, antes[i + c] ?? 0) + igual)
      const cor = mudou ? ((nome === 'nunca' || nome === 'nuncaNoChao') && !noAlto ? [40, 90, 160] : nome === 'beira' ? [230, 200, 60] : [255, 40, 40]) : CORES[nome]
      for (const c of [0, 1, 2]) dif.data[i + c] = cor[c] ?? 0
      if (mudou) alvo.mudaram += 1
      // No nunca visto, os pretos só contam longe do conhecido (o corpo da parede é escuro com a chave dos dois jeitos).
      if ((nome === 'nunca' || nome === 'nuncaNoChao') && quaseConhecido[k] === 1) continue
      alvo.pontos += 1
      if (claro(on, i) < quasePreto) alvo.pretosLigada += 1
      if (claro(off, i) < quasePreto) alvo.pretosDesligada += 1
    }
    if (!comFolha) return { conta, folha: '' }
    gDif.putImageData(dif, 0, 0)
    const REDUZ = 0.6
    const f = document.createElement('canvas')
    f.width = Math.round(w * REDUZ) * 3 + 20
    f.height = Math.round(h * REDUZ)
    const gf = f.getContext('2d')
    if (gf === null) throw new Error('sem canvas 2d')
    ;[iLigada, iDesligada, telaDif].forEach((img, n) => gf.drawImage(img, n * (Math.round(w * REDUZ) + 10), 0, Math.round(w * REDUZ), f.height))
    return { conta, folha: f.toDataURL('image/jpeg', 0.82).split(',')[1] ?? '' }
  }, { fotos, seletor: MAPA_DELA, ler: LER_PROPS, igual: IGUAL, beiraPx: BEIRA_PX, beiraEmCasas: BEIRA_EM_CASAS, longePx: LONGE_PX, quasePreto: QUASE_PRETO, noAlto, semAFaixa, comFolha: arquivo !== '' })
  if (arquivo !== '') {
    mkdirSync(arquivo.slice(0, arquivo.lastIndexOf('/')), { recursive: true })
    writeFileSync(arquivo, Buffer.from(folha, 'base64'))
  }
  return conta
}

/** A cor média de cada ponto (px do mapa) em cada foto, num quadradinho de 7 px da tela. */
export async function coresNosPontos(page: Page, fotos: readonly string[], pontos: readonly Ponto[]): Promise<number[][][]> {
  const naTela: Ponto[] = []
  for (const p of pontos) naTela.push(await pontoNaTela(page, p))
  return page.evaluate(async ({ fotos, naTela }) => {
    const LADO = 7
    return Promise.all(fotos.map(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')
      if (g === null) throw new Error('sem canvas 2d')
      g.drawImage(img, 0, 0)
      return naTela.map(({ x, y }) => {
        const { data } = g.getImageData(Math.round(x) - 3, Math.round(y) - 3, LADO, LADO)
        const soma = [0, 0, 0]
        for (let i = 0; i < data.length; i += 1) if (i % 4 < 3) soma[i % 4] = (soma[i % 4] ?? 0) + (data[i] ?? 0)
        return soma.map((s) => Math.round(s / (LADO * LADO)))
      })
    }))
  }, { fotos, naTela })
}

/** Quantos pontos do mapa são diferentes entre as telas de duas jogadoras na mesma câmera (a prova do que o mestre esconde). `semIsto`: o nome da ficha de cada uma. */
export async function telasDiferentes(page: Page, a: string, b: string, semIsto: Ponto & { raio: number }, arquivo: string): Promise<number> {
  const { mudaram, folha } = await page.evaluate(async ({ a, b, igual, semIsto }) => {
    const ler = async (b64: string) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')
      if (g === null) throw new Error('sem canvas 2d')
      g.drawImage(img, 0, 0)
      return { img, d: g.getImageData(0, 0, img.width, img.height) }
    }
    const [ia, ib] = await Promise.all([ler(a), ler(b)])
    const { width: w, height: h } = ia.d
    const f = document.createElement('canvas')
    f.width = w * 3
    f.height = h
    const g = f.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    const dif = g.createImageData(w, h)
    let mudaram = 0
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4
      dif.data[i + 3] = 255
      const outro = [0, 1, 2].some((c) => Math.abs((ia.d.data[i + c] ?? 0) - (ib.d.data[i + c] ?? 0)) > igual)
      if (!outro || Math.hypot(x - semIsto.x, y - semIsto.y) < semIsto.raio || !(document.elementFromPoint(x, y) instanceof HTMLCanvasElement)) continue
      dif.data[i] = 255
      mudaram += 1
    }
    g.drawImage(ia.img, 0, 0)
    g.drawImage(ib.img, w, 0)
    g.putImageData(dif, w * 2, 0)
    return { mudaram, folha: f.toDataURL('image/jpeg', 0.75).split(',')[1] ?? '' }
  }, { a, b, igual: IGUAL, semIsto })
  if (arquivo !== '') {
    mkdirSync(arquivo.slice(0, arquivo.lastIndexOf('/')), { recursive: true })
    writeFileSync(arquivo, Buffer.from(folha, 'base64'))
  }
  return mudaram
}
