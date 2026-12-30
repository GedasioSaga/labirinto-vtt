/** OS CARTÕES DA CAPITAL: o monumento novo, o monumento escolhido, o aqueduto, a classe do bairro e o tipo de via. */
import { medirLinha } from '../contas.js'
import { pilaresDoAqueduto } from './aqueduto.js'
import { CLASSES } from './estilos.js'
import { VIAS_DO_IMPERIO } from './gestosDoImperio.js'
import { MONUMENTOS } from './monumentos.js'

const TODOS = Object.entries(MONUMENTOS).map(([id, { nome }]) => [id, nome])
const PASSO = 4
const RUMOS = [['Para a esquerda', -PASSO, 0, 'M19 12H5m6-6-6 6 6 6'], ['Para cima', 0, -PASSO, 'M12 19V5m-6 6 6-6 6 6'], ['Para baixo', 0, PASSO, 'M12 5v14m6-6-6 6-6-6'], ['Para a direita', PASSO, 0, 'M5 12h14m-6-6 6 6-6 6']]
const O_QUE_FAZ_A_VIA = {
  rua: 'Ganha ponte de pedra no canal e portão no muro.',
  avenida: 'Sai reta, larga, de laje, com árvores em fila, estátuas e estandartes.',
  aqueduto: 'Passa por cima das ruas. Solte a ponta num monumento para a água chegar nele.',
}
export const DICAS_DO_IMPERIO = {
  mover: 'Arraste para andar no mapa e use a roda para chegar perto. Clique num monumento, numa casa, numa rua ou na muralha para mexer nele.',
  bairro: 'Contorne um lugar e solte. A classe do bairro diz o telhado, o tamanho das casas e o aperto das ruas.',
  rua: 'Puxe uma rua, uma avenida ou um aqueduto: o cartão ao lado troca de um para outro.',
  agua: 'Pinte água ou terra por cima do mapa. Com a beira de pedra o traço vira canal, e cada rua que o cruza ganha ponte.',
  monumento: 'Clique onde o monumento fica. Ele se vira para a rua mais perto, e as casas abrem espaço.',
  apagar: 'Clique numa casa, numa rua, na muralha, num monumento ou no aqueduto.',
}

export function criarCartoesDoImperio({ mesa, acertar, aoAcertar, el, icone, cabeca, corpo, opcoes, fim }) {
  const tamanho = ({ w, d }) => `${Math.round(w)} x ${Math.round(d)} quadrados`
  return { classe, via, monumentoNovo, oMonumento, oAqueduto }

  function classe(ler, muda) {
    return opcoes('Classe', CLASSES, () => ler().classe, (v) => muda({ classe: v }))
  }

  /** `nova`: a via que ainda vai ser puxada também pode ser um aqueduto. */
  function via(ler, muda, nova) {
    const nota = el('p', { className: 'gr-nota' })
    const qual = () => (nova ? ler().via : ler().avenida ? 'avenida' : 'rua')
    aoAcertar(() => { nota.textContent = O_QUE_FAZ_A_VIA[qual()] })
    return [opcoes('O que é', nova ? VIAS_DO_IMPERIO : VIAS_DO_IMPERIO.slice(0, 2), qual, (v) => muda({ via: v })), nota]
  }

  function monumentoNovo() {
    const novo = () => mesa.novoDaqui().monumento
    return [cabeca('Monumento novo', () => tamanho(MONUMENTOS[novo().tipo])), corpo(
      opcoes('O que pôr', TODOS, () => novo().tipo, (tipo) => {
        novo().tipo = tipo
        acertar()
      }),
      el('p', { className: 'gr-nota' }, 'O contorno no mapa mostra onde ele vai parar. Numa quadra pequena ele encolhe um pouco; o palácio, nunca.'),
    )]
  }

  function oMonumento(id) {
    const ler = () => mesa.estado.monumentos.find((m) => m.id === id)
    const { nome } = MONUMENTOS[ler().tipo]
    const titulo = cabeca(nome, () => tamanho(ler()))
    aoAcertar(() => { titulo.firstChild.textContent = MONUMENTOS[ler().tipo].nome })
    const virar = (rotulo, vira, d) => el('button', { type: 'button', className: 'gr-bt', title: rotulo, 'aria-label': rotulo, onclick: () => mesa.mudar('monumento', id, { vira }) }, icone(d))
    return [titulo, corpo(
      opcoes('Trocar por', TODOS, () => ler().tipo, (tipo) => mesa.mudar('monumento', id, { tipo })),
      el('div', { className: 'gr-campo' },
        el('p', { className: 'gr-campo__rot' }, 'Levar para outro lugar'),
        el('div', { className: 'setas' }, RUMOS.map(([rotulo, dx, dy, d]) => el('button', { type: 'button', className: 'gr-bt', title: `${rotulo}, ${PASSO} quadrados`, 'aria-label': `${rotulo}, ${PASSO} quadrados`, onclick: () => mesa.mudar('monumento', id, { dx, dy }) }, icone(d)))),
        el('p', { className: 'gr-nota' }, 'Ou arraste a alça redonda no meio dele: o contorno fica vermelho onde não cabe.')),
      el('div', { className: 'gr-campo' },
        el('p', { className: 'gr-campo__rot' }, 'Virar a porta para outra rua'),
        el('div', { className: 'setas' }, virar('Virar para a esquerda', -1, 'M4 9h10a5 5 0 0 1 0 10h-3M4 9l4-4M4 9l4 4'), virar('Virar para a direita', 1, 'M20 9H10a5 5 0 0 0 0 10h3M20 9l-4-4M20 9l-4 4'))),
      fim('Apagar o monumento', { tipo: 'monumento', id }),
    )]
  }

  function oAqueduto(id) {
    const ler = () => mesa.estado.aquedutos.find((a) => a.id === id)
    return [cabeca('Aqueduto', () => `${Math.round(medirLinha(ler().p).total)} quadrados, em ${pilaresDoAqueduto(mesa.estado, ler()).length} pilares`), corpo(
      el('p', { className: 'gr-nota' }, 'As ruas passam por baixo dele. Se você puxar uma rua por ali, os pilares se afastam sozinhos.'),
      fim('Apagar o aqueduto', { tipo: 'aqueduto', id }),
    )]
  }
}
