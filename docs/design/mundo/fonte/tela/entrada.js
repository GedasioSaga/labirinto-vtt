/** A PÁGINA: liga o estado, os trabalhadores, a vista, as ferramentas e os cartões. */
import { ALT, GROSSA, LARG, celula } from '../conta/base.js'
import { BIOMAS } from '../conta/clima.js'
import { PRONTOS } from '../conta/escolhas.js'
import { beiraDoConhecido, chaoConhecido, mundoDaJogadora } from '../conta/jogadora.js'
import { MODOS } from '../conta/caminhos.js'
import { TIPOS_DE_LUGAR } from '../conta/lugares.js'
import { outroNome } from '../conta/nomes.js'
import { nivelPara } from '../conta/rotulos.js'
import { usarTela } from '../pintor/cores.js'
import { ESTILOS } from '../pintor/estilos.js'
import { criarCartao } from './cartao.js'
import { criarEstado, estadoNovo } from './estado.js'
import { FERRAMENTAS, OPCOES_DE_FABRICA, criarFerramentas } from './ferramentas.js'
import { icone } from './icones.js'
import { criarOperarios } from './operarios.js'
import { criarPainel } from './painel.js'
import { botao, chave, el, faixa } from './pecas.js'
import { criarViagem, emKm } from './viagem.js'
import { criarVista } from './vista.js'

const $ = (id) => document.getElementById(id), LARGURA_DA_IMAGEM = 4096
usarTela((w, h) => new OffscreenCanvas(w, h))
const doBase64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)).buffer
const { letras, fotos } = JSON.parse($('dados').textContent)

let mundo = null, erguendo = false, pendente = null, jogadora = false, chaoDela = null, andou = [], imagens = {}, imagensDe = null, enviado = null, opcoes = { ...OPCOES_DE_FABRICA }, visto = null
const operarios = criarOperarios($('trabalhador').textContent, Object.fromEntries(Object.entries(letras).map(([n, t]) => [n, doBase64(t)])))
let relogio = 0
function recado(texto, tom = '') { const r = $('recado'); r.textContent = texto; r.dataset.tom = tom; clearTimeout(relogio); if (tom === 'ruim') relogio = setTimeout(() => { recado(dicaAtual()) }, 5200) }
const dicaAtual = () => FERRAMENTAS.find((f) => f.id === mao.qual()).dica

/** Largura das ferramentas à esquerda e dos botões de aproximar à direita. A tela da jogadora não tem as ferramentas. */
const BEIRADA = [66, 50], BEIRADA_DELA = [0, 0]
const vista = criarVista({ canvas: $('mapa'), operarios, beirada: () => (jogadora ? BEIRADA_DELA : BEIRADA), aoVirar: ({ erro }) => { if (erro) { recado(`O desenho parou: ${erro.message.split('\n')[0]}. Recarregue a página.`, 'ruim'); return } mao.guardarRastro(false); document.body.dataset.pronto = 'sim'; espera(false) }, aoMexer: () => { if (editor) editor.fechar() } })
const estado = criarEstado({ ...estadoNovo(PRONTOS[0].semente) }, aoMudar)
const viagem = criarViagem({ vista, operarios, estado, mundo: () => mundo, recado, aoMudar: barraDaViagem, aoAndar: (pts) => { andou.push({ tipo: 'andou', pts, raio: 64 }); if (nevoaLigada()) vestirNevoa() } })
const mao = criarFerramentas({ canvas: $('mapa'), vista, estado, opcoes: () => opcoes, mundo: () => mundo, jogadora: () => jogadora, recado, aoEscolher: (q) => { if (q) cartao.abrir(q); else if (cartao.aberto()) cartao.fechar() }, aoEditar: editarNome, aoMedir: viagem.medir, aoRevelar: (g) => estado.mudar((s) => ({ conhecido: [...s.conhecido, g] })), aoPedido: (id) => { abrirDepois = id } })
let abrirDepois = null
const painel = criarPainel({ caixa: $('painel'), estado, fotos, recado, exportar })
const cartao = criarCartao({ caixa: $('cartao'), painel: $('painel'), dialogo: $('cidade'), estado, mundo: () => mundo, fotos, recado, viagem, vista, medirDaqui: (l) => { trocarFerramenta('regua'); viagem.medir(l.x, l.y) }, perguntar: (texto, f) => { recado(texto); mao.perguntar((x, y) => f(x, y, mundo.reinos.de[celula(GROSSA, x, y)])) } })

