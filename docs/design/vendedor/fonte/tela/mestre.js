// A TELA DO MESTRE: o Acervo de um lado, a loja no meio, os ajustes do outro. Tudo o que se muda na coisa muda em cima dela, e o que cada
// pessoa olha e oferece aparece embaixo, na hora.
import { BILHETES_PRONTOS } from '../conta/bilhetes.js'
import { contaDe, livres, mercadoria } from '../conta/perguntas.js'
import { criarAcervo } from './acervo.js'
import { criarAjustes } from './ajustes.js'
import { criarArrasto } from './arrasto.js'
import { copia } from './fotos.js'
import { botao, el, icone, moedas, trocar } from './nucleo.js'

const DISSE = { elogio: 'elogiou o trabalho', defeito: 'apontou um defeito', lote: 'disse que leva mais de um', blefe: 'ameaçou ir embora' }
/** O que cada gesto dela vira no diário. O que não está aqui não vira linha. */
const RELATO = {
  porNaBandeja: (a, coisa) => `pôs ${coisa(a.m)} na bandeja`, abrirPechincha: () => 'começou a pechinchar', oferecer: (a) => `ofereceu ${a.valor}`, dizer: (a) => DISSE[a.fala], rolar: () => 'rolou o dado da conversa', aceitarPedido: () => 'aceitou o preço da loja', largarPechincha: () => 'encerrou a conversa', fechar: (a) => (a.fiado ? 'pendurou a conta' : 'fechou o negócio'),
  encomendar: (a, coisa) => `encomendou ${coisa(a.m)}`, pagarFiado: () => 'pagou o que devia', dizerSenha: () => 'disse uma palavra baixinho', disputar: (a, coisa) => `quer disputar ${coisa(a.m)}`, lance: (a) => `deu lance de ${a.valor}`, sair: () => 'saiu da loja', entrar: () => 'entrou na loja', tocar: () => 'tocou a sineta',
}
const LINHAS_DO_DIARIO = 40
const ALVOS = [['loja', 'Loja toda'], ['prateleira', 'Esta prateleira'], ['escolhidas', 'Escolhidas']]
const CONTAS = [['−10%', 0.9, 'Baixar 10%'], ['+10%', 1.1, 'Subir 10%'], ['Metade', 0.5, 'Cortar pela metade']]

