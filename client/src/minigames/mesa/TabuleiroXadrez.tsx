import { useRef, useState } from 'react'
import { casaParaIndice, indiceParaCasa } from '../../lib/jogosDeMesa/coordenadas'
import type { LanceFeitoXadrez, LanceXadrez, PecaPromocao, PecaXadrez, VisaoXadrez } from '../../lib/jogosDeMesa/index'
import { useVoltaSemResposta } from './arrastoDaPeca'
import type { PecaPousada } from './arrastoNoTabuleiro'
import { BlocoDaVez, CartaoDoFim, CartaoDoJogador, DURACAO_LANCE_MS, maiuscula, nomeDoLugar, plural, type PropsDoJogoDeMesa } from './comum'
import { DefsDasPecas, ehBranca, FichaXadrez, NOME_XADREZ, TAMANHO_XADREZ, tipoXadrez } from './pecas'
import { tocarSomDoTabuleiro } from './somDoTabuleiro'
import { sonsDoXadrez, useSonsDaPartida } from './sonsDaPartida'
import { posicaoNaTela, Tabuleiro8x8, type DestinoDaCasa, type EstadoDaCasa, type MovimentoDaPeca } from './Tabuleiro8x8'
import './mesa.css'

/**
 * XADREZ na mesa do mapa (docs/design/jogos-de-mesa/PLANO.md, fatia F5).
 * Recebe a visão de um lugar e os lances dele; toque na peça marca os
 * destinos (ponto na casa livre, anel na captura), toque no destino devolve o
 * índice do lance; com o mouse, a peça também se arrasta até ele. Promoção
 * pergunta a peça. O lugar 1 (pretas) vê o
 * tabuleiro virado. A lateral ocupa o lado do tabuleiro com a vez, o último
 * lance e as peças tiradas por cada um (o vão vazio do protótipo).
 */

