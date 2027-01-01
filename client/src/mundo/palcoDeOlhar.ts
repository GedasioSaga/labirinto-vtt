/**
 * O PALCO DE QUEM SÓ OLHA: a mesma vista do mestre, sem ferramenta nenhuma. É o da página da jogadora, o da tela da mesa e o do mestre
 * que abre o mundo sem sair da cena. Na folha cortada, o que o grupo não conhece é papel branco, porque não veio: nada aqui tapa o que
 * chegou.
 */
import { beiraDoConhecido, chaoConhecido, comecoDoGrupo } from '../regras/mundo/conhecido'
import { ligasDe } from '../regras/mundo/escolhas'
import type { Mundo } from '../regras/mundo/tipos'
import { recorteDoCaminho } from '../regras/mundo/viagem'
import { veiculoNoMapa } from '../regras/mundo/veiculoNaViagem'
import type { MundoDaCena, PontoDoMundo, VeiculoNaTela } from '../types/mapa/mundo'
import { erguer } from './erguidos'
import { OPCOES_DE_FABRICA } from './ferramentas'
import { fotosDosBrasoes } from './fotosDosBrasoes'
import { criarMao } from './mao'
import { abrirPintores, operarioDaConta } from './operarios'
import type { FolhaAberta } from './trabalho'
import { type PasseioDoGrupo, criarGrupoNoMapa } from './viagemNaTela'
import { type Beirada, criarVista } from './vista'

const TETO_DE_AZULEJOS = 72
const NADA = (): void => undefined
const doMundo = (m: Mundo): Uint8Array => m.conhecido ?? new Uint8Array(m.terra.length)

/** A folha cortada, do jeito que vai no fio, com o grupo, o que o leva e o passo que ele acabou de dar. */
export interface FolhaParaOlhar { folha: string; grupo: PontoDoMundo | null; veiculo?: VeiculoNaTela; andou?: PasseioDoGrupo & { raio: number } }
export interface PalcoDeOlhar {
  mostrar: (f: FolhaParaOlhar) => void
  /** O mundo inteiro, como o mestre o tem. */
  mostrarTudo: (c: MundoDaCena) => void
  aproximar: (f: number) => void
  mover: (dx: number, dy: number) => void
  folhaInteira: () => void
  /** As beiradas mudaram sem a janela mudar. */
  medir: () => void
  fechar: () => void
}
type Pedido = { dela: FolhaParaOlhar } | { tudo: MundoDaCena }

/** `aoPintar`: a folha entrou na tela. */
export interface OpcoesDeOlhar { canvas: HTMLCanvasElement; beirada: () => Beirada; aoPintar: () => void; aoFalhar: (texto: string | null) => void }
export function criarPalcoDeOlhar({ canvas, beirada, aoPintar, aoFalhar }: OpcoesDeOlhar): PalcoDeOlhar {
  const pintores = abrirPintores(), falhou = (): void => { if (!fechado) aoFalhar('O mapa não abriu. Recarregue a página.') }
  let fechado = false, correndo = false, pedido: Pedido | null = null, atual: { fio: string; aberta: FolhaAberta } | null = null, virou: () => void = NADA
  const vista = criarVista({ canvas, pintores, teto: TETO_DE_AZULEJOS, beirada, aoFalhar: falhou, aoMexer: NADA, aoVirar: () => { const f = virou; virou = NADA; f(); aoPintar() } })
  const grupo = criarGrupoNoMapa(vista.pedirQuadro)
  const mao = criarMao({ canvas, vista, mundo: () => null, opcoes: () => OPCOES_DE_FABRICA, ligas: () => ligasDe(), soOlhar: () => true, recado: NADA, aoGesto: NADA, aoRevelar: NADA, aoPorPeca: NADA, aoEscolher: NADA, aoEditar: NADA, aoMedir: NADA })
  vista.camadas.push(grupo.camada)
  const nevoa = (chao: Uint8Array, pele: number): void => vista.trocarNevoa(beiraDoConhecido(chao, pele), 1)

  async function aDela({ folha, grupo: onde, veiculo, andou }: FolhaParaOlhar): Promise<void> {
    await pintores.carregando
    const antes = atual?.aberta.mundo, mudou = atual?.fio !== folha
    if (!atual || mudou) atual = { fio: folha, aberta: await operarioDaConta().pedir('desdobrar', { fio: folha }) }
    const { mundo, estilo, ligas, brasoes } = atual.aberta, fotos = mudou ? await fotosDosBrasoes(brasoes) : {}
    if (fechado) return
    const novo = doMundo(mundo), chegou = (): void => { grupo.porGrupo(onde); nevoa(novo, mundo.semente) }
    grupo.parar()
    // A faixa nova já veio pintada; quem a abre aos poucos, atrás da bandeira, é só o papel branco.
    const mostrar = (): void => {
      if (fechado) return
      grupo.porVeiculo(veiculo ?? null)
      if (!andou || !antes || antes.semente !== mundo.semente) { chegou(); return }
      const velho = doMundo(antes)
      grupo.porGrupo(onde)
      grupo.andar(andou, (feito) => { const passou = chaoConhecido(mundo, [{ tipo: 'andou', pts: recorteDoCaminho(andou.pts, 0, feito), raio: andou.raio }]); nevoa(novo.map((v, k) => (v && (velho[k] || passou[k]) ? 1 : 0)), mundo.semente) }, chegou)
    }
    if (!mudou) { mostrar(); return }
    virou = mostrar
    vista.trocarCena({ mundo, estilo, ligas, fotos, soNomes: false, papel: true })
    if (!antes) nevoa(novo, mundo.semente)
  }
  async function oInteiro(c: MundoDaCena): Promise<void> {
    await pintores.carregando
    const mundo = await erguer(c), fotos = await fotosDosBrasoes(c.brasoes)
    if (fechado) return
    atual = null
    grupo.parar()
    virou = () => { vista.trocarNevoa(null); const p = c.grupo ?? comecoDoGrupo(mundo); grupo.porVeiculo(veiculoNoMapa(c)); grupo.porGrupo(p ? { x: p.x, y: p.y } : null) }
    vista.trocarCena({ mundo, estilo: c.estilo, ligas: ligasDe(c.ligas), fotos, soNomes: false, papel: false })
  }
  async function correr(): Promise<void> {
    if (correndo) return
    correndo = true
    try { while (pedido && !fechado) { const p = pedido; pedido = null; await ('dela' in p ? aDela(p.dela) : oInteiro(p.tudo)) } } catch { falhou() }
    correndo = false
  }
  const pedir = (p: Pedido): void => { pedido = p; void correr() }
  return {
    mostrar: (dela) => pedir({ dela }), mostrarTudo: (tudo) => pedir({ tudo }),
    aproximar: (f) => vista.aproximar(f), mover: vista.mover, folhaInteira: vista.folhaInteira, medir: vista.medir,
    fechar: () => { fechado = true; mao.fechar(); vista.fechar(); pintores.fechar() },
  }
}
