/**
 * O PAINEL: a barra de cima, as ferramentas, o jeito de ver e o cartão do que está escolhido. As peças `gr-` são as do
 * programa. Cada controle chama a mesa e se acerta sozinho quando o relevo muda; o cartão só se refaz quando muda de
 * assunto, para o controle deslizante não perder a alça no meio do gesto.
 */
import { CENAS } from './cenas.js'
import { ESTREITA, METROS_POR_ALTURA, PONTES, RAIO_DA_MONTANHA, alturaDaFicha, degrausDaMontanha, malhaDe, quedasDoRio } from './relevo.js'
import { VISTAS } from './vistas.js'

const FERRAMENTAS = [
  ['mover', 'Mover', 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6c-3 0-4.4-1.6-5.7-4L4.6 13.7a1.5 1.5 0 0 1 2.6-1.5L9 14.5V8'],
  ['montanha', 'Montanha', 'M2.5 20 9 7l4 7 2.5-4 6 10zM7 11l2 2 2-2.5'],
  ['altura', 'Subir e descer', 'M7 20V6m0 0L3.5 9.5M7 6l3.5 3.5M17 4v14m0 0 3.5-3.5M17 18l-3.5-3.5'],
  ['penhasco', 'Penhasco', 'M3 6h9v5l-1.5 3L12 17v3h9M6 9v2M9 9v3M7 14v3'],
  ['passagem', 'Passagem', 'M3 20h4v-4h4v-4h4V8h4V4h2'],
  ['agua', 'Água', 'M4 4h7v9c0 2-1 3-2 4M8 4v8M4 20c2-2 4-2 6 0s4 2 6 0 3-2 4-1M13 15c1.5-1 3-1 4.5 0'],
  ['material', 'Material', 'M4 17c0-3 4-3 4-6L16 3l5 5-8 8c-3 0-3 4-6 4-1.5 0-3-1-3-3zM13 6l5 5'],
  ['apagar', 'Apagar', 'm8.5 19-4.7-4.7a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5.4 5.4a1.5 1.5 0 0 1 0 2.1L12 19zM8 8l7.5 7.5M8.5 19H20'],
]
const DICAS = {
  mover: 'Arraste para andar no mapa, e a roda chega perto. Arraste uma ficha para levá-la; perto da beira ela diz a queda.',
  montanha: 'Aperte no meio e puxe até o tamanho que quiser. Um clique põe a montanha do cartão.',
  altura: 'Pinte para subir um andar por passada. Segure Alt para descer.',
  penhasco: 'Puxe a beira. O lado de cima nasce alto; F troca o lado.',
  passagem: 'Puxe de um andar até o outro. É só por aqui que a ficha muda de andar.',
  agua: 'Puxe o rio pelos andares: ele corre para o baixo e cai em cachoeira. Lago se pinta dentro de um andar.',
  material: 'Pinte o chão. A parede de baixo pega a cor da rocha do material.',
  apagar: 'Clique numa montanha, passagem, ponte, água, pincelada ou objeto.',
}
const NOMES_DAS_VISTAS = { pintado: 'Penhasco pintado', andares: 'Montanha em andares', inclinada: 'Vista inclinada' }
const NOMES_DAS_HORAS = [['manha', 'Manhã'], ['dia', 'Dia'], ['tarde', 'Tarde'], ['noite', 'Noite']]
const NOMES_DAS_BEIRAS = [['rochosa', 'Rochosa'], ['aPique', 'A pique'], ['emDegraus', 'Em degraus']]
const NOMES_DOS_MATERIAIS = [['grama', 'Grama'], ['terra', 'Terra'], ['pedra', 'Pedra'], ['areia', 'Areia'], ['neve', 'Neve'], ['vulcanica', 'Vulcânica']]
const NOMES_DAS_PASSAGENS = [['escada', 'Escada'], ['rampa', 'Rampa'], ['pedra', 'Ponte de pedra'], ['corda', 'Ponte de corda']]
const NOMES_DAS_PECAS = { tenda0: 'Barraca', tenda1: 'Barraca', tenda2: 'Barraca', fogueira: 'Fogueira', banco: 'Banco', barril: 'Barril', mastro: 'Mastro' }

const quadrados = (v) => `${v.toLocaleString('pt-BR')} ${v === 1 ? 'quadrado' : 'quadrados'}`
const metros = (v) => `${(v * METROS_POR_ALTURA).toLocaleString('pt-BR')} m`
const comSinal = (v) => (v > 0 ? `+${v}` : String(v))

function el(nome, props = {}, ...filhos) {
  const e = document.createElement(nome)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k in e && k !== 'list') e[k] = v
    else e.setAttribute(k, v)
  }
  e.append(...filhos.flat().filter((f) => f !== null))
  return e
}

