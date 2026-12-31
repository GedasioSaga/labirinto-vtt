/** O QUE FICA NA MOLDURA: a paleta e a gaveta do pincel, os números, as vistas, o relógio e o cartão Experimente. */
import { botao, chave, el, escolher, lista, regua, trocarMiolo } from './controles.js'
import { DESAFIOS } from './desafios.js'
import { NPCS, comoHora, contas, nomeDoOficio } from './gente.js'
import { icone } from './icones.js'
import { CHAOS, CORES, ESTILOS, LOJAS, MODELOS_DE_CASA, OBJETOS, TRACADOS, USOS } from './modelo.js'
import { AGUAS, formaAtual, formasDo } from './pinceis.js'
import { VISTAS } from './vistas.js'

const PINCEIS = [['cursor', 'Cursor', 'V'], ['bairro', 'Bairro', 'B'], ['rua', 'Rua', 'U'], ['casa', 'Casa', 'C'], ['arvore', 'Árvore', 'A'], ['muro', 'Muro', 'M'], ['agua', 'Água', 'G'], ['gente', 'Gente', 'P'], ['apagar', 'Apagar', 'X']]
export const TECLA_DO_PINCEL = Object.fromEntries(PINCEIS.map(([v, , t]) => [t.toLowerCase(), v]))
const COMO = {
  bairro: { mao: 'Arraste no chão e desenhe a volta do bairro. Dentro de um bairro, vira um pedaço dele.', pincel: 'Pinte o chão: onde passar vira bairro.', retangulo: 'Arraste de um canto ao outro.', circulo: 'Arraste do meio para fora.', pontos: 'Clique ponto a ponto. Enter fecha.', quarteirao: 'Clique num quarteirão entre ruas.' },
  rua: { mao: 'Arraste: a rua segue o seu dedo.', reta: 'Arraste de uma ponta à outra.', curva: 'Clique ponto a ponto; ela faz a curva. Enter termina.', grade: 'Arraste a área das ruas em grade.', circulo: 'Arraste do meio para fora.' },
}
const QUANTOS = 5
const ESPERA_DAS_CONTAS = 90

