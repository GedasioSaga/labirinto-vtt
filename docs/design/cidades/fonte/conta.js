/**
 * A CONTA: todo gesto da mesa pelo nome, a cidade que enche e a vista da jogadora, atrás de um correio de mensagens
 * simples. Sem Worker nem tela: `contaNoWorker.js` roda isto num Worker, `ponteDaConta.js` fala com ele, e os testes
 * chamam direto.
 */
import { dentroDoContorno } from './contas.js'
import { espumaDasObras } from './agua.js'
import { abrirCasa, apagar, encherVazios, mudarEscolhas, mudarMuralha, mudarPaleta, mudarRua, porMuralha, sortearDeNovo } from './cidade.js'
import { caixasMudadas, cenaDaJogadora, cenaDoMestre, quintaisDoEstado } from './cena.js'
import { mudarAgua, mudarTravessia, porAgua, porBairroOuIlha, porCais, porMarco, porRuaNaAgua } from './gestosDaAgua.js'
import { portoDoEstado } from './porto.js'
import { partesDaRua } from './ruas.js'
import { fazerRemendo } from './remendo.js'
import { tipoDoEstado, tipoPeloId } from './tipos.js'
import { comOGosto, ehDasEscolhas, grandeDoTipo, mesmaMontagem, mudarACidade, mudarChaoDoBairro, prontaDoTipo } from './escolhas/gestosDaCidade.js'
import { apagarIlha, moverIlha, refazerIlha } from './ilhas/gestosDasIlhas.js'
import { cenaDelaHoje } from './hoje/vistaDeHoje.js'
import { bordaDoTerreno } from './terreno/escolhasDoTerreno.js'
import { tempestadeDaCena } from './terreno/tempestadeDaCena.js'
import { GESTOS_DE_HOJE } from './hoje/gestosDeHoje.js'
import { GESTOS_DO_ALTO } from './altas/gestosDoAlto.js'
import { GESTOS_DO_IMPERIO } from './imperio/gestosDoImperio.js'
import { ehDasGrandes, mudarArmas, mudarGrandes } from './grandes/gestosDasGrandes.js'
import { campoDoNivel } from './grandes/nivelDaAgua.js'
import { rotasLivres } from './grandes/obrasGrandes.js'
import { transitoDoEstado } from './hoje/transito.js'
import { DE_PEDRA } from './branca/rotor.js'
import { ventoDoEstado } from './ilhas/moinhos.js'
import { barcosQueElaVe, lugarLivre, malhaDoPasso, ondeElaNasce, semMemoria, vistaDaJogadora } from './vista.js'

const trocaTudo = (estado) => ({ estado, saiu: [], nasceu: [], avisos: [] })

const GESTOS = {
  porBairro: porBairroOuIlha, porRua: porRuaNaAgua, porMuralha, porAgua, porCais, porMarco, apagar, abrirCasa, sortearDeNovo, encherVazios,
  mudar(estado, tipo, id, muda) {
    if (tipo === 'agua') return mudarAgua(estado, muda)
    if (muda.travessia) return mudarTravessia(estado, id, muda.travessia)
    if (tipo === 'rua') return mudarRua(estado, id, muda)
    if (tipo === 'muralha') return mudarMuralha(estado, id, muda)
    if (muda.paleta) return mudarPaleta(estado, id, muda.paleta)
    const r = mudarEscolhas(estado, id, muda)
    // Desligar o pátio também conta quantos eram: sem dizer isso, num bairro apertado o botão parecia quebrado.
    return muda.patio === undefined || r.estado === estado ? r : { ...r, patios: contarPatios(muda.patio ? r.estado : estado, id) }
  },
  pronta: (estado, tipo, semente, gosto) => trocaTudo(prontaDoTipo(tipoPeloId(tipo), semente, gosto)),
  vazia: (estado, semente, gosto) => trocaTudo(comOGosto(tipoDoEstado(estado).vazia(estado.largura, estado.altura, semente), gosto)),
}

