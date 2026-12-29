/**
 * A PONTE entre a página e a conta. A página guarda uma cópia do estado, acertada por remendos, e pergunta o resto. Se o
 * navegador não deixar criar um Worker, a mesma conta roda aqui, um pedido por vez.
 */
import { criarCorreio } from './conta.js'
import { aplicarRemendo } from './remendo.js'

const QUEBROU = 'Algo deu errado nesta conta. A cidade ficou como estava antes dela.'

export function abrirPonte({ codigo, portasDosPintores, aoPintorDaPagina }) {
  const esperando = new Map()
  /** O número que o Worker deu para cada estado que a página ainda tem na mão. */
  const numeros = new WeakMap()
  let ultimo = 0
  const manda = abrir()

  return {
    async comecar(tipo, semente) {
      const { numero, estado } = await new Promise((ok) => pedir('comecar', { tipo, semente }, ok))
      numeros.set(estado, numero)
      return estado
    },
    fazer: (estado, nome, args, pronto) => pedir('fazer', { de: numeros.get(estado), nome, args }, (r) => pronto(r.erro ? { estado, saiu: [], nasceu: [], avisos: [QUEBROU] } : { ...r, estado: remendar(estado, r) })),
    comecarObra: (tipo, semente, casas, gosto) => pedir('obra', { tipo, semente, casas, gosto }),
    passoDaObra: (estado, pronto) => pedir('passo', { de: numeros.get(estado) }, (r) => pronto(r.erro ? { estado, parte: 1, fim: true, avisos: [QUEBROU] } : { ...r, estado: remendar(estado, r) })),
    guardar: (estados) => pedir('vivos', { numeros: estados.map((e) => numeros.get(e)) }),
    mostrar: (estado, dados, pronto) => pedir('mostrar', { de: numeros.get(estado), ...dados }, pronto),
    limpar: () => pedir('limpar', {}),
    entrar: (estado, dados, pronto) => pedir('entrar', { de: numeros.get(estado), ...dados }, pronto),
    olhar: (dados, pronto) => pedir('olhar', dados, pronto),
    barcos: (dados, pronto) => pedir('barcos', dados, pronto),
  }

  function abrir() {
    try {
      if (!portasDosPintores) throw new Error('sem Worker')
      const w = new Worker(URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })))
      w.onmessage = ({ data }) => chegou(data)
      w.postMessage({ portas: portasDosPintores }, portasDosPintores)
      return (msg) => w.postMessage(msg)
    } catch {
      const correio = criarCorreio({ aosPintores: aoPintorDaPagina })
      return (msg) => setTimeout(() => chegou(correio.atender(msg)), 0)
    }
  }

  function pedir(pedido, dados, pronto) {
    ultimo += 1
    if (pronto) esperando.set(ultimo, pronto)
    manda({ pedido, carta: ultimo, ...dados })
  }
  function chegou({ carta, ...r }) {
    const pronto = esperando.get(carta)
    esperando.delete(carta)
    if (r.erro) console.error(r.erro)
    if (pronto) pronto(r)
  }
  function remendar(estado, { numero, remendo }) {
    const novo = aplicarRemendo(estado, remendo)
    numeros.set(novo, numero)
    return novo
  }
}
