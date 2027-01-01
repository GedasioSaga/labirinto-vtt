/** AS PEÇAS DA TELA: botão, régua, chave e escolha, na cara do programa. Cada uma diz o que faz e chama uma função. */

/** `aoclick: f` liga o evento; `texto` escreve; o resto vira atributo. Filho nulo é pulado. */
export function el(tag, props = {}, ...filhos) {
  const no = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k === 'texto') no.textContent = v
    else if (k.startsWith('ao')) no.addEventListener(k.slice(2), v)
    else if (k === 'valor') no.value = v
    else no.setAttribute(k, v === true ? '' : v)
  }
  no.append(...filhos.flat(3).filter((f) => f !== undefined && f !== null && f !== false))
  return no
}

const TRACOS = {
  selecionar: 'M5 3l13 9-6 1.2L9.4 19z', ruas: 'M8 21 10.5 3M16 21 13.5 3M12 5v2M12 11v2M12 17v2', zonas: 'M4 9l8-5 8 5v11H4zM4 9h16M12 9v11', predios: 'M4 20V11l5-4 5 4v9M14 20V5h6v15M3 20h18M8 20v-4h2v4M17 9v.1M17 13v.1', gente: 'M9 11a3.4 3.4 0 1 0 0-6.8A3.4 3.4 0 0 0 9 11zM3 20c0-3.6 2.6-6 6-6s6 2.4 6 6M16 5.2a3 3 0 0 1 0 5.6M18 14.6c1.9.9 3 2.8 3 5.4',
  agua: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0', verde: 'M12 21v-7M12 14c-4 0-6.5-2.2-6.5-5.3S8 3 12 3s6.5 2.6 6.5 5.7S16 14 12 14zM12 11l2.5-2.5', vistas: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  desfazer: 'M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3', refazer: 'm16 5 4 4-4 4M20 9H10a6 6 0 0 0 0 12h3', mais: 'M5 12h14M12 5v14', menos: 'M5 12h14', inteira: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', fechar: 'M6 6l12 12M18 6 6 18', certo: 'M5 12.5 10 17.5 19.5 7',
  tranca: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', destranca: 'M6 11h12v9H6zM8.5 11V7.5A3.5 3.5 0 0 1 15 6', apagar: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5', girar: 'M19 12a7 7 0 1 1-2.2-5.1M19.5 3.5V8H15', copiar: 'M8 8h11v12H8zM5 16V4h11', andar: 'M8 5l10 7-10 7z', parar: 'M8 5v14M16 5v14', refaz: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5',
  mao: 'M4 16c3-9 6 3 9-4s4-7 7-7', curva: 'M4 18C5 9 12 6 20 6M4 18v.1M20 6v.1M10.5 9v.1', reta: 'M5 19 19 5', grade: 'M4 4h16v16H4zM4 12h16M12 4v16', circulo: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', pincel: 'M14.5 4.5 19.5 9.5 11 18c-2 2-6 2.5-7 2.5 0-1 .5-5 2.5-7z', quarteirao: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM15 15h5v5h-5z', retangulo: 'M4 6h16v12H4z', poligono: 'M12 3.5 20.5 10 17 20H7L3.5 10z', laco: 'M12 5c5 0 8 2 8 5s-3 5-8 5c-2.5 0-4.5-.5-6-1.5M12 5c-5 0-8 2-8 5 0 1.5.700 2.7 2 3.5M6 13.5c-1.5 1-1.5 4 .5 6',
  mover: 'M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5', guardar: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', abrir: 'M3.5 19V6h6l2 2.5h9V19zM3.5 11h17',
  moradores: 'M4 20V11l8-6 8 6v9zM12 14.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 20c0-2.2 1.5-3.5 3.500-3.5s3.500 1.300 3.500 3.500', trabalho: 'M13 7 20 14l-2.500 2.500-7-7M10.500 9.500 4 16.500 7 19.500l6.500-7M9 5.500 13.500 4 17 7.500 13 11z', riqueza: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM14.800 9c-.600-1-1.600-1.500-2.800-1.500-1.600 0-2.800.800-2.800 2.200 0 3 5.600 1.600 5.600 4.600 0 1.400-1.200 2.200-2.800 2.200-1.300 0-2.300-.500-2.900-1.500M12 5.800v1.700M12 16.500v1.700', perigo: 'M12 4 21 19.500H3zM12 10v4.500M12 17v.1', movimento: 'M4 8h13M13.500 4.500 17 8l-3.500 3.500M20 16H7M10.500 12.500 7 16l3.500 3.500',
  pessoa: 'M12 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4zM5 20.5c0-4 3-6.5 7-6.5s7 2.5 7 6.5', relogio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.5l3.5 2', dividir: 'M12 3v18M4 12h5M15 12h5M7 9l-3 3 3 3M17 9l3 3-3 3', juntar: 'M4 12h6M14 12h6M8 9l3 3-3 3M16 9l-3 3 3 3', seta: 'm9 5 7 7-7 7',
}
export function icone(nome) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'ic')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', TRACOS[nome])
  svg.append(p)
  return svg
}

/** `chave` devolve o foco ao mesmo controle quando a ficha se refaz. */
export const botao = ({ texto, ic, titulo, ao, primario, ligado, parado, chave, perigo }) => el('button', {
  type: 'button', class: `gr-bt${primario ? ' gr-bt--primario' : ''}${perigo ? ' gr-bt--perigo' : ''}${texto ? '' : ' gr-bt--so-icone'}`, title: titulo, 'aria-label': texto ? null : titulo, 'aria-pressed': ligado === undefined ? null : String(ligado), disabled: parado, 'data-chave': chave || texto || titulo, aoclick: ao,
}, ic && icone(ic), texto && el('span', { texto }))

