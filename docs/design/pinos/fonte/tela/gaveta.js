// MAIS ESCOLHAS: a gaveta de couro à esquerda, com as quatro coisas que um pino tem além do nome: aparência, o que acontece, quem vê e caminho.
import { GRUPOS_DE_ICONES, ICONES, IDS_DE_ICONE } from '../arte/icones.js'
import { CORES, FORMAS, MATERIAIS } from '../arte/pinos.js'
import { limpo } from '../conta/busca.js'
import { CENAS, IDS_DE_CENA } from '../conta/cenas.js'
import { CORES_DE_TRILHA, TAMANHOS, apagarTrilha, guardarMeu, ligarNaTrilha, mudar, mudarTrilha, novaTrilha, progresso } from '../conta/mapa.js'
import { estadoDoMestre } from '../conta/quemve.js'
import { FAZERES, MODELOS, QUANDOS, SONS_DO_PINO, fraseDaRegra, novaRegra, novoFazer, novoQuando, oQueFalta, pinoDoModelo } from '../conta/regras.js'
import { fraseDeQuem, fraseDoEstado } from './cartao.js'
import { acabouGesto, app, avisar, botao, botaoIc, el, evento, fazer, ic, liga, noJogo, palavra, recado, repor, seg, soltar } from './nucleo.js'
import { iconeSvg, miniatura } from './pintura.js'

const ABAS = [['aparencia', 'Aparência'], ['acontece', 'O que acontece'], ['quem', 'Quem vê'], ['caminho', 'Caminho']]
const FORMAS_COM_MATERIAL = new Set(['alfinete', 'placa', 'bandeira', 'papel', 'runa', 'moeda', 'lacre'])