export function criarPainel({ casas, mesa, aoVista, aoHora, aoTocar, aoPor }) {
  const { paleta, gaveta, numeros, vistas, relogio, desafios } = casas
  let vista = 'nada'
  let hora = 10
  let tocando = false
  let abertos = { vistas: false, desafios: true }
  let espera = 0

  // ---------------------------------------------------------------- paleta e gaveta

  function mostrarPaleta() {
    trocarMiolo(paleta, PINCEIS.map(([v, nome, tecla]) => el('button', { type: 'button', class: 'pincel', 'aria-pressed': String(mesa.pincel === v), title: `${nome} (${tecla})`, dados: { k: v }, onclick: () => mesa.pegar(mesa.pincel === v ? 'cursor' : v) }, icone(v), el('span', {}, nome))))
    const { pincel } = mesa
    gaveta.hidden = pincel === 'cursor'
    if (pincel === 'cursor') return
    const op = mesa.opcoes[pincel]
    const mudar = (campos) => mesa.mudarOpcao(campos)
    const formas = formasDo(pincel, op)
    const forma = formaAtual(pincel, op)
    const nome = pincel === 'forma' ? (op.faz ? 'Aumentar o bairro' : 'Diminuir o bairro') : PINCEIS.find(([v]) => v === pincel)[1]
    trocarMiolo(gaveta, [
      el('h2', {}, nome),
      el('div', { class: 'gaveta__corpo rola' },
        pincel !== 'agua' && formas.length > 0 && escolher('Como desenhar', formas, forma, (v) => mudar({ forma: v }), { colunas: 2 }),
        COMO[pincel]?.[forma] && el('p', { class: 'nota' }, COMO[pincel][forma]),
        ({ bairro: daBairro, rua: daRua, casa: daCasa, arvore: daArvore, muro: daMuro, agua: daAgua, gente: daGente, apagar: daApagar, forma: daForma })[pincel](op, mudar, forma),
        pincel !== 'forma' && chave('Ficar na mão', op.ficar, (ficar) => mudar({ ficar }), op.ficar ? 'Esc ou o botão direito larga.' : 'Depois do desenho, volta o cursor.')),
    ])
  }
  const tamanhoDoPincel = (op, mudar, ate = 24) => regua('Tamanho do pincel', op.raio, { de: 1, ate, passo: 0.5, diz: (v) => `${String(v * 2).replace('.', ',')} quadrados` }, (raio) => mudar({ raio }), (raio) => { mesa.opcoes[mesa.pincel].raio = raio })
  const usos = (nome, valor, aoEscolher) => el('div', { class: 'usos', role: 'radiogroup', 'aria-label': nome }, Object.entries(USOS).map(([v, u]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === valor), title: u.diz, dados: { k: `uso.${v}` }, onclick: () => aoEscolher(v) }, el('i', { estilo: { background: u.cor } }), u.nome)))
  const campo = (nome, dentro) => el('div', { class: 'campo' }, el('p', { class: 'campo__nome' }, nome), dentro)

  const daBairro = (op, mudar, forma) => [
    forma === 'pincel' && tamanhoDoPincel(op, mudar),
    campo('O que nasce', usos('O que nasce', op.uso, (uso) => mudar({ uso }))), el('p', { class: 'nota' }, `${USOS[op.uso].diz}. ${USOS[op.uso].semCasa ? '' : `Uns ${USOS[op.uso].gente.porCasa} moradores por casa.`}`),
    forma !== 'quarteirao' && [
      escolher('Estilo', Object.entries(ESTILOS).map(([v, e]) => [v, e.nome]), op.estilo, (estilo) => mudar({ estilo, cor: null }), { colunas: 2 }),
      campo('Telhados', el('div', { class: 'cores', role: 'radiogroup', 'aria-label': 'Telhados' }, ESTILOS[op.estilo].cores.map((c) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(op.cor === c), 'aria-label': CORES[c].nome, title: CORES[c].nome, dados: { k: `cor.${c}` }, estilo: { '--cor': CORES[c].mostra }, onclick: () => mudar({ cor: op.cor === c ? null : c }) })))),
      escolher('Ruas de dentro', Object.entries(TRACADOS), op.tracado, (tracado) => mudar({ tracado }), { colunas: 2 }),
    ],
  ]
  const daRua = (op, mudar) => [
    regua('Largura', op.largura, { de: 1.2, ate: 8, passo: 0.2, diz: (v) => `${String(v).replace('.', ',')} quadrados` }, (largura) => mudar({ largura })), escolher('Chão', Object.entries(CHAOS), op.chao, (chao) => mudar({ chao }), { colunas: 3 }),
    chave('Casas dos dois lados', op.comCasas, (comCasas) => mudar({ comCasas }), 'Fora de bairro, a rua já nasce com casas.'), op.comCasas && lista('Que casas', Object.entries(USOS).filter(([, u]) => !u.semCasa).map(([v, u]) => [v, u.nome]), op.uso, (uso) => mudar({ uso })),
    el('p', { class: 'nota' }, 'Sobre a água a ponte se faz sozinha. Ponta perto de outra rua gruda nela.'),
  ]
  const daCasa = (op, mudar) => [
    escolher('Que casa', Object.entries(MODELOS_DE_CASA).map(([v, m]) => [v, m.nome]), op.modelo, (modelo) => mudar({ modelo, loja: '' }), { colunas: 2 }), lista('O que funciona nela', [['', MODELOS_DE_CASA[op.modelo].loja ? LOJAS[MODELOS_DE_CASA[op.modelo].loja][0] : 'Só moradia'], ...Object.entries(LOJAS).map(([v, [n]]) => [v, n])], op.loja, (loja) => mudar({ loja })),
    escolher('Estilo fora de bairro', Object.entries(ESTILOS).map(([v, e]) => [v, e.nome]), op.estilo, (estilo) => mudar({ estilo }), { colunas: 2 }), chave('Virar para a rua', op.ima, (ima) => mudar({ ima }), 'Perto de uma rua ela encosta e fica de frente.'),
    el('p', { class: 'nota' }, 'Clique para pôr. Clicar numa casa pronta escolhe ela.'),
  ]
  const daArvore = (op, mudar) => [escolher('O que plantar', Object.entries(OBJETOS).map(([v, o]) => [v, o.nome]), op.tipo, (tipo) => mudar({ tipo }), { colunas: 2 }), tamanhoDoPincel(op, mudar), regua('Quanto junto', op.aperto, {}, (aperto) => mudar({ aperto })), el('p', { class: 'nota' }, 'Pinte o chão. Pincel bem pequeno põe uma por clique.')]
  const daMuro = () => [el('p', { class: 'nota' }, 'Termine perto de onde começou e o muro se fecha. Onde uma rua atravessa, abre um portão.')]
  const daAgua = (op, mudar, forma) => [
    escolher('O que fazer', Object.entries(AGUAS).map(([v, [n]]) => [v, n]), op.que, (que) => mudar({ que }), { colunas: 2 }), escolher('Como desenhar', formasDo('agua', op), forma, (v) => mudar({ forma: v }), { colunas: 2 }),
    (op.que === 'rio' || forma === 'pincel') && tamanhoDoPincel(op, mudar, 16), !['cais', 'pier', 'quebramar'].includes(op.que) && escolher('Margem', [['praia', 'Areia'], ['falesia', 'Pedra'], ['cais', 'Cais']], op.beira, (beira) => mudar({ beira })),
  ]
  const daGente = (op, mudar) => [
    escolher('O que o pincel faz', [['mais', 'Mais gente'], ['menos', 'Menos gente'], ['npc', 'Personagem']], op.faz, (faz) => mudar({ faz })),
    op.faz === 'npc' ? [lista('Quem', NPCS.map((p) => [p.id, p.nome]), op.npc, (npc) => mudar({ npc })), el('p', { class: 'nota' }, 'Clique na casa onde ele mora. Cada um mora num lugar só.')] : [regua('Por passada', op.quantos, { de: 1, ate: 8, passo: 1, diz: (v) => `${v} por casa` }, (quantos) => mudar({ quantos })), tamanhoDoPincel(op, mudar), el('p', { class: 'nota' }, 'Passe por cima das casas. A vista Moradores mostra onde mora mais gente.')],
  ]
  const daApagar = (op, mudar) => [escolher('O que apaga', [['verde', 'Só plantas'], ['tudo', 'Casas e plantas']], op.so, (so) => mudar({ so })), tamanhoDoPincel(op, mudar), el('p', { class: 'nota' }, 'O que está trancado fica. Para apagar rua, muro ou água, escolha e tecle Delete.')]
  const daForma = (op, mudar) => [escolher('O que o pincel faz', [[1, 'Aumentar'], [0, 'Diminuir']], op.faz, (faz) => mudar({ faz })), tamanhoDoPincel(op, mudar), botao('Pronto', () => mesa.pegar('cursor'), { ic: 'certo', tom: 'forte' })]

  // ---------------------------------------------------------------- números, vistas, relógio, desafios

  function mostrarNumeros() {
    clearTimeout(espera)
    espera = setTimeout(() => {
      const r = contas(mesa.estado)
      const n = (v) => v.toLocaleString('pt-BR')
      trocarMiolo(numeros, [
        el('p', { class: 'numero' }, el('b', {}, n(r.casas)), ' casas'), el('p', { class: 'numero' }, el('b', {}, n(r.moradores)), ' moradores'), el('p', { class: 'numero' }, el('b', {}, n(r.trabalham)), ' trabalham'),
        r.faltam.length > 0 && el('div', { class: 'faltam', role: 'group', 'aria-label': 'Ofícios que faltam' }, el('span', {}, 'Faltam'), r.faltam.slice(0, QUANTOS).map((f) => el('button', { type: 'button', dados: { k: f.oficio }, title: `Tem ${f.tem}, esta cidade pede ${f.precisa}. Clique para pôr.`, onclick: () => aoPor(f) }, `${f.precisa - f.tem} ${nomeDoOficio(f.oficio).toLowerCase()}`))),
      ])
    }, ESPERA_DAS_CONTAS)
  }
  function mostrarVistas(legenda = null) {
    trocarMiolo(vistas, [
      el('div', { class: 'vistas__lista', role: 'radiogroup', 'aria-label': 'O que o mapa mostra' }, Object.entries(VISTAS).map(([v, nome]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === vista), dados: { k: v }, onclick: () => trocarVista(v === vista ? 'nada' : v) }, nome))),
      legenda && el('ul', { class: `legenda${vista === 'trabalho' ? ' legenda--solta' : ''}` }, legenda.map(([cor, nome]) => el('li', {}, el('i', { estilo: { background: cor } }), nome))),
    ])
  }
  function trocarVista(v) { vista = v; mostrarVistas(aoVista(v)) }

  const mostrador = el('output', { class: 'relogio__hora' })
  const ponteiro = el('input', { type: 'range', min: 0, max: 24, step: 0.05, value: hora, class: 'faixa', 'aria-label': 'Hora do dia' })
  const tocador = el('button', { type: 'button', class: 'relogio__toca', onclick: () => tocar(!tocando) })
  ponteiro.addEventListener('input', () => { tocar(false); irPara(Number(ponteiro.value)) })
  relogio.append(tocador, mostrador, ponteiro)
  function irPara(h) { hora = h % 24; mostrador.textContent = comoHora(Math.floor(hora * 12) / 12); ponteiro.value = hora; ponteiro.style.setProperty('--cheio', `${(hora / 24) * 100}%`); aoHora(hora) }
  function tocar(sim) { tocando = sim; tocador.replaceChildren(icone(sim ? 'para' : 'toca')); tocador.setAttribute('aria-label', sim ? 'Parar o tempo' : 'Fazer o tempo andar'); aoTocar(sim) }

  function mostrarDesafios(feitos) {
    const falta = DESAFIOS.length - feitos.size
    desafios.classList.toggle('dobrado', !abertos.desafios)
    trocarMiolo(desafios, [
      el('button', { type: 'button', class: 'desafios__topo', 'aria-expanded': String(abertos.desafios), dados: { k: 'dobrar' }, onclick: () => { abertos.desafios = !abertos.desafios; mostrarDesafios(feitos) } }, el('h2', {}, 'Experimente'), el('span', {}, falta ? `${feitos.size} de ${DESAFIOS.length}` : 'Tudo feito'), icone('seta')),
      abertos.desafios && el('ol', {}, DESAFIOS.map(([id, frase, dica]) => el('li', { class: feitos.has(id) ? 'feito' : '' }, el('i', {}, feitos.has(id) ? icone('certo') : null), el('div', {}, el('b', {}, frase), !feitos.has(id) && el('small', {}, dica))))),
    ])
  }

  tocar(false)
  irPara(hora)
  mostrarVistas()
  return { mostrarPaleta, mostrarNumeros, mostrarVistas, trocarVista, mostrarDesafios, irPara, tocar, vista: () => vista, hora: () => hora, tocando: () => tocando }
}
