/**
 * A CONTA: todo gesto da mesa pelo nome, a cidade que enche e a vista da jogadora, atrás de um correio de mensagens
 * simples. Sem Worker nem tela: `contaNoWorker.js` roda isto num Worker, `ponteDaConta.js` fala com ele, e os testes
 * chamam direto.
 */
import { dentroDoContorno } from './contas.js'
import {
  abrirCasa, apagar, encherVazios, mudarEscolhas, mudarMuralha, mudarPaleta, mudarRua, porBairro, porMuralha, porRua, sortearDeNovo,
} from './cidade.js'
import { caixasMudadas, cenaDaJogadora, cenaDoMestre, quintaisDoEstado } from './cena.js'
import { fazerRemendo } from './remendo.js'
import { tipoDoEstado, tipoPeloId } from './tipos.js'
import { lugarLivre, malhaDoPasso, ondeElaNasce, semMemoria, vistaDaJogadora } from './vista.js'

const trocaTudo = (estado) => ({ estado, saiu: [], nasceu: [], avisos: [] })

const GESTOS = {
  porBairro, porRua, porMuralha, apagar, abrirCasa, sortearDeNovo, encherVazios,
  mudar(estado, tipo, id, muda) {
    if (tipo === 'rua') return mudarRua(estado, id, muda)
    if (tipo === 'muralha') return mudarMuralha(estado, id, muda)
    if (muda.paleta) return mudarPaleta(estado, id, muda.paleta)
    const r = mudarEscolhas(estado, id, muda)
    // Desligar o pátio também conta quantos eram: sem dizer isso, num bairro apertado o botão parecia quebrado.
    return muda.patio === undefined || r.estado === estado ? r : { ...r, patios: contarPatios(muda.patio ? r.estado : estado, id) }
  },
  pronta: (estado, tipo, semente) => trocaTudo(tipoPeloId(tipo).pronta(semente)),
  vazia: (estado, semente) => trocaTudo(tipoDoEstado(estado).vazia(estado.largura, estado.altura, semente)),
}

function contarPatios(estado, id) {
  const { contorno } = estado.bairros.find((b) => b.id === id)
  return quintaisDoEstado(estado).filter((e) => e.tipo === 'patio' && dentroDoContorno(contorno, e.x, e.y)).length
}

/** Um gesto pelo nome: `{ estado, saiu, nasceu, avisos }`, mais o que cada um acrescenta. */
export const fazerGesto = (estado, nome, args) => GESTOS[nome](estado, ...args)

/** A conta aqui mesmo, sem correio: responde antes de voltar. É a dos testes. */
export function contaNaHora() {
  let obra = null
  return {
    fazer: (estado, nome, args, pronto) => pronto(fazerGesto(estado, nome, args)),
    comecarObra(tipo, semente, casas) { obra = tipoPeloId(tipo).grande(semente, casas) },
    passoDaObra(estado, pronto) {
      const { value, done } = obra.next()
      pronto(done ? { estado, fim: true, parte: 1 } : { ...value, fim: false })
    },
    guardar() {},
  }
}

/** Milhares de caixinhas viram quarteirões: a página confere cada azulejo contra cada uma. */
const CAIXAS_DEMAIS = 300
const QUARTEIRAO = 25.6
function juntarCaixas(caixas) {
  if (!caixas || caixas.length <= CAIXAS_DEMAIS) return caixas
  const quais = new Set()
  for (const [x0, y0, x1, y1] of caixas) for (let i = Math.floor(x0 / QUARTEIRAO); i <= Math.floor(x1 / QUARTEIRAO); i += 1) for (let j = Math.floor(y0 / QUARTEIRAO); j <= Math.floor(y1 / QUARTEIRAO); j += 1) quais.add(`${i}|${j}`)
  return [...quais].map((k) => {
    const [i, j] = k.split('|').map(Number)
    return [i * QUARTEIRAO, j * QUARTEIRAO, (i + 1) * QUARTEIRAO, (j + 1) * QUARTEIRAO]
  })
}

