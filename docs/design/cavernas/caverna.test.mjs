// Os três testes do protótipo das cavernas. Rodar da raiz: node --test docs/design/cavernas/caverna.test.mjs
// Só contas puras: nem tela, nem navegador, nem o programa.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AMOSTRAS, CANAIS, DE_LAVA, criarCampo } from './fonte/campo.js'
import { ALTO, CELULAS, CHAO, FUNDO, LAVA, ROCHA, criarEstado, nivelEm } from './fonte/caverna.js'
import { CAVERNAS, cavernaPronta, conferir } from './fonte/cavernaPronta.js'
import { caixaDaTroca, oQueMudou } from './fonte/cena.js'
import { distanciaAoTrecho, sorte, tocam } from './fonte/contas.js'
import * as gestos from './fonte/gestos.js'
import { criarMesa } from './fonte/mesa.js'
import montar from './fonte/montar.cjs'
import { andar, andares, caminhoAte, comecoDaFicha } from './fonte/passo.js'
import { BLOCO, NOMES_DOS_SOLTOS, soltosDoBloco } from './fonte/soltos.js'
import { aberturaDa, criarConhecido, criarVisao, olhar, receber } from './fonte/vista.js'

const bytes = (m) => Buffer.from(m.buffer, m.byteOffset, m.byteLength)
const iguais = (a, b) => a.length === b.length && Buffer.compare(bytes(a), bytes(b)) === 0
const mesmaCaverna = (a, b) => iguais(a.nivel, b.nivel) && iguais(a.liquido, b.liquido) && JSON.stringify([a.ligacoes, a.luzes, a.objetos, a.aparencia, a.grao]) === JSON.stringify([b.ligacoes, b.luzes, b.objetos, b.aparencia, b.grao])

test('a caverna pronta: 200 sementes sem pedaço solto, com salões, duas alturas e caminho para tudo', () => {
  const lentas = []
  const usadas = new Set([...Object.keys(gestos.LUZES).filter((tipo) => tipo !== 'facho'), ...NOMES_DOS_SOLTOS])
  for (const tipo of Object.keys(CAVERNAS)) {
    for (let semente = 1; semente <= 40; semente += 1) {
      const nome = `${tipo} ${semente}`
      const t0 = performance.now()
      const estado = cavernaPronta(tipo, semente)
      const t1 = performance.now()
      const outra = cavernaPronta(tipo, semente)
      const ms = Math.min(t1 - t0, performance.now() - t1)
      if (ms > 300) lentas.push(`${nome}: ${ms.toFixed(0)} ms`)
      assert.ok(mesmaCaverna(estado, outra), `${nome}: a mesma semente deu outra caverna`)

      for (const o of estado.objetos) usadas.add(o.tipo)
      const r = conferir(estado)
      assert.equal(r.soltos, 0, `${nome}: pedaço sem caminho`)
      assert.equal(r.pontesSemChao, 0, `${nome}: ligação sem chão na ponta`)
      assert.ok(r.saloes >= 4, `${nome}: só ${r.saloes} salões`)
      const m = andares(estado)
      const alturas = new Set(estado.nivel.filter((_, q) => m.firme[q]))
      assert.ok(alturas.size >= 2, `${nome}: tudo na mesma altura`)

      // A pé, passo a passo, a partir do começo da ficha: cada andar de chão tem de ser alcançado.
      const comeco = comecoDaFicha(m, 80, 60)
      const conhece = new Uint8Array(estado.nivel.length).fill(1)
      for (const mancha of m.lista) {
        const [x, y] = [((mancha.celula % m.L) + 0.5) / CELULAS, (Math.floor(mancha.celula / m.L) + 0.5) / CELULAS]
        assert.ok(caminhoAte(m, conhece, comeco, x, y), `${nome}: não se chega a pé em ${x}, ${y}`)
      }
    }
  }
  assert.deepEqual(lentas, [], 'caverna demorando mais de 300 ms')
  // O que se põe e o que nasce sozinho tem desenho na página: peça sem desenho some calada.
  assert.deepEqual([...usadas].filter((nome) => !montar.NOMES.includes(nome)), [], 'peça sem desenho')
})

