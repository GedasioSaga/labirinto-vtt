import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { ROTULO_DO_TIPO, semAcento, verbeteNovo } from '../../lib/preparo/enciclopedia'
import { juntarEmVolta } from '../../lib/preparo/anelDaTeia'
import { comLigacao, ligacaoNova, semLigacao, tiposParaSugerir } from '../../lib/preparo/ligacoes'
import { campanhaDaSessaoEm, campanhaParaAbrir } from '../../lib/preparo/linhaDoTempo'
import { montarPacoteDoJogador } from '../../lib/preparo/pacoteDoJogador'
import { arrumarTeia, type Ponto } from '../../lib/preparo/posicoesDaTeia'
import { tempoVazio } from '../../lib/preparo/sessoes'
import { cabeNaTeia, chaveDoTipo, montarTeia } from '../../lib/preparo/teia'
import type { Ligacao, Verbete } from '../../lib/preparo/tipos'
import { Retrato } from '../enciclopedia/Imagens'
import { retratoDe } from '../enciclopedia/pastas/CartaoDoVerbete'
import { AvisoDaLista, type Aviso } from '../enciclopedia/pastas/partesDaLista'
import { useLigacoes } from '../estado/ligacoes'
import { mudarLigacoes, useBloqueioDasLigacoes } from '../estado/mudarLigacoes'
import { usePreludio } from '../estado/preludio'
import { andarNaTeia, moverNaTeia, mudarLugares, useHistoricoDaTeia } from '../estado/mudarLugares'
import { relerTeia, useLugaresDaTeia, type MudancaDeLugar } from '../estado/teia'
import { EscolherVerbete } from '../ligacoes/EscolherVerbete'
import { LigacoesDoVerbete } from '../ligacoes/LigacoesDoVerbete'
import { LigarA } from '../ligacoes/LigarA'
import { PerguntaDaLigacao } from '../ligacoes/PerguntaDaLigacao'
import { useContasDoJogo } from '../revelar/contas'
import { lerConjunto, lerSimOuNao, umDe, useVistaGuardada } from '../vistaGuardada'
import type { Vista } from './controleDaParede'
import { ForaDaParede, Legenda, MIME_DO_ROSTO, Painel } from './LadoDaTeia'
import { PainelDoFio } from './PainelDoFio'
import { Parede, type Olhar, type PortaDaParede } from './Parede'
import { pedidoNaTeia, pedirNaTeia } from './pedidoNaTeia'
import { TeiaVazia } from './TeiaVazia'
import { useDesfazerDaTeia } from './usarDesfazerDaTeia'
import './teia.css'

/**
 * A TEIA (plano de 25/12/2026, parte 3): a parede de quem conhece quem, montada
 * das ligações que já existem. O que se liga aqui é a mesma ligação do verbete e
 * do quadro. Só o lugar de cada rosto é da parede (`estado/teia.ts`).
 *
 * É do mestre: nada daqui vai à mesa. "Como a jogadora vê" monta o pacote dela
 * com a regra de sempre (`pacoteDoJogador.ts`) só para ele conferir.
 */

const NENHUM: ReadonlySet<string> = new Set()
const SEM_LUGAR: ReadonlyMap<string, Ponto> = new Map()
const ARRUMADA = 'Parede arrumada de novo.'
const lerParede = umDe('escura', 'clara')

function lerVista(bruto: unknown): Vista | null {
  if (typeof bruto !== 'object' || bruto === null || !('x' in bruto) || !('y' in bruto) || !('z' in bruto)) return null
  const { x, y, z } = bruto
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number' || z <= 0) return null
  const [largura, altura] = ['largura' in bruto ? bruto.largura : undefined, 'altura' in bruto ? bruto.altura : undefined]
  return typeof largura === 'number' && typeof altura === 'number' && largura > 0 && altura > 0 ? { x, y, z, largura, altura } : { x, y, z }
}

const nomeDe = (verbete: Verbete | undefined): string => verbete?.titulo || 'Sem nome'