/** Uma escolha entre poucas: `[[id, nome, icone?]]`. */
export function escolha(rotulo, opcoes, valor, ao, { curta } = {}) {
  return el('div', { class: 'campo' }, rotulo && el('span', { class: 'campo__rot', texto: rotulo }),
    el('div', { class: `gr-seg${curta ? ' gr-seg--curta' : ''}`, role: 'group', 'aria-label': rotulo || curta }, opcoes.map(([id, nome, ic]) => el('button', { type: 'button', class: 'gr-seg__op', 'aria-pressed': String(id === valor), title: nome, 'data-chave': `${rotulo || curta}-${id}`, aoclick: () => ao(id) }, ic && icone(ic), el('span', { texto: nome })))))
}

export const liga = (rotulo, valor, ao, nota) => el('button', { type: 'button', class: 'gr-liga', role: 'switch', 'aria-checked': String(Boolean(valor)), 'data-chave': rotulo, title: nota, aoclick: () => ao(!valor) },
  el('span', { class: 'gr-liga__rot', texto: rotulo }), el('span', { class: 'gr-liga__trilho', 'aria-hidden': 'true' }))

/** `mostra(v)` escreve o número. `ao(v)` a cada puxão; `solta(v)` quando ele larga. */
export function regua(rotulo, { min, max, passo = 1, valor, mostra = String, ao, solta }) {
  const numero = el('output', { class: 'campo__num', texto: mostra(valor) })
  const encher = (no) => no.style.setProperty('--cheio', `${((no.value - min) / (max - min)) * 100}%`)
  const fita = el('input', {
    type: 'range', class: 'gr-regua', min, max, step: passo, valor, 'aria-label': rotulo, 'data-chave': rotulo,
    aoinput: (e) => {
      numero.textContent = mostra(Number(e.target.value))
      encher(e.target)
      if (ao) ao(Number(e.target.value))
    },
    aochange: (e) => solta && solta(Number(e.target.value)),
  })
  encher(fita)
  return el('label', { class: 'campo campo--regua' }, el('span', { class: 'campo__rot', texto: rotulo }), numero, fita)
}

/** Menos, número, mais. */
export const contador = (rotulo, valor, ao, { min = 0, max = 99, mostra = String } = {}) => el('div', { class: 'campo campo--linha' }, el('span', { class: 'campo__rot', texto: rotulo }),
  el('div', { class: 'contador' },
    el('button', { type: 'button', class: 'contador__bt', 'aria-label': `${rotulo}: menos`, disabled: valor <= min, 'data-chave': `${rotulo}-menos`, aoclick: () => ao(valor - 1) }, icone('menos')),
    el('output', { texto: mostra(valor) }),
    el('button', { type: 'button', class: 'contador__bt', 'aria-label': `${rotulo}: mais`, disabled: valor >= max, 'data-chave': `${rotulo}-mais`, aoclick: () => ao(valor + 1) }, icone('mais'))))

export const lista = (rotulo, opcoes, valor, ao) => el('label', { class: 'campo campo--linha' }, el('span', { class: 'campo__rot', texto: rotulo }),
  el('select', { class: 'gr-campo', 'data-chave': rotulo, aochange: (e) => ao(e.target.value) }, opcoes.map(([id, nome]) => el('option', { value: id, selected: String(id) === String(valor), texto: nome }))))

/** O nome de qualquer coisa do mapa começa vazio, e só o que ele escrever aparece. */
export const SE_QUISER = 'Escreva, se quiser'
export const texto = (rotulo, valor, ao, dica) => el('label', { class: 'campo' }, el('span', { class: 'campo__rot', texto: rotulo }),
  el('input', { type: 'text', class: 'gr-campo', valor: valor || '', placeholder: dica, maxlength: 40, spellcheck: 'false', 'data-chave': rotulo, aochange: (e) => ao(e.target.value.trim()), aokeydown: (e) => { if (e.key === 'Enter') e.target.blur() } }))

export const secao = (titulo, ...filhos) => el('section', { class: 'secao' }, titulo && el('h3', { texto: titulo }), filhos)
export const nota = (t) => el('p', { class: 'gr-nota', texto: t })
export const linha = (...filhos) => el('div', { class: 'linha' }, filhos)

/** Botões com a miniatura pintada: `[[id, nome, imagem]]`. */
export const quadros = (rotulo, opcoes, valor, ao, { pequenos } = {}) => el('div', { class: `quadros${pequenos ? ' quadros--pequenos' : ''}`, role: 'group', 'aria-label': rotulo }, opcoes.map(([id, nome, img]) => el('button', { type: 'button', class: 'quadro', 'aria-pressed': String(id === valor), title: nome, 'data-chave': `${rotulo}-${id}`, aoclick: () => ao(id) },
  img ? el('img', { src: img, alt: '', draggable: 'false', width: 92, height: 58 }) : null, el('span', { texto: nome }))))

export const cores = (rotulo, opcoes, valor, ao) => el('div', { class: 'campo' }, el('span', { class: 'campo__rot', texto: rotulo }), el('div', { class: 'cores', role: 'group', 'aria-label': rotulo }, opcoes.map((cor) => el('button', { type: 'button', class: 'cor', style: `--cor:${cor}`, 'aria-label': `Cor ${cor}`, 'aria-pressed': String(cor === valor), 'data-chave': `${rotulo}-${cor}`, aoclick: () => ao(cor) })),
  el('label', { class: 'cor cor--outra', title: 'Escolher outra cor' }, icone('mais'), el('input', { type: 'color', valor: valor || opcoes[0], 'aria-label': `${rotulo}: outra cor`, 'data-chave': `${rotulo}-outra`, aochange: (e) => ao(e.target.value) }))))