export function criarMestre(nucleo, palco, avisar, casa) {
  const { vitrine, movimento, som } = palco
  const escolhidas = new Set()
  let ultima = null
  let renomeando = null
  let alvoDoPreco = 'loja'
  const contra = {}
  const faz = (acao) => { const p = nucleo.fazer(acao); if (p.erro) avisar(p.erro, 'ruim'); return p }
  const loja = () => nucleo.mundo.loja
  const nome = (id) => mercadoria(nucleo.mundo, id)?.coisa.nome ?? 'uma coisa'

  // ------------------------------------------------------------------ pôr na loja
  /** `de`: o quadro de onde saem. `onde`: { prateleira, antesDe }. `nomear`: já deixa o nome pronto para escrever. */
  function por(coisas, de, { onde = { prateleira: vitrine.aberta() }, nomear = false } = {}) {
    const p = faz({ t: 'porDoAcervo', coisas, prateleira: onde.prateleira, antesDe: onde.antesDe })
    if (p.erro) return
    chegaram(p, de)
    if (nomear) escreverNome(p.eventos.find((e) => e.t === 'pos').ids[0])
  }
  function porEmPrateleira(qual, coisas) {
    const igual = qual === '' ? undefined : loja().prateleiras.find((s) => s.nome === qual)
    if (igual) { por(coisas, null, { onde: { prateleira: igual.id } }); return }
    const p = faz({ t: 'criarPrateleira', nome: qual, coisas })
    if (p.erro) return
    chegaram(p, null)
    if (qual === '') { renomeando = p.eventos.find((e) => e.t === 'prateleira').id; pintar(); vitrine.abas.querySelector('input')?.select() }
  }
  function chegaram(p, de) {
    const { ids, novas } = p.eventos.find((e) => e.t === 'pos')
    escolhidas.clear()
    pintar()
    vitrine.achar(ids.at(-1))
    som.tocar(novas > 3 ? 'punhado' : 'pousa', 0.7)
    const n = vitrine.nichoDe(ids[0])
    if (ids.length > 1) { avisar(`${ids.length} coisas na loja.`); return }
    if (!n) return
    if (novas === 0) { movimento.receber(n.quadro); return }
    if (!de || nucleo.calmo) return
    n.dataset.espera = ''
    for (const a of n.getAnimations()) a.cancel()
    movimento.voar(copia(de), movimento.lugarDe(de), movimento.lugarDe(n.quadro), () => { delete n.dataset.espera; movimento.receber(n.quadro) }, { arco: 20, ms: 250 })
  }
  /** Leva o cursor para o nome da coisa, na plaqueta dela ou, quando não cabe, na aba Coisa. */
  function escreverNome(id) {
    escolher(id)
    requestAnimationFrame(() => requestAnimationFrame(() => { const c = vitrine.nichoDe(id)?.querySelector('.plaqueta__nome'); const campo = c?.offsetParent ? c : ajustes.no.querySelector('[data-k="Nome da coisa"]'); campo?.focus({ preventScroll: true }); campo?.select() }))
  }
  function escolher(id) { escolhidas.clear(); escolhidas.add(id); ultima = id; ajustes.abrirAba('coisa'); pintar() }
  /** Muda a coisa na loja. Se ela nasceu de uma imagem solta agora, o Acervo aprende o nome e o preço junto. */
  function mudar(id, mudas) {
    const { coisa } = mercadoria(nucleo.mundo, id)
    const doAcervo = coisa.id.startsWith('nova:') && nucleo.acervo.itens.find((i) => i.id === coisa.id)
    if (faz({ t: 'mudarMercadoria', m: id, ...mudas }).erro || !doAcervo) return
    if (mudas.nome) doAcervo.nome = coisaDe(id).nome
    if (mudas.preco !== undefined) doAcervo.valor = mercadoria(nucleo.mundo, id).preco
  }
  const coisaDe = (id) => mercadoria(nucleo.mundo, id).coisa
  function tirar(ids) { if (!faz({ t: 'tirarMercadorias', ms: ids }).erro) { for (const id of ids) escolhidas.delete(id); som.tocar('pega', 0.6); pintar() } }

  // ------------------------------------------------------------------ o arrasto
  const naVitrine = (e) => { const r = palco.voo.getBoundingClientRect(); return { x: (e.clientX - r.left) / palco.escala(), y: (e.clientY - r.top) / palco.escala() } }
  function alvoEm(e, carga) {
    const sob = document.elementFromPoint(e.clientX, e.clientY)
    const aba = sob?.closest('.aba-loja')
    if (carga.tipo === 'prateleira') return aba?.dataset.prateleira && aba.dataset.prateleira !== 'tudo' && aba.dataset.prateleira !== carga.id ? { no: aba, prateleira: aba.dataset.prateleira } : null
    if (aba) return aba.dataset.nova !== undefined ? { no: aba, nova: true } : { no: aba, prateleira: aba.dataset.prateleira === 'tudo' ? undefined : aba.dataset.prateleira }
    const deQuem = sob?.closest('.quem__imagem')
    if (deQuem && carga.tipo === 'acervo') return { no: deQuem, dono: true }
    if (carga.tipo === 'vitrine' && sob?.closest('.acervo')) return { no: acervo.no, fora: true }
    if (!sob?.closest('.palco')) return null
    return { no: vitrine.no, ...(vitrine.ondeCai(naVitrine(e)) ?? { prateleira: vitrine.aberta() }) }
  }
  let aceso = null
  function mostrar(alvo) {
    if (aceso && aceso !== alvo?.no) delete aceso.dataset.alvo
    aceso = alvo?.no ?? null
    if (aceso) aceso.dataset.alvo = ''
    vitrine.mostrarFresta(alvo)
  }
  function soltar(carga, alvo) {
    if (carga.tipo === 'prateleira') { faz({ t: 'moverPrateleira', id: carga.id, antesDe: alvo.prateleira }); return }
    if (alvo.dono) { faz({ t: 'mudarLoja', imagem: carga.coisas[0].imagem, ...(loja().quem.nome === '' ? { dono: carga.coisas[0].nome } : {}) }); return }
    if (alvo.fora) { tirar(carga.ms); return }
    if (carga.tipo === 'acervo') {
      acervo.limpar()
      // Pasta solta com todas as prateleiras à vista vira uma prateleira com o nome dela.
      if (alvo.nova || (carga.pasta && vitrine.aberta() === undefined)) porEmPrateleira(carga.pasta ?? '', carga.coisas)
      else por(carga.coisas, null, { onde: alvo })
      return
    }
    if (alvo.nova) { const p = faz({ t: 'criarPrateleira', nome: '' }); if (!p.erro) { renomeando = p.eventos.find((e) => e.t === 'prateleira').id; faz({ t: 'moverMercadorias', ms: carga.ms, prateleira: renomeando }); pintar(); vitrine.abas.querySelector('input')?.select() } return }
    faz({ t: 'moverMercadorias', ms: carga.ms, prateleira: alvo.prateleira ?? mercadoria(nucleo.mundo, carga.ms[0]).prateleira, antesDe: alvo.antesDe })
    som.tocar('pousa', 0.7)
  }
  const arrasto = criarArrasto({ alvoEm, mostrar, soltar })
  const acervo = criarAcervo(nucleo, arrasto, { por: (c, de, o) => por(c, de, o), porEmPrateleira, avisar })
  const ajustes = criarAjustes(nucleo, { faz, mudar, tirar, avisar, escolhidas, esvaziou: () => escolhidas.clear(), pintar: () => pintar() })

  // ------------------------------------------------------------------ arquivo do computador, solto ou colado
  const comArquivo = (e) => nucleo.tela === 'mestre' && [...(e.dataTransfer?.types ?? [])].includes('Files')
  addEventListener('dragover', (e) => { if (comArquivo(e)) { e.preventDefault(); mostrar(alvoEm(e, { tipo: 'acervo' })) } })
  addEventListener('dragleave', (e) => { if (e.relatedTarget === null) mostrar(null) })
  addEventListener('drop', async (e) => {
    if (!comArquivo(e)) return
    e.preventDefault()
    const alvo = alvoEm(e, { tipo: 'acervo' })
    mostrar(null)
    const coisas = await acervo.trazer(e.dataTransfer.files)
    if (coisas.length === 0 || !alvo) return
    if (alvo.dono) faz({ t: 'mudarLoja', imagem: coisas[0].imagem })
    else if (alvo.nova) porEmPrateleira('', coisas)
    else por(coisas, null, { onde: alvo, nomear: true })
  })
  addEventListener('paste', async (e) => {
    if (nucleo.tela !== 'mestre' || e.clipboardData.files.length === 0) return
    e.preventDefault()
    const coisas = await acervo.trazer(e.clipboardData.files)
    if (coisas.length) por(coisas, null, { nomear: true })
  })

  // ------------------------------------------------------------------ a vitrine de mexer
  const idDe = (e) => (nucleo.tela === 'mestre' ? e.target.closest('.nicho')?.dataset.m : undefined)
  vitrine.no.addEventListener('pointerdown', (e) => {
    const id = idDe(e)
    if (!id || e.target.closest('input, .nicho__botoes')) return
    arrasto.comecar(e, () => { const ms = escolhidas.has(id) ? vitrineNaOrdem().filter((x) => escolhidas.has(x)) : [id]; return { tipo: 'vitrine', ms, quantas: ms.length, quadros: [id, ...ms.filter((x) => x !== id)].map((x) => vitrine.nichoDe(x)?.quadro).filter(Boolean) } })
  })
  const vitrineNaOrdem = () => loja().estoque.map((m) => m.id)
  vitrine.no.addEventListener('click', (e) => {
    const id = idDe(e)
    if (nucleo.tela !== 'mestre' || e.target.closest('input, .nicho__botoes, .convite')) return
    if (!id) { if (escolhidas.size) { escolhidas.clear(); pintar() } return }
    if (e.shiftKey && ultima) { const p = vitrine.naPagina(); const [a, b] = [p.indexOf(ultima), p.indexOf(id)].sort((x, y) => x - y); for (const x of p.slice(Math.max(0, a), b + 1)) escolhidas.add(x) } else if (e.ctrlKey || e.metaKey) { if (!escolhidas.delete(id)) escolhidas.add(id); ultima = id } else { escolher(id); return }
    alvoDoPreco = escolhidas.size > 1 ? 'escolhidas' : alvoDoPreco
    ajustes.abrirAba('coisa')
    pintar()
  })
  /** Do preço de uma para o da seguinte, sem tirar a mão do teclado. */
  function proximoPreco(e) {
    if (e.key !== 'Enter' && (e.key !== 'Tab' || e.altKey)) return
    const campos = [...vitrine.no.querySelectorAll('.plaqueta input')].filter((c) => c.offsetParent !== null && c.dataset.que === e.target.dataset.que)
    const seguinte = campos[campos.indexOf(e.target) + (e.shiftKey ? -1 : 1)]
    if (e.key === 'Enter' && e.target.dataset.que === 'nome') { e.preventDefault(); const c = e.target.parentElement.querySelector('[data-que="preco"]'); c.focus(); c.select(); return }
    if (!seguinte) { if (e.key === 'Enter') e.target.blur(); return }
    e.preventDefault()
    seguinte.focus()
    seguinte.select()
  }
  const campoDa = (m, que, valor, props) => el('input', { class: `plaqueta__${que}`, 'data-que': que, k: `${que}-${m.id}`, valor, 'aria-label': `${que === 'nome' ? 'Nome' : 'Preço'} de ${m.coisa.nome}`, autocomplete: 'off', ...(que === 'nome' && { title: m.coisa.nome }), ...props, ao: { change: (e) => mudar(m.id, { [que]: que === 'preco' ? Number(e.target.value) : e.target.value }), keydown: proximoPreco, focus: (e) => e.target.select() } })
  function pecas() {
    const { mundo } = nucleo
    return loja().estoque.map((m) => {
      const resta = livres(mundo, m)
      const olham = Object.entries(mundo.pessoas).filter(([, x]) => x.dentro && x.olhando?.m === m.id).map(([k]) => k)
      const mexer = (que, ic, rotulo, ligado) => botao({ class: 'nicho__bt', k: `${que}-bt-${m.id}`, title: rotulo, 'aria-label': `${rotulo}: ${m.coisa.nome}`, 'aria-pressed': ligado, ao: { click: () => mudar(m.id, { [que]: !ligado }) } }, icone(ic))
      const quantos = (d) => botao({ class: 'nicho__bt', k: `qtd${d}-${m.id}`, 'aria-label': `${d > 0 ? 'Mais' : 'Menos'} uma: ${m.coisa.nome}`, ao: { click: () => mudar(m.id, { qtd: mercadoria(nucleo.mundo, m.id).qtd + d }) } }, icone(d > 0 ? 'mais' : 'menos'))
      return {
        id: m.id, coisa: m.coisa, expor: m.expor, destaque: m.destaque, prateleira: m.prateleira, estado: resta < 1 ? 'fora' : 'livre', tom: m.escondida ? 'segredo' : m.novidade ? 'novidade' : '', escolhida: escolhidas.has(m.id), rotulo: `${m.coisa.nome}, ${m.preco} moedas, ${m.qtd} na loja. Editar.`,
        plaqueta: { chave: ['mestre', m.coisa.nome, m.preco], fazer: () => [campoDa(m, 'nome', m.coisa.nome, { maxlength: 40 }), el('span', { class: 'plaqueta__preco' }, el('i', { class: 'moeda' }), campoDa(m, 'preco', m.preco, { inputmode: 'numeric', style: { '--letras': String(Math.max(2, String(m.preco).length)) } }))] },
        marca: { chave: ['mestre', m.qtd, resta, m.destaque, m.escondida, olham, m.novidade], fazer: () => [
          el('div', { class: 'nicho__sinais' }, m.destaque && icone('estrela'), m.escondida && icone('semOlho')),
          (m.qtd !== 1 || resta < 1) && el('span', { class: 'nicho__quantos', texto: resta < 1 ? (mundo.leilao?.m === m.id && mundo.leilao.fim === null ? 'no lance' : 'acabou') : `×${m.qtd}` }),
          olham.length > 0 && el('span', { class: 'olhares' }, olham.map((k) => el('i', { class: 'pessoa__disco', title: `${mundo.pessoas[k].nome} está olhando`, style: { '--cor': `var(--de-${k})` }, texto: mundo.pessoas[k].nome[0] }))),
          el('div', { class: 'nicho__botoes' }, mexer('destaque', 'estrela', 'Em destaque', m.destaque), mexer('escondida', 'semOlho', 'Escondida, debaixo do balcão', m.escondida), quantos(-1), quantos(1), botao({ class: 'nicho__bt', k: `tira-${m.id}`, title: 'Tirar da loja', 'aria-label': `Tirar ${m.coisa.nome} da loja`, ao: { click: () => tirar([m.id]) } }, icone('lixo')))] },
      }
    })
  }
  function daAba(s) {
    const acabou = (e) => { if (renomeando !== s.id) return; renomeando = null; if (e.target.value.trim() !== '' && e.target.value !== s.nome) faz({ t: 'mudarPrateleira', id: s.id, nome: e.target.value }); pintar() }
    const aberta = vitrine.aberta() === s.id
    return {
      chave: [renomeando === s.id, aberta, loja().prateleiras.length],
      campo: renomeando === s.id ? () => el('input', { class: 'aba-loja__campo', valor: s.nome, maxlength: 24, k: `nome-${s.id}`, 'aria-label': 'Nome da prateleira', ao: { blur: acabou, keydown: (e) => { if (e.key === 'Enter') acabou(e); if (e.key === 'Escape') { e.stopPropagation(); renomeando = null; pintar() } } } }) : undefined,
      fazer: () => aberta && renomeando !== s.id && loja().prateleiras.length > 1 && botao({ class: 'aba-loja__x', k: `x-${s.id}`, title: 'Tirar a prateleira. As coisas vão para a vizinha.', 'aria-label': `Tirar a prateleira ${s.nome}`, ao: { click: () => faz({ t: 'tirarPrateleira', id: s.id }) } }, icone('fechar')),
    }
  }
  vitrine.abas.addEventListener('dblclick', (e) => { const id = nucleo.tela === 'mestre' && e.target.closest('.aba-loja')?.dataset.prateleira; if (id && id !== 'tudo') { renomeando = id; pintar(); vitrine.abas.querySelector('input')?.select() } })
  vitrine.abas.addEventListener('pointerdown', (e) => { const id = nucleo.tela === 'mestre' && !e.target.closest('input, .aba-loja__x') && e.target.closest('.aba-loja')?.dataset.prateleira; if (id && id !== 'tudo') arrasto.comecar(e, () => ({ tipo: 'prateleira', id, quantas: 1, quadros: [], texto: loja().prateleiras.find((s) => s.id === id).nome })) })
  /** Quem está na frente: a que conversa, senão a que tem algo na bandeja, senão a primeira. */
  function naFrente() {
    const p = Object.entries(nucleo.mundo.pessoas).filter(([, x]) => x.dentro)
    return (p.find(([, x]) => x.negocio && x.negocio.fim === null) ?? p.find(([, x]) => x.bandeja.leva.length + x.bandeja.entrega.length) ?? p[0])?.[1] ?? null
  }
  function pintarPalco() {
    const { mundo } = nucleo
    const p = naFrente()
    Object.assign(palco.cena.dataset, { modo: 'mestre', lista: 'false', animo: 'calma' })
    vitrine.mostrar({
      prateleiras: loja().prateleiras, porPagina: loja().porPagina, soComVarias: false, pecas: pecas(), aba: daAba,
      maisAbas: () => el('span', { class: 'aba-loja', 'data-nova': '' }, botao({ class: 'aba-loja__nome', k: 'novaPrateleira', title: 'Solte aqui uma pasta para ela virar prateleira', ao: { click: () => { const f = faz({ t: 'criarPrateleira', nome: '' }); if (f.erro) return; renomeando = f.eventos.find((e) => e.t === 'prateleira').id; vitrine.virar({ prateleira: renomeando, pagina: 0 }); pintar(); vitrine.abas.querySelector('input')?.select() } } }, icone('mais'), 'Prateleira')),
      convite: { chave: ['mestre', loja().estoque.length], fazer: () => el('div', { class: 'convite convite--mestre' },
        el('strong', { texto: loja().estoque.length ? 'Esta prateleira está vazia' : 'A vitrine está vazia' }), el('p', { texto: 'Arraste do Acervo uma coisa, várias, ou uma pasta inteira. Uma imagem do computador também pode ser solta aqui.' }),
        loja().estoque.length === 0 && botao({ class: 'gr-bt', k: 'encher', ao: { click: () => faz({ t: 'encher' }) } }, 'Encher com mercadorias de exemplo')) },
    })
    palco.vestir(loja())
    palco.nomear({ nome: loja().nome, dono: loja().quem }, [])
    const daMesa = (x, n, id) => ({ ...x.coisa, ...id, n })
    palco.bandeja.hidden = loja().noLance
    if (!loja().noLance) palco.servir(p ? p.bandeja.leva.map((l) => daMesa(mercadoria(mundo, l.m), l.n, { m: l.m })) : [], p ? p.bandeja.entrega.map((e) => daMesa(p.mochila.find((x) => x.id === e.v), e.n, { v: e.v })) : [], { vazia: p ? `A bandeja de ${p.nome} está vazia` : 'Ninguém na loja', peca: (x, lugar, f) => el('div', { class: 'posta', style: lugar, title: x.nome }, f, x.n > 1 && el('span', { class: 'posta__n', texto: `×${x.n}` })) })
    palco.escrever(mundo.bilhetes.at(-1) ?? null)
  }

  // ------------------------------------------------------------------ preço em lote e arrumação
  const barra = el('div', { class: 'lotes', role: 'group', 'aria-label': 'Preço e arrumação de várias' })
  const doAlvo = () => (alvoDoPreco === 'escolhidas' ? [...escolhidas] : loja().estoque.filter((m) => alvoDoPreco === 'loja' || m.prateleira === vitrine.aberta()).map((m) => m.id))
  function aplicar(vezes) { const p = faz({ t: 'precoEmLote', ms: doAlvo(), vezes }); if (!p.erro) { const { quantas } = p.eventos.find((e) => e.t === 'lote'); avisar(`Preço de ${quantas === 1 ? '1 coisa' : `${quantas} coisas`} mudado.`) } }
  function pintarLotes() {
    if (alvoDoPreco === 'escolhidas' && escolhidas.size === 0) alvoDoPreco = vitrine.aberta() ? 'prateleira' : 'loja'
    if (alvoDoPreco === 'prateleira' && !vitrine.aberta()) alvoDoPreco = 'loja'
    const pode = { loja: loja().estoque.length > 0, prateleira: vitrine.aberta() !== undefined, escolhidas: escolhidas.size > 0 }
    trocar(barra, [alvoDoPreco, pode, escolhidas.size], () => [
      el('span', { class: 'lotes__rot', texto: 'Mudar o preço de' }),
      el('div', { class: 'gr-seg', role: 'radiogroup', 'aria-label': 'De quais' }, ALVOS.map(([id, t]) => botao({ class: 'gr-seg__op', role: 'radio', k: `alvo-${id}`, 'aria-checked': id === alvoDoPreco, disabled: !pode[id], ao: { click: () => { alvoDoPreco = id; pintar() } } }, id === 'escolhidas' && escolhidas.size ? `${t} (${escolhidas.size})` : t))),
      CONTAS.map(([t, vezes, dica]) => botao({ class: 'gr-bt gr-bt--mini', k: `conta-${t}`, title: dica, disabled: !pode[alvoDoPreco], ao: { click: () => aplicar(vezes) } }, t)),
      el('form', { class: 'junto', ao: { submit: (e) => { e.preventDefault(); const c = e.target.elements.pct; if (Number(c.value) !== 0) aplicar(Math.max(0, 1 + Number(c.value) / 100)) } } }, el('input', { name: 'pct', type: 'number', class: 'gr-texto gr-texto--num', placeholder: '%', min: -95, max: 900, 'aria-label': 'Outra porcentagem', k: 'pct' }), botao({ type: 'submit', class: 'gr-bt gr-bt--mini', k: 'pctVai', disabled: !pode[alvoDoPreco] }, 'Mudar')),
      el('div', { class: 'lotes__arruma', role: 'group', 'aria-label': 'Arrumar por' }, el('span', { class: 'lotes__rot', texto: 'Arrumar por' }), [['preco', 'Preço'], ['nome', 'Nome'], ['tipo', 'Tipo']].map(([por_, t]) => botao({ class: 'gr-bt gr-bt--mini', k: `arruma-${por_}`, disabled: !pode[alvoDoPreco], ao: { click: () => faz({ t: 'arrumar', ms: doAlvo(), por: por_ }) } }, t))),
    ])
  }

  // ------------------------------------------------------------------ as pessoas, o bilhete e o que aconteceu
  const vendo = el('div', { class: 'pessoas' })
  const diario = el('ol', { class: 'diario', role: 'log', 'aria-label': 'O que aconteceu' })
  const semNada = el('p', { class: 'gr-nota', texto: 'O que elas fizerem na loja aparece aqui, na hora.' })
  function anotar(quem, texto) {
    semNada.remove()
    diario.prepend(el('li', { 'data-loja': quem === null }, quem && el('i', { class: 'pessoa__disco', style: { '--cor': `var(--de-${quem})` }, texto: nucleo.mundo.pessoas[quem].nome[0] }), el('span', { texto })))
    while (diario.childElementCount > LINHAS_DO_DIARIO) diario.lastChild.remove()
  }
  nucleo.ouvir((eventos, acao, erro) => {
    if (erro) return
    const quem = nucleo.mundo.pessoas[acao?.quem]?.nome
    if (quem && RELATO[acao.t]) anotar(acao.quem, `${quem} ${RELATO[acao.t](acao, (id) => nome(id).toLowerCase())}.`)
    for (const e of eventos) if (e.t === 'bilhete') anotar(null, e.texto)
  })
  // O campo do bilhete é montado uma vez: refazê-lo a cada olhar apagaria o que o mestre está escrevendo.
  const conversa = el('section', { class: 'conversas rola', 'aria-label': 'A loja ao vivo' }, vendo,
    el('div', { class: 'aconteceu' },
      el('form', { class: 'recado-da-loja', ao: { submit: (e) => { e.preventDefault(); const c = e.target.elements.bilhete; if (!faz({ t: 'escrever', texto: c.value }).erro) c.value = '' } } },
        el('label', { class: 'bloco__nome', for: 'bilhete', texto: 'Deixar um bilhete no balcão' }), el('span', { class: 'junto' }, el('input', { id: 'bilhete', name: 'bilhete', class: 'gr-texto', maxlength: 90, autocomplete: 'off', placeholder: 'Escreva e aperte Enter' }), botao({ type: 'submit', class: 'gr-bt' }, 'Pôr')),
        el('div', { class: 'prontos', role: 'group', 'aria-label': 'Bilhetes prontos' }, BILHETES_PRONTOS.map((t) => botao({ class: 'gr-bt gr-bt--mini', ao: { click: () => faz({ t: 'escrever', texto: t }) } }, t)))),
      el('div', {}, el('h3', { class: 'bloco__nome', texto: 'O que aconteceu' }), semNada, diario)))
  function pintarConversas() {
    const { mundo } = nucleo
    const l = mundo.leilao
    const gente = Object.entries(mundo.pessoas)
    trocar(vendo, [gente.map(([k, p]) => [k, p.nome, p.dentro, p.bolsa, p.olhando, p.bandeja, p.negocio, p.esperandoMestre, p.acordo]), mundo.escolhas.fila.liga && mundo.fila, l && [l.preco, l.donoNome, l.fim, l.nome]], () => [
      gente.map(([k, p]) => cartaoDe(k, p)),
      l && l.fim === null && el('p', { class: 'gr-nota gr-nota--forte' }, `No lance: ${l.nome}, ${l.preco} moedas, ${l.donoNome ? `de ${l.donoNome}` : 'sem lance ainda'}.`),
    ])
  }
  function fazAgora(k, p) {
    const { mundo } = nucleo
    const c = contaDe(mundo, k)
    const olha = p.olhando?.m && mercadoria(mundo, p.olhando.m)
    const naFila = mundo.escolhas.fila.liga ? mundo.fila.indexOf(k) : -1
    if (!p.dentro) return 'Fora da loja.'
    if (olha) return `Olhando: ${olha.coisa.nome}`
    if (c.saldo !== 0) return c.saldo > 0 ? `Na bandeja, ${c.saldo} moedas` : `Quer vender por ${-c.saldo}`
    return naFila === 0 ? 'No balcão' : naFila > 0 ? `Espera a vez, é a ${naFila + 1}ª` : 'Olhando a loja'
  }
  function cartaoDe(k, p) {
    const n = p.negocio
    const vivo = n && n.fim === null
    const oferta = p.esperandoMestre?.valor ?? n?.oferta ?? null
    const naFila = nucleo.mundo.escolhas.fila.liga && nucleo.mundo.fila.indexOf(k) > 0
    contra[k] ??= null
    const meio = vivo ? Math.round((n.pedido + (oferta ?? n.segredo)) / 2) : 0
    return el('article', { class: 'dela', 'data-vivo': vivo, 'data-espera': p.esperandoMestre !== null },
      el('header', {}, el('i', { class: 'pessoa__disco', style: { '--cor': `var(--de-${k})` }, texto: p.nome[0] }), el('h3', { texto: p.nome }), moedas(p.bolsa), botao({ class: 'gr-bt gr-bt--mini', k: `ver-${k}`, title: `Ver a tela de ${p.nome}`, ao: { click: () => casa.verComo(k) } }, icone('olho'), 'Ver a tela dela')),
      !vivo && el('p', { class: 'dela__faz', texto: fazAgora(k, p) }),
      vivo && el('dl', { class: 'dela__conta' }, el('dt', { texto: 'Ela oferece' }), el('dd', { texto: oferta === null ? 'nada' : String(oferta) }), el('dt', { texto: n.lado === 'compra' ? 'A loja pede' : 'A loja paga' }), el('dd', { texto: String(n.pedido) }), el('dt', { class: 'segredo' }, icone('oculto'), n.lado === 'compra' ? 'Desce até' : 'Paga até'), el('dd', { class: 'segredo', texto: String(n.segredo), title: 'Só você vê' }), el('dt', { class: 'segredo' }, icone('oculto'), 'Humor'), el('dd', { class: 'segredo', texto: String(Math.round(n.humor)), title: 'Só você vê' })),
      p.esperandoMestre && el('p', { class: 'dela__faz dela__faz--forte', texto: `Espera você. Sozinha, a loja ${p.esperandoMestre.seria === 'aceita' ? 'aceitaria' : p.esperandoMestre.seria === 'perdeu' ? 'encerraria a conversa' : `diria ${p.esperandoMestre.pedido}`}.` }),
      vivo && el('div', { class: 'dela__faz-la' },
        botao({ class: 'gr-bt gr-bt--mini gr-bt--primario', k: `aceita-${k}`, disabled: oferta === null, ao: { click: () => faz({ t: 'responderPor', quem: k, como: 'aceita' }) } }, oferta === null ? 'Aceitar' : `Aceitar ${oferta}`),
        el('span', { class: 'junto' }, el('input', { type: 'number', class: 'gr-texto gr-texto--num', 'aria-label': `Outro valor para ${p.nome}`, valor: contra[k] ?? meio, min: 0, k: `contra-${k}`, ao: { input: (e) => { contra[k] = Number(e.target.value) } } }), botao({ class: 'gr-bt gr-bt--mini', k: `diz-${k}`, ao: { click: () => { const valor = contra[k] ?? meio; contra[k] = null; faz({ t: 'responderPor', quem: k, como: 'contra', valor }) } } }, 'Pedir este')),
        botao({ class: 'gr-bt gr-bt--mini', k: `recusa-${k}`, ao: { click: () => faz({ t: 'responderPor', quem: k, como: 'recusa' }) } }, 'Recusar')),
      !vivo && p.dentro && naFila && botao({ class: 'gr-bt gr-bt--mini', k: `chama-${k}`, ao: { click: () => faz({ t: 'chamar', quem: k }) } }, 'Chamar agora'))
  }

  const vidro = el('div', { class: 'vidro' })
  const no = el('main', { class: 'mestre' }, acervo.no, el('div', { class: 'mestre__meio' }, vidro, barra, conversa), ajustes.no)
  function pintar() {
    if (nucleo.tela !== 'mestre') return
    for (const id of escolhidas) if (!mercadoria(nucleo.mundo, id)) escolhidas.delete(id)
    pintarPalco()
    pintarLotes()
    acervo.pintar()
    pintarConversas()
    ajustes.pintar()
  }
  addEventListener('keydown', (e) => {
    if (nucleo.tela !== 'mestre' || e.target.closest('input, select, textarea') || escolhidas.size === 0) return
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); tirar([...escolhidas]) }
    if (e.key === 'Escape') { escolhidas.clear(); pintar() }
  })
  return { no, pintar, montar() { vidro.append(palco.no) } }
}
