import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type ReactNode } from 'react'
import { resolverAtalhoDeSom } from '../../lib/keymap'
import { idDaRefDeAudio, MIDIA_AUDIO_MAX_BYTES } from '../../lib/midia'
import { AUDIO_GRANDE_DEMAIS } from '../../lib/midiaNoDisco'
import { assinarRedeDosSons, criarPonteDosSons, informarPastaDosSons, redeDosSons } from '../../servicos/sons'
import type { PonteDosSons } from '../../tipos/rede'
import { EFEITOS_DE_SOM_MAX, NOME_DE_SOM_MAX, type AlvoDosSons, type AtalhoDeSom, type BibliotecaDeSons, type EfeitoDeSom, type EfeitoNovo, type ParteDosSons } from '../../lib/sons/biblioteca'
import { arquivosDaMidiaDaPasta, carregarBytesDoMestre, obterMotorDoMestre, pesoDaMidiaComSons, type ArquivosDaMidia } from '../../lib/sons/aoVivo/carregadorDoMestre'
import { MAX_LOOPS, PRE_CARGA_MAX_ARQUIVOS, type CarregadorDeBytes, type MotivoDaRecusa, type MotorAoVivo } from '../../lib/sons/aoVivo/motor'
import { tocarAmostra } from '../../lib/sons/tocarSom'
import { abrirSonsEmJanela, ligarSonsEmJanela, podeAbrirSonsEmJanela, trazerSonsParaOApp, useSonsEmJanela, type FiosDosSons } from '../../sonsJanela/controleDaJanela'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBarraDoMestreStore } from '../../stores/barraDoMestreStore'
import { ligarBibliotecaGlobal, useBibliotecaDeSonsStore } from '../../stores/bibliotecaDeSonsStore'
import { SONS_SEM_MESA, useSonsNaMesaStore } from '../../stores/sonsNaMesaStore'
import { useToastStore, type ToastKind } from '../../stores/toastStore'
import { SOM_DE_AMOSTRA } from '../ControleDeSom'
import { Botao } from '../grimorio/Botao'
import { Dialogo } from '../grimorio/Dialogo'
import { classes, movimentoReduzido } from '../grimorio/comum'
import { ColarLinkDoYoutube, type LugarDoSom } from './ColarLinkDoYoutube'
import { TituloDaPagina } from './FolhaDoLivro'
import { IconeDoLivro } from './icones'
import { SalaFechadaNosSons } from './paginaDosSons/AvisosDosSons'
import { useAvisosQueVencem } from './paginaDosSons/avisosQueVencem'
import { categoriaQueServe, contagemDasPartes, gruposDaParte, impedimentoDaLoja, NOME_DA_PARTE } from './paginaDosSons/bibliotecaNaPagina'
import { AbasDasPartes, CategoriaDeSons, FerramentasDaParte, NovaCategoria } from './paginaDosSons/CategoriasDosSons'
import { EditorDoSom } from './paginaDosSons/EditorDoSom'
import { IconeDestacar, IconeLink, IconeParar, IconeTrazerDeVolta } from './paginaDosSons/iconesDosSons'
import { BotaoDeSom, type Toque } from './paginaDosSons/LinhaDoSom'
import { VolumeDoAparelho } from './paginaDosSons/VolumeDoAparelho'
import './sons.css'

// O que saiu para `paginaDosSons/` continua saindo daqui: quem importa a página não muda.
export { contagemDasPartes, gruposDaParte } from './paginaDosSons/bibliotecaNaPagina'

/*
 * PÁGINA SONS do livro da mesa (Sistema 4, sons ao vivo, fatia F3: só local).
 * Duas partes no alto, Músicas e Efeitos sonoros (29/10/2026); dentro de cada
 * uma, as categorias (as pastas de um nível do `sons.json`) abrem e fecham, e
 * cada som é uma linha que toca na hora, com a miniatura do YouTube ou o ícone
 * da parte no começo. Parar tudo fixo no alto, busca e Favoritos na parte,
 * atalhos 1 a 9 e o lápis de cada som (tipo, categoria, trecho de A até B). A folha
 * fica sempre montada (com e sem sala): é ela que liga a biblioteca à
 * aventura aberta e ouve os atalhos com qualquer página do livro à vista.
 * Quem escuta (seletor Todos / Cena / Escolhidos) e a rede são da F4.
 */

/** A pasta de mídia da biblioteca de sons acima disto já pesa no disco (plano, seção 6). */
export const MIDIA_PESADA_BYTES = 200 * 1024 * 1024
/** O selo do atalho pulsa neste tempo, e só ele: o som nunca espera animação. */
export const PULSO_DO_SELO_MS = 150
/** Os favoritos até este peso descem para a mesa antes do clique (F5), menos o que ainda não tocou nesta sala: a ponte o segura. */
export const PRE_CARGA_MAX_BYTES = 1024 * 1024
/** Ainda não há seletor de quem escuta na página: tudo vai a Todos, o padrão dele. A F5 passa o alvo sempre. */
const ALVO_TODOS: AlvoDosSons = { tipo: 'todos' }

const MB = 1024 * 1024
const ACEITA_AUDIO = 'audio/*,.mp3,.ogg,.wav,.m4a'

/** O menor peso que o pé mostra com número; abaixo disso, "menos de 0,1 MB" (um efeito curto não vira "0,0 MB"). */
const MENOR_PESO_COM_NUMERO = 0.1 * MB