function icone(d) {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', 'ic')
  svg.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS(NS, 'path')
  p.setAttribute('d', d)
  svg.append(p)
  return svg
}

export function criarPainel({ mesa, verComo }) {
  const $ = (id) => document.getElementById(id)
  /** O que o cartão de agora faz para se acertar com o relevo. */
  let acertos = []
  let assunto = null

  const botoes = FERRAMENTAS.map(([id, nome, d], i) => el('button', { type: 'button', className: 'ferr', title: `${nome} (tecla ${i + 1})`, onclick: () => mesa.pegar(id) }, icone(d), nome))
  $('ferramentas').append(...botoes)
  $('desfazer').addEventListener('click', mesa.desfazer)
  $('refazer').addEventListener('click', mesa.refazer)
  $('jogadora').addEventListener('click', () => verComo($('jogadora').getAttribute('aria-checked') !== 'true'))
  const jeito = grupo('Jeito de ver', VISTAS.map((v) => [v, NOMES_DAS_VISTAS[v]]), () => mesa.olhar.vista, (vista) => mesa.olharDe({ vista }), (_, nome) => nome, 'gr-seg')
  for (const b of jeito.children) Object.assign(b, { className: 'gr-seg__op', title: 'Jeito de ver (V troca)' })
  $('jeito').append(jeito)
  const sempre = acertos
  mesa.escutar(acertar)
  acertar()

  return { acertar, ferramentaNumero: (n) => FERRAMENTAS[n - 1] && mesa.pegar(FERRAMENTAS[n - 1][0]), aoRiscar, outroJeito }

  /** A tecla V passa pelos três jeitos, na ordem dos botões. */
  function outroJeito() {
    mesa.olharDe({ vista: VISTAS[(VISTAS.indexOf(mesa.olhar.vista) + 1) % VISTAS.length] })
  }

  function acertar() {
    botoes.forEach((b, i) => b.setAttribute('aria-pressed', String(FERRAMENTAS[i][0] === mesa.ferramenta)))
    $('desfazer').disabled = !mesa.podeDesfazer()
    $('refazer').disabled = !mesa.podeRefazer()
    const agora = mesa.escolhido ? `${mesa.escolhido.tipo} ${mesa.escolhido.id}` : `nada ${mesa.ferramenta} ${mesa.novo.agua.tipo} ${mesa.novo.passagem.tipo}`
    if (agora !== assunto) {
      assunto = agora
      acertos = []
      $('cartao').replaceChildren(...cartao())
    }
    for (const f of [...sempre, ...acertos]) f()
    falar(mesa.recado ? mesa.recado.texto : DICAS[mesa.ferramenta], mesa.recado ? mesa.recado.tom : '')
  }

  function falar(texto, tom = '') {
    if ($('recado').textContent !== texto) $('recado').textContent = texto
    $('recado').dataset.tom = tom
  }

  /** Enquanto ele puxa, a barra de cima diz como terminar (ou por que não cabe). */
  function aoRiscar(texto, tom) {
    if (texto) falar(texto, tom)
    else acertar()
  }

  // -------------------------------------------------------------- os cartões

  function cartao() {
    const e = mesa.escolhido
    if (e) return { montanha: aMontanha, penhasco: oPenhasco, passagem: aPassagem, ponte: aPonte, rio: oRio, lago: oLago, ficha: aFicha, peca: aPeca }[e.tipo](e.id)
    return { montanha: montanhaNova, altura: subirEDescer, penhasco: penhascoNovo, passagem: passagemNova, agua: aguaNova, material: materialNovo }[mesa.ferramenta]?.() ?? oMapa()
  }

  function cabeca(titulo, frase) {
    const p = el('p')
    acertos.push(() => { p.textContent = frase() })
    return el('header', { className: 'pagina__topo' }, el('h2', {}, titulo), p)
  }
  function corpo(...filhos) {
    return el('div', { className: 'pagina__corpo rola' }, ...filhos)
  }
  function botao(texto, aoClicar, classe = '') {
    return el('button', { type: 'button', className: `gr-bt gr-bt--largo ${classe}`, onclick: aoClicar }, texto)
  }
  function nota(texto) {
    return el('p', { className: 'gr-nota' }, texto)
  }
  function achar(id) {
    return mesa.estado.formas.find((f) => f.id === id)
  }
  /** O que muda numa coisa que já está no mapa: a alça anda, a alça para, um clique. */
  function mexe(id) {
    return { anda: (m) => mesa.experimentar(id, m), para: (m) => mesa.firmar(id, m), clica: (m) => mesa.mudar(id, m) }
  }
  function mexeNoNovo(tipo) {
    const muda = (m) => mesa.mudarNovo(tipo, m)
    return { anda: muda, para: muda, clica: muda }
  }

  function oMapa() {
    const { anda, para, clica } = mexe(null)
    const estado = () => mesa.estado
    const neve = medida('Neve a partir da altura', -4, 20, 1, comSinal, () => estado().neveAcimaDe ?? 6, (v) => ({ neveAcimaDe: v }), anda, para)
    acertos.push(() => { neve.hidden = estado().neveAcimaDe === null })
    const paralaxe = liga('Paralaxe', '', () => mesa.olhar.paralaxe, (v) => mesa.olharDe({ paralaxe: v }))
    acertos.push(() => {
      paralaxe.disabled = mesa.olhar.vista !== 'andares'
      paralaxe.lastChild.textContent = paralaxe.disabled ? 'Só existe no jeito Montanha em andares' : 'Os andares de cima correm mais que os de baixo quando você anda no mapa'
    })
    return [
      cabeca('O mapa', () => `${estado().largura} por ${estado().altura} quadrados`),
      corpo(
        el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, 'Cenas prontas'), el('div', { className: 'pilha' }, CENAS.map((c) => botao(c.nome, () => mesa.abrirCena(c.id))))),
        opcoes('Hora', NOMES_DAS_HORAS, () => estado().hora, (hora) => clica({ hora })),
        medida('Névoa nos andares de baixo', 0, 1, 0.05, (v) => `${Math.round(v * 100)}%`, () => estado().nevoa, (v) => ({ nevoa: v }), anda, para),
        paralaxe,
        liga('Neve só no alto', 'O topo fica branco e o resto continua como está', () => estado().neveAcimaDe !== null, (v) => clica({ neveAcimaDe: v ? 6 : null })),
        neve,
        liga('Altura escrita', 'Um número por andar, só para você', () => mesa.olhar.numeros, (v) => mesa.olharDe({ numeros: v })),
        liga('Mato e pedras', 'Árvores, moitas e pedras soltas', () => estado().enfeites, (v) => clica({ enfeites: v })),
        el('div', { className: 'mapa__fim pilha' }, botao('Começar vazio', mesa.comecarVazio), botao('Mapa grande, 160 por 120', mesa.abrirMapaGrande)),
      ),
    ]
  }

  // montanha
  function montanhaNova() {
    return [cabeca('Montanha nova', () => 'Vale para a próxima que você puxar'), corpo(...escolhasDaMontanha(() => mesa.novo.montanha, mexeNoNovo('montanha')))]
  }
  function aMontanha(id) {
    const ler = () => achar(id)
    const frase = () => {
      const f = ler()
      const coube = degrausDaMontanha(f).coube
      return `${coube === 1 ? '1 andar' : `${coube} andares`}, ${metros(f.altura)} de altura`
    }
    return [
      cabeca('Montanha', frase),
      corpo(botao('Sorteio novo', () => mesa.sortear(id), 'gr-bt--primario'), ...escolhasDaMontanha(ler, mexe(id)), fim('Apagar a montanha', { tipo: 'montanha', id })),
    ]
  }
  function escolhasDaMontanha(ler, { anda, para, clica }) {
    return [
      medida('Altura', 1, 20, 1, comSinal, () => ler().altura, (v) => ({ altura: v }), anda, para),
      medida('Andares', 1, 8, 1, String, () => ler().andares, (v) => ({ andares: v }), anda, para),
      medida('Tamanho', RAIO_DA_MONTANHA[0], RAIO_DA_MONTANHA[1], 1, (v) => `${quadrados(Math.round(v * 2))} de ponta a ponta`, () => ler().raio, (v) => ({ raio: v }), anda, para),
      faixa('Contorno', 'Redondo', 'Irregular', () => ler().irregular, (v) => ({ irregular: v }), anda, para),
      opcoes('Beira', NOMES_DAS_BEIRAS, () => ler().beira, (beira) => clica({ beira })),
      materiais(() => ler().material, (material) => clica({ material })),
      liga('Escadas até o topo', 'Uma escada talhada em cada andar', () => ler().trilha, (v) => clica({ trilha: v })),
    ]
  }

  // subir e descer
  function subirEDescer() {
    const ler = () => mesa.novo.altura
    const { anda, para, clica } = mexeNoNovo('altura')
    return [
      cabeca('Subir e descer', () => (ler().desce ? 'O pincel cava' : 'O pincel ergue')),
      corpo(
        opcoes('Pincel', [[false, 'Subir'], [true, 'Descer']], () => ler().desce, (desce) => clica({ desce })),
        medida('Tamanho do pincel', 1, 8, 1, quadrados, () => ler().tamanho, (v) => ({ tamanho: v }), anda, para),
        medida('Tamanho do andar', 1, 6, 1, (v) => `${v} (${metros(v)})`, () => ler().degrau, (v) => ({ degrau: v }), anda, para),
        nota('Uma passada muda cada lugar uma vez só. O chão vai de -5 a +20.'),
      ),
    ]
  }

  // penhasco
  function penhascoNovo() {
    return [cabeca('Penhasco novo', () => 'Vale para o próximo que você puxar'), corpo(...escolhasDoPenhasco(() => mesa.novo.penhasco, mexeNoNovo('penhasco')))]
  }
  function oPenhasco(id) {
    const ler = () => achar(id)
    return [
      cabeca('Penhasco', () => `${metros(ler().altura)} de queda`),
      corpo(botao('Virar o lado alto (F)', () => mesa.virar(id), 'gr-bt--primario'), ...escolhasDoPenhasco(ler, mexe(id)), fim('Apagar o penhasco', { tipo: 'penhasco', id })),
    ]
  }
  function escolhasDoPenhasco(ler, { anda, para, clica }) {
    return [
      medida('Altura', 1, 20, 1, comSinal, () => ler().altura, (v) => ({ altura: v }), anda, para),
      medida('Largura do alto', 4, 40, 1, quadrados, () => ler().fundo, (v) => ({ fundo: v }), anda, para),
      opcoes('Beira', NOMES_DAS_BEIRAS, () => ler().beira, (beira) => clica({ beira })),
      materiais(() => ler().material, (material) => clica({ material })),
    ]
  }

  // passagens
  function passagemNova() {
    const ler = () => mesa.novo.passagem
    const { anda, para, clica } = mexeNoNovo('passagem')
    const { tipo } = ler()
    const ponte = PONTES[tipo]
    return [
      cabeca('Passagem nova', () => 'Vale para a próxima que você puxar'),
      corpo(
        opcoes('O que é', NOMES_DAS_PASSAGENS, () => ler().tipo, (v) => clica({ tipo: v }), 'gr-seg--dois'),
        ...(ponte
          ? [nota(`Vai até ${quadrados(ponte.vao)}, com até ${ponte.desnivel} de diferença entre as pontas. A ficha passa por cima e por baixo.`)]
          : [medida('Largura', ESTREITA, 4, 0.5, quadrados, () => ler().largura, (v) => ({ largura: v }), anda, para), nota(tipo === 'escada' ? 'Talhada na rocha. Se o traço cruza vários andares, nasce uma escada em cada um onde couber, e o recado diz qual faltou.' : 'Comprida e suave: ocupa o dobro do chão da escada. Em andares apertados pode não caber, e o recado diz qual faltou.')]),
      ),
    ]
  }
  function aPassagem(id) {
    const f = achar(id)
    const nome = f.que === 'escada' ? 'Escada' : 'Rampa'
    return [cabeca(nome, () => `Do andar ${comSinal(f.de)} ao ${comSinal(f.para)}`), corpo(nota('Se um dos dois andares sair do lugar, ela sai junto e o recado avisa.'), fim(`Apagar a ${nome.toLowerCase()}`, { tipo: 'passagem', id }))]
  }
  function aPonte(id) {
    const f = achar(id)
    const vao = Math.round(Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]))
    return [
      cabeca(f.que === 'pedra' ? 'Ponte de pedra' : 'Ponte de corda', () => `${quadrados(vao)} de vão`),
      corpo(nota('Arraste uma ficha até ela para pôr em cima. Com Shift, a ficha fica embaixo.'), fim('Apagar a ponte', { tipo: 'ponte', id })),
    ]
  }

  // água
  function aguaNova() {
    const ler = () => mesa.novo.agua
    const { anda, para, clica } = mexeNoNovo('agua')
    return [
      cabeca(ler().tipo === 'rio' ? 'Rio novo' : 'Lago novo', () => 'Vale para o próximo que você puxar'),
      corpo(
        opcoes('Água', [['rio', 'Rio'], ['lago', 'Lago']], () => ler().tipo, (tipo) => clica({ tipo })),
        ler().tipo === 'rio'
          ? medida('Largura', 1.5, 6, 0.5, quadrados, () => ler().largura, (v) => ({ largura: v }), anda, para)
          : medida('Tamanho do pincel', 2, 8, 1, quadrados, () => ler().tamanho, (v) => ({ tamanho: v }), anda, para),
        nota('A água segura a ficha: para atravessar, ponha uma ponte.'),
      ),
    ]
  }
  function oRio(id) {
    const { anda, para } = mexe(id)
    const frase = () => {
      const n = quedasDoRio(malhaDe(mesa.estado), id).length
      return n ? `${n} ${n === 1 ? 'cachoeira' : 'cachoeiras'}` : 'Sem cachoeira'
    }
    return [cabeca('Rio', frase), corpo(medida('Largura', 1.5, 6, 0.5, quadrados, () => achar(id).largura, (v) => ({ largura: v }), anda, para), fim('Apagar o rio', { tipo: 'rio', id }))]
  }
  function oLago(id) {
    return [cabeca('Lago', () => `${quadrados(Math.round(achar(id).celulas.length / 4))} de água`), corpo(fim('Apagar o lago', { tipo: 'lago', id }))]
  }

  function materialNovo() {
    const ler = () => mesa.novo.material
    const { anda, para, clica } = mexeNoNovo('material')
    return [cabeca('Material', () => 'Pinte o chão de qualquer andar'), corpo(materiais(() => ler().material, (material) => clica({ material })), medida('Tamanho do pincel', 1, 8, 1, quadrados, () => ler().tamanho, (v) => ({ tamanho: v }), anda, para))]
  }

  // o que é solto
  function aFicha(id) {
    const ler = () => mesa.estado.fichas.find((f) => f.id === id)
    const frase = () => {
      const z = Math.round(alturaDaFicha(malhaDe(mesa.estado), ler()))
      return `${ler().camada === 'chao' ? 'De pé' : 'Em cima da ponte'}, na altura ${comSinal(z)}`
    }
    return [cabeca(ler().dela ? 'Ficha da jogadora' : 'Ficha', frase), corpo(nota('Arraste para levar a qualquer lugar. Andando, ela só muda de andar por rampa, escada ou ponte.'))]
  }
  function aPeca(id) {
    const f = mesa.estado.pecas.find((p) => p.id === id)
    return [cabeca(NOMES_DAS_PECAS[f.peca], () => 'Arraste para mudar de lugar'), corpo(fim('Apagar', { tipo: 'peca', id }))]
  }

  function fim(texto, coisa) {
    return el('div', { className: 'ficha__fim' }, botao(texto, () => mesa.apagar(coisa)))
  }

  // -------------------------------------------------------------- os controles

  /** Grupo de uma escolha só: Tab entra, as setas trocam. */
  function grupo(rotulo, itens, ler, muda, montar, classe) {
    const botoesDele = itens.map(([valor, nome]) => el('button', { type: 'button', role: 'radio', onclick: () => valor !== ler() && muda(valor) }, montar(valor, nome)))
    const caixa = el('div', { className: classe, role: 'radiogroup', 'aria-label': rotulo }, botoesDele)
    caixa.addEventListener('keydown', (e) => {
      const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (!passo) return
      e.preventDefault()
      e.stopPropagation()
      const i = (botoesDele.indexOf(document.activeElement) + passo + itens.length) % itens.length
      muda(itens[i][0])
      botoesDele[i].focus()
    })
    acertos.push(() => {
      const escolhido = itens.findIndex(([v]) => v === ler())
      botoesDele.forEach((b, i) => {
        b.setAttribute('aria-checked', String(i === escolhido))
        b.tabIndex = i === Math.max(0, escolhido) ? 0 : -1
      })
    })
    return caixa
  }

  function opcoes(rotulo, itens, ler, muda, classe = '') {
    const caixa = grupo(rotulo, itens, ler, muda, (_, nome) => nome, `gr-seg ${classe}`)
    for (const b of caixa.children) b.className = 'gr-seg__op'
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo), caixa)
  }

  function materiais(ler, muda) {
    const amostra = (id, nome) => [el('i', { className: `cor cor--${id}` }), nome]
    const caixa = grupo('Material', NOMES_DOS_MATERIAIS, ler, muda, amostra, 'materiais')
    for (const b of caixa.children) b.className = 'material'
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, 'Material'), caixa)
  }

  /** Controle deslizante: `anda` durante o gesto, `para` ao soltar. Quem volta ao valor de antes solta sem `change`. */
  function deslizante(rotulo, props, ler, montar, anda, para, dizer) {
    const campo = el('input', { type: 'range', className: 'gr-faixa', 'aria-label': rotulo, ...props })
    campo.addEventListener('input', () => {
      campo.setAttribute('aria-valuetext', dizer(Number(campo.value)))
      anda(montar(Number(campo.value)))
    })
    campo.addEventListener('change', () => para(montar(Number(campo.value))))
    for (const soltou of ['pointerup', 'pointercancel', 'blur']) campo.addEventListener(soltou, mesa.fecharEnsaio)
    acertos.push(() => {
      if (Number(campo.value) !== ler()) campo.value = String(ler())
      campo.setAttribute('aria-valuetext', dizer(ler()))
    })
    return campo
  }

  function faixa(rotulo, menos, mais, ler, montar, anda, para) {
    const dizer = (v) => `${Math.round(v * 100)}% ${mais.toLowerCase()}`
    return el('div', { className: 'gr-campo' }, deslizante(rotulo, { min: '0', max: '1', step: '0.05' }, ler, montar, anda, para, dizer), el('p', { className: 'gr-campo__rot', 'aria-hidden': 'true' }, el('span', {}, menos), el('span', {}, mais)))
  }

  function medida(rotulo, min, max, step, dizer, ler, montar, anda, para) {
    const valor = el('output')
    acertos.push(() => { valor.textContent = dizer(ler()) })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, rotulo, valor), deslizante(rotulo, { min: String(min), max: String(max), step: String(step) }, ler, montar, anda, para, dizer))
  }

  function liga(rotulo, ajuda, ler, muda) {
    const b = el('button', { type: 'button', className: 'gr-liga', role: 'switch', onclick: () => muda(!ler()) }, el('span', { className: 'gr-liga__rot' }, rotulo), el('span', { className: 'gr-liga__trilho', 'aria-hidden': 'true' }), el('span', { className: 'gr-liga__ajuda' }, ajuda))
    acertos.push(() => b.setAttribute('aria-checked', String(ler())))
    return b
  }
}
