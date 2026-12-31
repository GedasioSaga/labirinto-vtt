// O CARTÃO: em cima o papel do pino (tipo, nome, imagem); embaixo, no couro, como ele aparece. O básico à vista, o resto em "Mais escolhas".
import { ESTILOS } from '../estilos/indice.js'
import { CAMERAS, DURACAO_MAX_S, DURACAO_MIN_S } from '../conta/encenar.js'
import { IDS_DE_LETREIRO, LETREIROS } from '../pintura/letreiros.js'
import { botao, campo, el, escolha, ic, liga, regua, repor, seg } from './pecas.js'
import { VOLTAS, abrirFoto, avisar, estado, estiloDoPino, imagens, pinoAtual, voltarAFabrica } from './estado.js'

const DE_PROVA = [['vale', 'Vale, paisagem'], ['gruta', 'Gruta, quadrada e escura'], ['farol', 'Farol, em pé'], ['costa', 'Costa, faixa larga e clara'], ['bosque', 'Bosque, paisagem']]
const CORES = ['#3c5a4a', '#8a5a44', '#1f7f8c', '#6d5a4c', '#7a5bb0', '#8e2f26', '#c99a3c', '#5f6a6c']
const LIMITE_DE_FABRICA_S = 5
const segundos = (x) => `${x.toFixed(1).replace('.', ',')} s`
const vezes = (x) => `${Math.round(x * 100)}%`