function megas(bytes: number): string {
  if (bytes > 0 && bytes < MENOR_PESO_COM_NUMERO) return 'menos de 0,1 MB'
  return `${(bytes / MB).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: bytes > 0 && bytes < 10 * MB ? 1 : 0 })} MB`
}

const FRASE_DA_RECUSA: Record<MotivoDaRecusa, { tipo: ToastKind; frase: (nome: string) => string }> = {
  'limite-de-loops': { tipo: 'info', frase: (nome) => `${nome} não tocou: já há ${MAX_LOOPS} sons repetindo. Pare um deles antes.` },
  'sem-gesto': { tipo: 'info', frase: (nome) => `${nome} não tocou: o áudio ainda não foi liberado. Clique em qualquer ponto da janela e toque de novo.` },
  atrasado: { tipo: 'info', frase: (nome) => `${nome} demorou para abrir e não tocou fora de hora. Toque de novo.` },
  'nao-carregou': { tipo: 'error', frase: (nome) => `${nome} não tocou: o arquivo não abriu neste computador.` },
  'fonte-invalida': { tipo: 'error', frase: (nome) => `${nome} não tocou: o arquivo dele não está guardado neste computador.` },
  'fonte-sem-suporte': { tipo: 'info', frase: (nome) => `${nome} ainda não toca por aqui.` },
  'youtube-bloqueado': { tipo: 'error', frase: (nome) => `${nome} não tocou: este vídeo não deixa tocar fora do YouTube.` },
  'youtube-indisponivel': { tipo: 'error', frase: (nome) => `${nome} não tocou: o vídeo foi removido ou é privado.` },
}

/** "Não deu para importar x.wav: esse áudio passa de 15 MB." com a frase da store (minúscula) ou a frase pronta (maiúscula). */
function fraseDaRecusaDoArquivo(nomeDoArquivo: string, erro: unknown): string {
  const motivo = erro instanceof Error ? erro.message : String(erro)
  const ehFrasePronta = /^[A-ZÀ-Ú]/.test(motivo)
  return ehFrasePronta ? `Não deu para importar ${nomeDoArquivo}. ${motivo}` : `Não deu para importar ${nomeDoArquivo}: ${motivo}.`
}

function alvoEditavel(alvo: HTMLElement | null): boolean {
  if (alvo === null) return false
  // O jsdom não tem `isContentEditable`: o atributo herdado também conta.
  return alvo.isContentEditable === true || alvo.closest('[contenteditable]:not([contenteditable="false"])') !== null
}

/**
 * Teclas 1 a 9 de qualquer ponto do editor: o dígito sozinho, fora de campo
 * de texto, sem diálogo modal aberto e sem tecla segurada. `aoAtalho` devolve
 * se havia som naquela tecla (só então a tecla é consumida).
 */
export function useAtalhosDeSom(aoAtalho: (atalho: AtalhoDeSom) => boolean): void {
  const atual = useRef(aoAtalho)
  atual.current = aoAtalho
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.defaultPrevented) return
      const alvo = evento.target instanceof HTMLElement ? evento.target : null
      const atalho = resolverAtalhoDeSom({
        key: evento.key,
        code: evento.code,
        ctrlKey: evento.ctrlKey,
        metaKey: evento.metaKey,
        shiftKey: evento.shiftKey,
        altKey: evento.altKey,
        targetTagName: alvo?.tagName ?? '',
        targetInputType: alvo instanceof HTMLInputElement ? alvo.type : undefined,
        targetContentEditable: alvoEditavel(alvo),
        modalAberto: document.querySelector('[aria-modal="true"]') !== null,
        repeticao: evento.repeat,
      })
      if (atalho !== null && atual.current(atalho)) evento.preventDefault()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [])
}

/**
 * O motor do mestre é um só no app e vive mais que a página, e a página só
 * sabe o que soa pelos eventos dele. Por isso tudo para quando a página sai (o
 * editor desmonta ao voltar ao menu) e quando a aventura troca (outra
 * aventura, ou a mesma em outra pasta): senão a chuva seguiria no menu, ou na
 * outra aventura sem botão para pará-la, e a página remontada a mostraria
 * parada. A aventura nova que ganha a primeira pasta (Salvar) não é troca.
 */
function pararAoSairOuTrocarDeAventura(sons: Pick<PonteDosSons, 'pararTudo'>): () => void {
  const desligar = useAdventureStore.subscribe((agora, antes) => {
    const outraAventura = (agora.adventure?.id ?? null) !== (antes.adventure?.id ?? null)
    const outraPasta = antes.dir !== null && agora.dir !== antes.dir
    if (outraAventura || outraPasta) sons.pararTudo()
  })
  return () => {
    desligar()
    sons.pararTudo()
  }
}

/** O aviso de um som que não tocou; com chave, dez recusas seguidas são um aviso só, trocado no lugar. */
export function avisarRecusaDoSom(motivo: MotivoDaRecusa, nome: string): void {
  const { tipo, frase } = FRASE_DA_RECUSA[motivo]
  useToastStore.getState().push(tipo, frase(nome), undefined, { chave: `sons:${motivo}` })
}

/**
 * Os ids de áudio dos favoritos de até `PRE_CARGA_MAX_BYTES`, na ordem da
 * biblioteca e sem repetir, até `PRE_CARGA_MAX_ARQUIVOS` (bem abaixo do teto
 * de 32 do `som.precarregar`: é o que o limite por IP do servidor da sala
 * comporta com a mesa cheia): o que a mesa baixa antes do clique.
 */