const SEMENTE_DA_MADEIRA = 101
const ORDEM_CAPTURA = ['q', 'r', 'b', 'n', 'p'] as const
const PECAS_INICIAIS = { q: 1, r: 2, b: 2, n: 2, p: 8 } as const
const BRANCA_DE = { q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P' } as const
const OPCOES_DE_PROMOCAO: readonly { nome: PecaPromocao; branca: PecaXadrez; preta: PecaXadrez }[] = [
  { nome: 'dama', branca: 'Q', preta: 'q' },
  { nome: 'torre', branca: 'R', preta: 'r' },
  { nome: 'bispo', branca: 'B', preta: 'b' },
  { nome: 'cavalo', branca: 'N', preta: 'n' },
]

/** O que a tela lê da visão; a guarda do fio (visaoNoFio.ts) confere exatamente isto. */
export type VisaoDoXadrez = Pick<VisaoXadrez, 'casas' | 'vez' | 'enPassant' | 'numeroLance' | 'ultimo' | 'fim' | 'emXeque' | 'reiEmXeque'>
export type PropsDoXadrez = PropsDoJogoDeMesa<VisaoDoXadrez, LanceXadrez>

/** Escolha feita nesta tela; vale só para a visão em que foi feita (lance novo solta). */
interface Escolha {
  visao: VisaoDoXadrez
  selecao: number | null
  promocao: { de: string; para: string } | null
  /** Solta com o mouse na casa: espera ali a resposta do mestre, ou a escolha da promoção. */
  pousada: PecaPousada | null
  erro: string
}

function nomeDaPeca(peca: PecaXadrez): string {
  const tipo = tipoXadrez(peca)
  const feminino = tipo === 'Q' || tipo === 'R'
  const cor = ehBranca(peca) ? (feminino ? 'branca' : 'branco') : feminino ? 'preta' : 'preto'
  return `${NOME_XADREZ[tipo]} ${cor}`
}

function artigo(peca: PecaXadrez): string {
  const tipo = tipoXadrez(peca)
  return tipo === 'Q' || tipo === 'R' ? 'a' : 'o'
}

function descreverLance(u: LanceFeitoXadrez, deuMate: boolean): string {
  let texto = u.especial === 'roque' ? (u.para.charAt(0) === 'g' ? 'Roque pequeno' : 'Roque grande') : `${maiuscula(NOME_XADREZ[tipoXadrez(u.peca)])} de ${u.de} para ${u.para}`
  if (u.capturada) texto += `, captura ${artigo(u.capturada)} ${NOME_XADREZ[tipoXadrez(u.capturada)]}`
  if (u.especial === 'enPassant') texto += ' en passant'
  if (u.promove) texto += `, vira ${u.promove}`
  if (deuMate) texto += ', xeque-mate'
  else if (u.xeque) texto += ', xeque'
  return `${texto}.`
}

/** Peças do adversário que o lugar já tirou do tabuleiro (as que faltam do lado de lá). */
function capturadasPor(casas: readonly (PecaXadrez | null)[], lugar: number): PecaXadrez[] {
  const contagem = new Map<PecaXadrez, number>()
  for (const peca of casas) if (peca) contagem.set(peca, (contagem.get(peca) ?? 0) + 1)
  const tiradas: PecaXadrez[] = []
  for (const tipo of ORDEM_CAPTURA) {
    const letra: PecaXadrez = lugar === 0 ? tipo : BRANCA_DE[tipo]
    const faltam = Math.max(0, PECAS_INICIAIS[tipo] - (contagem.get(letra) ?? 0))
    for (let i = 0; i < faltam; i++) tiradas.push(letra)
  }
  return tiradas
}

function movimentosDoLance(u: LanceFeitoXadrez | null): MovimentoDaPeca[] {
  if (u === null) return []
  const lista: MovimentoDaPeca[] = [{ caminho: [casaParaIndice(u.de), casaParaIndice(u.para)], duracao: DURACAO_LANCE_MS }]
  if (u.especial === 'roque') {
    const fileira = u.para.charAt(1)
    const pequeno = u.para.charAt(0) === 'g'
    lista.push({ caminho: [casaParaIndice(`${pequeno ? 'h' : 'a'}${fileira}`), casaParaIndice(`${pequeno ? 'f' : 'd'}${fileira}`)], duracao: DURACAO_LANCE_MS })
  }
  return lista
}

export function TabuleiroXadrez({ visao, lances, nomes, lugar, encerrada, onLance, onFechar }: PropsDoXadrez) {
  const [guardada, setEscolha] = useState<Escolha | null>(null)
  const escolha = guardada !== null && guardada.visao === visao ? guardada : null
  const selecao = escolha?.selecao ?? null
  const promocao = escolha?.promocao ?? null
  const pousada = escolha?.pousada ?? null
  const enviada = pousada !== null && promocao === null
  const erro = escolha?.erro ?? ''
  /** A peça já pousou, e já soou, na mão de quem a soltou: o lance que chega não repete o som. */
  const soltou = useRef(false)
  const escolher = (mudanca: Partial<Omit<Escolha, 'visao'>>): void => {
    soltou.current = (mudanca.pousada ?? null) !== null
    setEscolha({ visao, selecao: null, promocao: null, pousada: null, erro: '', ...mudanca })
  }
  const selecionar = (i: number): void => {
    if (selecao !== i) tocarSomDoTabuleiro('pegar')
    escolher({ selecao: i })
  }
  useSonsDaPartida(visao, lugar, sonsDoXadrez, soltou)
  useVoltaSemResposta(enviada, () => escolher({}))

  const vez = visao.fim || encerrada === true ? null : visao.vez
  const minhaVez = vez !== null && vez === lugar && lances.length > 0
  const invertido = lugar === 1
  const casaSelecionada = selecao

  const origens = new Set(lances.map((l) => casaParaIndice(l.de)))
  const destinos = new Map<number, Exclude<DestinoDaCasa, null>>()
  if (casaSelecionada !== null) {
    for (const l of lances) {
      if (casaParaIndice(l.de) !== casaSelecionada) continue
      const para = casaParaIndice(l.para)
      const peca = visao.casas[casaSelecionada]
      const enPassant = peca !== null && peca !== undefined && tipoXadrez(peca) === 'P' && l.para === visao.enPassant
      destinos.set(para, visao.casas[para] !== null || enPassant ? 'captura' : 'alvo')
    }
  }
  const ultimo = new Set(visao.ultimo ? [casaParaIndice(visao.ultimo.de), casaParaIndice(visao.ultimo.para)] : [])
  const xeque = visao.reiEmXeque !== null ? casaParaIndice(visao.reiEmXeque) : -1

  const casas: EstadoDaCasa[] = visao.casas.map((peca, i) => {
    const destino = destinos.get(i) ?? null
    let rotulo = `${indiceParaCasa(i)}, ${peca ? nomeDaPeca(peca) : 'vazia'}`
    if (i === casaSelecionada) rotulo += ', selecionada'
    if (destino === 'alvo') rotulo += ', lance possível'
    if (destino === 'captura') rotulo += ', captura possível'
    if (i === xeque) rotulo += ', rei em xeque'
    return {
      ultimo: ultimo.has(i),
      selecionada: i === casaSelecionada,
      xeque: i === xeque,
      destino,
      preso: false,
      movivel: false,
      interativa: minhaVez && (destino !== null || origens.has(i)),
      rotulo,
    }
  })

  const jogar = (de: string, para: string, promove?: PecaPromocao, solta: PecaPousada | null = pousada): void => {
    const indice = lances.findIndex((l) => l.de === de && l.para === para && l.promove === promove)
    if (indice < 0) return
    escolher({ pousada: solta })
    onLance(indice)
  }

  /** A peça puxada com o mouse foi solta. `true` = fica na casa; `false` = volta. */
  const soltarPeca = (i: number, em: number | null): boolean => {
    // De volta na própria casa: segue escolhida.
    if (em === i && minhaVez) return false
    const [de, para] = [indiceParaCasa(i), em === null ? '' : indiceParaCasa(em)]
    const aqui = minhaVez ? lances.filter((l) => l.de === de && l.para === para) : []
    if (em === null || aqui.length === 0) {
      escolher({})
      return false
    }
    const solta = { de: i, para: em }
    tocarSomDoTabuleiro(destinos.get(em) === 'captura' ? 'capturar' : 'pousar')
    if (aqui.length > 1) escolher({ selecao: i, promocao: { de, para }, pousada: solta })
    else jogar(de, para, undefined, solta)
    return true
  }

  const tocarCasa = (i: number): void => {
    if (!minhaVez || vez === null || enviada) return
    const nome = indiceParaCasa(i)
    const peca = visao.casas[i] ?? null
    if (casaSelecionada !== null) {
      const de = indiceParaCasa(casaSelecionada)
      const aqui = lances.filter((l) => l.de === de && l.para === nome)
      if (aqui.length > 1) {
        escolher({ selecao: casaSelecionada, promocao: { de, para: nome }, pousada: pousada?.para === i ? pousada : null })
        return
      }
      if (aqui.length === 1) {
        jogar(de, nome)
        return
      }
      if (i === casaSelecionada) {
        escolher({})
        return
      }
    }
    if (peca !== null && (ehBranca(peca) ? 0 : 1) === vez) {
      if (origens.has(i)) selecionar(i)
      else escolher({ erro: visao.emXeque ? 'Essa peça não tira o rei do xeque.' : 'Essa peça não tem lance agora.' })
      return
    }
    if (peca !== null) {
      escolher({ erro: `Essa peça é das ${vez === 0 ? 'pretas' : 'brancas'}. Você joga com as ${vez === 0 ? 'brancas' : 'pretas'}.` })
      return
    }
    if (casaSelecionada !== null) escolher({})
  }

  const pecas = visao.casas.map((peca) => (peca ? { desenho: <FichaXadrez peca={peca} />, tamanho: TAMANHO_XADREZ[tipoXadrez(peca)] } : null))
  const deuMate = Boolean(visao.fim && visao.ultimo?.xeque && /xeque-mate/i.test(visao.fim.motivo))
  const lugarDeBaixo = invertido ? 1 : 0
  const lugarDeCima = 1 - lugarDeBaixo

  const cartao = (l: number) => {
    const tiradas = capturadasPor(visao.casas, l)
    return (
      <CartaoDoJogador nome={nomeDoLugar(nomes, l)} lado={l === 0 ? 'Brancas' : 'Pretas'} chip={l === 0 ? 'branca' : 'preta'} daVez={vez === l} voce={l === lugar}>
        {tiradas.length === 0 ? (
          'Nenhuma captura ainda'
        ) : (
          <>
            <span className="jm-so-leitor">Capturou {plural(tiradas.length, 'peça', 'peças')}: </span>
            {tiradas.map((p, k) => (
              <span key={k} className="jm-mini">
                <FichaXadrez peca={p} />
              </span>
            ))}
          </>
        )}
      </CartaoDoJogador>
    )
  }

  return (
    <div className="jm-raiz">
      <div className="jm-jogo-tabuleiro">
        <DefsDasPecas />
        <Tabuleiro8x8
          rotulo="Tabuleiro de xadrez"
          invertido={invertido}
          semente={SEMENTE_DA_MADEIRA}
          casas={casas}
          pecas={pecas}
          erguida={pousada === null ? casaSelecionada : null}
          chaveDoLance={`${visao.numeroLance}-${visao.vez}`}
          movimentos={movimentosDoLance(visao.ultimo)}
          onCasa={tocarCasa}
          onSoltar={() => {
            if (!enviada) escolher({})
          }}
          pegavel={(i) => minhaVez && pousada === null && origens.has(i)}
          onPegar={selecionar}
          onArrastar={soltarPeca}
          pousada={pousada}
        >
          {promocao !== null && vez !== null && <EscolhaDaPromocao para={promocao.para} vez={vez} invertido={invertido} onEscolher={(nome) => jogar(promocao.de, promocao.para, nome)} />}
          {visao.fim && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} />}
        </Tabuleiro8x8>
        <aside className="jm-lateral" aria-label="Partida">
          {cartao(lugarDeCima)}
          <div className="jm-partida">
            <BlocoDaVez vez={vez} nomes={nomes} lugar={lugar} />
            {vez !== null && visao.emXeque && (
              <div className="jm-aviso jm-aviso--xeque" role="status">
                Xeque. {vez === lugar ? 'Tire o rei do ataque.' : `${nomeDoLugar(nomes, vez)} precisa tirar o rei do ataque.`}
              </div>
            )}
            <div className="jm-bloco">
              <p className="jm-bloco-rotulo">{visao.ultimo ? `Último lance de ${nomeDoLugar(nomes, ehBranca(visao.ultimo.peca) ? 0 : 1)}` : 'Começo'}</p>
              <p className="jm-bloco-texto">{visao.ultimo ? descreverLance(visao.ultimo, deuMate) : 'As brancas abrem a partida.'}</p>
            </div>
            <p className="jm-erro" role="status">
              {erro}
            </p>
            {minhaVez && <p className="jm-dica">Toque numa peça para ver os lances, ou arraste-a com o mouse: ponto é casa livre, anel é captura. Setas do teclado andam pelas casas; Esc solta a peça.</p>}
          </div>
          {cartao(lugarDeBaixo)}
        </aside>
      </div>
    </div>
  )
}


function EscolhaDaPromocao(props: { para: string; vez: number; invertido: boolean; onEscolher: (nome: PecaPromocao) => void }) {
  const { para, vez, invertido, onEscolher } = props
  const { linha, coluna } = posicaoNaTela(casaParaIndice(para), invertido)
  const deCima = linha === 0
  const opcoes = deCima ? OPCOES_DE_PROMOCAO : [...OPCOES_DE_PROMOCAO].reverse()
  return (
    <div
      className={deCima ? 'jm-promocao jm-promocao--de-cima' : 'jm-promocao'}
      role="dialog"
      aria-label="Escolha a peça da promoção"
      style={deCima ? { left: `${coluna * 12.5}%`, top: 0 } : { left: `${coluna * 12.5}%`, bottom: 0 }}
    >
      {opcoes.map((o) => (
        <button key={o.nome} type="button" className="jm-promocao-opcao" aria-label={`Promover a ${o.nome}`} onClick={() => onEscolher(o.nome)}>
          <FichaXadrez peca={vez === 0 ? o.branca : o.preta} />
        </button>
      ))}
    </div>
  )
}