test('cavar muda só o lugar do gesto, a janela dá o mesmo que refazer tudo, e desfazer volta', () => {
  const [L, A] = [64, 48]
  const s = (n, k) => sorte(77, n, k)
  let estado = criarEstado(L, A, 9)
  estado = gestos.porSalao(estado, [[6, 6], [24, 5], [30, 20], [18, 28], [5, 22]], { colunas: 'poucas' }).estado
  estado = gestos.porSalao(estado, [[38, 20], [58, 18], [60, 40], [40, 43]], { colunas: 'nenhuma' }).estado
  for (const [a, b] of [[[9, 9], [9, 20]], [[20, 9], [26, 14]], [[43, 24], [54, 24]], [[44, 37], [55, 36]]]) estado = gestos.porLigacao(estado, 'madeira', a, b).estado
  const vivo = criarCampo()
  vivo.trocar(estado)
  vivo.garantir([0, 0, L, A])
  const inteiro = (e) => {
    const c = criarCampo()
    c.trocar(e)
    c.garantir([0, 0, L, A])
    return c
  }
  const soltosDe = (campo, e, foraDe) => {
    const lista = []
    for (let j = 0; j * BLOCO < A; j += 1) for (let i = 0; i * BLOCO < L; i += 1) if (!foraDe.some((c) => tocam(c, [i * BLOCO - 1, j * BLOCO - 1, (i + 1) * BLOCO + 1, (j + 1) * BLOCO + 1]))) lista.push([i, j, soltosDoBloco(campo, e, i, j)])
    return JSON.stringify(lista)
  }
  const usados = new Set()
  let sairam = 0
  for (let n = 0; n < 200; n += 1) {
    const p = [3 + s(n, 1) * (L - 6), 3 + s(n, 2) * (A - 6)]
    const q = [p[0] + (s(n, 3) - 0.5) * 16, p[1] + (s(n, 4) - 0.5) * 16]
    const largura = 1 + s(n, 5) * 6
    const lista = [
      ['cavar', () => gestos.cavar(estado, [p, q], largura)], ['cavar', () => gestos.cavar(estado, [p, q], largura)],
      ['encher', () => gestos.encher(estado, [p, q], largura * 0.7)],
      ['porNivel', () => gestos.porNivel(estado, [p, q], largura, [FUNDO, ALTO, CHAO, 4][n % 4])],
      ['porAbismo', () => gestos.porAbismo(estado, [p, q], largura)],
      ['porLiquido', () => gestos.porLiquido(estado, [p, q], largura * 0.6, 1 + (n % 2))],
      ['porTunel', () => gestos.porTunel(estado, [p, q], 2.5)],
      ['porSalao', () => gestos.porSalao(estado, [p, [p[0] + 9, p[1] + 1], [p[0] + 8, p[1] + 9], [p[0], p[1] + 8]], { colunas: 'muitas' })],
      ['porLigacao', () => gestos.porLigacao(estado, ['madeira', 'rampa', 'escada', 'tabua', 'arco'][n % 5], p, q)], ['porLigacao', () => gestos.porLigacao(estado, ['rampa', 'madeira'][n % 2], p, q)],
      ['porLuz', () => gestos.porLuz(estado, ['tocha', 'facho', 'cristal', 'lampiao'][n % 4], ...p)],
    ]
    const [nome, faz] = lista[Math.floor(s(n, 6) * lista.length)]
    const antes = estado
    const copia = { ...antes, nivel: antes.nivel.slice(), liquido: antes.liquido.slice() }
    const r = faz()
    if (r.estado === antes) continue
    usados.add(nome)

    // Fora da caixa que o gesto declarou, nem uma célula muda; dentro do campo, só o alcance dela.
    const caixa = r.caixa
    const troca = caixaDaTroca(antes, r.estado)
    if (troca) assert.ok(caixa && troca[0] >= caixa[0] && troca[1] >= caixa[1] && troca[2] <= caixa[2] && troca[3] <= caixa[3], `${nome} ${n}: mexeu fora da caixa`)
    const { campo: sujas, tudo } = oQueMudou(antes, r.estado, caixa)
    const velho = vivo.dados.slice()
    const soltosAntes = soltosDe(vivo, antes, tudo)
    vivo.trocar(r.estado)
    for (const c of sujas) vivo.sujar(c)
    vivo.garantir([0, 0, L, A])
    for (let j = 0; j < A * AMOSTRAS; j += 1) {
      for (let i = 0; i < L * AMOSTRAS; i += 1) {
        const o = (j * L * AMOSTRAS + i) * CANAIS
        const [x, y] = [(i + 0.5) / AMOSTRAS, (j + 0.5) / AMOSTRAS]
        if (sujas.some((c) => x > c[0] - 0.25 && y > c[1] - 0.25 && x < c[2] + 0.25 && y < c[3] + 0.25)) continue
        for (let k = 0; k < CANAIS; k += 1) if (velho[o + k] !== vivo.dados[o + k]) assert.fail(`${nome} ${n}: o campo mudou longe do gesto, em ${x}, ${y}`)
      }
    }
    assert.equal(soltosDe(vivo, r.estado, tudo), soltosAntes, `${nome} ${n}: pedra ou planta mudou longe do gesto`)
    if (n % 5 === 0) assert.ok(iguais(vivo.dados, inteiro(r.estado).dados), `${nome} ${n}: a janela não deu o mesmo que refazer tudo`)

    // Desfazer é devolver o estado de antes: ele não pode ter sido tocado.
    assert.ok(mesmaCaverna(antes, copia), `${nome} ${n}: o estado de antes foi alterado`)
    // Ligação sem chão na ponta não fica.
    for (const l of r.estado.ligacoes) assert.ok(nivelEm(r.estado, ...l.a) === l.na && nivelEm(r.estado, ...l.b) === l.nb && ![0, ROCHA].includes(l.na), `${nome} ${n}: ligação sem chão`)
    sairam += Math.max(0, antes.ligacoes.length - r.estado.ligacoes.length)
    estado = r.estado
  }
  assert.equal(usados.size, 9, `gestos que valeram: ${[...usados]}`)
  assert.ok(sairam > 0, 'nenhuma ponte perdeu o chão nos 200 gestos')

  // Quem liga dois lugares chega ao outro a pé: em toda largura de túnel, e com o pincel a partir de 1,5 quadrado.
  const passagens = [...gestos.LARGURAS_DO_TUNEL.map((v) => [`túnel de ${v}`, (e, p) => gestos.porTunel(e, p, v)]), ...[1.5, 2, 2.5, 3].map((v) => [`pincel de ${v}`, (e, p) => gestos.cavar(e, p, v)])]
  for (const [nome, abrir] of passagens) {
    let chegou = 0
    for (let n = 0; n < 40; n += 1) {
      const [a, b] = [[8 + s(n, 11) * 6, 10 + s(n, 12) * 28], [50 + s(n, 13) * 6, 10 + s(n, 14) * 28]]
      let e = gestos.cavar(gestos.cavar(criarEstado(L, A, 9), [a], 8).estado, [b], 8).estado
      e = abrir(e, [a, [26 + s(n, 15) * 12, 8 + s(n, 16) * 32], b]).estado
      const m = andares(e)
      if (m.donoEm(a) && m.donoEm(b) && m.grupo(m.donoEm(a)) === m.grupo(m.donoEm(b))) chegou += 1
    }
    assert.equal(chegou, 40, `${nome}: a ficha não passa`)
  }
  assert.ok(gestos.soFresta(criarEstado(L, A, 9), gestos.cavar(criarEstado(L, A, 9), [[10, 24], [54, 24]], 1).estado), 'o pincel de 1 abriu uma fresta e não avisou')

  // O que muda no meio ou na ponta de uma ligação a tira, com aviso; água no fundo do vão, não.
  const comPonte = gestos.porLuz(gestos.porLigacao(gestos.porAbismo(gestos.cavar(criarEstado(L, A, 9), [[10, 24], [54, 24]], 16).estado, [[32, 14], [32, 34]], 9).estado, 'madeira', [25, 24], [39, 24]).estado, 'tocha', 24, 28).estado
  assert.equal(comPonte.ligacoes.length, 1, 'a ponte do teste não nasceu')
  for (const [nome, faz, ficam] of [
    ['rocha no meio', (e) => gestos.encher(e, [[32, 20], [32, 28]], 3), [0, 1]], ['andar mais alto no meio', (e) => gestos.porNivel(e, [[32, 20], [32, 28]], 3, 4), [0, 1]],
    ['lava na ponta', (e) => gestos.porLiquido(e, [comPonte.ligacoes[0].a], 3, LAVA), [0, 1]], ['lava debaixo da tocha', (e) => gestos.porLiquido(e, [[24, 28]], 2, LAVA), [1, 0]],
    ['água no fundo', (e) => gestos.porLiquido(e, [[32, 20], [32, 28]], 4), [1, 1]],
  ]) {
    const r = faz(comPonte)
    assert.deepEqual([r.estado.ligacoes.length, r.estado.luzes.length], ficam, nome)
    assert.equal(r.avisos.length, ficam.includes(0) ? 1 : 0, `${nome}: o aviso`)
  }

  // Na mesa: soltar a alça manda `pointerup` e depois `change`, e o arrasto inteiro é um passo só do desfazer.
  const mesa = criarMesa(criarEstado(L, A, 9))
  for (const enrugada of [0.7, 0.8, 0.9]) mesa.experimentar('aparencia', 0, { enrugada })
  mesa.fecharEnsaio()
  mesa.firmar('aparencia', 0, { enrugada: 0.9 })
  assert.equal(mesa.estado.aparencia.enrugada, 0.9)
  mesa.desfazer()
  assert.equal(mesa.estado.aparencia.enrugada, 0.65, 'um arrasto da alça virou mais de um passo do desfazer')
  assert.ok(!mesa.podeDesfazer(), 'sobrou um passo que não muda nada')

  // Uma pincelada reta só: a distância da beira ao traço varia pelo menos meio quadrado, ou a borda pareceria de régua.
  const reta = gestos.cavar(criarEstado(L, A, 9), [[10, 24], [54, 24]], 4).estado
  const raios = []
  for (let i = 12 * CELULAS; i < 52 * CELULAS; i += 1) {
    let y = 24
    while (nivelEm(reta, (i + 0.5) / CELULAS, y) !== ROCHA) y += 0.5
    raios.push(distanciaAoTrecho((i + 0.5) / CELULAS, y, 10, 24, 54, 24))
  }
  assert.ok(Math.max(...raios) - Math.min(...raios) >= 0.5, 'a beira da pincelada saiu reta')
})