export function midiasParaPreCarregar(biblioteca: BibliotecaDeSons): string[] {
  const midias: string[] = []
  for (const efeito of biblioteca.efeitos) {
    if (midias.length >= PRE_CARGA_MAX_ARQUIVOS) break
    if (efeito.favorito !== true || efeito.fonte.tipo !== 'arquivo' || efeito.fonte.bytes > PRE_CARGA_MAX_BYTES) continue
    const midia = idDaRefDeAudio(efeito.fonte.ref)
    if (midia !== null && !midias.includes(midia)) midias.push(midia)
  }
  return midias
}

/**
 * Os toques que estão soando, pelo id do efeito (a instância do motor é o próprio id).
 * `aoPararSozinho`: o som parou aqui sem ninguém pedir: o motor recusou (na hora ou depois do clique, quando o arquivo
 * não abre; `motivo`) ou o derrubou para abrir vaga a outro.
 */
function useToquesDoMotor(motor: MotorDaPagina, nomeDe: (id: string) => string, aoPararSozinho: (id: string, motivo?: MotivoDaRecusa) => void, avisarRecusa: boolean): ReadonlyMap<string, Toque> {
  const [toques, setToques] = useState<ReadonlyMap<string, Toque>>(() => new Map())
  const nome = useRef(nomeDe)
  nome.current = nomeDe
  const parouSozinho = useRef(aoPararSozinho)
  parouSozinho.current = aoPararSozinho
  const avisar = useRef(avisarRecusa)
  avisar.current = avisarRecusa
  useEffect(() => {
    let vez = 0
    const tirar = (id: string) =>
      setToques((antes) => {
        if (!antes.has(id)) return antes
        const depois = new Map(antes)
        depois.delete(id)
        return depois
      })
    return motor.assinar((evento) => {
      if (evento.tipo === 'tocando') {
        vez += 1
        const agora = performance.now()
        const toque: Toque = { vez, loop: evento.loop, duracaoS: evento.duracaoS, jaTocouS: evento.deslocamentoS + Math.max(0, agora - evento.inicioEmMs) / 1000, vistoEmMs: agora }
        setToques((antes) => new Map(antes).set(evento.instancia, toque))
      } else if (evento.tipo === 'terminou') {
        tirar(evento.instancia)
        if (evento.motivo === 'derrubado') parouSozinho.current(evento.instancia)
      } else if (evento.tipo === 'recusado') {
        tirar(evento.instancia)
        parouSozinho.current(evento.instancia, evento.motivo)
        if (avisar.current) avisarRecusaDoSom(evento.motivo, nome.current(evento.instancia))
      }
    })
  }, [motor])
  return toques
}

/**
 * O pulso do selo (só ele anima), resposta ao CLIQUE: sobe rápido e assenta.
 * A tecla não pulsa (ação de teclado não anima; o selo aceso já diz qual tocou),
 * e com movimento reduzido nada se mexe.
 */