// O lugar escolhido ganha um anel.
vista.camadas.unshift((g, { um }) => { const q = cartao?.aberto(); if (!q || jogadora || q.lugar === undefined) return false; const l = mundo.lugares.find((v) => v.id === q.lugar); if (!l) return false; const r = ESTILOS[estado.ver().estilo].marcos === 'desenho' ? TIPOS_DE_LUGAR[l.tipo].raio : 11 * um; g.strokeStyle = 'rgba(20,14,8,0.7)'; g.lineWidth = 5 * um; g.beginPath(); g.ellipse(l.x, l.y, r * 0.95, r * 0.42, 0, 0, 6.29); g.stroke(); g.strokeStyle = '#f3ba66'; g.lineWidth = 2.4 * um; g.stroke(); return false })

/* ---------------------------------------------------------------- mudou o estado */
const chaveDoMundo = (s) => [s.semente, s.escolhas, s.gestos], chaveDaRoupa = (s) => [s.nomes, s.reinos, s.pecas], chaveDaCena = (s) => [s.estilo, s.ligas, s.brasoes]
const igual = (a, b, f) => a && f(a).every((v, i) => v === f(b)[i])
function aoMudar(s, motivo, pode) {
  $('desfazer').disabled = !pode.desfazer; $('refazer').disabled = !pode.refazer
  painel.atualizar(s)
  const mesmoMundo = igual(visto, s, chaveDoMundo), mesmaRoupa = igual(visto, s, chaveDaRoupa), mesmaCena = igual(visto, s, chaveDaCena), novoGrupo = visto && visto.grupo !== s.grupo, novoMapa = visto && visto.semente !== s.semente
  visto = s
  andou = []
  if (novoMapa) { viagem.largar(); if (cartao.aberto()) cartao.fechar(); vista.inteira() }
  if (!mesmoMundo || !mesmaRoupa) { mao.guardarRastro(true); erguer(mesmoMundo) } else if (!mesmaCena || jogadora) trocarCena(true)
  if (mesmoMundo) { cartao.atualizar(); vestirNevoa() }
  if (novoGrupo) vista.pedirQuadro()
}
async function erguer(soRoupa) {
  if (erguendo) { pendente = pendente === null ? soRoupa : pendente && soRoupa; return }
  erguendo = true; espera(true)
  const s = estado.ver()
  try {
    await operarios.carregando
    const r = await operarios.conta.pedir('mundo', { receita: { semente: s.semente, escolhas: s.escolhas, gestos: s.gestos, ajustes: { nomes: s.nomes, reinos: s.reinos, pecas: s.pecas } } })
    mundo = r.mundo
    await trocarCena(soRoupa)
    vestirNevoa()
    if (abrirDepois && mundo.lugares.some((l) => l.id === abrirDepois)) cartao.abrir({ lugar: abrirDepois })
    else cartao.atualizar()
    abrirDepois = null
  } catch (e) { recado(`Não consegui erguer este mundo: ${e.message.split('\n')[0]}. Ctrl+Z volta ao anterior.`, 'ruim'); espera(false) }
  erguendo = false
  if (pendente !== null) { const p = pendente; pendente = null; erguer(p) }
}
async function trocarCena(soNomes) {
  if (!mundo) return
  const s = estado.ver()
  if (imagensDe !== s.brasoes) { imagensDe = s.brasoes; const novas = {}; for (const [id, dado] of Object.entries(s.brasoes)) if (dado) novas[id] = await createImageBitmap(await (await fetch(dado)).blob()); imagens = novas }
  chaoDela = chaoConhecido(mundo, conhecido())
  const vai = jogadora ? mundoDaJogadora(mundo, chaoDela, s.segredos) : mundo, novo = vai !== enviado
  enviado = vai
  vista.trocarCena({ mundo: novo ? vai : undefined, estilo: s.estilo, ligas: s.ligas, fotos: imagens, soNomes, jogadora })
}
/** Elas começam conhecendo a volta da primeira capital; o resto vem de andar, de mapa comprado ou do pincel. */
function conhecido() { const s = estado.ver(), c = mundo.lugares.find((l) => l.tipo === 'capital') || mundo.lugares[0]; return [...(c ? [{ tipo: 'abriu', pts: [c.x, c.y], raio: 170 }] : []), ...s.conhecido, ...andou] }
const nevoaLigada = () => jogadora || mao.qual() === 'revelar'
function vestirNevoa() { if (!mundo || !nevoaLigada()) { vista.trocarNevoa(null); return } vista.trocarNevoa(beiraDoConhecido(chaoConhecido(mundo, conhecido()), mundo.semente), jogadora ? 1 : 0.55) }
let relogioDaEspera = 0
function espera(sim) { clearTimeout(relogioDaEspera); const b = $('espera'); if (!sim) { b.classList.remove('visivel'); return } relogioDaEspera = setTimeout(() => b.classList.add('visivel'), 350) }

