/**
 * OS BLOCOS DE ESCOLHAS do cartão "A cidade": três ou quatro controles à vista, o resto atrás de "Mais escolhas" e o botão
 * que volta tudo ao de fábrica. Serve às escolhas da cidade e às do estilo das casas. A semente e a receita moram aqui.
 */
import { campoPronto } from '../agua.js'
import { usaFormato } from '../formatos/qualFormato.js'
import { DO_PLANO } from '../ilhas/planoDasIlhas.js'
import { ESCOLHAS, maximoDaEscolha, valorDaEscolha } from './escolhas.js'

const SETA = 'm6 9 6 6 6-6'
const NOMES = { murada: 'Por dentro da cidade', costeira: 'Costa e porto', arquipelago: 'Ilhas', moderna: 'Por dentro da cidade', scifi: 'Por dentro da cidade', imperio: 'A capital' }
/** Os assuntos que vêm com o formato da cidade, na ordem do cartão. */
const ASSUNTOS = [['formato', 'Formato'], ['agua', 'Água na cidade'], ['bairros', 'Bairros'], ['volta', 'Em volta da cidade']]
/** O que muda o desenho das ilhas no mar: a planta por cima do mapa mostra na hora. */
const NA_PLANTA = [...DO_PLANO, 'semCasa']
const SOLTOU = ['pointerup', 'pointercancel', 'blur']

