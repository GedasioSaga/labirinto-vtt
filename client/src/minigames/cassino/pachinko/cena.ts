/**
 * A CENA DO PACHINKO, sem React nem canvas: a máquina que esta página mostra. Ela roda a mesma física do mestre
 * (`regras/cassino/pachinko/maquina.ts`) no tempo da tela, com os trechos que ele manda, e pede o próximo um pouco antes de o de
 * agora acabar. No fim de cada trecho a conta tem de dar a mesma do mestre; se não der, vale a foto dele.
 *
 * O trecho que ainda não chegou para a mesa inteira: nenhuma bola anda sem o mestre ter dito o que vem.
 */
import { estadoNoFio, type EfeitosDoPachinko, type PedidoDeTrecho } from '../../../net/protocoloDoPachinko'
import type { PachinkoDoJogador, TrechoDaMesa } from '../../../player/estadoDoPachinko'
import type { Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import { PASSOS_POR_SEGUNDO } from '../../../regras/cassino/pachinko/fisica'
import { comecarTrecho, conferencia, NUMEROS_DA_TELA, PARADAS, passosDoTrecho, portaoAberto, soAFesta, trincaDaFesta, umPasso, vazia, type AoAcontecer, type EstadoDaMaquina, type FestaDoPachinko, type RegrasDoPachinko } from '../../../regras/cassino/pachinko/maquina'
import { escolhasDoPachinko } from '../../../regras/cassino/pachinko/opcoes'

const MS_POR_PASSO = 1000 / PASSOS_POR_SEGUNDO
/** A aba que dormiu volta de onde estava, e não num salto. */
const QUADRO_MAX_MS = 50
/** Quanto antes do fim do trecho a página pede o próximo, conforme a rede. */
const ANTES = { minimo: 150, maximo: 500, folga: 60, voltas: 1.5 } as const
/** Sem resposta, pede de novo. O mesmo número nunca cobra duas vezes. */
const REPETE_MS = 1000
/** Parada por mais que isto, a tela diz por quê. */
const ESPERANDO_MS = 1500
/** O que os números mostram antes do primeiro giro. */
export const ANTES_DO_PRIMEIRO_GIRO: readonly number[] = [3, 7, 5]

export interface FestaNaVista {
  tipo: FestaDoPachinko
  /** Quantas vezes o portão ainda abre, contando a de agora. */
  aberturas: number
  /** Em quantas ela começou. */
  de: number
  entraram: number
  aberto: boolean
  ganhou: number
}

/** O que muda na tela fora do vidro. Os números da festa e o saldo são os da bola que já caiu aqui. */
export interface VistaDaCena {
  /** Já veio a primeira foto. */
  pronta: boolean
  quintos: number
  valor: number
  reservas: number
  vazia: boolean
  /** Só a festa na mesa: ela pode lançar, ou ir buscar fichas. */
  soAFesta: boolean
  /** Os três números ainda não pararam. */
  girando: boolean
  /** O que cada boca paga, e o vão da do meio. */
  regras: RegrasDoPachinko
  festa: FestaNaVista | null
  esperando: boolean
}

/** Os três números: os que já pararam, e os do último giro nas casas que ainda não giram. */
export interface NumerosNaTela {
  parados: readonly number[]
  /** Passos desde o começo do giro. `null` = nada gira. */
  passo: number | null
}

export interface CenaDoPachinko {
  receber(mesa: PachinkoDoJogador, agora: number): void
  /** A mão na manopla. `null` = nenhuma bola sai. */
  lancar(forca: number | null, valor: number): void
  /** O mestre recusou: a mão sai da manopla, e as bolas no ar continuam. A festa espera a próxima vez que ela lançar. */
  recusado(): void
  /** O convite ainda na tela, ou o balcão aberto por cima: a festa espera. */
  segurar(sim: boolean): void
  andar(passaramMs: number, agora: number): void
  estado(): EstadoDaMaquina | null
  numeros(): NumerosNaTela
  efeitos(): EfeitosDoPachinko
  vista(agora: number): VistaDaCena
}

interface ContextoDaCena {
  pedir(trecho: PedidoDeTrecho): boolean
  verDeNovo(): boolean
  aoAcontecer: AoAcontecer
  /** A mesa pulou para a foto do mestre: o que voava antes não é o que voa agora. */
  aoSaltar(): void
}

interface TrechoRodando {
  dele: TrechoDaMesa
  sorte: Sorteio
  numeros: number[]
  restam: number
}

const NADA: VistaDaCena = { pronta: false, quintos: 0, valor: 1, reservas: 0, vazia: true, soAFesta: false, girando: false, regras: escolhasDoPachinko(), festa: null, esperando: false }
const CHEIOS: EfeitosDoPachinko = { rastro: 100, faisca: 100, tique: 100, suspense: 100 }

export function criarCena({ pedir, verDeNovo, aoAcontecer, aoSaltar }: ContextoDaCena): CenaDoPachinko {
  let estado: EstadoDaMaquina | null = null
  let efeitos = CHEIOS
  let fotoVista = 0
  /** A foto do mesmo ponto em que o trecho de agora acaba: entra no lugar dele, sem cortar a queda. */
  let fotoDepois: EstadoDaMaquina | null = null
  let rodando: TrechoRodando | null = null
  let fila: TrechoDaMesa[] = []
  /** O último trecho que já está aqui, rodado ou não. */
  let ate = 0
  let sobraMs = 0
  let mao: { forca: number | null; valor: number } = { forca: null, valor: 1 }
  let pedido: { n: number; em: number; forca: number | null } | null = null
  /** Desde a recusa ela não pegou mais na manopla. */
  let recusou = false
  let segura = false
  let voltaMs = 160
  let paradaDesde: number | null = null
  /** A conta não bateu: nada anda até a foto. */
  let erradaDesde: number | null = null
  let ultimos = ANTES_DO_PRIMEIRO_GIRO

  const acontecer: AoAcontecer = (evento) => {
    if (evento.tipo === 'parouNumero') ultimos = ultimos.map((numero, qual) => (qual === evento.qual ? evento.numero : numero))
    aoAcontecer(evento)
  }

  const trocarPor = (foto: EstadoDaMaquina): void => {
    estado = estadoNoFio(foto)
    foto.giro?.numeros.forEach((numero, qual) => (ultimos = ultimos.map((antes, i) => (i === qual ? numero : antes))))
    // A festa que já vinha de antes: esta tela não viu os números pararem, e eles são os que a abriram.
    const { festa } = foto
    if (festa !== null) ultimos = ultimos.map(() => trincaDaFesta(festa))
  }

  const acabouOTrecho = (agora: number): void => {
    if (estado === null || rodando === null) return
    const { n, soma } = rodando.dele
    rodando = null
    if (fotoDepois?.n === n) {
      trocarPor(fotoDepois)
      fotoDepois = null
    } else if (conferencia(estado) !== soma) {
      erradaDesde = agora
      fila = []
      verDeNovo()
    }
  }

  const comecar = (): boolean => {
    const dele = estado === null || erradaDesde !== null ? undefined : fila.shift()
    if (estado === null || dele === undefined) return false
    rodando = { dele, sorte: comecarTrecho(estado, dele, acontecer), numeros: [...dele.numeros], restam: passosDoTrecho(estado.regras) }
    return true
  }

  /** A força da próxima bola. Sem quintos para pagá-la, nenhuma sai: com bola na mesa vale a aposta dela. */
  const forcaDaVez = (): number | null => (estado !== null && estado.quintos >= (vazia(estado) ? mao.valor : estado.valor) ? mao.forca : null)
  /** Só a festa na mesa, e ela não pode ou não vai lançar: nada se pede, e o portão não gasta o tempo dele. */
  const festaEspera = (): boolean => estado !== null && soAFesta(estado) && (segura || recusou || estado.quintos < estado.valor)
  const precisaAndar = (): boolean => estado !== null && (forcaDaVez() !== null || (!vazia(estado) && !festaEspera()))

  const pedirOProximo = (agora: number): void => {
    if (estado === null) return
    if (erradaDesde !== null) {
      if (agora - erradaDesde < REPETE_MS) return
      erradaDesde = agora
      verDeNovo()
      return
    }
    if (!precisaAndar() || (pedido !== null && agora - pedido.em < REPETE_MS)) return
    const faltaMs = ((rodando?.restam ?? 0) + fila.length * passosDoTrecho(estado.regras)) * MS_POR_PASSO
    if (faltaMs > Math.min(ANTES.maximo, Math.max(ANTES.minimo, voltaMs * ANTES.voltas + ANTES.folga))) return
    pedido = { n: ate + 1, em: agora, forca: forcaDaVez() }
    pedir({ n: pedido.n, forca: pedido.forca, valor: mao.valor })
  }

  return {
    receber({ foto, trechos }, agora) {
      if (foto !== undefined && foto.id !== fotoVista) {
        fotoVista = foto.id
        efeitos = foto.efeitos
        pedido = null
        erradaDesde = null
        if (rodando !== null && foto.estado.n === ate) fotoDepois = foto.estado
        else {
          const salta = estado !== null && estado.n !== foto.estado.n
          trocarPor(foto.estado)
          ;[rodando, fila, fotoDepois, ate] = [null, [], null, foto.estado.n]
          if (salta) aoSaltar()
        }
      }
      for (const trecho of trechos) {
        if (trecho.n !== ate + 1) continue
        fila.push(trecho)
        ate = trecho.n
        if (pedido?.n !== trecho.n) continue
        voltaMs += (agora - pedido.em - voltaMs) * 0.3
        pedido = null
      }
    },

    lancar(forca, valor) {
      mao = { forca, valor }
      if (forca === null || !recusou) return
      recusou = false
      pedido = null
    },

    recusado() {
      mao = { ...mao, forca: null }
      recusou = true
      // O que cai ainda anda, e logo. O pedido sem bola que o mestre negou só se repete no tempo dele.
      if (pedido?.forca !== null) pedido = null
    },

    segurar(sim) {
      segura = sim
    },

    andar(passaramMs, agora) {
      if (estado === null) return
      sobraMs += Math.min(QUADRO_MAX_MS, Math.max(0, passaramMs))
      while (sobraMs >= MS_POR_PASSO) {
        if (rodando === null && !comecar()) {
          sobraMs = 0
          break
        }
        if (rodando === null) break
        const { dele, sorte, numeros } = rodando
        // Sem o número que devia vir, um qualquer: a conta não bate, e a foto do mestre corrige.
        umPasso(estado, sorte, () => numeros.shift() ?? NUMEROS_DA_TELA[0], acontecer, dele.festaEspera === true)
        sobraMs -= MS_POR_PASSO
        if (--rodando.restam === 0) acabouOTrecho(agora)
      }
      paradaDesde = rodando === null && fila.length === 0 && precisaAndar() ? (paradaDesde ?? agora) : null
      pedirOProximo(agora)
    },

    estado: () => estado,
    numeros: () => ({ parados: estado?.giro == null ? ultimos : ultimos.map((numero, qual) => estado?.giro?.numeros[qual] ?? numero), passo: estado?.giro?.passo ?? null }),
    efeitos: () => efeitos,

    vista(agora) {
      if (estado === null) return NADA
      const { quintos, valor, reservas, giro, festa, regras } = estado
      return {
        pronta: true, quintos, valor, reservas, vazia: vazia(estado) && rodando === null && fila.length === 0, soAFesta: soAFesta(estado), regras,
        girando: giro !== null && giro.numeros.length < PARADAS.length,
        festa: festa === null ? null : { tipo: festa.tipo, aberturas: festa.aberturas, de: festa.de, entraram: festa.entraram, aberto: portaoAberto(estado), ganhou: festa.ganhou },
        esperando: paradaDesde !== null && agora - paradaDesde > ESPERANDO_MS,
      }
    },
  }
}