export function criarCartao({ aoTrazerFoto }) {
  const arquivo = el('input', { type: 'file', accept: 'image/*', class: 'so-leitor', tabindex: '-1', 'aria-hidden': 'true', ao: { change: (e) => { if (e.target.files[0]) aoTrazerFoto(e.target.files[0]); e.target.value = '' } } })
  const papel = el('section', { class: 'papel', 'aria-label': 'O lugar' })
  const couro = el('section', { class: 'couro rola', 'aria-label': 'Como ele aparece' })
  const no = el('aside', { class: 'lado-direito' }, papel, couro, arquivo)
  const muda = (campoDele, porQue = 'cena') => (v) => { pinoAtual()[campoDele] = v; avisar(porQue) }

  function desenharPapel() {
    const p = pinoAtual()
    const temFoto = Boolean(p.foto || p.img)
    repor(papel,
      el('div', { class: 'papel__topo' },
        escolha('Tipo do pino', ESTILOS.map((e) => [e.apelido, e.info.tipo]), p.tipo, (v) => { p.tipo = v; p.animacao = null; avisar('cena') }),
        campo('Nome do lugar', el('input', { class: 'papel__nome', value: p.nome, maxlength: '60', placeholder: 'Sem nome', k: 'nome', ao: { input: (e) => muda('nome', 'letra')(e.target.value) } })),
        campo('Linha de baixo', el('input', { class: 'papel__linha', value: p.linha, maxlength: '90', placeholder: 'Opcional', k: 'linha', ao: { input: (e) => muda('linha', 'letra')(e.target.value) } }))),
      el('div', { class: 'solta', 'data-vazia': !temFoto },
        temFoto ? el('img', { src: p.foto?.src ?? imagens[p.img], alt: `Imagem de ${p.nome || 'lugar sem nome'}` }) : el('p', { texto: 'Sem imagem: o nome vira o assunto.' }),
        el('p', { class: 'solta__dica', texto: 'Arraste a sua imagem para qualquer canto da página' })),
      el('div', { class: 'papel__fotos' },
        DE_PROVA.map(([id, nome]) => el('button', { type: 'button', class: 'prova', 'aria-label': `Usar a imagem de prova: ${nome}`, title: nome, 'aria-pressed': String(!p.foto && p.img === id), k: `foto-${id}`, ao: { click: () => { p.foto = null; p.img = id; abrirFoto(imagens[id]); avisar('cena') } } }, el('img', { src: imagens[id], alt: '' }))),
        el('button', { type: 'button', class: 'prova prova--sem', 'aria-label': 'Lugar sem imagem', title: 'Lugar sem imagem', 'aria-pressed': String(!temFoto), k: 'foto-sem', ao: { click: () => { p.foto = null; p.img = null; avisar('cena') } } }, ic('cego')),
        botao('Abrir a minha', 'foto', () => arquivo.click(), { class: 'gr-bt gr-bt--papel', k: 'abrir' })))
  }
  function desenharCouro() {
    const p = pinoAtual()
    const e = estiloDoPino(p)
    const padrao = e.info.duracaoS
    const dura = p.duracaoS ?? padrao
    const mostrar = () => avisar('cena')
    repor(couro,
      p.animacao === null ? null : el('p', { class: 'gr-nota' }, `Você escolheu ${e.info.nome}. `, el('button', { type: 'button', class: 'elo', k: 'automatica', texto: `Voltar à do tipo (${ESTILOS.find((x) => x.apelido === p.tipo).info.nome})`, ao: { click: () => muda('animacao')(null) } })),
      regua('Duração', { min: DURACAO_MIN_S, max: DURACAO_MAX_S, passo: 0.1, valor: dura, diz: (x) => (x > LIMITE_DE_FABRICA_S ? `${segundos(x)}, acima do combinado de 5 s` : segundos(x)), mudar: (x) => { p.duracaoS = x }, soltar: mostrar }),
      el('div', { class: 'campo' }, el('span', { class: 'campo__rot', texto: 'Para quem já viu este lugar' }), seg('Para quem já viu este lugar', VOLTAS, p.volta, muda('volta', 'tela'))),
      liga('Som', estado.som, (v) => { estado.som = v; avisar('tela') }, { k: 'som' }),
      el('button', { type: 'button', class: 'mais', 'aria-expanded': String(estado.mais), k: 'mais', ao: { click: () => { estado.mais = !estado.mais; desenharCouro() } } }, 'Mais escolhas', ic('baixo')),
      estado.mais ? el('div', { class: 'mais__miolo' },
        regua('Força do movimento', { min: 0.2, max: 1.8, passo: 0.05, valor: p.forca, diz: vezes, mudar: (x) => { p.forca = x }, soltar: mostrar }),
        regua(e.info.graos, { min: 0, max: 2, passo: 0.1, valor: p.particulas, diz: vezes, mudar: (x) => { p.particulas = x }, soltar: mostrar, k: 'particulas' }),
        regua('Volume', { min: 0, max: 1, passo: 0.05, valor: estado.volume, diz: vezes, mudar: (x) => { estado.volume = x }, soltar: () => { estado.som = estado.volume > 0; avisar('tela') } }),
        escolha('De onde a câmera vem', Object.entries(CAMERAS), p.camera, muda('camera')),
        escolha('Letreiro', [['', `O da animação (${LETREIROS[e.info.letreiro].nome.toLowerCase()})`], ...IDS_DE_LETREIRO.map((id) => [id, LETREIROS[id].nome])], p.letreiro ?? '', (v) => muda('letreiro')(v || null)),
        el('div', { class: 'campo' }, el('span', { class: 'campo__rot', texto: 'Cor' }), el('div', { class: 'cores', role: 'group', 'aria-label': 'Cor' },
          el('button', { type: 'button', class: 'cor cor--sua', 'aria-pressed': String(p.cor === null), k: 'cor-da-animacao', texto: 'A da animação', estilo: { '--cor': e.info.cor }, ao: { click: () => muda('cor')(null) } }),
          CORES.map((c) => el('button', { type: 'button', class: 'cor', 'aria-label': `Cor ${c}`, 'aria-pressed': String(p.cor === c), k: `cor-${c}`, estilo: { '--cor': c }, ao: { click: () => muda('cor')(c) } })),
          el('label', { class: 'cor cor--livre', title: 'Outra cor' }, el('input', { type: 'color', value: p.cor ?? e.info.cor, 'aria-label': 'Outra cor', k: 'cor-livre', ao: { change: (ev) => muda('cor')(ev.target.value) } })))),
        liga('Menos movimento', estado.calma, (v) => { estado.calma = v; avisar('cena') }, { k: 'calma', ajuda: 'Nada anda: a luz chega por planos, em 2 segundos. Quem já pede isso no computador recebe assim sozinho.' }),
        botao('Voltar ao jeito de fábrica', 'repete', () => { voltarAFabrica(p); avisar('cena') }, { class: 'gr-bt gr-bt--mini', k: 'fabrica' })) : null)
  }
  return { no, desenhar() { desenharPapel(); desenharCouro() }, desenharCouro }
}
