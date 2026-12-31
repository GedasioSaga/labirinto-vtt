/** OS CARTÕES: o que ele abriu ao clicar numa cidade ou num reino. */
import { PLANTAS, TEM_PLANTA, plantaDoLugar } from '../conta/cidades.js'
import { ehSegredo } from '../conta/jogadora.js'
import { TIPOS_DE_LUGAR } from '../conta/lugares.js'
import { outroNome } from '../conta/nomes.js'
import { CORES_DE_REINO, TEMAS } from '../conta/reinos.js'
import { ICONES } from '../pintor/icones.js'
import { icone } from './icones.js'
import { botao, chave, el, escolha } from './pecas.js'

const LADO_DO_BRASAO = 160
/** O ícone do tema é desenhado em canvas; aqui ele vira figura para o botão. */
function figura(id, cor) { const c = el('canvas', { width: 48, height: 48, classe: 'tema__fig' }), g = c.getContext('2d'); g.scale(0.4, 0.4); g.translate(10, 10); g.fillStyle = cor; g.strokeStyle = cor; g.lineJoin = 'round'; ICONES[id](g); return c }

export function criarCartao({ caixa, painel, dialogo, estado, mundo, fotos, recado, viagem, medirDaqui, perguntar, vista }) {
  let aberto = null
  const fechar = () => { aberto = null; caixa.hidden = true; painel.hidden = false; vista.pedirQuadro() }
  const topo = (titulo, sub) => el('header', { classe: 'pagina__topo pagina__topo--volta' }, el('div', {}, el('h2', {}, titulo), el('p', {}, sub)), el('button', { type: 'button', classe: 'fechar', title: 'Voltar ao mundo (Esc)', 'aria-label': 'Voltar ao mundo', onclick: fechar, html: icone('fechar') }))
  function campoDeNome(id, nome, reino) {
    let vez = Math.floor(Math.random() * 1e6)
    const por = (v) => estado.mudar((s) => ({ nomes: { ...s.nomes, [id]: v } })), i = el('input', { classe: 'gr-texto', 'aria-label': 'Nome', maxlength: 34, onchange: () => { const v = i.value.trim(); if (v) por(v); else i.value = nome } })
    i.value = nome
    return el('div', { classe: 'gr-campo' }, el('span', { classe: 'gr-campo__rot' }, 'Nome'), el('div', { classe: 'linha-da-semente linha-da-semente--nome' }, i, botao('', () => { vez += 1; const s = estado.ver().escolhas.sotaque, base = i.value.match(/^(Porto|Cais de|Baía de|Forte|Muralha de|Guarda de|Vau de|Ponte de|Minas de|Poço de|Torre de|Templo de|Ruínas de|Velha|Alta)\s/)?.[0] || '', v = base + outroNome(s, vez * 6 + reino); i.value = v; por(v) }, { icone: 'dado', dica: 'Sortear outro nome', rotulo: 'Sortear outro nome' })))
  }
  const muda = (campo, id, v) => estado.mudar((s) => ({ [campo]: { ...s[campo], [id]: v } }))

  function doLugar(l) {
    const s = estado.ver(), r = mundo().reinos.lista.find((q) => q.id === l.reino), nota = el('textarea', { classe: 'gr-texto receita', rows: 3, placeholder: 'Só você lê', 'aria-label': 'Nota do mestre', onchange: () => muda('notas', l.id, nota.value) })
    nota.value = s.notas[l.id] || ''
    return [topo(l.nome, `${TIPOS_DE_LUGAR[l.tipo].nome}${r ? ` em ${r.nome}` : ''}`), el('div', { classe: 'pagina__corpo rola' },
      TEM_PLANTA.includes(l.tipo) ? botao('Abrir o mapa desta cidade', () => abrirCidade(l), { classe: 'gr-bt--primario gr-bt--largo' }) : null,
      campoDeNome(l.id, l.nome, l.reino),
      el('div', { classe: 'dois' }, botao('Levar o grupo', () => { viagem.planejar({ x: l.x, y: l.y, nome: l.nome }) }, { icone: 'bota' }), botao('Medir daqui', () => medirDaqui(l), { icone: 'regua' })),
      chave('Segredo do mestre', ehSegredo(l, s.segredos), (v) => { muda('segredos', l.id, v); recado(v ? `${l.nome} não aparece na tela das jogadoras.` : `${l.nome} aparece quando o grupo conhecer o lugar.`) }, 'Segredo não chega à tela da jogadora, nem como mancha no mapa'),
      el('label', { classe: 'gr-campo' }, el('span', { classe: 'gr-campo__rot' }, 'Nota do mestre'), nota),
      el('div', { classe: 'ficha__fim' }, botao('Tirar do mapa', () => { fechar(); estado.gesto({ tipo: 'tirar', id: l.id }) }, { icone: 'lixo', classe: 'gr-bt--largo' })))]
  }
  function doReino(r, onde) {
    const s = estado.ver(), cor = el('input', { type: 'color', classe: 'cor cor--livre', 'aria-label': 'Outra cor', title: 'Outra cor', onchange: () => mudaReino({ cor: cor.value }) })
    const mudaReino = (m) => estado.mudar((q) => ({ reinos: { ...q.reinos, [r.id]: { ...q.reinos[r.id], ...m } } }))
    cor.value = r.cor
    const arquivo = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = arquivo.files[0]; if (!f) return; try { muda('brasoes', r.id, await encolher(f)); recado('Brasão trocado pela sua imagem.') } catch { recado('Não consegui abrir essa imagem. Tente um PNG ou JPG.', 'ruim') } } })
    return [topo(r.nome, `${Math.round(r.area * (6 * mundo().km) ** 2 / 1000).toLocaleString('pt-BR')} mil km², ${mundo().lugares.filter((l) => l.reino === r.id).length} lugares`), el('div', { classe: 'pagina__corpo rola' },
      campoDeNome(`reino-${r.id}`, r.nome, r.id),
      el('div', { classe: 'gr-campo' }, el('span', { classe: 'gr-campo__rot' }, 'Tema'), el('div', { classe: 'temas', role: 'group', 'aria-label': 'Tema do reino' }, TEMAS.map((t) => el('button', { type: 'button', classe: 'tema', 'aria-pressed': String(t.id === r.tema), title: t.nome, onclick: () => mudaReino({ tema: t.id }) }, figura(t.id, t.id === r.tema ? '#1c1608' : '#c8b089'), el('span', {}, t.nome))))),
      s.estilo === 'tematico' ? null : el('p', { classe: 'gr-nota' }, 'O tema muda chão, relevo e enfeites no estilo Reinos temáticos; nos outros ele muda o brasão. ', el('button', { type: 'button', classe: 'elo', onclick: () => estado.mudar({ estilo: 'tematico' }) }, 'Ver assim')),
      el('div', { classe: 'gr-campo' }, el('span', { classe: 'gr-campo__rot' }, 'Cor no mapa político e no brasão'), el('div', { classe: 'cores cores--cinco' }, CORES_DE_REINO.slice(0, 14).map((c) => el('button', { type: 'button', classe: 'cor', 'aria-checked': String(c === r.cor), role: 'radio', 'aria-label': `Cor ${c}`, onclick: () => mudaReino({ cor: c }) }, el('i', { style: `background:${c}` }))), cor)),
      el('div', { classe: 'dois' }, botao(s.brasoes[r.id] ? 'Trocar imagem' : 'Brasão seu', () => arquivo.click(), { icone: 'imagem', dica: 'Usar uma imagem sua no lugar do brasão' }), s.brasoes[r.id] ? botao('Brasão nosso', () => muda('brasoes', r.id, null)) : null, arquivo),
      el('div', { classe: 'dois ficha__fim' },
        botao('Unir com…', () => perguntar(`Clique no reino que vai se juntar a ${r.nome}.`, (x, y, outro) => { if (outro < 0 || outro === r.id) { recado('Clique em outro reino.', 'ruim'); return } estado.gesto({ tipo: 'unir', a: r.id, b: outro }); recado('Os dois reinos viraram um só.') })),
        botao('Separar…', () => perguntar(`Clique dentro de ${r.nome}, onde nasce o reino novo.`, (x, y, outro) => { if (outro !== r.id) { recado(`O ponto precisa ficar dentro de ${r.nome}.`, 'ruim'); return } estado.gesto({ tipo: 'separar', x: Math.round(x), y: Math.round(y) }); recado('O reino se dividiu pela serra e pelo rio.') }))),
      botao('Mostrar às jogadoras', () => { estado.mudar((q) => ({ conhecido: [...q.conhecido, { tipo: 'reino', id: r.id }] })); recado(`Mapa comprado: as jogadoras já veem ${r.nome}, menos os segredos.`) }, { icone: 'revelar', classe: 'gr-bt--largo', dica: 'Como se o grupo tivesse comprado o mapa deste reino' }))]
  }
  /** A imagem dele fica pequena e quadrada: brasão não precisa de mais, e o desfazer continua leve. */
  async function encolher(arquivo) { const b = await createImageBitmap(arquivo), c = el('canvas', { width: LADO_DO_BRASAO, height: LADO_DO_BRASAO }), e = Math.max(LADO_DO_BRASAO / b.width, LADO_DO_BRASAO / b.height); c.getContext('2d').drawImage(b, (LADO_DO_BRASAO - b.width * e) / 2, (LADO_DO_BRASAO - b.height * e) / 2, b.width * e, b.height * e); b.close(); return c.toDataURL('image/webp', 0.85) }

  function abrirCidade(l) {
    const p = plantaDoLugar(mundo(), l), i = el('input', { classe: 'gr-texto', readonly: 'readonly', 'aria-label': 'Receita da cidade', onfocus: () => i.select() })
    i.value = p.receita
    dialogo.replaceChildren(el('form', { method: 'dialog', classe: 'cidade' },
      el('header', {}, el('div', {}, el('h2', {}, l.nome), el('p', {}, PLANTAS[p.id].nome)), el('button', { classe: 'fechar', title: 'Fechar (Esc)', 'aria-label': 'Fechar', html: icone('fechar') })),
      el('img', { src: fotos[p.id], alt: `Planta de exemplo: ${p.nome}`, width: 720, height: 540 }),
      el('p', { classe: 'gr-nota' }, 'Planta de exemplo deste tipo, feita pelo gerador de cidades. A receita abaixo tem a semente desta cidade: cole no protótipo das cidades e ela nasce diferente das outras. No programa, este botão abre a cidade direto.'),
      el('div', { classe: 'linha-da-semente' }, i, botao('Copiar', async () => { try { await navigator.clipboard.writeText(p.receita); recado('Receita da cidade copiada.') } catch { i.select() } }, { icone: 'copiar', classe: 'gr-bt--primario' }))))
    dialogo.showModal()
  }
  return {
    abrir(q) { aberto = q; this.atualizar() }, fechar, aberto: () => aberto,
    atualizar() {
      if (!aberto || !mundo()) return
      const l = aberto.lugar && mundo().lugares.find((v) => v.id === aberto.lugar), r = aberto.reino !== undefined && mundo().reinos.lista.find((v) => v.id === aberto.reino)
      if (!l && !r) { fechar(); return }
      if (l) { aberto.x = l.x; aberto.y = l.y }
      const rola = caixa.querySelector('.rola')?.scrollTop || 0
      caixa.replaceChildren(...(l ? doLugar(l) : doReino(r, aberto)))
      caixa.querySelector('.rola').scrollTop = rola
      caixa.hidden = false; painel.hidden = true
      vista.pedirQuadro()
    },
  }
}
