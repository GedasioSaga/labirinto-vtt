// O ACERVO AO LADO DA VITRINE. Clicar põe uma na loja, arrastar escolhe o lugar, a pasta inteira vai de uma vez, e a busca com Enter serve
// a quem já sabe o nome. Uma imagem solta aqui ou na loja vira coisa na hora.
import { buscar, caminhoDe, daPasta, deImagem } from '../conta/acervo.js'
import { foto, guardarImagem } from './fotos.js'
import { botao, el, icone, trocar } from './nucleo.js'

const LADO = 54

/** `por(coisas, de)`: põe na loja; `de` é o quadro de onde elas saem. `porEmPrateleira(nome, coisas)`: idem, numa prateleira nova. */
export function criarAcervo(nucleo, arrasto, { por, porEmPrateleira, avisar }) {
  const { acervo } = nucleo
  const abertas = new Set(['armas', 'lamina', 'longe', 'pocoes'])
  const marcadas = new Set()
  let ultima = null
  let texto = ''
  let arquivos = 0
  const campo = el('input', { type: 'search', class: 'gr-texto', placeholder: 'Buscar e apertar Enter', 'aria-label': 'Buscar no Acervo', autocomplete: 'off', k: 'busca', ao: {
    input: () => { texto = campo.value; pintar() },
    keydown: (e) => {
      if (e.key === 'Escape' && campo.value !== '') { e.stopPropagation(); campo.value = texto = ''; pintar() }
      if (e.key !== 'Enter') return
      const [achada] = buscar(acervo, texto)
      if (!achada) { if (texto.trim() !== '') avisar('Nada com esse nome no Acervo.', 'ruim'); return }
      // Pelo teclado nada voa: quem digita vinte nomes seguidos não espera animação.
      por([achada], null)
      // O texto fica marcado: o próximo nome entra por cima, e outro Enter põe mais uma.
      campo.select()
    },
  } })
  const arquivo = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, ao: { change: async () => { const coisas = await trazer(arquivo.files); arquivo.value = ''; if (coisas.length) por(coisas, null, { nomear: true }) } } })
  const lista = el('div', { class: 'acervo__lista rola' })
  const rodape = el('div', { class: 'acervo__pe' })
  const no = el('aside', { class: 'coluna acervo', 'aria-label': 'Acervo' },
    el('header', { class: 'acervo__topo' }, el('h2', { texto: 'Acervo' }), botao({ class: 'gr-bt gr-bt--mini', k: 'doComputador', title: 'Escolher imagens do computador. Também dá para soltar o arquivo na loja.', ao: { click: () => arquivo.click() } }, icone('subir'), 'Do computador')),
    el('div', { class: 'acervo__busca' }, icone('busca'), campo), arquivo, lista, rodape)

  const quadroDe = (id) => lista.querySelector(`[data-item="${CSS.escape(id)}"] canvas`)
  const itemDe = (id) => acervo.itens.find((i) => i.id === id)
  /** Na ordem em que aparecem na tela: é a ordem em que caem na loja. */
  const escolhidas = () => [...marcadas].map(itemDe)
  const naVista = () => [...lista.querySelectorAll('[data-item]')].map((x) => x.dataset.item)

  /** Arquivos de imagem viram coisas do Acervo. Devolve as que abriram. */
  async function trazer(files) {
    const coisas = []
    for (const f of files) {
      const id = `nova:${++arquivos}`
      if (!(await guardarImagem(id, f))) { avisar(`Não consegui abrir ${f.name} como imagem.`, 'ruim'); continue }
      const coisa = deImagem(id, id, f.name)
      acervo.itens.unshift(coisa)
      coisas.push(coisa)
    }
    if (coisas.length) { abertas.add('soltas'); pintar() }
    return coisas
  }
  function marcar(id, e) {
    if (e.shiftKey && ultima) {
      const vista = naVista()
      const [a, b] = [vista.indexOf(ultima), vista.indexOf(id)].sort((x, y) => x - y)
      for (const x of vista.slice(Math.max(0, a), b + 1)) marcadas.add(x)
    } else if (!marcadas.delete(id)) marcadas.add(id)
    ultima = id
    pintar()
  }
  function ladrilho(i, primeira) {
    const c = botao({ class: 'ladrilho__coisa', k: `acervo-${i.id}`, title: `${i.nome}, ${i.valor} moedas. Clique para pôr na loja.`, ao: { click: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) marcar(i.id, e); else { ultima = i.id; por([i], quadroDe(i.id)) } } } }, foto(i, LADO, LADO, { modo: 'mini', fora: true }), el('span', { texto: i.nome }))
    return el('div', { class: 'ladrilho', 'data-item': i.id, 'data-primeira': primeira, ao: { pointerdown: (e) => { if (!e.target.closest('.ladrilho__marca')) arrasto.comecar(e, () => carga(i)) } } },
      c, botao({ class: 'ladrilho__marca', tabindex: -1, 'aria-label': `Marcar ${i.nome}`, title: 'Marcar para levar várias', ao: { click: (e) => marcar(i.id, e) } }, icone('certo')))
  }
  /** Puxar uma das marcadas leva todas. */
  function carga(i) {
    const coisas = marcadas.has(i.id) ? escolhidas() : [i]
    return { tipo: 'acervo', coisas, quantas: coisas.length, quadros: [i, ...coisas.filter((x) => x !== i)].map((x) => quadroDe(x.id)).filter(Boolean) }
  }
  function pasta(p, fundo) {
    const dentro = daPasta(acervo, p.id)
    const daqui = acervo.itens.filter((i) => i.pasta === p.id)
    const filhas = acervo.pastas.filter((x) => x.pai === p.id)
    const aberta = abertas.has(p.id)
    return el('section', { class: 'pasta', 'data-fundo': fundo },
      el('header', { class: 'pasta__topo', ao: { pointerdown: (e) => { if (!e.target.closest('.pasta__toda')) arrasto.comecar(e, () => ({ tipo: 'acervo', coisas: dentro, quantas: dentro.length, pasta: p.nome, texto: p.nome, quadros: dentro.map((x) => quadroDe(x.id)).filter(Boolean) })) } } },
        botao({ class: 'pasta__nome', k: `pasta-${p.id}`, 'aria-expanded': aberta, title: 'Arraste para levar a pasta inteira', ao: { click: () => { if (!abertas.delete(p.id)) abertas.add(p.id); pintar() } } }, icone('seta'), icone('pasta'), el('b', { texto: p.nome }), el('small', { texto: String(dentro.length) })),
        botao({ class: 'pasta__toda', k: `toda-${p.id}`, title: `Pôr as ${dentro.length} de uma vez`, ao: { click: () => porEmPrateleira(p.nome, dentro) } }, icone('mais'), 'Pôr todas')),
      aberta && [daqui.length > 0 && el('div', { class: 'ladrilhos' }, daqui.map((i) => ladrilho(i, false))), filhas.map((f) => pasta(f, fundo + 1))])
  }
  function pintar() {
    const achadas = texto.trim() === '' ? null : buscar(acervo, texto)
    trocar(lista, [achadas?.map((i) => i.id), [...abertas], acervo.itens.map((i) => [i.id, i.nome, i.valor])], () => achadas === null
      ? acervo.pastas.filter((p) => p.pai === null).map((p) => pasta(p, 0))
      : achadas.length === 0 ? el('p', { class: 'gr-nota', texto: 'Nada com esse nome. Solte uma imagem do computador para criar a coisa.' })
      : [el('p', { class: 'gr-nota acervo__dica' }, 'Enter põe ', el('b', { texto: achadas[0].nome }), `, de ${caminhoDe(acervo, achadas[0].pasta)}.`), el('div', { class: 'ladrilhos' }, achadas.map((i, n) => ladrilho(i, n === 0)))])
    const naLoja = new Set(nucleo.mundo.loja.estoque.map((m) => m.coisa.id))
    for (const x of lista.querySelectorAll('[data-item]')) { x.dataset.naLoja = naLoja.has(x.dataset.item); x.dataset.marcada = marcadas.has(x.dataset.item) }
    trocar(rodape, [marcadas.size], () => marcadas.size === 0 ? el('p', { class: 'gr-nota', texto: 'Clique põe na loja. Arraste para escolher o lugar. Ctrl ou Shift marca várias.' })
      : [el('b', { texto: marcadas.size === 1 ? '1 marcada' : `${marcadas.size} marcadas` }), botao({ class: 'gr-bt gr-bt--mini gr-bt--primario', k: 'porMarcadas', ao: { click: () => { const vao = escolhidas(); limpar(); por(vao, null) } } }, 'Pôr na loja'), botao({ class: 'gr-bt gr-bt--mini', k: 'novaCom', ao: { click: () => { const vao = escolhidas(); limpar(); porEmPrateleira('', vao) } } }, 'Em prateleira nova'), botao({ class: 'gr-bt gr-bt--mini gr-bt--so-ic', k: 'desmarcar', 'aria-label': 'Desmarcar', ao: { click: limpar } }, icone('fechar'))])
  }
  function limpar() { marcadas.clear(); pintar() }
  return { no, pintar, trazer, limpar }
}