function contarPatios(estado, id) {
  const { contorno } = estado.bairros.find((b) => b.id === id)
  return quintaisDoEstado(estado).filter((e) => e.tipo === 'patio' && dentroDoContorno(contorno, e.x, e.y)).length
}

/** `rumo` é para onde a ilha fica virada, contado do jeito que ela nasceu: a alça pode repetir o mesmo valor sem girar de novo. */
function mudarIlha(estado, id, muda) {
  if ('rumo' in muda) return moverIlha(estado, id, { giro: muda.rumo - (((estado.ilhas || {})[id] || {}).giro || 0) })
  return 'dx' in muda || 'giro' in muda ? moverIlha(estado, id, muda) : refazerIlha(estado, id, muda)
}

/** Um gesto pelo nome: `{ estado, saiu, nasceu, avisos }`, mais o que cada um acrescenta. */
export function fazerGesto(estado, nome, args) {
  // As escolhas da cidade inteira e as ilhas valem do mesmo jeito em qualquer tipo.
  if (nome === 'mudar' && args[0] === 'cidade' && ehDasGrandes(args[2])) return mudarGrandes(estado, args[2])
  if (nome === 'mudar' && args[0] === 'muralha' && ('armas' in args[2] || 'arma' in args[2])) return mudarArmas(estado, args[1], args[2])
  if (nome === 'apagar' && args[0].tipo === 'grande') return mudarGrandes(estado, { grandes: { [args[0].id]: { ligada: false } } })
  if (nome === 'mudar' && args[0] === 'cidade' && ehDasEscolhas(estado, args[2])) return mudarACidade(estado, args[2])
  if (nome === 'mudar' && args[0] === 'bairro' && 'chao' in args[2]) return mudarChaoDoBairro(estado, args[1], args[2].chao)
  if (nome === 'mudar' && args[0] === 'ilha') return mudarIlha(estado, args[1], args[2])
  if (nome === 'apagar' && args[0].tipo === 'ilha') return apagarIlha(estado, args[0].id)
  // No alto só alguns gestos mudam; o que ele devolve `null` é o de todas as cidades.
  if (estado.monumentos && GESTOS_DO_IMPERIO[nome]) return GESTOS_DO_IMPERIO[nome](estado, ...args) || GESTOS[nome](estado, ...args)
  if (estado.relevo && GESTOS_DO_ALTO[nome]) return GESTOS_DO_ALTO[nome](estado, ...args) || GESTOS[nome](estado, ...args)
  return ((estado.tema && GESTOS_DE_HOJE[nome]) || GESTOS[nome])(estado, ...args)
}

/** A conta aqui mesmo, sem correio: responde antes de voltar. É a dos testes. */
export function contaNaHora() {
  let obra = null
  return {
    fazer: (estado, nome, args, pronto) => pronto(fazerGesto(estado, nome, args)),
    comecarObra(tipo, semente, casas, gosto) { obra = obraComOGosto(tipo, semente, casas, gosto) },
    passoDaObra(estado, pronto) {
      const { value, done } = obra.next()
      pronto(done ? { estado, fim: true, parte: 1 } : { ...value, fim: false })
    },
    guardar() {},
  }
}

/** A cidade que enche, sempre com as escolhas, a noite, a neve e o fundo de agora. */
function* obraComOGosto(tipo, semente, casas, gosto) {
  yield* grandeDoTipo(tipoPeloId(tipo), semente, casas, gosto)
}