export function criarGaveta({ som, irAte }) {
  const no = el('aside', { class: 'gaveta', 'aria-label': 'Mais escolhas', inert: true })
  let [busca, frase, mostrada] = ['', 0, null]
  const pino = () => app.mundo.mapa.pinos[app.aberto]
  const mudarEste = (pedaco, gesto = null, porQue = 'tudo') => fazer(mudar(app.mundo.mapa, [app.aberto], pedaco), gesto ? `${gesto}-${app.aberto}` : null, porQue)
  const bloco = (nome, ...miolo) => el('section', { class: 'bloco' }, nome ? el('h3', { class: 'bloco__nome', texto: nome }) : null, miolo)
  /** Escreve sem perder o cursor: enquanto se digita, a gaveta não se remonta. */
  const campo = (nome, valor, muda, props = {}) => el('input', { class: 'gr-texto', type: 'text', 'aria-label': nome, k: nome, value: valor, autocomplete: 'off', spellcheck: 'false', ...props, ao: { input: (e) => muda(e.target.value), change: () => { acabouGesto(); avisar() } } })

  // ---------------------------------------------------------------- aparência
  function aparencia(p) {
    const cara = { forma: p.forma, cor: p.cor, material: p.material, icone: p.icone, foto: p.naCabeca ? p.imagem : null }
    const previa = el('div', { class: 'previa' }, miniatura(cara, 132, 6))
    const comTamanho = (t) => { previa.firstChild.style.transform = `scale(${(0.55 + t * 0.32).toFixed(2)})` }
    comTamanho(p.tamanho)
    const procurados = limpo(busca)
    const achados = IDS_DE_ICONE.filter((id) => limpo(`${ICONES[id].n} ${ICONES[id].b}`).includes(procurados))
    const icone = (id) => el('button', { type: 'button', class: 'icone', k: `ic-${id}`, 'aria-label': ICONES[id].n, title: ICONES[id].n, 'aria-pressed': String(p.icone === id), ao: { click: () => mudarEste({ icone: id, naCabeca: false }) } }, iconeSvg(id, ICONES))
    return [
      previa,
      bloco('Forma', el('div', { class: 'formas' }, Object.entries(FORMAS).map(([id, f]) => el('button', { type: 'button', class: 'forma', k: `f-${id}`, 'aria-label': f.nome, title: f.nome, 'aria-pressed': String(p.forma === id), ao: { click: () => mudarEste({ forma: id }) } }, miniatura({ ...cara, forma: id }, 58, 3))))),
      bloco('Cor', el('div', { class: 'cores' }, CORES.map((cor) => el('button', { type: 'button', class: 'cor', k: `c-${cor}`, 'aria-label': `Cor ${cor}`, 'aria-pressed': String(p.cor === cor), estilo: { '--cor': cor }, ao: { click: () => mudarEste({ cor }) } })),
        el('label', { class: 'cor cor--livre', title: 'Qualquer cor', estilo: { '--cor': CORES.includes(p.cor) ? 'transparent' : p.cor }, 'data-escolhida': !CORES.includes(p.cor) }, ic('mais'), el('input', { type: 'color', 'aria-label': 'Qualquer cor', k: 'cor-livre', value: p.cor, ao: { input: (e) => mudarEste({ cor: e.target.value }, 'cor', 'texto'), change: () => { acabouGesto(); avisar() } } })))),
      FORMAS_COM_MATERIAL.has(p.forma) ? bloco('Material', el('div', { class: 'materiais' }, Object.entries(MATERIAIS).map(([id, m]) => el('button', { type: 'button', class: 'material', k: `m-${id}`, 'aria-pressed': String(p.material === id), ao: { click: () => mudarEste({ material: id }) } }, miniatura({ ...cara, material: id }, 40, 2), el('span', { texto: m.nome }))))) : null,
      p.forma === 'brilho' ? null : bloco('Ícone', el('div', { class: 'busca' }, ic('busca'), el('input', { class: 'gr-texto', type: 'search', placeholder: 'Procurar: chave, fogo, barco', 'aria-label': 'Procurar ícone', k: 'busca-icone', value: busca, ao: { input: (e) => { busca = e.target.value; desenhar('tudo') } } })),
        el('div', { class: 'icones rola', 'data-rola': 'icones' }, busca ? (achados.length ? el('div', { class: 'icones__grade' }, achados.map(icone)) : el('p', { class: 'gr-nota', texto: `Nenhum ícone para “${busca}”. Tente outra palavra ou use uma imagem sua.` })) : GRUPOS_DE_ICONES.map((g, i) => [el('h4', { class: 'icones__grupo', texto: g }), el('div', { class: 'icones__grade' }, IDS_DE_ICONE.filter((id) => ICONES[id].g === i).map(icone))])),
        p.imagem ? liga('Usar a imagem no lugar do ícone', p.naCabeca, (v) => mudarEste({ naCabeca: v }), { k: 'na-cabeca-g' }) : null),
      bloco('Tamanho e nome',
        el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot' }, 'Tamanho'), el('input', { class: 'gr-faixa', type: 'range', k: 'tamanho', min: TAMANHOS.min, max: TAMANHOS.max, step: 0.05, value: p.tamanho, ao: { input: (e) => { comTamanho(Number(e.target.value)); mudarEste({ tamanho: Number(e.target.value) }, 'tamanho', 'texto') }, change: () => { acabouGesto(); avisar() } } })),
        liga('Nome embaixo do pino', p.nomeNoMapa, (v) => mudarEste({ nomeNoMapa: v }), { k: 'nome-no-mapa' }), liga('Sombra no chão', p.sombra, (v) => mudarEste({ sombra: v }), { k: 'sombra' }), liga('Balança de leve', p.movimento, (v) => mudarEste({ movimento: v }), { k: 'movimento' })),
      bloco('Guardar para usar de novo', el('p', { class: 'gr-nota', texto: 'Guarda a cara, as frases e quem vê. O nome, o texto e a imagem ficam só neste pino.' }), botao('Guardar em Meus pinos', 'estrela', () => { fazer(guardarMeu(app.mundo.mapa, p.id, p.nome || FORMAS[p.forma].nome)); recado('Guardado na bandeja, em Meus pinos.') }, { k: 'guardar-meu' })),
    ]
  }

  // ---------------------------------------------------------------- o que acontece
  const trocarRegra = (i, pedaco, gesto, porQue) => mudarEste((p) => ({ regras: p.regras.map((r, k) => (k === i ? { ...r, ...pedaco } : r)) }), gesto, porQue)
  const trocarFaz = (i, j, pedaco, gesto, porQue) => trocarRegra(i, { faz: pino().regras[i].faz.map((x, k) => (k === j ? { ...x, ...pedaco } : x)) }, gesto, porQue)
  const areas = (p, soEscondida) => [['', 'escolha a área'], ...CENAS[p.cena].areas.filter((a) => !soEscondida || a.escondida).map((a) => [a.id, a.nome.toLowerCase()])]
  function valorDoQuando(p, r, i) {
    const muda = (pedaco) => trocarRegra(i, { quando: { ...r.quando, ...pedaco } })
    if (r.quando.tipo === 'perto') return palavra('A que distância', [[0, 'em cima dele'], ...[1, 2, 3, 4, 5, 6, 8, 10].map((c) => [c, `a ${c} casa${c > 1 ? 's' : ''}`])], r.quando.casas, (v) => muda({ casas: Number(v) }), `q-${i}-v`)
    if (r.quando.tipo === 'entrar') return palavra('Qual área', areas(p, false), r.quando.area, (v) => muda({ area: v }), `q-${i}-v`)
    if (r.quando.tipo === 'depois') return palavra('Qual pino', [['', 'escolha o pino'], ...app.mundo.mapa.ordem.filter((id) => id !== p.id).map((id) => [id, app.mundo.mapa.pinos[id].nome || 'pino sem nome'])], r.quando.pino, (v) => muda({ pino: v }), `q-${i}-v`)
    if (r.quando.tipo === 'minutos') return palavra('Quantos minutos', [1, 5, 10, 15, 20, 30, 45, 60, 90].map((m) => [m, `${m} minuto${m > 1 ? 's' : ''}`]), r.quando.minutos, (v) => muda({ minutos: Number(v) }), `q-${i}-v`)
    return null
  }
  function valorDoFazer(p, x, i, j) {
    const k = `f-${i}-${j}-v`
    if (x.tipo === 'som') return [palavra('Qual som', Object.entries(SONS_DO_PINO), x.som, (v) => { som.tocar(v); trocarFaz(i, j, { som: v }) }, k), botaoIc('Ouvir', 'tocar', () => som.tocar(x.som), { class: 'bt-ic bt-ic--mini', k: `${k}-ouvir` })]
    if (x.tipo === 'item') return el('input', { class: 'palavra palavra--texto', 'aria-label': 'Nome do item', k, value: x.item, placeholder: 'nome do item', ao: { input: (e) => trocarFaz(i, j, { item: e.target.value }, 'item', 'texto'), change: () => { acabouGesto(); avisar() } } })
    if (x.tipo === 'porta') return palavra('Qual porta', [['', CENAS[p.cena].portas.length ? 'escolha a porta' : 'esta cena não tem porta'], ...CENAS[p.cena].portas.map((d) => [d.id, d.nome.toLowerCase()])], x.porta, (v) => trocarFaz(i, j, { porta: v }), k)
    if (x.tipo === 'area') return palavra('Qual área', areas(p, true), x.area, (v) => trocarFaz(i, j, { area: v }), k)
    if (x.tipo === 'cena') return palavra('Qual cena', IDS_DE_CENA.filter((c) => c !== p.cena).map((c) => [c, CENAS[c].nome.toLowerCase()]), x.cena, (v) => trocarFaz(i, j, { cena: v }), k)
    return null
  }
  const VERBO = { som: 'tocar', item: 'dar', porta: 'abrir', area: 'revelar', cena: 'levar para' }
  function regra(p, r, i) {
    const aberta = frase === i
    const falta = oQueFalta(r, app.mundo.mapa, p.cena)
    const usados = new Set(r.faz.map((x) => x.tipo))
    return el('section', { class: 'frase', 'data-ligada': r.ligada, 'data-aberta': aberta },
      el('div', { class: 'frase__topo' },
        el('button', { type: 'button', class: 'frase__lida', k: `lida-${i}`, 'aria-expanded': String(aberta), texto: fraseDaRegra(r, app.mundo.mapa, p.cena), ao: { click: () => { frase = aberta ? -1 : i; desenhar('tudo') } } }),
        el('button', { type: 'button', role: 'switch', class: 'chavinha', 'aria-checked': String(r.ligada), 'aria-label': 'Frase ligada', k: `liga-${i}`, ao: { click: () => trocarRegra(i, { ligada: !r.ligada }) } }, el('span', { class: 'gr-liga__trilho' }))),
      falta && r.ligada ? el('p', { class: 'frase__falta', texto: falta }) : null,
      !aberta ? null : el('div', { class: 'frase__miolo' },
        el('p', { class: 'frase__quando' }, el('span', { texto: 'Quando' }), palavra('Quando', Object.entries(QUANDOS).map(([id, x]) => [id, x.nome]), r.quando.tipo, (v) => trocarRegra(i, { quando: novoQuando(v) }), `q-${i}`), valorDoQuando(p, r, i)),
        el('ul', { class: 'frase__lista' }, r.faz.map((x, j) => el('li', { class: 'fazer', 'data-ligado': x.ligado },
          el('button', { type: 'button', role: 'switch', class: 'fazer__liga', 'aria-checked': String(x.ligado), 'aria-label': FAZERES[x.tipo].nome, k: `f-${i}-${j}`, ao: { click: () => trocarFaz(i, j, { ligado: !x.ligado }) } }, x.ligado ? ic('certo') : null),
          iconeSvg(FAZERES[x.tipo].icone, ICONES), el('span', { class: 'fazer__nome', texto: VERBO[x.tipo] ?? FAZERES[x.tipo].nome }), valorDoFazer(p, x, i, j),
          el('span', { class: 'vao' }), botaoIc('Tirar da frase', 'fechar', () => trocarRegra(i, { faz: r.faz.filter((_, k) => k !== j) }), { class: 'bt-ic bt-ic--mini', k: `f-${i}-${j}-x` })))),
        palavra('Mais uma coisa', [['', '+ e também…'], ...Object.entries(FAZERES).filter(([id]) => !usados.has(id) || id === 'som' || id === 'item').map(([id, x]) => [id, x.nome])], '', (v) => { if (v) trocarRegra(i, { faz: [...r.faz, novoFazer(v)] }) }, `mais-${i}`),
        el('div', { class: 'frase__pe' }, liga('Só uma vez', r.uma, (v) => trocarRegra(i, { uma: v }), { k: `uma-${i}` }), liga('Para todos na cena', r.paraTodos, (v) => trocarRegra(i, { paraTodos: v }), { k: `todos-${i}` })),
        el('div', { class: 'frase__acoes' }, botao(`Experimentar com a ${app.mundo.jogo.pessoas[app.quem].nome}`, 'tocar', () => experimentar(i), { class: 'gr-bt gr-bt--mini', k: `exp-${i}`, disabled: Boolean(falta) || !r.ligada || !r.faz.some((x) => x.ligado) }), el('span', { class: 'vao' }), botaoIc('Apagar a frase', 'lixo', () => { frase = -1; mudarEste({ regras: p.regras.filter((_, k) => k !== i) }) }, { class: 'bt-ic bt-ic--mini', k: `apaga-${i}` }))))
  }
  /** Roda a frase de verdade, com a pessoa escolhida, e mostra a tela dela no canto. */
  function experimentar(i) {
    const chave = `${app.aberto}.${i}`
    // Experimentar vale mesmo se a frase já gastou o "só uma vez".
    const { [chave]: _, ...disparos } = app.mundo.jogo.disparos
    app.mundo = { ...app.mundo, jogo: { ...app.mundo.jogo, disparos } }
    app.espelho = true
    evento({ tipo: 'mandar', pino: app.aberto, regra: i, quem: app.quem })
  }
  function acontece(p) {
    return [
      bloco('Começar de um modelo', el('div', { class: 'modelos' }, Object.entries(MODELOS).map(([id, m]) => el('button', { type: 'button', class: 'modelo', k: `modelo-${id}`, ao: { click: () => { frase = 0; mudarEste({ regras: m.regras(), ...pinoDoModelo(id) }); recado(`${m.nome}: as frases dele foram trocadas. Ctrl+Z volta.`) } } }, iconeSvg(m.icone, ICONES), el('span', { texto: m.nome }))))),
      bloco('As frases deste pino', p.regras.length ? p.regras.map((r, i) => regra(p, r, i)) : el('p', { class: 'gr-nota', texto: 'Nenhuma frase: o pino só fica ali. Escolha um modelo em cima ou escreva a primeira.' }), botao('Mais uma frase', 'mais', () => { frase = p.regras.length; mudarEste({ regras: [...p.regras, novaRegra()] }) }, { class: 'gr-bt gr-bt--mini', k: 'mais-frase' })),
    ]
  }

  // ---------------------------------------------------------------- quem vê
  function quem(p) {
    const { jogo } = app.mundo
    const pessoas = Object.entries(jogo.pessoas)
    const e = estadoDoMestre(app.mundo, p)
    const trocar = (pedaco, gesto, porQue) => mudarEste({ quem: { ...p.quem, ...pedaco } }, gesto, porQue)
    const ficha = ([id, x], marcada, fn, k) => el('button', { type: 'button', class: 'pessoa', k, 'aria-pressed': String(marcada), estilo: { '--cor': x.cor }, ao: { click: fn } }, el('span', { class: 'pessoa__ficha', texto: x.nome[0] }), x.nome)
    const tudoQueTem = [...new Set(pessoas.flatMap(([, x]) => x.tem))]
    /** Marca ou desmarca no andamento do jogo: serve para corrigir na hora quem já viu. */
    const alternar = (chave, id) => { const l = jogo[chave][p.id] ?? []; noJogo({ [chave]: { ...jogo[chave], [p.id]: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] } }) }
    const mostrarAgora = (id) => {
      const por = (l = []) => (l.includes(id) ? l : [...l, id])
      noJogo({ vistos: { ...jogo.vistos, [p.id]: por(jogo.vistos[p.id]) }, achados: { ...jogo.achados, [p.id]: por(jogo.achados[p.id]) } })
      soltar([{ tipo: 'cartao', pino: p.id, quem: null, para: [id] }])
    }
    return [
      el('p', { class: 'resumo' }, fraseDeQuem(app.mundo, p), ' ', el('span', { texto: fraseDoEstado(app.mundo, p) })),
      bloco('Este pino é para', seg('Quem vê', [['todos', 'Todos'], ['alguns', 'Alguns'], ['tem', 'Quem tem…'], ['mestre', 'Só eu']], p.quem.modo, (v) => trocar({ modo: v }), 'modo'),
        p.quem.modo === 'alguns' ? el('div', { class: 'pessoas' }, pessoas.map((x) => ficha(x, p.quem.pessoas.includes(x[0]), () => trocar({ pessoas: p.quem.pessoas.includes(x[0]) ? p.quem.pessoas.filter((y) => y !== x[0]) : [...p.quem.pessoas, x[0]] }), `alguns-${x[0]}`))) : null,
        p.quem.modo === 'tem' ? [el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Uma perícia ou um item' }), campo('Perícia ou item', p.quem.tem, (v) => trocar({ tem: v }, 'tem', 'texto'), { placeholder: 'Percepção, Chave de ferro…' })), el('div', { class: 'sugestoes' }, tudoQueTem.map((t) => el('button', { type: 'button', class: 'etiqueta etiqueta--clara', k: `sug-${t}`, texto: t, ao: { click: () => trocar({ tem: t }) } })))] : null),
      p.quem.modo === 'mestre' ? el('p', { class: 'gr-nota', texto: 'Nada deste pino sai do seu computador: nem o nome, nem o lugar.' }) : [
        bloco('Para achar', liga('Escondido até alguém achar', p.escondido, (v) => mudarEste({ escondido: v }), { k: 'escondido' }),
          p.escondido ? el('p', { class: 'frase__quando frase__quando--solta' }, el('span', { texto: 'Acha quem' }), palavra('Como se acha', [[1, 'passar a 1 casa'], [2, 'passar a 2 casas'], [3, 'passar a 3 casas'], [5, 'passar a 5 casas'], [0, 'uma frase fizer aparecer']], p.acharA, (v) => mudarEste({ acharA: Number(v) }), 'achar-a')) : null),
        bloco('Trancado', seg('Tranca', [['nao', 'Aberto'], ['senha', 'Pede uma palavra'], ['item', 'Pede um item']], p.tranca?.tipo ?? 'nao', (v) => mudarEste({ tranca: v === 'nao' ? null : { tipo: v, valor: p.tranca?.valor ?? '' } }), 'tranca'),
          p.tranca ? campo(p.tranca.tipo === 'item' ? 'Qual item' : 'Qual palavra', p.tranca.valor, (v) => mudarEste({ tranca: { ...p.tranca, valor: v } }, 'tranca', 'texto'), { placeholder: p.tranca.tipo === 'item' ? 'Chave de ferro' : 'A palavra que abre' }) : null),
        bloco('Depois de usado', seg('Depois', [['fica', 'Continua'], ['lembranca', 'Vira lembrança'], ['some', 'Some']], p.depois, (v) => mudarEste({ depois: v }), 'depois')),
        bloco('Na mesa agora', el('div', { class: 'mesa-agora' }, pessoas.map(([id, x]) => el('div', { class: 'mesa-agora__linha' }, el('span', { class: 'pessoa__ficha', estilo: { '--cor': x.cor }, texto: x.nome[0] }), el('span', { class: 'mesa-agora__nome', texto: x.nome }), el('span', { class: 'mesa-agora__estado', texto: e.vistoPor.includes(id) ? 'abriu' : e.achadoPor.includes(id) ? 'achou' : e.chegaA.includes(id) ? 'vê, não abriu' : 'não vê' }), botao('Mostrar agora', null, () => mostrarAgora(id), { class: 'gr-bt gr-bt--mini', k: `mostrar-${id}` }), botaoIc(e.vistoPor.includes(id) ? 'Marcar como não visto' : 'Marcar como visto', e.vistoPor.includes(id) ? 'certo' : 'olho', () => alternar('vistos', id), { class: 'bt-ic bt-ic--mini', k: `visto-${id}`, 'aria-pressed': String(e.vistoPor.includes(id)) })))),
          e.usado ? botao('Voltar como se ninguém tivesse usado', 'repete', () => { const tirar = ({ [p.id]: _, ...resto }) => resto; noJogo({ usados: tirar(jogo.usados), vistos: tirar(jogo.vistos), achados: tirar(jogo.achados), abertos: tirar(jogo.abertos), disparos: Object.fromEntries(Object.entries(jogo.disparos).filter(([k]) => !k.startsWith(`${p.id}.`))) }) }, { class: 'gr-bt gr-bt--mini', k: 'reusar' }) : null)],
      bloco('Só para você', el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Um lembrete que ninguém lê' }), campo('Lembrete seu', p.nomeMeu, (v) => mudarEste({ nomeMeu: v }, 'meu', 'texto'), { placeholder: 'Ex.: o rosto é o do dono do salão' })),
        el('label', { class: 'gr-campo' }, el('span', { class: 'gr-campo__rot', texto: 'Camada' }), el('select', { class: 'gr-texto', k: 'camada', value: p.camada, ao: { change: (ev) => mudarEste({ camada: ev.target.value }) } }, app.mundo.mapa.camadas.map((c) => el('option', { value: c.id, texto: c.nome })))),
        liga('Preso no lugar', p.preso, (v) => mudarEste({ preso: v }), { k: 'preso', ajuda: 'Não sai do lugar se você arrastar sem querer.' })),
    ]
  }

  // ---------------------------------------------------------------- caminho
  function caminho(p) {
    const { mapa } = app.mundo
    return [
      el('p', { class: 'gr-nota', texto: 'Um caminho liga pinos em ordem, com um fio e números. Serve para uma trilha de pistas ou os passos de uma missão.' }),
      mapa.trilhas.map((t) => {
        const { passos, feitos, total, proximo } = progresso(app.mundo, t)
        const ligando = app.ligando === t.id
        return el('section', { class: 'trilha', estilo: { '--cor': t.cor } },
          el('div', { class: 'trilha__topo' }, campo(`Nome do caminho ${t.id}`, t.nome, (v) => fazer(mudarTrilha(app.mundo.mapa, t.id, { nome: v }), `trilha-${t.id}`, 'texto'), { class: 'trilha__nome' }), botaoIc('Apagar o caminho', 'lixo', () => { app.ligando = null; fazer(apagarTrilha(app.mundo.mapa, t.id)) }, { class: 'bt-ic bt-ic--mini', k: `apagar-${t.id}` })),
          el('div', { class: 'trilha__anda' }, passos.map((s, i) => el('button', { type: 'button', class: 'trilha__passo', k: `passo-${t.id}-${s.id}`, 'data-feito': s.feito, 'data-aqui': s.id === p.id, ao: { click: () => irAte(s.id, 'caminho') } }, el('i', { texto: String(i + 1) }), el('span', { texto: mapa.pinos[s.id].nome || 'pino sem nome' }), el('small', { texto: s.feito ? 'passaram' : mapa.pinos[s.id].cena === app.cena ? '' : CENAS[mapa.pinos[s.id].cena].nome })))),
          el('p', { class: 'gr-nota', texto: total === 0 ? 'Vazio. Ligue os pinos na ordem.' : feitos === total ? 'O grupo passou por todos.' : `O grupo passou por ${feitos} de ${total}. O próximo é “${mapa.pinos[proximo].nome || 'pino sem nome'}”.` }),
          el('div', { class: 'linha' }, botao(t.pinos.includes(p.id) ? 'Tirar este pino' : 'Pôr este pino no fim', null, () => fazer(ligarNaTrilha(app.mundo.mapa, t.id, p.id)), { class: 'gr-bt gr-bt--mini', k: `este-${t.id}` }), botao(ligando ? 'Pronto' : 'Ligar clicando no mapa', ligando ? 'certo' : 'fio', () => { app.ligando = ligando ? null : t.id; avisar() }, { class: 'gr-bt gr-bt--mini', k: `ligar-${t.id}`, 'aria-pressed': String(ligando) })),
          seg('O que eles veem do fio', [['mestre', 'Só eu vejo'], ['fio', 'Veem por onde passaram'], ['conta', 'E quantos faltam']], t.mostrar, (v) => fazer(mudarTrilha(app.mundo.mapa, t.id, { mostrar: v })), `mostrar-${t.id}`),
          el('div', { class: 'cores cores--mini' }, CORES_DE_TRILHA.map((cor) => el('button', { type: 'button', class: 'cor', k: `tc-${t.id}-${cor}`, 'aria-label': `Cor do fio ${cor}`, 'aria-pressed': String(t.cor === cor), estilo: { '--cor': cor }, ao: { click: () => fazer(mudarTrilha(app.mundo.mapa, t.id, { cor })) } }))))
      }),
      botao('Novo caminho', 'mais', () => { const r = novaTrilha(app.mundo.mapa, `Caminho ${mapa.trilhas.length + 1}`); app.ligando = r.id; fazer(ligarNaTrilha(r.mapa, r.id, p.id)) }, { k: 'novo-caminho' }),
    ]
  }

  const MIOLO = { aparencia, acontece, quem, caminho }
  function desenhar(porQue) {
    const ver = app.tela === 'mestre' && app.gaveta !== null && app.aberto !== null && pino()
    no.inert = !ver
    no.dataset.aberta = String(Boolean(ver))
    if (!ver) { mostrada = null; return }
    if (porQue === 'texto' && no.contains(document.activeElement)) return
    const chave = `${app.aberto}|${app.gaveta}`
    const trocou = chave !== mostrada
    if (trocou) { mostrada = chave; frase = pino().regras.length === 1 ? 0 : -1 }
    repor(no,
      el('div', { class: 'gaveta__topo' }, el('div', { class: 'abas', role: 'tablist' }, ABAS.map(([id, nome]) => el('button', { type: 'button', role: 'tab', class: 'aba', k: `aba-${id}`, 'aria-selected': String(app.gaveta === id), texto: nome, ao: { click: () => { app.gaveta = id; avisar() } } }))), botaoIc('Fechar', 'fechar', () => { app.gaveta = null; app.ligando = null; avisar() }, { k: 'fechar-gaveta' })),
      el('div', { class: 'gaveta__miolo rola', 'data-rola': 'gaveta' }, MIOLO[app.gaveta](pino())))
    if (trocou) no.querySelector('.gaveta__miolo').scrollTop = 0
  }
  return { no, desenhar }
}