/* ---------------------------------------------------------------- ferramentas e as opções delas */
const opcao = { raio: () => faixa('Tamanho', opcoes.raio, { min: 16, max: 170, passo: 2, texto: (v) => (mundo ? emKm(v * 2 * mundo.km) : v), aoMudar: (v) => { opcoes.raio = v; vista.pedirQuadro() } }), altura: () => faixa('Altura', opcoes.altura, { min: 0.3, max: 1, passo: 0.05, texto: (v) => (v < 0.5 ? 'baixa' : v < 0.8 ? 'média' : 'alta'), aoMudar: (v) => { opcoes.altura = v } }), largura: () => faixa('Largura', opcoes.largura, { min: 20, max: 100, passo: 2, texto: (v) => (mundo ? emKm(v * 2 * mundo.km) : v), aoMudar: (v) => { opcoes.largura = v } }) }
const fichas = (nome, valor, itens, aoMudar) => { const c = el('div', { classe: 'fichas', role: 'group', 'aria-label': nome }, itens.map(([id, t, cor]) => el('button', { type: 'button', classe: 'ficha', 'aria-pressed': String(id === valor), onclick: (e) => { for (const b of c.children) b.setAttribute('aria-pressed', 'false'); e.currentTarget.setAttribute('aria-pressed', 'true'); aoMudar(id) } }, cor ? el('i', { style: `background:${cor}` }) : null, t))); return c }
const CHAO = ['', '#e6eef2', '#a3a98f', '#6f8a5a', '#5e8a3c', '#aab45e', '#c2ae5c', '#dfb873', '#2f7a34', '#5f7a56', '#8a5cb0', '#54484a']
const OPCOES = {
  terra: () => [opcao.raio()], mar: () => [opcao.raio()], aplainar: () => [opcao.raio()], serra: () => [opcao.altura(), opcao.largura()], lago: () => [opcao.raio()], ilha: () => [opcao.raio()], vulcao: () => [opcao.raio()], fronteira: () => [opcao.raio()],
  clima: () => [fichas('Chão', opcoes.bioma, BIOMAS.map((b, i) => [b.id, b.nome, CHAO[i]]).slice(1), (v) => { opcoes.bioma = v }), opcao.raio()],
  lugar: () => [fichas('O que pôr', opcoes.qual, Object.entries(TIPOS_DE_LUGAR).map(([id, t]) => [id, t.nome]), (v) => { opcoes.qual = v })],
  revelar: () => [opcao.raio(), chave('Esconder de novo', opcoes.fechar, (v) => { opcoes.fechar = v }), botao('Revelar tudo', () => estado.mudar((s) => ({ conhecido: [...s.conhecido, { tipo: 'tudo' }] }))), botao('Esconder tudo', () => estado.mudar((s) => ({ conhecido: [...s.conhecido, { tipo: 'nada' }] })))],
}
const barra = $('ferramentas')
for (const f of FERRAMENTAS) barra.append(el('button', { type: 'button', classe: `ferr${f.grupo ? ' ferr--grupo' : ''}`, 'data-id': f.id, 'aria-pressed': 'false', title: `${f.nome} (${f.tecla}): ${f.dica}`, onclick: () => trocarFerramenta(f.id), html: `${icone(f.id)}<span>${f.nome}</span>` }))
function trocarFerramenta(id) {
  const antes = mao.qual()
  mao.trocar(id)
  for (const b of barra.children) b.setAttribute('aria-pressed', String(b.dataset.id === id))
  $('opcoes').replaceChildren(...(OPCOES[id]?.() || [])); $('opcoes').hidden = !OPCOES[id]
  if (id !== 'regua' && antes === 'regua') viagem.largar()
  if ((id === 'revelar') !== (antes === 'revelar')) vestirNevoa()
  recado(dicaAtual())
}