export function criarBlocos({ mesa, aoAcertar, el, icone, grupo, opcoes, faixa, medida, liga, formato }) {
  /** Os blocos que ele deixou abertos: trocar de cartão não fecha. */
  const abertos = new Set()
  let lidoNoMar = { estado: null, valor: undefined }
  return { bloco, daCidade, semente, comNome }

  /** A faixa só diz as duas pontas; aqui ela ganha o nome por cima. */
  function comNome(nome, campo) {
    campo.prepend(el('p', { className: 'gr-campo__rot' }, nome))
    return campo
  }

  /**
   * `gestos(item)`: `{ ler, clicar, anda, para }`. `vale` diz se o bloco tem o que escolher agora: `antes` fica sempre à
   * vista, o resto some. `meio` vem logo depois dos controles à vista.
   */
  function bloco({ id, nome, titulo = true, itens, gestos, mudou, deFabrica, vale = () => true, antes = [], meio = [], depois = [] }) {
    const controles = (quais) => quais.map((item) => controle(item, gestos(item)))
    const resto = el('div', { className: 'bloco__resto', id: `resto-${id}` }, controles(itens.filter((i) => !i.aVista)))
    const mais = el('button', { type: 'button', className: 'bloco__mais', 'aria-controls': resto.id, onclick: abrirOuFechar }, icone(SETA), el('span'))
    const voltar = el('button', { type: 'button', className: 'bloco__voltar', onclick: deFabrica }, 'Voltar ao de fábrica')
    const dentro = el('div', { className: 'bloco__resto' }, controles(itens.filter((i) => i.aVista)), meio, el('div', { className: 'bloco__pe' }, mais, voltar), resto, depois)
    mostrar()
    aoAcertar(() => {
      dentro.hidden = !vale()
      voltar.disabled = !mudou()
    })
    return el('section', { className: 'bloco', 'aria-label': nome }, titulo ? el('h3', { className: 'bloco__nome' }, nome) : null, antes, dentro)

    function abrirOuFechar() {
      if (!abertos.delete(id)) abertos.add(id)
      mostrar()
    }
    function mostrar() {
      const aberto = abertos.has(id)
      resto.hidden = !aberto
      mais.setAttribute('aria-expanded', String(aberto))
      mais.lastChild.textContent = aberto ? 'Menos escolhas' : 'Mais escolhas'
    }
  }

  function controle(item, gestos) {
    const campo = campoDaEscolha(item, gestos)
    if (item.vale) aoAcertar(() => { campo.hidden = !item.vale(mesa.estado) })
    return campo
  }

  function campoDaEscolha(item, { ler, clicar, anda, para }) {
    const mesmo = (v) => v
    if (item.controle === 'opcoes') return opcoes(item.nome, item.itens, ler, clicar)
    if (item.controle === 'liga') return liga(item.nome, item.ajuda, ler, clicar)
    if (item.controle === 'varios') return varios(item, { ler, clicar })
    if (item.controle === 'formato') return formato.formatos(item, { ler, clicar })
    if (item.controle === 'cor') return cores(item, { ler, clicar, anda, para })
    if (item.controle === 'faixa') return comNome(item.nome, faixa(item.nome, item.menos, item.mais, ler, mesmo, anda, para))
    // O teto pode depender das outras escolhas, e a alça precisa dele antes do valor.
    let alca = null
    aoAcertar(() => { if (item.maximo) alca.max = String(maximoDaEscolha(item, mesa.estado)) })
    const campo = medida(item.nome, item.min, item.max, item.passo, (v) => item.dizer(v, mesa.estado), ler, mesmo, anda, para)
    alca = campo.querySelector('input')
    return campo
  }

  /**
   * Botões que se ligam e desligam cada um por si. O que vai na escolha é o texto deles, `arena+circo`. O preso (outra
   * escolha não deixa haver um) parece desligado, mas continua escolhido para quando puder voltar.
   */
  function varios(item, { ler, clicar }) {
    const ligados = () => new Set(ler().split('+'))
    const conta = el('output')
    const nota = el('p', { className: 'gr-nota' })
    const botoes = item.itens.map(([v, nome]) => el('button', { type: 'button', className: 'gr-seg__op', onclick: () => {
      const agora = ligados()
      if (!agora.delete(v)) agora.add(v)
      clicar(item.itens.map(([id]) => id).filter((id) => agora.has(id)).join('+'))
    } }, nome))
    aoAcertar(() => {
      const agora = ligados()
      const presos = item.presos(mesa.estado)
      for (const v of presos) agora.delete(v)
      item.itens.forEach(([v], i) => {
        botoes[i].setAttribute('aria-pressed', String(agora.has(v)))
        botoes[i].disabled = presos.includes(v)
      })
      conta.textContent = `${item.itens.filter(([v]) => agora.has(v)).length} de ${item.itens.length}`
      nota.textContent = item.ajuda(mesa.estado)
    })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, item.nome, conta), el('div', { className: 'gr-seg gr-seg--soltos', role: 'group', 'aria-label': item.nome }, botoes), nota)
  }

  /** Três tintas prontas e uma livre. */
  function cores(item, { ler, clicar, anda, para }) {
    const daLista = () => item.itens.find(([v]) => v === ler())
    const nome = el('output')
    const caixa = grupo(item.nome, item.itens, ler, clicar, (valor) => {
      const tinta = el('i')
      tinta.style.background = item.itens.find(([v]) => v === valor)[2]
      return tinta
    }, 'cores')
    ;[...caixa.children].forEach((b, i) => Object.assign(b, { className: 'cor', title: item.itens[i][1], ariaLabel: item.itens[i][1] }))
    const livre = el('input', { type: 'color', className: 'cor cor--livre', title: 'Outra cor', 'aria-label': `${item.nome}: outra cor` })
    livre.addEventListener('input', () => anda(livre.value))
    livre.addEventListener('change', () => para(livre.value))
    aoAcertar(() => {
      nome.textContent = daLista() ? daLista()[1] : 'Livre'
      livre.dataset.escolhida = String(!daLista())
      if (document.activeElement !== livre) livre.value = daLista() ? daLista()[2] : ler()
    })
    return el('div', { className: 'gr-campo' }, el('p', { className: 'gr-campo__rot' }, item.nome, nome), el('div', { className: 'linha-das-cores' }, caixa, livre))
  }

  /** As escolhas do tipo que está na mesa. */
  function daCidade() {
    const { id } = mesa.tipo()
    const itens = ESCOLHAS[id].filter((i) => !i.bloco)
    const meios = { formato: () => [formato.sortear()], bairros: formato.quadroDosBairros }
    const assuntos = ASSUNTOS.map(([qual, nome]) => ({ qual, nome, dele: ESCOLHAS[id].filter((i) => i.bloco === qual) })).filter(({ dele }) => dele.length)
    const limpar = (quais) => ({ jeito: Object.fromEntries(quais.map((i) => [i.id, undefined])) })
    const doFormato = assuntos.map(({ qual, nome, dele }) => {
      const caixa = bloco({
        id: `${id}-${qual}`, nome, itens: dele.filter((i) => !i.noQuadro), gestos: naCidade, meio: meios[qual]?.() || [],
        mudou: () => dele.some((i) => mesa.estado.jeito?.[i.id] !== undefined),
        deFabrica: () => {
          montando()
          mesa.mudar('cidade', 0, limpar(dele))
        },
      })
      return caixa
    })
    if (!itens.length) return doFormato
    return [...doFormato, bloco({
      id, nome: NOMES[id], itens, gestos: naCidade,
      // Sempre à mão: ele também tira o que foi mudado direto no mapa, e isso só a conta sabe.
      mudou: () => true,
      deFabrica: () => {
        montando()
        // Com o formato no cartão, cada assunto volta sozinho; quando não sobra escolha nenhuma, volta a cidade inteira.
        const daqui = itens.some((i) => mesa.estado.jeito?.[i.id] !== undefined)
        mesa.mudar('cidade', 0, assuntos.length && daqui ? limpar(itens) : { fabrica: true })
      },
    })]
  }

  /** A cidade com água leva um ou dois segundos para nascer: sem aviso, o controle parecia não ter feito nada. */
  function montando() {
    if (mesa.estado.agua || mesa.estado.monumentos || usaFormato(mesa.estado.jeito)) mesa.dizer('Montando a cidade...')
  }

  /**
   * Ler a ligação no mapa pede a conta do mar, que numa cidade de 10.000 casas leva um segundo e travaria a tela. Quem a faz
   * é a conta: enquanto ela não chega vale o que ele escolheu ou o que se lia, e cada cidade só se lê uma vez.
   */
  function lerNoMar(item) {
    const { estado } = mesa
    if (estado === lidoNoMar.estado) return lidoNoMar.valor
    if (!estado.agua || !campoPronto(estado)) return estado.jeito?.[item.id] ?? lidoNoMar.valor
    lidoNoMar = { estado, valor: item.ler(estado) }
    return lidoNoMar.valor
  }

  function naCidade(item) {
    const naPlanta = mesa.tipo().id === 'arquipelago' && NA_PLANTA.includes(item.id)
    const muda = (v) => ({ jeito: { [item.id]: v } })
    const ler = () => item.pedeOMar ? lerNoMar(item) : valorDaEscolha(item, mesa.estado, mesa.planta ? mesa.planta.jeito : mesa.estado.jeito)
    const clicar = (v) => {
      if (item.bloco) mesa.dizer('Montando a cidade...')
      else if (item.quando === 'monta') montando()
      if (naPlanta) mesa.mostrarPlanta({ [item.id]: v })
      mesa.mudar('cidade', 0, muda(v))
    }
    if (!naPlanta) return { ler, clicar, anda: (v) => mesa.experimentar('cidade', 0, muda(v)), para: (v) => mesa.firmar('cidade', 0, muda(v)) }
    return {
      ler, clicar, para: clicar,
      anda(v) {
        mesa.mostrarPlanta({ [item.id]: v })
        // Quem volta ao valor de antes solta sem `change`: a planta sairia da tela só no gesto seguinte.
        const alca = document.activeElement
        for (const soltou of SOLTOU) alca.addEventListener(soltou, () => { if (Number(alca.value) === valorDaEscolha(item, mesa.estado)) mesa.largarPlanta() }, { once: true })
      },
    }
  }

  function semente() {
    const campo = el('input', { type: 'text', className: 'gr-texto', id: 'semente', spellcheck: false, autocomplete: 'off', 'aria-describedby': 'nota-da-semente' })
    let mostrada = null
    aoAcertar(() => {
      if (mesa.estado.semente === mostrada) return
      mostrada = mesa.estado.semente
      campo.value = String(mostrada)
    })
    const montar = () => {
      if (!mesa.montarReceita(campo.value)) return
      mostrada = null
      // Com o foco aqui dentro o Ctrl+Z seguinte seria do campo, não da cidade.
      campo.blur()
    }
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') montar() })
    const copiar = async ({ currentTarget: botao }) => {
      campo.value = mesa.receita()
      campo.select()
      try {
        await navigator.clipboard.writeText(campo.value)
        mesa.dizer(`Receita copiada${mesa.estado.cheia ? ', com a cidade cheia' : ''}. Cole no campo da semente para ter esta cidade de volta.`)
        botao.focus()
      } catch {
        mesa.dizer('A receita está no campo da semente. Aperte Ctrl+C para copiar.')
      }
    }
    return el('section', { className: 'bloco', 'aria-label': 'Semente' },
      el('label', { className: 'bloco__nome', htmlFor: 'semente' }, 'Semente'),
      el('div', { className: 'linha-da-semente' }, campo, el('button', { type: 'button', className: 'gr-bt', onclick: montar }, 'Montar')),
      el('button', { type: 'button', className: 'gr-bt gr-bt--largo', onclick: copiar }, 'Copiar a receita da cidade'),
      el('p', { className: 'gr-nota', id: 'nota-da-semente' }, 'A mesma semente com as mesmas escolhas faz a mesma cidade. A receita guarda as duas numa linha; o que você mudou à mão no mapa não vai nela.'))
  }
}
