/** O PAINEL DO MUNDO: sortear, mundos prontos, estilo e três escolhas à vista; o resto fica em "Mais escolhas". */
import { AO_TROCAR, ESCOLHAS, GAVETAS, PRONTOS, deFabrica } from '../conta/escolhas.js'
import { abrir, guardar } from '../conta/guardar.js'
import { ESTILOS, LISTA_DE_ESTILOS } from '../pintor/estilos.js'
import { LIGAS, LIGAS_DE_FABRICA } from '../pintor/pintor.js'
import { icone } from './icones.js'
import { botao, chave, el, escolha, faixa, lista } from './pecas.js'

const EM_BRANCO = { gestos: [], nomes: {}, reinos: {}, pecas: {}, segredos: {}, notas: {}, brasoes: {}, conhecido: [], grupo: null, dias: 0 }
const PALAVRAS = { mar: (v) => `${Math.round(v * 100)}%`, largura: (v) => `${Number(v).toLocaleString('pt-BR')} km` }
const emPalavras = (e) => PALAVRAS[e.id] || (e.inteiro ? (v) => String(v) : (v) => (v < 0.05 ? 'nada' : v < 0.3 ? 'pouco' : v < 0.6 ? 'médio' : v < 0.85 ? 'bastante' : 'muito'))

export function criarPainel({ caixa, estado, fotos, recado, exportar }) {
  const controles = new Map(), mudar = (id, v, junta) => estado.mudar((s) => ({ escolhas: { ...s.escolhas, ...(id === 'tamanho' ? AO_TROCAR[v] : {}), [id]: v } }), '', junta ? `escolha-${id}` : null)
  function controle(e) {
    const v = estado.ver().escolhas[e.id]
    const c = e.tipo === 'numero' ? faixa(e.nome, v, { min: e.min, max: e.max, passo: e.passo, texto: emPalavras(e), aoMudar: (n) => mudar(e.id, n, true), aoSoltar: () => estado.soltar() }) : e.tipo === 'liga' ? chave(e.nome, v, (n) => mudar(e.id, n)) : e.aVista ? escolha(e.nome, v, e.opcoes, (n) => mudar(e.id, n)) : lista(e.nome, v, e.opcoes, (n) => mudar(e.id, n))
    controles.set(e.id, c)
    return c
  }
  const quadro = (id, nome, dica, foto, aoClicar) => el('button', { type: 'button', classe: 'quadro', title: dica, 'data-id': id, onclick: aoClicar }, el('img', { src: foto, alt: '', width: 96, height: 60, draggable: false }), el('span', {}, nome))
  const gaveta = (nome, ...dentro) => el('details', { classe: 'gaveta' }, el('summary', {}, nome, el('span', { html: icone('seta') })), el('div', { classe: 'gaveta__corpo' }, dentro))
  const novo = (m) => estado.mudar({ ...EM_BRANCO, ...m })
  const sortear = () => { novo({ semente: Math.floor(Math.random() * 999999) + 1 }); recado('Mundo novo com as mesmas escolhas. Ctrl+Z traz o anterior de volta.') }

  const estilos = el('div', { classe: 'quadros quadros--tres' }, LISTA_DE_ESTILOS.map((id) => quadro(id, ESTILOS[id].nome, ESTILOS[id].dica, fotos[`estilo-${id}`], () => estado.mudar({ estilo: id }))))
  const prontos = el('div', { classe: 'quadros quadros--quatro' }, PRONTOS.map((p) => quadro(p.id, p.nome, p.dica, fotos[`pronto-${p.id}`], () => { novo({ semente: p.semente, estilo: p.estilo || 'ilustrado', escolhas: { ...deFabrica(), ...p.muda } }); recado(`${p.nome}: ${p.dica.toLowerCase()}.`) })))
  const ligas = new Map(LIGAS.map(([id, nome]) => [id, chave(nome, true, (v) => estado.mudar((s) => ({ ligas: { ...s.ligas, [id]: v } })))]))
  const linha = el('textarea', { classe: 'gr-texto receita', rows: 3, spellcheck: 'false', 'aria-label': 'Receita do mundo' })
  const usar = () => { const r = abrir(linha.value, LISTA_DE_ESTILOS); if (r.erro) { recado(r.erro, 'ruim'); return } const { erro, estilo, ...resto } = r; estado.mudar({ ...EM_BRANCO, ligas: {}, ...resto, estilo: estilo || 'ilustrado' }); recado('Mundo refeito pela receita.') }
  const copiar = async () => { linha.value = guardar(estado.ver()); try { await navigator.clipboard.writeText(linha.value); recado('Receita copiada. Cole em qualquer página destas para refazer o mesmo mundo.') } catch { linha.select(); recado('Selecionei a receita: aperte Ctrl+C para copiar.') } }
  const semente = el('input', { classe: 'gr-texto', inputmode: 'numeric', 'aria-label': 'Semente', onchange: () => { const n = Number(semente.value); if (Number.isInteger(n) && n >= 0 && n < 2e9) novo({ semente: n }); else { semente.value = estado.ver().semente; recado('A semente é um número inteiro, como 20265.', 'ruim') } } })

  caixa.append(
    el('header', { classe: 'pagina__topo' }, el('h2', {}, 'O mundo')),
    el('div', { classe: 'pagina__corpo rola' },
      el('div', { classe: 'linha-da-semente' }, botao('Sortear mundo', sortear, { classe: 'gr-bt--primario', icone: 'dado' }), semente),
      el('section', { classe: 'gr-campo' }, el('span', { classe: 'gr-campo__rot' }, 'Estilo do desenho'), estilos),
      ESCOLHAS.filter((e) => e.aVista).map(controle),
      el('section', { classe: 'gr-campo' }, el('span', { classe: 'gr-campo__rot' }, 'Começar de um pronto'), prontos),
      el('details', { classe: 'mais' }, el('summary', {}, 'Mais escolhas', el('span', { html: icone('seta') })),
        GAVETAS.map(([id, nome]) => gaveta(nome, ESCOLHAS.filter((e) => e.grupo === id).map(controle))),
        gaveta('O que aparece na folha', [...ligas.values()])),
      el('section', { classe: 'gr-campo ficha__fim' }, el('span', { classe: 'gr-campo__rot' }, 'Guardar e levar'), linha,
        el('div', { classe: 'dois' }, botao('Copiar receita', copiar, { icone: 'copiar' }), botao('Usar receita', usar, { icone: 'colar' })),
        botao('Baixar imagem (4096 px)', exportar, { icone: 'baixar', classe: 'gr-bt--largo' }))))
  return {
    atualizar(s) {
      for (const [id, c] of controles) c.trocar(s.escolhas[id])
      for (const [id, c] of ligas) c.trocar(s.ligas[id] ?? LIGAS_DE_FABRICA[id])
      for (const q of estilos.children) q.setAttribute('aria-pressed', String(q.dataset.id === s.estilo))
      for (const q of prontos.children) q.setAttribute('aria-pressed', String(PRONTOS.find((p) => p.id === q.dataset.id).semente === s.semente))
      if (document.activeElement !== semente) semente.value = s.semente
      if (document.activeElement !== linha) linha.value = guardar(s)
    },
    sortear,
  }
}