export function Teia() {
  const verbetes = usePreludio((estado) => estado.verbetes)
  const campanhas = usePreludio((estado) => estado.campanhas)
  const campanhaId = usePreludio((estado) => estado.campanhaId)
  const revelados = usePreludio((estado) => estado.revelados)
  const travado = usePreludio((estado) => estado.travado)
  const criarVerbete = usePreludio((estado) => estado.criarVerbete)
  const ir = usePreludio((estado) => estado.ir)
  const ligacoes = useLigacoes((estado) => estado.lista)
  const bloqueio = useBloqueioDasLigacoes()
  const { lida, lugares: guardados, bloqueio: bloqueioDosLugares } = useLugaresDaTeia()
  const contas = useContasDoJogo()

  const [escolhido, setEscolhido] = useState<string | null>(pedidoNaTeia)
  /** "Juntar em volta": o lugar emprestado de cada ligado ao escolhido, e a vista a que se volta. Nada disto se guarda. */
  const [juntos, setJuntos] = useState<{ readonly lugares: ReadonlyMap<string, Ponto>; readonly vista: Vista | null } | null>(null)
  const [olhar, setOlhar] = useState<Olhar | null>(() => (escolhido === null ? null : { t: 'achar', ids: [escolhido] }))
  const [fioAberto, setFioAberto] = useState<string | null>(null)
  const [pergunta, setPergunta] = useState<{ readonly de: string; readonly para: string } | null>(null)
  const [ligando, setLigando] = useState<string | null>(null)
  const [escolhendoPrimeiro, setEscolhendoPrimeiro] = useState(false)
  const [busca, setBusca] = useState('')
  const [faccao, setFaccao] = useState('')
  const [apagados, setApagados] = useVistaGuardada<ReadonlySet<string>>('teia:apagados', NENHUM, lerConjunto)
  const [comDentro, setComDentro] = useVistaGuardada('teia:dentro', false, lerSimOuNao)
  const [parede, setParede] = useVistaGuardada<'escura' | 'clara'>('teia:parede', 'escura', lerParede)
  const [vistaGuardada, setVistaGuardada] = useVistaGuardada<Vista | null>('teia:vista', null, lerVista)
  const [vistaInicial] = useState(vistaGuardada)
  /** `null` = como o mestre; `''` = uma jogadora qualquer; senão, a conta. */
  const [comoQuem, setComoQuem] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const porta = useRef<PortaDaParede>(null)
  const raiz = useRef<HTMLDivElement>(null)

  const avisar = useCallback((texto: string, desfazer?: () => void) => setAviso({ chave: Date.now(), texto, ...(desfazer === undefined ? {} : { desfazer }) }), [])

  useEffect(() => {
    pedirNaTeia(null)
    void relerTeia()
  }, [])

  // ─── Quem está na parede ───────────────────────────────────────────────────

  const cabem = useMemo(() => new Map([...verbetes].filter(([, verbete]) => cabeNaTeia(verbete, null))), [verbetes])
  // Os lugares contam com TODAS as campanhas: um rosto novo não cai em cima de outro que o filtro esconde.
  const lugares = useMemo(() => {
    if (!lida) return SEM_LUGAR
    const { rostos, fios } = montarTeia({ verbetes: cabem, ligacoes, lugares: guardados, comDentro: false, retratoDe })
    return arrumarTeia(rostos.map((rosto) => rosto.id), fios, guardados)
  }, [lida, cabem, ligacoes, guardados])

  // O lugar que a parede escolheu fica: amanhã, com mais ligações, ninguém troca de lugar.
  useEffect(() => {
    const novos = new Map([...lugares].filter(([id]) => !guardados.has(id)))
    if (novos.size > 0) void mudarLugares(novos)
  }, [lugares, guardados])

  const lugaresNaTela = useMemo(() => (juntos === null ? lugares : new Map([...lugares, ...juntos.lugares])), [lugares, juntos])

  const daJogadora = useMemo(() => {
    if (comoQuem === null) return null
    const campanha = campanhaId ?? campanhaParaAbrir(tempoVazio(), campanhas, verbetes, campanhaDaSessaoEm(verbetes))
    return montarPacoteDoJogador({ campanhaId: campanha, contaId: comoQuem === '' ? null : comoQuem, verbetes: verbetes.values(), revelado: revelados.get(campanha)?.revelado ?? null, ligacoes })
  }, [comoQuem, campanhaId, campanhas, verbetes, revelados, ligacoes])

  const naVista = useMemo(() => new Map([...cabem].filter(([, verbete]) => cabeNaTeia(verbete, campanhaId))), [cabem, campanhaId])
  const teia = useMemo(() => {
    if (daJogadora === null) return montarTeia({ verbetes: naVista, ligacoes, lugares, comDentro, retratoDe })
    const doPacote = new Map(daJogadora.verbetes.map((verbete) => [verbete.id, verbete]))
    const delas = montarTeia({
      verbetes: new Map([...cabem].filter(([id]) => doPacote.has(id))),
      ligacoes: daJogadora.ligacoes.map((ligacao) => ({ ...ligacao, segredo: false })),
      lugares,
      comDentro: false,
      retratoDe,
    })
    // O nome e o retrato são os que chegam a ela: a forma que ainda está oculta não mostra o rosto.
    return { ...delas, rostos: delas.rostos.map((rosto) => ({ ...rosto, nome: doPacote.get(rosto.id)?.titulo || 'Sem nome', midia: doPacote.get(rosto.id)?.formas.find((forma) => forma.retrato !== undefined)?.retrato })) }
  }, [daJogadora, naVista, cabem, ligacoes, lugares, comDentro])

  const temDentro = useMemo(() => {
    const naParede = new Set(teia.rostos.map((rosto) => rosto.id))
    return daJogadora === null && teia.rostos.some(({ id, tipo }) => tipo === 'lugar' && naParede.has(verbetes.get(id)?.paiId ?? ''))
  }, [teia, daJogadora, verbetes])
  const fios = useMemo(() => teia.fios.filter((fio) => fio.dentro || !apagados.has(chaveDoTipo(fio.tipo))), [teia, apagados])
  const naParede = useMemo(() => new Set(teia.rostos.map((rosto) => rosto.id)), [teia])
  const faccoes = useMemo(() => teia.rostos.filter((rosto) => rosto.tipo === 'faccao'), [teia])
  const faccaoVista = faccoes.some((rosto) => rosto.id === faccao) ? faccao : ''

  // ─── O que a busca e os filtros deixam aceso ───────────────────────────────

  const procurado = semAcento(busca.trim()).toLowerCase()
  const acesos = useMemo(() => {
    const comFio = new Set(fios.flatMap((fio) => [fio.de, fio.para]))
    const daFaccao = faccaoVista === '' ? null : new Set([faccaoVista, ...fios.flatMap((fio) => (fio.de === faccaoVista ? [fio.para] : fio.para === faccaoVista ? [fio.de] : []))])
    const algumTipoApagado = teia.fios.length > fios.length
    if (procurado === '' && daFaccao === null && !algumTipoApagado) return null
    const serve = (id: string) => {
      const verbete = verbetes.get(id)
      const noNome = procurado === '' || (verbete !== undefined && [verbete.titulo, ...verbete.apelidos].some((nome) => semAcento(nome).toLowerCase().includes(procurado)))
      return noNome && (daFaccao === null || daFaccao.has(id)) && (!algumTipoApagado || comFio.has(id))
    }
    return new Set(teia.rostos.filter((rosto) => serve(rosto.id)).map((rosto) => rosto.id))
  }, [teia, fios, procurado, faccaoVista, verbetes])
  // Procurar um nome acende também os fios que saem dele: o outro lado fica aceso pelo fio, e não pelo nome.
  const primeiroAchado = procurado === '' || acesos === null ? undefined : teia.rostos.find((rosto) => acesos.has(rosto.id))

  // ─── Mudar ─────────────────────────────────────────────────────────────────

  const editavel = comoQuem === null && bloqueio === null && !travado
  const quem = escolhido !== null && naParede.has(escolhido) ? verbetes.get(escolhido) : undefined
  const aberta = fioAberto === null ? undefined : ligacoes.find((ligacao) => ligacao.id === fioAberto)
  const deAberta = aberta === undefined ? undefined : verbetes.get(aberta.de)
  const paraAberta = aberta === undefined ? undefined : verbetes.get(aberta.para)

  /** Quem mudou de lugar aparece nele, mesmo que estivesse no lugar emprestado. */
  const mudou = (mudanca: MudancaDeLugar, aVista: readonly string[], naHora = false) => {
    setJuntos((atual) => (atual === null ? null : { ...atual, lugares: new Map([...atual.lugares].filter(([id]) => !mudanca.has(id))) }))
    setOlhar({ t: 'mostrar', ids: aVista, naHora })
  }
  const mover = (mudanca: MudancaDeLugar, junto?: string) => {
    void moverNaTeia(mudanca, junto).then((falhou) => falhou !== null && avisar(falhou))
    // O primeiro é o que estava na mão: largado na beirada, a parede anda até ele aparecer inteiro.
    mudou(mudanca, [...mudanca.keys()].slice(0, 1))
  }
  const andar = (para: 'antes' | 'depois', peloTeclado = false) => {
    if (!editavel) return
    const mudanca = andarNaTeia(para)
    if (mudanca === null) {
      avisar(para === 'antes' ? 'Nada para desfazer na parede.' : 'Nada para refazer na parede.')
      return
    }
    mudou(mudanca, [...mudanca.keys()], peloTeclado)
    // O aviso do Arrumar oferecia desfazer o que já se desfez.
    setAviso((atual) => (atual?.texto === ARRUMADA ? null : atual))
  }
  const pode = useDesfazerDaTeia(raiz, (para) => andar(para, true))

  const ligar = async (nova: Ligacao): Promise<string | null> => {
    const jaHavia = ligacoes.length
    const falhou = await mudarLigacoes((lista) => comLigacao(lista, nova))
    if (falhou !== null) return falhou
    const frase = `${nomeDe(verbetes.get(nova.de))} ${nova.tipo} ${nomeDe(verbetes.get(nova.para))}`
    if (useLigacoes.getState().lista.length === jaHavia) avisar(`Já estava na parede: ${frase}.`)
    else avisar(`Ligação criada: ${frase}.`, () => void mudarLigacoes((lista) => semLigacao(lista, nova.id)))
    return null
  }
  const apagar = (ligacao: Ligacao) => {
    setFioAberto(null)
    void mudarLigacoes((lista) => semLigacao(lista, ligacao.id)).then((falhou) => {
      if (falhou !== null) avisar(falhou)
      else avisar(`Ligação apagada: ${nomeDe(verbetes.get(ligacao.de))} ${ligacao.tipo} ${nomeDe(verbetes.get(ligacao.para))}.`, () => void mudarLigacoes((lista) => comLigacao(lista, ligacao)))
    })
  }

  /** Um rosto de fora chega à parede: em cima de outro, já pergunta a ligação. */
  const trazer = (id: string, onde: Ponto, sobre: string | null) => {
    const livre = arrumarTeia([...lugares.keys(), id], [], lugares).get(id) ?? onde
    const ocupado = [...lugares.values()].some((outro) => Math.abs(outro.x - onde.x) < 100 && Math.abs(outro.y - onde.y) < 90)
    mover(new Map([[id, sobre !== null ? { x: onde.x + 190, y: onde.y - 60 } : ocupado ? livre : onde]]))
    if (sobre !== null) setPergunta({ de: id, para: sobre })
  }
  const aoSoltarDeFora = (evento: DragEvent<HTMLDivElement>) => {
    const id = evento.dataTransfer.getData(MIME_DO_ROSTO)
    porta.current?.marcarAlvo(null)
    if (id === '' || !cabem.has(id)) return
    evento.preventDefault()
    const onde = porta.current?.lugarEm(evento.clientX, evento.clientY)
    if (onde != null) trazer(id, onde, porta.current?.rostoEm(evento.clientX, evento.clientY) ?? null)
  }

  const arrumarDeNovo = () => {
    const { rostos, fios: todos } = montarTeia({ verbetes: cabem, ligacoes, lugares: guardados, comDentro: false, retratoDe })
    escolher(null)
    mover(arrumarTeia(rostos.map((rosto) => rosto.id), todos, new Map()))
    setOlhar({ t: 'enquadrar', ids: teia.rostos.map((rosto) => rosto.id) })
    const passo = useHistoricoDaTeia.getState().antes.at(-1)
    // O aviso dura alguns segundos: feito às cegas, levaria o gesto seguinte, e não o Arrumar.
    avisar(ARRUMADA, () => (useHistoricoDaTeia.getState().antes.at(-1) === passo ? andar('antes') : avisar('A parede mudou depois disso. Use o Desfazer, um passo de cada vez.')))
  }

  const criarPersonagem = async () => {
    const novo = verbeteNovo('personagem', `${ROTULO_DO_TIPO.personagem.um} sem nome`, { campanhas: campanhaId === null ? [] : [campanhaId] })
    await criarVerbete(novo)
    ir({ secao: 'enciclopedia', tipo: 'personagem', verbeteId: novo.id })
  }

  /** `achar`: veio da busca ou da lista ao lado, e pode estar fora da vista. Clicado na parede, a vista não se mexe. */
  const escolher = (id: string | null, achar = false) => {
    setFioAberto(null)
    setPergunta(null)
    setEscolhido(id)
    if (juntos !== null) setJuntos(null)
    const de = juntos?.vista ?? undefined
    if (id !== null && (achar || de !== undefined)) setOlhar({ t: 'achar', ids: [id], de })
    else if (de !== undefined) setOlhar({ t: 'mostrar', ids: [], de })
  }
  const ligadosDele = useMemo(() => new Set(fios.flatMap(({ de, para }) => (de === escolhido ? [para] : para === escolhido ? [de] : []))), [fios, escolhido])
  const juntarOuVoltar = () => {
    if (escolhido === null) return
    if (juntos !== null) {
      setJuntos(null)
      setOlhar({ t: 'mostrar', ids: [escolhido], de: juntos.vista ?? undefined })
      return
    }
    setJuntos({ lugares: juntarEmVolta(escolhido, ligadosDele, lugares), vista: porta.current?.vista() ?? null })
    setOlhar({ t: 'enquadrar', ids: [escolhido, ...ligadosDele] })
  }

  // A vista muda a cada quadro do arrasto: guardada quando assenta, para não redesenhar a página inteira 60 vezes por segundo.
  const relogioDaVista = useRef(0)
  const guardarVista = (vista: Vista) => {
    window.clearTimeout(relogioDaVista.current)
    // Com os ligados juntos em volta de alguém a vista é emprestada: a que se lembra é a de antes.
    if (juntos === null) relogioDaVista.current = window.setTimeout(() => setVistaGuardada(vista), 400)
  }
  useEffect(() => () => window.clearTimeout(relogioDaVista.current), [])

  // ─── A tela ────────────────────────────────────────────────────────────────

  const quantasLigacoes = teia.fios.filter((fio) => !fio.dentro).length
  const vazia = lida && teia.rostos.length === 0
  /** Por que o Arrumar está parado; `null` = pode. */
  const parada = comoQuem !== null ? 'Na visão da jogadora os rostos não se movem. Volte à sua para mudar a parede.' : travado ? 'O Prelúdio está gravando uma importação ou uma cópia. Espere terminar.' : bloqueio
  const semArrumar = vazia ? 'Ainda não há rosto na parede para arrumar.' : parada
  const conta = `${teia.rostos.length} na parede, ${quantasLigacoes === 1 ? '1 ligação' : `${quantasLigacoes} ligações`}`
  const semNinguem = vazia && naVista.size === 0
  const nomeDaConta = comoQuem === null || comoQuem === '' ? 'Uma jogadora' : (contas.find((conta) => conta.id === comoQuem)?.nome ?? 'Esta jogadora')
  const verboDaPergunta = pergunta === null ? null : { de: verbetes.get(pergunta.de), para: verbetes.get(pergunta.para) }

  return (
    <div ref={raiz} className="tp" data-parede={parede} data-como-jogadora={comoQuem === null ? undefined : ''}>
      <header className="tp-cab">
        <div className="tp-cab__nome">
          <h2 className="tp-cab__titulo">Teia</h2>
          {!vazia && <p className="tp-cab__conta">{conta}</p>}
        </div>
        <div className="tp-cab__acoes">
          <button type="button" className="gr-bt gr-bt--p" aria-pressed={comoQuem !== null} title="Só o que já foi revelado. É para você conferir: nada daqui vai à tela delas." onClick={() => (setComoQuem(comoQuem === null ? '' : null), escolher(null))}>
            Como a jogadora vê
          </button>
          {comoQuem !== null && contas.length > 0 && (
            <select className="pr-campo__entrada tp-cab__conta-de" aria-label="Qual jogadora" value={comoQuem} onChange={(evento) => setComoQuem(evento.target.value)}>
              <option value="">Uma qualquer</option>
              {contas.map((conta) => (
                <option key={conta.id} value={conta.id}>
                  {conta.nome}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={() => setParede(parede === 'clara' ? 'escura' : 'clara')}>
            {parede === 'clara' ? 'Parede escura' : 'Parede clara'}
          </button>
          {comoQuem === null && !vazia && (
            <>
              <button type="button" className="gr-bt gr-bt--p gr-bt--ic" disabled={!editavel || !pode.antes} aria-label="Desfazer" title="Desfazer (Ctrl+Z)" onClick={() => andar('antes')}>
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <path d="M7 4.5 3.5 8 7 11.5M4 8h7.5a4 4 0 0 1 0 8H8" />
                </svg>
              </button>
              <button type="button" className="gr-bt gr-bt--p gr-bt--ic" disabled={!editavel || !pode.depois} aria-label="Refazer" title="Refazer (Ctrl+Y)" onClick={() => andar('depois')}>
                <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                  <path d="M13 4.5 16.5 8 13 11.5M16 8H8.5a4 4 0 0 0 0 8H12" />
                </svg>
              </button>
            </>
          )}
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" disabled={semArrumar !== null} title={semArrumar ?? 'Refaz o lugar de todos os rostos (dá para desfazer)'} onClick={arrumarDeNovo}>
            Arrumar
          </button>
        </div>
      </header>

      <div className={`tp-corpo${semNinguem ? ' tp-corpo--so-a-parede' : ''}`}>
        <div
          className="tp-palco"
          onDragOver={(evento) => {
            if (!evento.dataTransfer.types.includes(MIME_DO_ROSTO)) return
            evento.preventDefault()
            evento.dataTransfer.dropEffect = 'move'
            porta.current?.marcarAlvo(porta.current.rostoEm(evento.clientX, evento.clientY))
          }}
          onDragLeave={() => porta.current?.marcarAlvo(null)}
          onDrop={aoSoltarDeFora}
        >
          {lida && (
            <Parede
              porta={porta}
              rostos={teia.rostos}
              fios={fios}
              lugares={lugaresNaTela}
              acesos={acesos}
              escolhido={quem?.id ?? null}
              juntos={juntos !== null}
              olhar={olhar}
              fioAberto={fioAberto}
              esperando={pergunta}
              editavel={editavel}
              comDica={editavel && quantasLigacoes > 0 && pergunta === null}
              vistaInicial={vistaInicial}
              aoMudarVista={guardarVista}
              aoEscolher={escolher}
              aoEscolherFio={(id) => comoQuem === null && setFioAberto(id)}
              aoMover={mover}
              aoRecusar={() => parada !== null && avisar(parada)}
              aoPuxar={(de, para) => setPergunta({ de, para })}
              aoLigar={setLigando}
            >
              {vazia && comoQuem === null && <TeiaVazia candidatos={naVista.size} editavel={editavel} aoLigar={() => setEscolhendoPrimeiro(true)} aoCriarPersonagem={() => void criarPersonagem()} />}
              {vazia && comoQuem !== null && (
                <div className="tp-vazia" data-por-cima="">
                  <h2 className="tp-vazia__titulo">{nomeDaConta} ainda não vê ninguém</h2>
                  <p className="tp-vazia__texto">Só aparece aqui quem você já revelou, na página de cada verbete.</p>
                </div>
              )}
              {!vazia && editavel && quantasLigacoes === 0 && pergunta === null && (
                <p className="tp-recado" data-por-cima="">
                  Puxe o nó de latão de um rosto até outro para ligar os dois.
                </p>
              )}
              {comoQuem !== null && !vazia && (
                <p className="tp-recado" data-por-cima="">
                  {nomeDaConta} vê só isto, e aqui os rostos não se movem. É para você conferir: a Teia não vai à tela delas.
                </p>
              )}
              {verboDaPergunta !== null && pergunta !== null && (
                <div data-por-cima="">
                  <PerguntaDaLigacao
                    key={`${pergunta.de} ${pergunta.para}`}
                    pergunta={{ de: nomeDe(verboDaPergunta.de), para: nomeDe(verboDaPergunta.para), tipo: '' }}
                    tipos={tiposParaSugerir(ligacoes)}
                    bloqueio={bloqueio}
                    focar
                    aoInverter={() => setPergunta({ de: pergunta.para, para: pergunta.de })}
                    aoCriar={async (tipo, segredo) => {
                      const falhou = await ligar(ligacaoNova(pergunta.de, pergunta.para, tipo, segredo))
                      if (falhou === null) {
                        setPergunta(null)
                        porta.current?.focar(pergunta.de)
                      }
                      return falhou
                    }}
                    aoDispensar={() => {
                      setPergunta(null)
                      porta.current?.focar(pergunta.de)
                    }}
                  />
                </div>
              )}
              <div className="tp-vista" data-por-cima="" role="group" aria-label="Aproximação" hidden={vazia}>
                <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label="Afastar" title="Afastar (−, ou a roda)" onClick={() => porta.current?.aproximar(0.8)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                    <path d="M4.5 10h11" />
                  </svg>
                </button>
                <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" title="Ver a parede toda (0)" onClick={() => porta.current?.verTudo()}>
                  Ver tudo
                </button>
                <button type="button" className="gr-bt gr-bt--p gr-bt--ic" aria-label="Aproximar" title="Aproximar (+, ou a roda)" onClick={() => porta.current?.aproximar(1.25)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                    <path d="M4.5 10h11M10 4.5v11" />
                  </svg>
                </button>
              </div>
            </Parede>
          )}
        </div>

        <aside className="tp-lado" hidden={semNinguem} aria-label="Fios, busca e quem está fora da parede">
          {aberta !== undefined && deAberta !== undefined && paraAberta !== undefined ? (
            <Painel titulo="Esta ligação" aoFechar={() => setFioAberto(null)}>
              <PainelDoFio ligacao={aberta} de={deAberta} para={paraAberta} campanhaId={campanhaId ?? deAberta.campanhas.find((uma) => paraAberta.campanhas.includes(uma)) ?? null} avisar={avisar} aoFechar={() => setFioAberto(null)} aoApagar={() => apagar(aberta)} />
            </Painel>
          ) : quem !== undefined && comoQuem === null ? (
            <Painel titulo={nomeDe(quem)} aoFechar={() => escolher(null)}>
              <div className="tp-quem">
                <Retrato nome={quem.titulo} midia={retratoDe(quem)} tamanho="g" />
                <h3 className="tp-quem__nome">{nomeDe(quem)}</h3>
                <span className="tp-quem__tipo">{ROTULO_DO_TIPO[quem.tipo].um}</span>
                <button type="button" className="gr-bt gr-bt--p" onClick={() => ir({ secao: 'enciclopedia', tipo: quem.tipo, verbeteId: quem.id })}>
                  Abrir o verbete
                </button>
                {ligadosDele.size > 0 && (
                  <button type="button" className="gr-bt gr-bt--p" title={juntos === null ? 'Traz para perto quem se liga a ele, só para olhar: ninguém perde o lugar' : 'Cada um volta para onde estava'} onClick={juntarOuVoltar}>
                    {juntos === null ? 'Juntar em volta' : 'Voltar ao lugar'}
                  </button>
                )}
              </div>
              <LigacoesDoVerbete verbete={quem} aoIr={(outro) => escolher(outro.id, true)} avisar={avisar} aoAbrirLigacao={setFioAberto} />
              {editavel && !teia.fios.some((fio) => fio.de === quem.id || fio.para === quem.id) && (
                <button
                  type="button"
                  className="gr-bt gr-bt--p gr-bt--fantasma"
                  onClick={() => {
                    escolher(null)
                    mover(new Map([[quem.id, null]]))
                  }}
                >
                  Tirar da parede
                </button>
              )}
            </Painel>
          ) : (
            <>
              <div className="tp-lado__bloco">
                <label className="pr-por-dentro__busca">
                  <span className="pr-sr">Achar um rosto pelo nome</span>
                  <input
                    type="search"
                    className="pr-filtro__campo"
                    placeholder="Achar um rosto"
                    autoComplete="off"
                    value={busca}
                    onChange={(evento) => setBusca(evento.target.value)}
                    onKeyDown={(evento) => {
                      if (evento.key !== 'Enter' || primeiroAchado === undefined) return
                      evento.preventDefault()
                      setBusca('')
                      escolher(primeiroAchado.id, true)
                    }}
                  />
                </label>
                {procurado !== '' && <p className="pr-quieto tp-lado__dica" role="status">{primeiroAchado === undefined ? 'Ninguém na parede com esse nome.' : `Enter mostra ${primeiroAchado.nome} e quem se liga a ele.`}</p>}
                {faccoes.length > 0 && (
                  <label className="pr-campo">
                    <span className="pr-campo__rotulo">Facção</span>
                    <select className="pr-campo__entrada" value={faccaoVista} onChange={(evento) => setFaccao(evento.target.value)}>
                      <option value="">Todas</option>
                      {faccoes.map((rosto) => (
                        <option key={rosto.id} value={rosto.id}>
                          {rosto.nome}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <Legenda
                fios={teia.fios}
                apagados={apagados}
                comDentro={comDentro}
                aoTrocarDentro={temDentro ? () => setComDentro((agora) => !agora) : undefined}
                aoTrocar={(chave) =>
                  setApagados((agora) => {
                    const novos = new Set(agora)
                    if (!novos.delete(chave)) novos.add(chave)
                    return novos
                  })
                }
              />
              {comoQuem === null && <ForaDaParede verbetes={naVista} naParede={naParede} busca={busca} editavel={editavel && bloqueioDosLugares === null} aoPor={(verbete) => trazer(verbete.id, porta.current?.meio() ?? { x: 0, y: 0 }, null)} />}
            </>
          )}
          {bloqueio !== null && <p className="pr-aviso">{bloqueio}</p>}
        </aside>
      </div>

      <EscolherVerbete
        aberto={escolhendoPrimeiro}
        titulo="Quem vai primeiro?"
        descricao="Depois você escolhe a quem ele se liga."
        fora={NENHUM}
        aoFechar={() => setEscolhendoPrimeiro(false)}
        aoEscolher={(verbete) => {
          setEscolhendoPrimeiro(false)
          setLigando(verbete.id)
        }}
      />
      {ligando !== null && verbetes.get(ligando) !== undefined && (
        <LigarA
          aberto
          verbete={verbetes.get(ligando) as Verbete}
          aoFechar={() => setLigando(null)}
          aoLigar={(ligacao) => {
            setLigando(null)
            avisar(`Ligação criada: ${nomeDe(verbetes.get(ligacao.de))} ${ligacao.tipo} ${nomeDe(verbetes.get(ligacao.para))}.`, () => void mudarLigacoes((lista) => semLigacao(lista, ligacao.id)))
          }}
        />
      )}
      <AvisoDaLista aviso={aviso} aoFechar={(chave) => setAviso((atual) => (atual?.chave === chave ? null : atual))} />
    </div>
  )
}