/**
 * O outro lado do correio. `aosPintores` leva a cena direto a quem pinta, sem passar pela página. Os estados têm número:
 * a página guarda a pilha do desfazer e só diz de qual deles o gesto parte.
 */
export function criarCorreio({ aosPintores }) {
  const estados = new Map()
  let ultimo = 0
  let obra = null
  /** A última cena que os pintores receberam: é contra ela que se mede o que mudou. */
  let pintada = null
  let dela = null

  const guardar = (estado) => {
    ultimo += 1
    estados.set(ultimo, estado)
    return ultimo
  }
  const mandarCena = (cena, versao) => {
    const caixas = pintada && pintada.largura === cena.largura && pintada.altura === cena.altura ? caixasMudadas(pintada, cena) : null
    // Nada mudou, nada a repintar: vai só o número novo, que os azulejos seguintes vão pedir.
    const mudou = !caixas || caixas.length > 0
    if (mudou) pintada = cena
    aosPintores({ tipo: 'cena', versao, cena: mudou ? cena : null })
    return juntarCaixas(caixas)
  }

  const PEDIDOS = {
    comecar: ({ tipo, semente }) => {
      const estado = tipoPeloId(tipo).pronta(semente)
      return { numero: guardar(estado), estado }
    },
    fazer({ de, nome, args }) {
      const antes = estados.get(de)
      const { estado, ...resto } = fazerGesto(antes, nome, args)
      return { numero: estado === antes ? de : guardar(estado), remendo: fazerRemendo(antes, estado), ...resto }
    },
    obra({ tipo, semente, casas }) { obra = tipoPeloId(tipo).grande(semente, casas) },
    passo({ de }) {
      const { value, done } = obra.next()
      if (done) return { numero: de, remendo: null, parte: 1, fim: true }
      return { numero: guardar(value.estado), remendo: fazerRemendo(estados.get(de), value.estado), parte: value.parte, fim: false }
    },
    /** A página ainda pode voltar a estes. Número maior que todos é gesto que ela ainda não viu: fica. */
    vivos({ numeros }) {
      const vivos = new Set(numeros)
      const maior = Math.max(...numeros)
      for (const n of estados.keys()) if (n < maior && !vivos.has(n)) estados.delete(n)
    },
    mostrar({ de, versao, semQuintal }) {
      const estado = estados.get(de)
      const cena = cenaDoMestre(estado, { semQuintal })
      return { largura: estado.largura, altura: estado.altura, caixas: mandarCena(cena, versao) }
    },
    /** Trocou de vista: nada do que uma viu serve para a outra. */
    limpar() { pintada = null },
    entrar({ de, versao }) {
      const estado = estados.get(de)
      const mesmoMapa = dela && dela.estado.semente === estado.semente && dela.estado.largura === estado.largura && dela.estado.altura === estado.altura
      const ficha = lugarLivre(estado, ...(mesmoMapa ? [dela.ficha.x, dela.ficha.y] : ondeElaNasce(estado)))
      dela = { estado, ficha, memoria: mesmoMapa ? dela.memoria : semMemoria(), pisado: new Set() }
      return { ...PEDIDOS.olhar({ ficha, versao }), outroMapa: !mesmoMapa, malha: malhaDoPasso(estado) }
    },
    olhar({ ficha, versao }) {
      const { estado } = dela
      const r = vistaDaJogadora(estado, ficha, dela.memoria, { enfeites: quintaisDoEstado(estado) })
      const pisou = [...r.memoria.pisado].filter((q) => !dela.pisado.has(q))
      for (const q of pisou) dela.pisado.add(q)
      dela = { ...dela, ficha, memoria: r.memoria }
      return { ficha, pacote: r.pacote, pisou, largura: estado.largura, altura: estado.altura, caixas: mandarCena(cenaDaJogadora(r.pacote, estado.largura, estado.altura), versao) }
    },
  }
  return { atender: ({ pedido, id, ...dados }) => ({ id, ...PEDIDOS[pedido](dados) }) }
}