/* ---------------------------------------------------------------- trocar o nome em cima do mapa */
let editor = null
async function editarNome(id) {
  if (editor) editor.fechar()
  const r = (await vista.rotulos()).find((q) => q.id === id), p = mundo.pecas.titulo, l = mundo.lugares.find((q) => q.id === id), atual = id === 'titulo' ? mundo.titulo : id === 'subtitulo' ? mundo.subtitulo : l?.nome || mundo.reinos.lista.find((q) => `reino-${q.id}` === id)?.nome || Object.values(mundo.geografia).flat().find((q) => q.id === id)?.nome
  if (!atual) return
  const c = r ? r.caixas.reduce((m, b) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])], [1e9, 1e9, -1e9, -1e9]) : l ? [l.x - 40, l.y, l.x + 40, l.y + 16] : [p.x, p.y + (id === 'titulo' ? 20 : 88), p.x + p.w, p.y + (id === 'titulo' ? 84 : 118)]
  const [x, y] = vista.paraTela((c[0] + c[2]) / 2, (c[1] + c[3]) / 2), i = el('input', { classe: 'gr-texto', 'aria-label': 'Nome', maxlength: 40 })
  let vez = Math.floor(Math.random() * 1e6)
  i.value = atual
  const caixa = el('div', { classe: 'editor', style: `left:${Math.max(140, Math.min(vista.ver().L - 140, x))}px;top:${Math.max(26, y)}px` }, i, el('button', { type: 'button', classe: 'editor__dado', title: 'Sortear outro nome', 'aria-label': 'Sortear outro nome', html: icone('dado'), onpointerdown: (e) => e.preventDefault(), onclick: () => { vez += 1; const base = atual.match(/^.*\s(de|da|do)\s/)?.[0] || atual.match(/^(Porto|Rio|Forte|Alta|Velha|Vau|Ponte)\s/)?.[0] || ''; i.value = base + outroNome(estado.ver().escolhas.sotaque, vez); i.focus() } }))
  const guardar = () => { const v = i.value.trim(); editor.fechar(); if (v && v !== atual) estado.mudar((s) => ({ nomes: { ...s.nomes, [id]: v } })) }
  editor = { fechar() { if (!editor) return; editor = null; caixa.remove() } }
  i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { guardar(); $('mapa').focus() } else if (e.key === 'Escape') { editor.fechar(); $('mapa').focus() } })
  i.addEventListener('blur', () => { if (editor) guardar() })
  $('vidro').append(caixa); i.focus(); i.select()
}

/* ---------------------------------------------------------------- viagem */
function barraDaViagem() {
  const b = $('viagem'), p = viagem.plano(), anda = viagem.andando()
  $('andar-dela').hidden = !p || anda
  b.hidden = !p || jogadora
  if (!p) return
  const modos = Object.keys(MODOS).map((m) => el('button', { type: 'button', role: 'radio', classe: 'gr-seg__op', 'aria-checked': String(m === viagem.modo()), disabled: !p.caminhos[m] || anda, title: p.caminhos[m] ? emKm(p.caminhos[m].km) : 'Não há caminho assim', onclick: () => viagem.trocarModo(m) }, `${MODOS[m].nome}${p.caminhos[m] ? `: ${viagem.emDias(p.caminhos[m].dias)}` : ''}`))
  b.replaceChildren(el('p', {}, el('strong', {}, p.alvo.nome || 'Viagem'), ` a ${emKm(p.caminhos[viagem.modo()].km)}`), el('div', { classe: 'gr-seg', role: 'radiogroup', 'aria-label': 'Como viajar' }, modos), botao('Andar um dia', () => viagem.andar(1), { parado: anda }), botao('Ir até o fim', () => viagem.andar(), { classe: 'gr-bt--primario', parado: anda }), el('button', { type: 'button', classe: 'fechar', title: 'Desistir da viagem', 'aria-label': 'Desistir da viagem', disabled: anda, onclick: () => viagem.largar(), html: icone('fechar') }))
}

/* ---------------------------------------------------------------- a tela dela */
async function verComoJogadora(sim) {
  jogadora = sim
  document.body.classList.toggle('e-a-jogadora', sim)
  $('jogadora').setAttribute('aria-checked', String(sim))
  if (editor) editor.fechar()
  if (sim) { trocarFerramenta('mao'); if (cartao.aberto()) cartao.fechar() }
  vestirNevoa(); espera(true); barraDaViagem()
  await trocarCena(true)
  $(sim ? 'voltar' : 'jogadora').focus({ preventScroll: true })
}