function pulsar(selo: HTMLElement | undefined): void {
  if (selo === undefined || movimentoReduzido() || typeof selo.animate !== 'function') return
  selo.animate(
    [
      { transform: 'scale(1)', easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      { transform: 'scale(1.12)', offset: 0.4, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' },
      { transform: 'scale(1)' },
    ],
    { duration: PULSO_DO_SELO_MS },
  )
}

/** O que a página usa do motor: os eventos (o que soa) e o "Ouvir" do lápis e do link. */
export type MotorDaPagina = Pick<MotorAoVivo, 'assinar' | 'tocar' | 'parar'>
/** O que a página usa da ponte (aqui e na mesa). */
export type PonteDaPagina = Pick<PonteDosSons, 'tocar' | 'parar' | 'pararTudo' | 'mudarVolume'>

/**
 * A página na JANELA DOS SONS (`sonsJanela/`): quem toca, importa, mede e lê
 * o disco é o app, pelo fio; a página não liga a biblioteca, a sala nem o
 * "para tudo ao sair" (fechar a janela não cala nada).
 */
export interface SonsNaJanela {
  motor: MotorDaPagina
  ponte: PonteDaPagina
  /** A amostra que confirma o volume, tocada pelo app. */
  tocarAmostra: () => void
  /** Importa no app; devolve o nome do som que entrou ou lança a frase pronta. */
  importar: (nomeDoArquivo: string, bytes: Uint8Array, parte: ParteDosSons) => Promise<string>
  medirMidia: (pastaDaBiblioteca: string) => Promise<ArquivosDaMidia>
  carregarAudio: CarregadorDeBytes
  /** Fecha a janela e devolve a página ao livro. */
  onVoltar: () => void
}

export interface PaginaSonsProps {
  /** Quem toca; o padrão é o motor do mestre (bytes do disco). O teste passa um com o áudio de mentira. */
  motor?: MotorAoVivo
  /** Quanto pesa a pasta de mídia da biblioteca de sons; o padrão lê o disco. */
  medirMidia?: (pastaDaBiblioteca: string) => Promise<ArquivosDaMidia>
  /** Quem traz os bytes para a onda do trecho no lápis; o padrão lê a pasta da biblioteca. */
  carregarAudio?: CarregadorDeBytes
  /** Só na janela dos sons: tudo o que toca ou lê o disco vai ao app. */
  naJanela?: SonsNaJanela
  /** O "Abrir mesa online" ao lado de "Sala fechada"; ausente (navegador puro, janela dos sons), só a frase. */
  abrirSala?: ReactNode
}

/** Os fios da página, fixos na montagem: no app, o motor e a ponte de verdade; na janela, os do fio. */
interface FiosDaPagina {
  /** `null` na janela dos sons. */
  doApp: FiosDosSons | null
  motor: MotorDaPagina
  ponte: PonteDaPagina
}

function fiosDaPagina(motorDado: MotorAoVivo | undefined, naJanela: SonsNaJanela | undefined): FiosDaPagina {
  if (naJanela !== undefined) return { doApp: null, motor: naJanela.motor, ponte: naJanela.ponte }
  const motor = motorDado ?? obterMotorDoMestre()
  // SONS AO VIVO (F5): o que toca aqui vai também à mesa pela ponte, quando há sala.
  const ponte = criarPonteDosSons({ motor, rede: redeDosSons })
  return { doApp: { motor, ponte }, motor, ponte }
}

async function importarNaLoja(nomeDoArquivo: string, bytes: Uint8Array, parte: ParteDosSons): Promise<string> {
  return (await useBibliotecaDeSonsStore.getState().importarArquivoDeSom(nomeDoArquivo, bytes, parte)).nome
}

function avisarDaJanela(texto: string): void {
  useToastStore.getState().push('info', texto)
}

function tocarAmostraAqui(): void {
  tocarAmostra(SOM_DE_AMOSTRA)
}

/**
 * O que fica no livro com a página na janela dos sons: onde ela está e como
 * trazê-la (o molde da pílula da mesa da batalha). O tracejado é o lugar vazio
 * da página: ela não sumiu, só está na outra janela.
 */
function SonsNaOutraJanela() {
  return (
    <div className="lb-sons" role="region" aria-label="Sons">
      <TituloDaPagina titulo="Sons" sub="Músicas e efeitos de todas as aventuras" />
      <div className="lb-sons__na-janela" role="status">
        <p className="lb-sons__na-janela-titulo">
          <IconeDestacar />
          Sons abertos em janela
        </p>
        <p className="lb-sons__nota">O som continua saindo deste computador, e as teclas 1 a 9 seguem valendo aqui no mapa.</p>
        <div className="lb-sons__linha">
          <Botao tamanho="p" variante="latao" onClick={() => void trazerSonsParaOApp()}>
            Trazer de volta
          </Botao>
          <Botao tamanho="p" variante="fantasma" onClick={() => void abrirSonsEmJanela()}>
            Mostrar a janela
          </Botao>
        </div>
      </div>
    </div>
  )
}

export function PaginaSons({ motor: motorDado, medirMidia: medirNoDisco = arquivosDaMidiaDaPasta, carregarAudio: carregarDoDisco = carregarBytesDoMestre, naJanela, abrirSala }: PaginaSonsProps) {
  const [{ doApp, motor, ponte }] = useState(() => fiosDaPagina(motorDado, naJanela))
  const medirMidia = naJanela === undefined ? medirNoDisco : naJanela.medirMidia
  const carregarAudio = naJanela === undefined ? carregarDoDisco : naJanela.carregarAudio
  const importarSom = naJanela === undefined ? importarNaLoja : naJanela.importar
  const emJanela = useSonsEmJanela((estado) => estado.emJanela)
  const biblioteca = useBibliotecaDeSonsStore((estado) => estado.biblioteca)
  const pasta = useBibliotecaDeSonsStore((estado) => estado.pasta)
  const carregando = useBibliotecaDeSonsStore((estado) => estado.carregando)
  const pendente = useBibliotecaDeSonsStore((estado) => estado.pendente)
  const aviso = useBibliotecaDeSonsStore((estado) => estado.aviso)
  const podeGravar = useBibliotecaDeSonsStore((estado) => estado.podeGravar)
  const [parteEscolhida, setParteEscolhida] = useState<ParteDosSons | null>(null)
  const [busca, setBusca] = useState('')
  const [soFavoritos, setSoFavoritos] = useState(false)
  /** As categorias fechadas (chave do grupo). Não é gravado: vale enquanto o app está aberto. */
  const [fechadas, setFechadas] = useState<ReadonlySet<string>>(() => new Set())
  const [organizando, setOrganizando] = useState<string | null>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [importando, setImportando] = useState<string | null>(null)
  const [colandoLink, setColandoLink] = useState(false)
  /** A categoria do último som do YouTube guardado: o próximo da mesma parte já nasce nela. */
  const [ultimaPasta, setUltimaPasta] = useState<string | null>(null)
  const [recusas, setRecusas] = useState<string[]>([])
  const [arquivosDaMidia, setArquivosDaMidia] = useState<ArquivosDaMidia | null>(null)
  const arquivo = useRef<HTMLInputElement>(null)
  const botaoImportar = useRef<HTMLButtonElement>(null)
  const selos = useRef(new Map<string, HTMLElement>())

  const rede = useSyncExternalStore(assinarRedeDosSons, redeDosSons)

  // Na janela dos sons nada disto liga: a biblioteca, a sala e o "para tudo ao sair" são da página do app.
  useEffect(() => (doApp === null ? undefined : ligarBibliotecaGlobal()), [doApp])
  useEffect(() => (doApp === null ? undefined : pararAoSairOuTrocarDeAventura(doApp.ponte)), [doApp])
  // A sala só serve áudio de dentro da pasta da biblioteca de sons: a ponte conta qual é ao servidor dela.
  useEffect(() => {
    if (doApp !== null) informarPastaDosSons(pasta)
  }, [doApp, pasta])
  useEffect(
    () => () => {
      if (doApp !== null) informarPastaDosSons(null)
    },
    [doApp],
  )
  // A janela dos sons (só no app): o fio liga aqui, com o motor e a ponte desta página, que segue montada.
  useEffect(() => (doApp === null || !podeAbrirSonsEmJanela() ? undefined : ligarSonsEmJanela(doApp, avisarDaJanela)), [doApp])

  // Sala aberta e quem não ouviu: a página e a janela dos sons leem da mesma loja.
  useEffect(() => {
    if (doApp === null) return
    const ler = () => useSonsNaMesaStore.setState({ salaAberta: redeDosSons() !== null, naoTocou: doApp.ponte.naoTocou() })
    ler()
    const parar = assinarRedeDosSons(ler)
    return () => {
      parar()
      useSonsNaMesaStore.setState(SONS_SEM_MESA)
    }
  }, [doApp])

  // Os favoritos leves que já tocaram descem para quem chega: a lista vai à ponte ao abrir a sala e quando muda.
  const preCarga = useMemo(() => midiasParaPreCarregar(biblioteca).join(' '), [biblioteca])
  useEffect(() => {
    if (doApp === null || rede === null || carregando || preCarga === '') return
    rede.precarregarSonsAoVivo(preCarga.split(' '), ALVO_TODOS)
  }, [doApp, rede, carregando, preCarga])

  // O motor daqui recusou depois do clique (o arquivo não abre neste computador) ou derrubou o som (o 3º vídeo do
  // YouTube tira o mais antigo): a mesa já recebeu o toque, e um loop lá seguiria sem botão aceso para pará-lo. O
  // mestre ouve o que a mesa ouve: para lá também (sem apelido, nada sai).
  const pararNaMesa = (id: string, motivo?: MotivoDaRecusa) => {
    if (doApp !== null && motivo !== undefined) doApp.ponte.recusadoAqui(id, motivo)
    else ponte.parar(id)
  }
  // Com a página na janela dos sons, quem avisa da recusa é a janela (o mestre está olhando para ela).
  const toques = useToquesDoMotor(motor, (id) => useBibliotecaDeSonsStore.getState().biblioteca.efeitos.find((efeito) => efeito.id === id)?.nome ?? 'O som', pararNaMesa, !emJanela)
  const toquesAgora = useRef(toques)
  toquesAgora.current = toques
  useAvisosQueVencem(toques, doApp === null ? null : doApp.ponte.esquecerQuemNaoOuviu)

  /** Toca (ou para o loop que já toca). `peloClique`: só o clique pulsa o selo. */
  const tocar = (efeito: EfeitoDeSom, peloClique: boolean) => {
    // Loop tocando: o mesmo botão (ou tecla) para, com o fade do motor. Efeito curto recomeça. Conta o toque que soa,
    // e não o Repetir de agora: o mestre pode ter desligado o Repetir no meio, e o motor segue o loop até o Parar.
    if (toquesAgora.current.get(efeito.id)?.loop === true) {
      ponte.parar(efeito.id)
      return
    }
    // Aqui e na mesa (com a sala aberta). A recusa do motor daqui chega pelos eventos dele; a da mesa volta aqui.
    const { rede: naMesa } = ponte.tocar(efeito, ALVO_TODOS, { local: true })
    if (naMesa !== null && !naMesa.ok && naMesa.motivo === 'limite-de-loops') avisarRecusaDoSom('limite-de-loops', efeito.nome)
    if (peloClique) pulsar(selos.current.get(efeito.id))
  }

  // A BARRA DE ATALHOS do mestre toca por aqui (o motor e a ponte são desta página) e acende a casa do que soa.
  const tocarAgora = useRef(tocar)
  tocarAgora.current = tocar
  useEffect(() => {
    if (doApp === null) return
    const { setTocador, setTocando } = useBarraDoMestreStore.getState()
    setTocador((id) => {
      const efeito = useBibliotecaDeSonsStore.getState().biblioteca.efeitos.find((candidato) => candidato.id === id)
      if (efeito === undefined) return false
      tocarAgora.current(efeito, false)
      return true
    })
    return () => {
      setTocador(null)
      setTocando(new Set())
    }
  }, [doApp])
  useEffect(() => {
    if (doApp !== null) useBarraDoMestreStore.getState().setTocando(new Set(toques.keys()))
  }, [doApp, toques])

  /** O Repetir da linha: o mesmo `loop` do lápis. Vale no próximo toque (o motor não muda o loop do que já soa). */
  const alternarRepetir = (efeito: EfeitoDeSom) => {
    if (useBibliotecaDeSonsStore.getState().editarEfeito(efeito.id, { loop: !efeito.loop })) return
    useToastStore.getState().push('error', `Não deu para mudar o Repetir de ${efeito.nome}. ${impedimentoDaLoja() ?? ''}`.trim(), AVISO_DE_IMPORTADO_MS, { chave: 'sons:repetir' })
  }

  useAtalhosDeSom((atalho) => {
    const efeito = useBibliotecaDeSonsStore.getState().biblioteca.efeitos.find((candidato) => candidato.atalho === atalho)
    if (efeito === undefined) return false
    tocar(efeito, false)
    return true
  })

  // A pasta de mídia da biblioteca: relida ao abrir e a cada gravação. O áudio
  // que a leitura ainda não viu entra no peso pela biblioteca (pesoDaMidiaComSons).
  useEffect(() => {
    if (pasta === null || carregando || pendente) return
    let valendo = true
    medirMidia(pasta).then(
      (arquivos) => {
        if (valendo) setArquivosDaMidia(arquivos)
      },
      () => undefined,
    )
    return () => {
      valendo = false
    }
  }, [pasta, carregando, pendente, medirMidia])
  const midiaBytes = arquivosDaMidia === null ? null : pesoDaMidiaComSons(arquivosDaMidia, biblioteca)

  // A parte que abre: a escolhida; antes de escolher, Músicas, a não ser que só Efeitos tenha som (a biblioteca de antes).
  const contagem = useMemo(() => contagemDasPartes(biblioteca), [biblioteca])
  const parte: ParteDosSons = parteEscolhida ?? (contagem.musicas.sons === 0 && contagem.efeitos.sons > 0 ? 'efeitos' : 'musicas')
  const outraParte: ParteDosSons = parte === 'musicas' ? 'efeitos' : 'musicas'
  // O último favorito da parte saiu: o filtro se desliga sozinho, em vez de esconder a parte inteira.
  const soFavoritosAgora = soFavoritos && contagem[parte].favoritos > 0
  const grupos = useMemo(() => gruposDaParte(biblioteca, parte, busca, soFavoritosAgora), [biblioteca, parte, busca, soFavoritosAgora])
  const filtrando = busca.trim() !== '' || soFavoritosAgora
  const naOutraParte = filtrando && busca.trim() !== '' ? gruposDaParte(biblioteca, outraParte, busca, false).reduce((soma, grupo) => soma + grupo.efeitos.length, 0) : 0
  const ids = useId()
  const abaId = (qual: ParteDosSons) => `${ids}-aba-${qual}`
  const painelId = `${ids}-painel`

  const trocarDeParte = (qual: ParteDosSons) => {
    setParteEscolhida(qual)
    setOrganizando(null)
  }

  const alternarCategoria = (chave: string) =>
    setFechadas((antes) => {
      const depois = new Set(antes)
      if (depois.has(chave)) depois.delete(chave)
      else depois.add(chave)
      return depois
    })

  const cheia = biblioteca.efeitos.length >= EFEITOS_DE_SOM_MAX
  const podeImportar = !carregando && podeGravar && !cheia && importando === null
  const podeColarLink = !carregando && podeGravar && !cheia

  /** O som do YouTube entra na biblioteca; a frase da recusa volta ao formulário (o aviso da página fica atrás dele). */
  const guardarLink = (novo: EfeitoNovo & LugarDoSom): string | null => {
    const efeito = useBibliotecaDeSonsStore.getState().adicionarEfeito(novo)
    if (efeito === null) return `O som não entrou. ${impedimentoDaLoja() ?? `Confira o nome (1 a ${NOME_DE_SOM_MAX} caracteres) e o trecho.`}`
    const categoria = categoriaQueServe(useBibliotecaDeSonsStore.getState().biblioteca, novo.pastaId, novo.parte)
    useToastStore.getState().push('info', `${efeito.nome} entrou em ${NOME_DA_PARTE[novo.parte]}${categoria === null ? '' : `, na categoria ${categoria.nome}`}.`, AVISO_DE_IMPORTADO_MS, { chave: 'sons:importado' })
    setUltimaPasta(novo.pastaId)
    if (novo.parte !== parte) trocarDeParte(novo.parte)
    return null
  }
  // O porquê do Importar parado, logo abaixo dele. Lendo, quem diz é a mensagem no lugar da grade.
  const motivoNoTopo = carregando ? null : cheia ? `A biblioteca chegou a ${EFEITOS_DE_SOM_MAX} sons. Apague algum para importar outro.` : null

  const importar = async (arquivos: File[]) => {
    // A parte aberta no clique: trocar de aba enquanto importa não muda para onde os arquivos vão.
    const destino = parte
    const falhas: string[] = []
    let ultimo: string | null = null
    setRecusas([])
    for (const escolhido of arquivos) {
      setImportando(escolhido.name)
      // O teto antes de ler: um arquivo enorme nem entra na memória.
      if (escolhido.size > MIDIA_AUDIO_MAX_BYTES) {
        falhas.push(fraseDaRecusaDoArquivo(escolhido.name, new Error(AUDIO_GRANDE_DEMAIS)))
        continue
      }
      try {
        ultimo = await importarSom(escolhido.name, new Uint8Array(await escolhido.arrayBuffer()), destino)
      } catch (erro) {
        falhas.push(fraseDaRecusaDoArquivo(escolhido.name, erro))
      }
    }
    setImportando(null)
    setRecusas(falhas)
    // O sucesso é passageiro (o botão novo já mostra que entrou): aviso que some, fora do topo fixo.
    if (ultimo !== null) useToastStore.getState().push('info', arquivos.length - falhas.length > 1 ? `${arquivos.length - falhas.length} sons entraram em ${NOME_DA_PARTE[destino]}.` : `${ultimo} entrou em ${NOME_DA_PARTE[destino]}.`, AVISO_DE_IMPORTADO_MS, { chave: 'sons:importado' })
  }

  const fecharRecusas = () => {
    setRecusas([])
    // O Fechar some com o bloco: o foco volta para quem importa.
    botaoImportar.current?.focus()
  }

  const escolherArquivos = (evento: ChangeEvent<HTMLInputElement>) => {
    const escolhidos = Array.from(evento.currentTarget.files ?? [])
    // Limpa: escolher o MESMO arquivo de novo (depois de uma recusa) volta a disparar.
    evento.currentTarget.value = ''
    if (escolhidos.length > 0) void importar(escolhidos)
  }

  // O lápis e o link abertos aqui não voltam sozinhos quando a página volta da janela dos sons.
  useEffect(() => {
    if (!emJanela) return
    setEditando(null)
    setColandoLink(false)
  }, [emJanela])

  const efeitoEditado = editando === null ? undefined : biblioteca.efeitos.find((efeito) => efeito.id === editando)

  // A página foi para a janela dos sons: aqui sobra o aviso (tudo acima segue ligado: o motor, a sala e as teclas 1 a 9).
  if (doApp !== null && emJanela) return <SonsNaOutraJanela />

  return (
    <div className="lb-sons" role="region" aria-label="Sons">
      <div className="lb-sons__cabeca">
        <div className="lb-sons__cabeca-texto">
          <TituloDaPagina titulo="Sons" sub="Músicas e efeitos de todas as aventuras" />
        </div>
        {naJanela !== undefined ? (
          <Botao tamanho="p" soIcone aria-label="Trazer de volta ao livro" title="Trazer de volta ao livro: fecha esta janela e os sons voltam para a página do app" className="lb-sons__destacar" onClick={naJanela.onVoltar}>
            <IconeTrazerDeVolta />
          </Botao>
        ) : (
          podeAbrirSonsEmJanela() && (
            <Botao tamanho="p" soIcone aria-label="Abrir em janela" title="Abrir em janela: os sons vão para uma janela à parte, que pode ir para o outro monitor" className="lb-sons__destacar" onClick={() => void abrirSonsEmJanela()}>
              <IconeDestacar />
            </Botao>
          )
        )}
      </div>
      <div className="lb-sons__topo">
        {/* Hierarquia: parar (o pânico, largo) antes de tocar (a grade) antes de importar (preparo, discreto). */}
        <div className="lb-sons__linha">
          <Botao tamanho="p" className="lb-sons__parar" disabled={toques.size === 0} onClick={() => ponte.pararTudo()}>
            <IconeParar />
            Parar tudo
          </Botao>
          <Botao ref={botaoImportar} tamanho="p" disabled={!podeImportar} onClick={() => arquivo.current?.click()}>
            <IconeDoLivro nome="importar" />
            Importar sons
          </Botao>
          <Botao tamanho="p" disabled={!podeColarLink} onClick={() => setColandoLink(true)}>
            <IconeLink />
            Colar link
          </Botao>
        </div>
        {motivoNoTopo !== null && <p className="lb-sons__nota lb-sons__nota--latao">{motivoNoTopo}</p>}
        <SalaFechadaNosSons abrirSala={abrirSala} />
        {/* Linha própria: em 262 px os dois botões e o texto não cabem lado a lado sem cortar. */}
        <p className="lb-sons__soando" aria-live="polite">
          {toques.size === 0 ? 'Nada tocando' : toques.size === 1 ? '1 tocando' : `${toques.size} tocando`}
        </p>
        <VolumeDoAparelho tocandoAlgo={toques.size > 0} tocarAmostra={naJanela === undefined ? tocarAmostraAqui : naJanela.tocarAmostra} />
        {importando !== null && (
          <p className="lb-sons__nota" role="status">
            Importando {importando}…
          </p>
        )}
        {aviso !== null && (
          <p className="lb-sons__nota lb-sons__nota--erro" role="alert">
            {aviso}
          </p>
        )}
        <AbasDasPartes parte={parte} contagem={contagem} abaId={abaId} painelId={painelId} onParte={trocarDeParte} />
      </div>
      <input ref={arquivo} type="file" accept={ACEITA_AUDIO} multiple hidden aria-label="Arquivo de som" onChange={escolherArquivos} />

      {recusas.length > 0 && <RecusasDaImportacao recusas={recusas} onFechar={fecharRecusas} />}

      {carregando ? (
        <p className="lb-sons__mensagem">Lendo a biblioteca de sons…</p>
      ) : (
        <div className="lb-sons__parte" role="tabpanel" id={painelId} aria-labelledby={abaId(parte)}>
          {contagem[parte].sons === 0 ? (
            biblioteca.efeitos.length === 0 ? (
              <VazioDosSons podeImportar={podeImportar} parte={parte} onImportar={() => arquivo.current?.click()} />
            ) : (
              <p className="lb-sons__mensagem">
                {parte === 'musicas' ? 'Nenhuma música ainda.' : 'Nenhum efeito sonoro ainda.'} O que entra com Importar ou Colar link vem para esta parte; um som de {NOME_DA_PARTE[outraParte]} muda de parte no lápis, no campo Tipo.
              </p>
            )
          ) : (
            <FerramentasDaParte parte={parte} sons={contagem[parte].sons} favoritos={contagem[parte].favoritos} busca={busca} soFavoritos={soFavoritosAgora} onBusca={setBusca} onFavoritos={setSoFavoritos} />
          )}
          {filtrando && grupos.length === 0 && (
            <p className="lb-sons__mensagem" role="status">
              {busca.trim() === '' ? `Nenhum favorito em ${NOME_DA_PARTE[parte]}.` : `Nenhum som com “${busca.trim()}” em ${NOME_DA_PARTE[parte]}.`}
              {naOutraParte > 0 && ` Em ${NOME_DA_PARTE[outraParte]} ${naOutraParte === 1 ? 'há 1' : `há ${naOutraParte}`}.`}
            </p>
          )}
          {grupos.map((grupo) => (
            <CategoriaDeSons
              key={grupo.chave}
              grupo={grupo}
              aberta={filtrando || !fechadas.has(grupo.chave)}
              onAlternar={filtrando ? undefined : () => alternarCategoria(grupo.chave)}
              organizando={grupo.pasta !== null && organizando === grupo.pasta.id}
              onOrganizar={() => setOrganizando((antes) => (grupo.pasta === null || antes === grupo.pasta.id ? null : grupo.pasta.id))}
            >
              {grupo.efeitos.map((efeito) => (
                <BotaoDeSom
                  key={efeito.id}
                  efeito={efeito}
                  toque={toques.get(efeito.id)}
                  guardarSelo={(no) => {
                    if (no === null) selos.current.delete(efeito.id)
                    else selos.current.set(efeito.id, no)
                  }}
                  onTocar={(peloClique) => tocar(efeito, peloClique)}
                  onAlternarRepetir={() => alternarRepetir(efeito)}
                  onParar={() => ponte.parar(efeito.id)}
                  onEditar={() => setEditando(efeito.id)}
                />
              ))}
            </CategoriaDeSons>
          ))}
          {!filtrando && <NovaCategoria key={parte} parte={parte} />}
        </div>
      )}

      {pasta !== null && midiaBytes !== null && (
        <p className={classes('lb-sons__pe', midiaBytes > MIDIA_PESADA_BYTES && 'lb-sons__pe--pesada')}>
          Áudios da biblioteca: {megas(midiaBytes)}
          {/* Sem "apague sons": apagar tira o botão, não o arquivo (pendência no plano, seção 6). */}
          {midiaBytes > MIDIA_PESADA_BYTES && <span> Passou de 200 MB: a pasta sons do app está pesada. Apagar um som tira o botão, mas o áudio dele continua na pasta midia da biblioteca.</span>}
        </p>
      )}

      <Dialogo aberto={colandoLink} titulo="Som do YouTube" onFechar={() => setColandoLink(false)} pequeno classe="lb-sons-yt-janela">
        {colandoLink && <ColarLinkDoYoutube biblioteca={biblioteca} lugar={{ parte, pastaId: categoriaQueServe(biblioteca, ultimaPasta, parte)?.id ?? null }} motor={motor} onGuardar={guardarLink} onFechar={() => setColandoLink(false)} />}
      </Dialogo>

      <Dialogo aberto={efeitoEditado !== undefined} titulo="Editar som" onFechar={() => setEditando(null)} pequeno>
        {efeitoEditado !== undefined && (
          <EditorDoSom key={efeitoEditado.id} efeito={efeitoEditado} biblioteca={biblioteca} motor={motor} ponte={ponte} carregarAudio={carregarAudio} tocando={toques.has(efeitoEditado.id)} onFechar={() => setEditando(null)} />
        )}
      </Dialogo>
    </div>
  )
}

/** No máximo estas recusas por extenso; o resto vira "e mais N" (o bloco não empurra a grade para longe). */
const RECUSAS_POR_EXTENSO = 3
/** O aviso de que o som entrou some sozinho. */
const AVISO_DE_IMPORTADO_MS = 4000

/** As recusas da última importação, logo abaixo do topo fixo (rolam com a página), até o mestre fechar. */
function RecusasDaImportacao({ recusas, onFechar }: { recusas: readonly string[]; onFechar: () => void }) {
  const resto = recusas.length - RECUSAS_POR_EXTENSO
  return (
    <div className="lb-sons__recusas">
      <div className="lb-sons__nota lb-sons__nota--erro" role="alert">
        {recusas.slice(0, RECUSAS_POR_EXTENSO).map((recusa, indice) => (
          // Dois arquivos de mesmo nome e mesmo motivo dão a mesma frase: a posição é a chave.
          <p key={indice}>{recusa}</p>
        ))}
        {resto > 0 && <p>E mais {resto === 1 ? '1 arquivo recusado' : `${resto} arquivos recusados`}.</p>}
      </div>
      <Botao tamanho="p" onClick={onFechar}>
        Fechar
      </Botao>
    </div>
  )
}

function VazioDosSons({ podeImportar, parte, onImportar }: { podeImportar: boolean; parte: ParteDosSons; onImportar: () => void }) {
  return (
    <div className="lb-sons__vazio">
      <h3 className="lb-sons__vazio-titulo">Nenhum som ainda</h3>
      <p className="lb-sons__vazio-texto">
        Importe MP3, WAV, OGG ou M4A de até 15 MB, ou cole um link do YouTube. Cada som vira uma linha que toca no clique; as teclas 1 a 9 tocam os que tiverem atalho. O que entrar agora vai para {NOME_DA_PARTE[parte]}.
      </p>
      <Botao variante="primario" disabled={!podeImportar} onClick={onImportar}>
        <IconeDoLivro nome="importar" />
        Importar sons
      </Botao>
    </div>
  )
}
