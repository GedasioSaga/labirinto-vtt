/**
 * O PALCO DA JOGADORA: a mesma vista do mestre, com a folha que veio cortada. O que o grupo não conhece é papel branco, porque não
 * veio: nada aqui tapa o que chegou. Ela só anda e aproxima.
 */
import { fotosDosBrasoes } from '../../mundo/fotosDosBrasoes'
import { OPCOES_DE_FABRICA } from '../../mundo/ferramentas'
import { criarMao } from '../../mundo/mao'
import { abrirPintores, operarioDaConta } from '../../mundo/operarios'
import type { FolhaAberta } from '../../mundo/trabalho'
import { criarGrupoNoMapa } from '../../mundo/viagemNaTela'
import { criarVista } from '../../mundo/vista'
import { beiraDoConhecido, chaoConhecido } from '../../regras/mundo/conhecido'
import { ligasDe } from '../../regras/mundo/escolhas'
import type { Mundo } from '../../regras/mundo/tipos'
import { recorteDoCaminho } from '../../regras/mundo/viagem'
import type { MundoRecebido } from '../conexao/despachoDoMundo'
import { PANEL_SPACE_VAR } from '../PlayerPanel'

const TETO_DE_AZULEJOS = 72
const NADA = (): void => undefined
/** Quanto a coluna aberta tapa da esquerda: a folha inteira cabe no que sobra. */
const larguraDoPainel = (): number => Number.parseFloat(document.documentElement.style.getPropertyValue(PANEL_SPACE_VAR)) || 0
const doMundo = (m: Mundo): Uint8Array => m.conhecido ?? new Uint8Array(m.terra.length)

export function criarPalcoDaJogadora(canvas: HTMLCanvasElement, aoFalhar: (texto: string | null) => void): { mostrar: (m: MundoRecebido) => void; aproximar: (f: number) => void; fechar: () => void } {
  const pintores = abrirPintores(), falhou = (): void => { if (!fechado) aoFalhar('O mapa não abriu. Recarregue a página.') }
  let fechado = false, correndo = false, pedido: MundoRecebido | null = null, painel = larguraDoPainel(), atual: { fio: string; aberta: FolhaAberta } | null = null, virou: () => void = NADA
  const vista = criarVista({ canvas, pintores, teto: TETO_DE_AZULEJOS, beirada: () => ({ esq: painel, dir: 0, cima: 0, baixo: 0 }), aoFalhar: falhou, aoMexer: NADA, aoVirar: () => { const f = virou; virou = NADA; f() } })
  const grupo = criarGrupoNoMapa(vista.pedirQuadro)
  const mao = criarMao({ canvas, vista, mundo: () => null, opcoes: () => OPCOES_DE_FABRICA, ligas: () => ligasDe(), soOlhar: () => true, recado: NADA, aoGesto: NADA, aoRevelar: NADA, aoPorPeca: NADA, aoEscolher: NADA, aoEditar: NADA, aoMedir: NADA })
  const vigia = new MutationObserver(() => { const agora = larguraDoPainel(); if (agora !== painel) { painel = agora; vista.medir() } })
  vigia.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  vista.camadas.push(grupo.camada)
  const nevoa = (chao: Uint8Array, pele: number): void => vista.trocarNevoa(beiraDoConhecido(chao, pele), 1)

  async function mostrarUma({ folha, grupo: onde, andou }: MundoRecebido): Promise<void> {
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
  async function correr(): Promise<void> {
    if (correndo) return
    correndo = true
    try { while (pedido && !fechado) { const m = pedido; pedido = null; await mostrarUma(m) } } catch { falhou() }
    correndo = false
  }
  return {
    mostrar: (m) => { pedido = m; void correr() },
    aproximar: (f) => vista.aproximar(f),
    fechar: () => { fechado = true; vigia.disconnect(); mao.fechar(); vista.fechar(); pintores.fechar() },
  }
}