/** Quanto tempo de conta entra em cada leva de bairros da cidade grande, em milissegundos. */
const LEVA_DA_OBRA = 60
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
  /** A água que a página já tem: num mapa cheio são megabytes, e quase nenhum gesto a muda. */
  let naPagina = { campo: null, obras: null }
  /** As rotas que a página já tem: só vão de novo quando mudam. */
  let rotasNaPagina = null

  const guardar = (estado) => {
    ultimo += 1
    estados.set(ultimo, estado)
    return ultimo
  }
  const mandarCena = (cena, versao) => {
    const caixas = pintada && pintada.largura === cena.largura && pintada.altura === cena.altura ? caixasMudadas(pintada, cena) : null
    // Nada mudou, nada a repintar: vai só o número novo, que os azulejos seguintes vão pedir.
    const mudou = !caixas || caixas.length > 0
    // Os pintores guardam o campo da água e o do relevo: só vão de novo quando mudam.
    const deAntes = (qual) => pintada && pintada[qual] && cena[qual] && pintada[qual].campo === cena[qual].campo
    const leve = ['agua', 'relevo'].filter(deAntes).reduce((v, qual) => ({ ...v, [qual]: { ...v[qual], campo: null } }), cena)
    if (mudou) pintada = cena
    aosPintores({ tipo: 'cena', versao, cena: mudou ? leve : null })
    return juntarCaixas(caixas)
  }
  /** O que a página precisa para a água se mexer: a cor, as ondas e, se mudou, o campo e a espuma das obras. */
  const aguaDaCena = ({ agua, obras, nivel }, querCampo = false) => {
    if (!agua) {
      naPagina = { campo: null, obras: null }
      return null
    }
    const texto = JSON.stringify(obras)
    const doNivel = nivel ? JSON.stringify(nivel) : ''
    const igual = !querCampo && naPagina.campo === agua.campo && naPagina.obras === texto && naPagina.doNivel === doNivel
    naPagina = { campo: agua.campo, obras: texto, doNivel }
    if (igual) return { cor: agua.cor, ondas: agua.ondas }
    // Na cheia as pontes estão embaixo da água: não há pé delas em que a espuma bata. O véu ondula na água de hoje; quem pergunta onde é mar para pôr rua e casa continua com a costa de sempre.
    const campo = nivel ? campoDoNivel(agua.campo, nivel) : agua.campo
    return { cor: agua.cor, ondas: agua.ondas, campo: agua.campo, doVeu: nivel ? campo : null, espuma: nivel && nivel.n > 0 ? new Uint8Array(campo.d.length) : espumaDasObras(campo, obras) }
  }

  /** As pás giram na página: ela recebe os moinhos da cena, e o pintor deixa de desenhar as pás paradas. */
  const moinhosDaCena = (cena, vento) => {
    const lista = (cena.enfeites || []).filter((e) => e.tipo === 'moinho')
    return lista.length ? { moinhos: { lista, tinta: (cena.estilo || DE_PEDRA).tinta, vento }, cena: { ...cena, girando: true } } : { moinhos: null, cena }
  }

  const rotasNovas = (estado) => {
    const rotas = estado.tema ? transitoDoEstado(estado) : estado.agua && (estado.nivel || 0) > -0.4 ? rotasLivres(estado, portoDoEstado(estado).rotas) : []
    const iguais = rotas === rotasNaPagina
    rotasNaPagina = rotas
    return iguais ? null : rotas
  }

  /** Que ruas têm ladeira ou escadaria e quais têm ponte: o cartão pergunta, e a página não tem o campo para saber. */
  const passagensDasRuas = (estado) => Object.fromEntries(estado.ruas.flatMap((r) => {
    const { lances, pontes } = partesDaRua(estado, r)
    return lances.length || pontes.length ? [[r.id, { lances: lances.length, pontes: pontes.map((p) => Math.round(p.comprida)) }]] : []
  }))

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
    obra({ tipo, semente, casas, gosto }) { obra = obraComOGosto(tipo, semente, casas, gosto) },
    passo({ de }) {
      let { value, done } = obra.next()
      // Nas cidades de hoje os bairros vêm em levas: um a um, encher com dez mil levava meio minuto.
      const comecou = performance.now()
      while (!done && (value.estado.tema || value.estado.relevo) && performance.now() - comecou < LEVA_DA_OBRA) {
        const mais = obra.next()
        if (mais.done) break
        ;({ value, done } = mais)
      }
      if (done) return { numero: de, remendo: null, parte: 1, fim: true }
      return { numero: guardar(value.estado), remendo: fazerRemendo(estados.get(de), value.estado), parte: value.parte, fim: false }
    },
    /** A página ainda pode voltar a estes. Número maior que todos é gesto que ela ainda não viu: fica. */
    vivos({ numeros }) {
      const vivos = new Set(numeros)
      const maior = Math.max(...numeros)
      for (const n of estados.keys()) if (n < maior && !vivos.has(n)) estados.delete(n)
    },
    mostrar({ de, versao, semQuintal, querCampo }) {
      const estado = estados.get(de)
      const { cena, moinhos } = moinhosDaCena(cenaDoMestre(estado, { semQuintal }), ventoDoEstado(estado))
      return { largura: estado.largura, altura: estado.altura, caixas: mandarCena(cena, versao), agua: aguaDaCena(cena, querCampo), moinhos, borda: cena.terreno ? bordaDoTerreno(estado) : 0, tempestade: tempestadeDaCena(cena), deHoje: Boolean(estado.tema), rotas: semQuintal ? (rotasNaPagina = []) : rotasNovas(estado), ...(estado.relevo ? { passagens: passagensDasRuas(estado) } : null) }
    },
    /** Trocou de vista: nada do que uma viu serve para a outra. */
    limpar() {
      pintada = null
      naPagina = { campo: null, obras: null }
      rotasNaPagina = null
    },
    entrar({ de, versao }) {
      const estado = estados.get(de)
      const mesmoMapa = dela && mesmaMontagem(dela.estado, estado)
      const ficha = lugarLivre(estado, ...(mesmoMapa ? [dela.ficha.x, dela.ficha.y] : ondeElaNasce(estado)))
      dela = { estado, ficha, memoria: mesmoMapa ? dela.memoria : semMemoria(), pisado: new Set() }
      return { ...PEDIDOS.olhar({ ficha, versao }), outroMapa: !mesmoMapa, malha: malhaDoPasso(estado) }
    },
    olhar({ ficha, versao }) {
      const { estado } = dela
      const r = vistaDaJogadora(estado, ficha, dela.memoria, { enfeites: estado.tema ? [] : quintaisDoEstado(estado) })
      const pisou = [...r.memoria.pisado].filter((q) => !dela.pisado.has(q))
      for (const q of pisou) dela.pisado.add(q)
      dela = { ...dela, ficha, memoria: r.memoria }
      const { cena, moinhos } = moinhosDaCena(estado.tema ? cenaDelaHoje(r.pacote, estado.largura, estado.altura) : cenaDaJogadora(r.pacote, estado.largura, estado.altura, pintada), r.pacote.vento)
      return { ficha, pacote: r.pacote, pisou, largura: estado.largura, altura: estado.altura, caixas: mandarCena(cena, versao), agua: aguaDaCena(cena), moinhos, tempestade: tempestadeDaCena(cena) }
    },
    /** Os barcos que passam na frente dela agora. */
    barcos: ({ ficha, t }) => ({ barcos: dela ? barcosQueElaVe(dela.estado, ficha, t) : [] }),
  }
  // `carta` é o número da pergunta. Não pode se chamar `id`: esse é o da rua ou do bairro que o gesto criou.
  // Conta que quebra também responde: sem resposta a página ficaria esperando para sempre, sem aceitar outro gesto.
  return {
    atender({ pedido, carta, ...dados }) {
      try {
        return { ...PEDIDOS[pedido](dados), carta }
      } catch (erro) {
        return { carta, erro: `${pedido}: ${erro.stack}` }
      }
    },
  }
}