/* ---------------------------------------------------------------- imagem grande */
async function exportar() {
  const c = vista.cenaAtual()
  if (!c || vista.esperando()) { recado('Espere o mapa terminar de ser pintado e tente de novo.', 'ruim'); return }
  recado('Pintando a imagem grande...')
  const e = LARGURA_DA_IMAGEM / LARG, L = LARGURA_DA_IMAGEM, A = Math.round(ALT * e), partes = [], prontas = [], lado = 512
  for (let j = 0; j < A; j += lado) for (let i = 0; i < L; i += lado) partes.push([i, j])
  const total = partes.length
  try {
    await Promise.all(operarios.pintores.map(async (p) => {
      while (partes.length) {
        const [x, y] = partes.shift(), r = await p.pedir('azulejo', { cena: c.numero, x: x / e, y: y / e, lado, nivel: nivelPara(1.6), escala: e })
        if (!r) throw new Error('o mapa mudou no meio')
        prontas.push({ x, y, imagem: r.imagem }); recado(`Pintando a imagem grande: ${Math.round(prontas.length / total * 100)}%`)
      }
    }))
    recado('Gravando a imagem grande...')
    const { arquivo } = await operarios.conta.pedir('juntar', { largura: L, altura: A, partes: prontas }, prontas.map((p) => p.imagem)), a = el('a', { href: URL.createObjectURL(arquivo), download: `${mundo.titulo.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}-${estado.ver().estilo}.png` })
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000)
    recado(`Imagem pronta: ${L} por ${A} pixels, ${(arquivo.size / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB.`)
  } catch (erro) { recado(`A imagem parou: ${erro.message}. Tente de novo.`, 'ruim') }
}

/* ---------------------------------------------------------------- botões e teclado */
const desfazer = () => { if (!viagem.andando() && !estado.desfazer()) recado('Não há mais nada para desfazer.') }, refazer = () => { if (!viagem.andando() && !estado.refazer()) recado('Não há nada para refazer.') }
$('desfazer').onclick = desfazer; $('refazer').onclick = refazer
$('mais').onclick = () => vista.aproximar(1.5); $('menos').onclick = () => vista.aproximar(1 / 1.5); $('inteira').onclick = () => vista.inteira()
$('jogadora').onclick = () => verComoJogadora(!jogadora); $('voltar').onclick = () => verComoJogadora(false); $('andar-dela').onclick = () => viagem.andar()
$('cidade').addEventListener('click', (e) => { if (e.target === $('cidade')) $('cidade').close() })
addEventListener('keydown', (e) => {
  const escreve = e.target.closest?.('input:not([type=range]):not([type=color]), textarea, select'), k = e.key.toLowerCase()
  if ((e.ctrlKey || e.metaKey) && !escreve && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'y' || e.shiftKey) refazer(); else desfazer(); return }
  if (escreve || e.ctrlKey || e.metaKey || e.altKey || $('cidade').open) return
  if (e.key === 'Escape') { if (mao.desistir()) recado(dicaAtual()); else if (jogadora) verComoJogadora(false); else if (cartao.aberto()) cartao.fechar(); else if (!viagem.largar()) trocarFerramenta('mao'); return }
  if (e.code === 'Space' && e.target === $('mapa')) { e.preventDefault(); mao.comEspaco(true); return }
  const seta = { arrowleft: [90, 0], arrowright: [-90, 0], arrowup: [0, 90], arrowdown: [0, -90] }[k]
  if (seta && e.target === $('mapa')) { e.preventDefault(); vista.mover(...seta); return }
  if (k === '+' || k === '=') vista.aproximar(1.3); else if (k === '-') vista.aproximar(1 / 1.3); else if (k === '0') vista.inteira(); else if (!jogadora) { const f = FERRAMENTAS.find((q) => q.tecla.toLowerCase() === k); if (f) trocarFerramenta(f.id) }
})
addEventListener('keyup', (e) => { if (e.code === 'Space') mao.comEspaco(false) })

painel.atualizar(estado.ver()); visto = estado.ver(); trocarFerramenta('mao'); erguer(false)
// A prova abre a página e mede por aqui; nada na tela depende disto.
window.prototipo = { pronto: () => Boolean(mundo) && !erguendo && vista.pronta(), estado, vista, viagem, mundo: () => mundo, jogadora: verComoJogadora, trocarFerramenta }