test('a jogadora só recebe o que viu, e a ficha nunca entra na rocha nem muda de altura sem ligação', () => {
  const [L, A] = [80, 60]
  const comum = (e) => {
    e = gestos.porSalao(e, [[6, 6], [30, 5], [34, 24], [20, 30], [5, 24]], { colunas: 'nenhuma' }).estado
    e = gestos.porNivel(e, [[12, 12], [16, 12]], 7, ALTO).estado
    e = gestos.porTunel(e, [[30, 18], [46, 20]], 3).estado
    e = gestos.porSalao(e, [[44, 8], [66, 8], [68, 34], [46, 34]], { colunas: 'nenhuma' }).estado
    return gestos.porLiquido(e, [[63, 11], [65, 12]], 3, LAVA, false).estado
  }
  const doMeio = (e) => {
    e = gestos.porAbismo(e, [[56, 6], [56, 36]], 5, false).estado
    e = gestos.porLigacao(e, 'madeira', [51, 20], [61, 20]).estado
    e = gestos.porLigacao(e, 'escada', [16, 15], [18, 19]).estado
    for (const [x, y] of [[48, 12], [10, 20], [23, 9]]) e = gestos.porLuz(e, 'tocha', x, y).estado
    return gestos.porLuz(e, 'facho', 63, 14).estado
  }
  // Uma caverna simples e outra com um salão secreto atrás de uma parede de 1 quadrado, com luz, peça e ponte lá dentro.
  const simples = doMeio(comum(criarEstado(L, A, 5)))
  let secreta = comum(criarEstado(L, A, 5))
  const m0 = andares(secreta)
  let alto = 60
  for (let x = 47; x < 66; x += 0.5) for (let y = 30; y < 45; y += 0.5) if (nivelEm(secreta, x, y) !== ROCHA) alto = Math.min(alto, 60 - y)
  const teto = 60 - alto + 0.5 + 1
  const nivel = secreta.nivel.slice()
  for (let y = teto; y < teto + 9; y += 0.5) for (let x = 46; x < 68; x += 0.5) nivel[Math.floor(y * CELULAS) * L * CELULAS + Math.floor(x * CELULAS)] = CHAO
  secreta = { ...secreta, nivel }
  for (const x of [48, 53, 58, 63]) secreta = gestos.porLuz(secreta, x % 2 ? 'tocha' : 'cristal', x, teto + 0.75, { raio: 9, forca: 1 }).estado
  secreta = gestos.porLuz(secreta, 'lampiao', 55, teto + 4).estado
  secreta = gestos.porLiquido(secreta, [[50, teto + 1], [62, teto + 1]], 1.5, LAVA, false).estado
  secreta = doMeio(secreta)
  secreta = { ...secreta, luzes: secreta.luzes.slice().reverse(), ligacoes: secreta.ligacoes.slice().reverse() }
  assert.ok(m0.principal && secreta.luzes.length > simples.luzes.length, 'o salão secreto não foi montado')

  const jogar = (estado) => {
    const mundo = andares(estado)
    const visao = criarVisao(estado)
    const dela = criarConhecido(aberturaDa(estado))
    const pacotes = []
    const andadas = []
    let ficha = comecoDaFicha(mundo, 24, 14)
    const parar = (f) => {
      ficha = f
      andadas.push(f)
      const pacote = olhar(visao, f)
      receber(dela, pacote)
      pacotes.push(JSON.stringify(pacote))
    }
    parar(ficha)
    const escada = estado.ligacoes.find((l) => l.tipo === 'escada')
    const meio = [0, 1].map((k) => (escada.a[k] + escada.b[k]) / 2)
    for (const [x, y] of [meio, [13, 12], meio, [24, 18], [30, 18], [37, 19], [44, 20], [48, 26], [49, 32], [50, 25], [56, 20], [62, 25], [63, 31], [62, 24], [56, 20], [49, 16]]) {
      const rota = caminhoAte(mundo, visao.vistas, ficha, x, y)
      assert.ok(rota, `sem caminho até ${x}, ${y}`)
      rota.forEach(parar)
    }
    // Depois, empurrões sem mirar: a regra é que segura.
    for (let n = 0; n < 500; n += 1) {
      const rumo = Math.floor(sorte(3, Math.floor(n / 6)) * 8) * 0.7854
      const r = andar(mundo, ficha, Math.round(Math.cos(rumo)) / CELULAS, Math.round(Math.sin(rumo)) / CELULAS)
      if (r.ficha) parar(r.ficha)
    }
    return { pacotes, andadas, dela, visao }
  }
  const [a, b] = [jogar(simples), jogar(secreta)]
  assert.equal(a.pacotes.length, b.pacotes.length)
  // Só o número do pacote: mostrar os dois inteiros afogaria a saída.
  assert.equal(a.pacotes.findIndex((p, i) => p !== b.pacotes[i]), -1, 'o salão secreto mudou o que a jogadora recebe')
  assert.ok(iguais(a.dela.cena.nivel, b.dela.cena.nivel) && iguais(a.dela.cena.lume.quente, b.dela.cena.lume.quente), 'o salão secreto mudou o desenho dela')
  assert.ok(!/"(id|proximo|semente|grao|luzes)"/.test(a.pacotes.join()), 'o pacote leva número de peça, semente ou lista de luzes')
  assert.ok(a.dela.vistas.every((v, q) => v === 255 || v === simples.nivel[q]), 'ela conhece uma célula errada')

  // A lava é luz: longe da tocha dela, em linha reta livre, aparece; e o clarão dela chega ao desenho.
  const galeria = gestos.porLiquido(gestos.cavar(criarEstado(L, A, 5), [[6, 30], [70, 30]], 8).estado, [[46, 30]], 4, LAVA).estado
  const deLonge = olhar(criarVisao(galeria), { x: 8.25, y: 30.25, nivel: CHAO, sobre: null })
  assert.ok(deLonge.celulas.some(([, , liquido, quente]) => liquido === LAVA && quente > 40), 'a lava longe ficou no escuro')
  assert.ok(deLonge.celulas.some(([q, , liquido, quente]) => liquido !== LAVA && quente > 10 && q % (L * CELULAS) > 30 * CELULAS), 'o chão ao lado da lava ficou no escuro')
  assert.ok(!deLonge.celulas.some(([q, nivel]) => nivel === CHAO && Math.abs((q % (L * CELULAS)) / CELULAS - 30) < 3), 'o meio da galeria, sem luz nenhuma, apareceu')

  // O passo é por células; o desenho é pelo campo. O corpo da ficha tem de caber no desenho também.
  const campo = criarCampo()
  campo.trocar(simples)
  campo.garantir([0, 0, L, A])
  for (const [i, f] of a.andadas.entries()) {
    if (!f.sobre) for (let k = 0; k < 9; k += 1) {
      const [x, y] = [f.x + (k ? Math.cos(k) * 0.3 : 0), f.y + (k ? Math.sin(k) * 0.3 : 0)]
      assert.equal(campo.nivelNoPonto(x, y), f.nivel, `o corpo da ficha saiu do andar em ${f.x}, ${f.y}`)
      assert.ok(campo.ler(x, y, DE_LAVA) < 0, 'a ficha pisou na lava')
    }
    const antes = a.andadas[i - 1]
    if (antes && antes.nivel !== f.nivel) assert.ok(antes.sobre && !f.sobre, `mudou de altura sem ligação em ${f.x}, ${f.y}`)
  }
  assert.ok(new Set(a.andadas.map((f) => f.nivel)).size > 1 && a.andadas.some((f) => f.sobre), 'a andada não subiu nem atravessou nada')
})
