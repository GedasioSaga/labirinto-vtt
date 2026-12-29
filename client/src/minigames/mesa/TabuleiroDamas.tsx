import { useRef, useState } from 'react'
import { casaParaIndice, indiceParaCasa } from '../../lib/jogosDeMesa/coordenadas'
import type { LanceDamas, PecaDamas, VisaoDamas } from '../../lib/jogosDeMesa/index'
import { useVoltaSemResposta } from './arrastoDaPeca'
import type { PecaPousada } from './arrastoNoTabuleiro'
import { BlocoDaVez, CartaoDoFim, CartaoDoJogador, DURACAO_CADEIA_MS, DURACAO_LANCE_MS, nomeDoLugar, plural, type PropsDoJogoDeMesa } from './comum'
import { DefsDasPecas, ehClara, NOME_DAMAS, PedraDamas } from './pecas'
import { tocarSomDoTabuleiro } from './somDoTabuleiro'
import { sonsDasDamas, useSonsDaPartida } from './sonsDaPartida'
import { posicaoNaTela, Tabuleiro8x8, type EstadoDaCasa } from './Tabuleiro8x8'
import './mesa.css'

/**
 * DAMAS (regra brasileira) na mesa do mapa, fatia F5 do PLANO. Toque na peça
 * marca onde ela termina; toque no destino devolve o índice do lance; com o
 * mouse, a peça também se arrasta até ele. Captura em cadeia: a seta mostra o
 * caminho (no hover e no arrasto, com ponteiro fino) e, quando
 * dois caminhos chegam na mesma casa, a lateral pede qual. O último lance
 * fica como seta com um X onde estavam as peças pegas.
 */

const SEMENTE_DA_MADEIRA = 202
const RECUO_DA_PONTA = 0.22
const RAIO_DO_XIS = 0.16

/** O que a tela lê da visão; a guarda do fio (visaoNoFio.ts) confere exatamente isto. */
export type VisaoDasDamas = Pick<VisaoDamas, 'casas' | 'vez' | 'lancesFeitos' | 'ultimo' | 'fim' | 'capturaObrigatoria' | 'maiorCaptura'>
export type PropsDasDamas = PropsDoJogoDeMesa<VisaoDasDamas, LanceDamas>

interface Escolha {
  visao: VisaoDasDamas
  selecao: number | null
  /** Destino com mais de um caminho, e qual deles está na seta. */
  preso: number | null
  caminho: number
  /** Solta com o mouse na casa: espera ali a resposta do mestre, ou a escolha do caminho. */
  pousada: PecaPousada | null
  erro: string
}

const ultimaDe = (caminho: readonly string[]): string => caminho[caminho.length - 1] ?? ''

function contarPecas(casas: readonly (PecaDamas | null)[], lugar: number): string {
  let pecas = 0
  let damas = 0
  for (const c of casas) {
    if (c === (lugar === 0 ? 'c' : 'e')) pecas++
    if (c === (lugar === 0 ? 'C' : 'E')) damas++
  }
  return plural(pecas, 'peça', 'peças') + (damas ? `, ${plural(damas, 'dama', 'damas')}` : '')
}

export function TabuleiroDamas({ visao, lances, nomes, lugar, encerrada, onLance, onFechar }: PropsDasDamas) {
  const [guardada, setEscolha] = useState<Escolha | null>(null)
  const [previa, setPrevia] = useState<number | null>(null)
  const escolha = guardada !== null && guardada.visao === visao ? guardada : null
  const selecao = escolha?.selecao ?? null
  const preso = escolha?.preso ?? null
  const pousada = escolha?.pousada ?? null
  const enviada = pousada !== null && preso === null
  /** A peça já pousou, e já soou, na mão de quem a soltou: o lance que chega não repete o som. */
  const soltou = useRef(false)
  const escolher = (mudanca: Partial<Omit<Escolha, 'visao'>>): void => {
    soltou.current = (mudanca.pousada ?? null) !== null
    setEscolha({ visao, selecao: null, preso: null, caminho: 0, pousada: null, erro: '', ...mudanca })
  }
  const selecionar = (i: number): void => {
    if (selecao !== i) tocarSomDoTabuleiro('pegar')
    escolher({ selecao: i })
  }
  useSonsDaPartida(visao, lugar, sonsDasDamas, soltou)
  useVoltaSemResposta(enviada, () => escolher({}))

  const vez = visao.fim || encerrada === true ? null : visao.vez
  const minhaVez = vez !== null && vez === lugar && lances.length > 0
  const invertido = lugar === 1

  const origens = new Set(lances.map((l) => casaParaIndice(l.caminho[0])))
  const caminhosPara = (destino: number, origem = selecao): LanceDamas[] =>
    origem === null ? [] : lances.filter((l) => casaParaIndice(l.caminho[0]) === origem && casaParaIndice(ultimaDe(l.caminho)) === destino)
  const destinos = new Set(selecao === null ? [] : lances.filter((l) => casaParaIndice(l.caminho[0]) === selecao).map((l) => casaParaIndice(ultimaDe(l.caminho))))
  const ultimo = new Set(visao.ultimo ? [casaParaIndice(visao.ultimo.caminho[0]), casaParaIndice(ultimaDe(visao.ultimo.caminho))] : [])
  const marcarMoviveis = minhaVez && visao.capturaObrigatoria && selecao === null

  const casas: EstadoDaCasa[] = visao.casas.map((peca, i) => {
    const destino = destinos.has(i)
    let rotulo = `${indiceParaCasa(i)}, ${peca ? NOME_DAMAS[peca] : 'vazia'}`
    if (i === selecao) rotulo += ', selecionada'
    if (destino) rotulo += ', lance possível'
    return {
      ultimo: ultimo.has(i),
      selecionada: i === selecao,
      xeque: false,
      destino: destino ? 'alvo' : null,
      preso: destino && i === preso,
      movivel: marcarMoviveis && origens.has(i),
      interativa: minhaVez && (destino || origens.has(i)),
      rotulo,
    }
  })

  const jogar = (lance: LanceDamas, solta: PecaPousada | null = pousada): void => {
    const indice = lances.indexOf(lance)
    if (indice < 0) return
    escolher({ pousada: solta })
    onLance(indice)
  }

  /** A peça puxada com o mouse foi solta. `true` = fica na casa; `false` = volta. */
  const soltarPeca = (de: number, para: number | null): boolean => {
    // De volta na própria casa sem ter dado a volta de uma captura: segue escolhida.
    const chegam = para === null || !minhaVez ? [] : caminhosPara(para, de)
    if (chegam.length === 0 && para === de && minhaVez) return false
    const [primeiro] = chegam
    if (para === null || primeiro === undefined) {
      escolher({})
      return false
    }
    const solta = { de, para }
    tocarSomDoTabuleiro(primeiro.capturadas?.length ? 'capturar' : 'pousar')
    if (chegam.length > 1) escolher({ selecao: de, preso: para, pousada: solta })
    else jogar(primeiro, solta)
    return true
  }

  const tocarCasa = (i: number): void => {
    if (!minhaVez || vez === null || enviada) return
    const peca = visao.casas[i] ?? null
    if (selecao !== null) {
      const chegam = caminhosPara(i)
      const unico = chegam.length === 1 ? chegam[0] : undefined
      if (unico !== undefined) {
        jogar(unico)
        return
      }
      if (chegam.length > 1) {
        escolher({ selecao, preso: i, caminho: preso === i ? (escolha?.caminho ?? 0) + 1 : 0, pousada: pousada?.para === i ? pousada : null })
        return
      }
      if (i === selecao) {
        escolher({})
        return
      }
    }
    if (peca !== null && (ehClara(peca) ? 0 : 1) === vez) {
      if (origens.has(i)) selecionar(i)
      else
        escolher({
          erro: visao.capturaObrigatoria ? `Captura obrigatória: jogue uma peça que pega ${plural(visao.maiorCaptura, 'peça', 'peças')}.` : 'Essa peça não tem para onde andar.',
        })
      return
    }
    if (peca !== null) {
      escolher({ erro: `Essa peça é das ${vez === 0 ? 'escuras' : 'claras'}. Você joga com as ${vez === 0 ? 'claras' : 'escuras'}.` })
      return
    }
    if (selecao !== null) escolher({})
  }

  const listaPresa = preso === null ? [] : caminhosPara(preso)
  const naSeta = listaPresa.length > 0 ? listaPresa[(escolha?.caminho ?? 0) % listaPresa.length] : previa !== null ? caminhosPara(previa)[0] : undefined
  const centro = (casa: string): readonly [number, number] => {
    const { linha, coluna } = posicaoNaTela(casaParaIndice(casa), invertido)
    return [coluna + 0.5, linha + 0.5]
  }

  const pecas = visao.casas.map((peca) => (peca ? { desenho: <PedraDamas peca={peca} />, tamanho: 0.8 } : null))
  const u = visao.ultimo
  const lugarDeBaixo = invertido ? 1 : 0
  const lugarDeCima = 1 - lugarDeBaixo
  const cartao = (l: number) => (
    <CartaoDoJogador nome={nomeDoLugar(nomes, l)} lado={l === 0 ? 'Claras' : 'Escuras'} chip={l === 0 ? 'clara' : 'escura'} daVez={vez === l} voce={l === lugar}>
      {contarPecas(visao.casas, l)}
    </CartaoDoJogador>
  )

  return (
    <div className="jm-raiz">
      <div className="jm-jogo-tabuleiro">
        <DefsDasPecas />
        <Tabuleiro8x8
          rotulo="Tabuleiro de damas"
          invertido={invertido}
          semente={SEMENTE_DA_MADEIRA}
          casas={casas}
          pecas={pecas}
          erguida={pousada === null ? selecao : null}
          chaveDoLance={String(visao.lancesFeitos)}
          movimentos={u ? [{ caminho: u.caminho.map(casaParaIndice), duracao: u.caminho.length > 2 ? DURACAO_CADEIA_MS : DURACAO_LANCE_MS }] : []}
          onCasa={tocarCasa}
          onSoltar={() => {
            if (!enviada) escolher({})
          }}
          onPassar={setPrevia}
          pegavel={(i) => minhaVez && pousada === null && origens.has(i)}
          onPegar={selecionar}
          onArrastar={soltarPeca}
          pousada={pousada}
        >
          <svg className="jm-camada-setas" viewBox="0 0 8 8" aria-hidden="true">
            {u && u.caminho.length >= 2 && <Seta caminho={u.caminho} centro={centro} cor="#eceae4" marcador="jm-seta-pergaminho" opacidade={0.6} largura={0.1} />}
            {u?.capturadas.map((c) => <Xis key={c} centro={centro(c)} />)}
            {naSeta?.capturadas?.map((c) => {
              const [x, y] = centro(c)
              return <circle key={`anel-${c}`} cx={x} cy={y} r="0.43" fill="none" stroke="#e2645a" strokeWidth="0.07" strokeOpacity="0.95" />
            })}
            {naSeta && <Seta caminho={naSeta.caminho} centro={centro} cor="#f3ba66" marcador="jm-seta-latao" opacidade={0.95} largura={0.13} />}
          </svg>
          {visao.fim && <CartaoDoFim resultado={visao.fim} nomes={nomes} lugar={lugar} onFechar={onFechar} />}
        </Tabuleiro8x8>
        <aside className="jm-lateral" aria-label="Partida">
          {cartao(lugarDeCima)}
          <div className="jm-partida">
            <BlocoDaVez vez={vez} nomes={nomes} lugar={lugar} />
            {vez !== null && visao.capturaObrigatoria && (
              <div className="jm-aviso jm-aviso--latao" role="status">
                Captura obrigatória: {vez === lugar ? 'você tem' : `${nomeDoLugar(nomes, vez)} tem`} que pegar {plural(visao.maiorCaptura, 'peça', 'peças')}.
              </div>
            )}
            {preso !== null && naSeta !== undefined && listaPresa.length > 1 && (
              <div className="jm-escolha-caminho" role="status">
                <p>
                  {listaPresa.length} caminhos chegam em {indiceParaCasa(preso)}. Na seta: {naSeta.caminho.join(' → ')}
                  {naSeta.capturadas?.length ? `, pega ${naSeta.capturadas.join(' e ')}` : ''}.
                </p>
                <div className="jm-acoes">
                  <button type="button" className="jm-btn jm-btn--primario" onClick={() => jogar(naSeta)}>
                    Jogar este caminho
                  </button>
                  <button type="button" className="jm-btn" onClick={() => escolher({ selecao, preso, caminho: (escolha?.caminho ?? 0) + 1, pousada })}>
                    Outro caminho
                  </button>
                </div>
              </div>
            )}
            <div className="jm-bloco">
              <p className="jm-bloco-rotulo">{u ? `Último lance de ${nomeDoLugar(nomes, u.lugar)}` : 'Começo'}</p>
              <p className="jm-bloco-texto">
                {u ? `${u.caminho.join(' → ')}${u.capturadas.length ? `, pegou ${plural(u.capturadas.length, 'peça', 'peças')}` : ''}${u.promoveu ? ', virou dama' : ''}.` : 'As claras abrem a partida.'}
              </p>
            </div>
            <p className="jm-erro" role="status">
              {escolha?.erro ?? ''}
            </p>
            {minhaVez && <p className="jm-dica">Toque numa peça para ver onde ela termina, ou arraste-a com o mouse; sobre o destino, a seta mostra o caminho. Esc solta a peça.</p>}
          </div>
          {cartao(lugarDeBaixo)}
        </aside>
      </div>
    </div>
  )
}

function Seta(props: { caminho: readonly string[]; centro: (casa: string) => readonly [number, number]; cor: string; marcador: string; opacidade: number; largura: number }) {
  const { caminho, centro, cor, marcador, opacidade, largura } = props
  const pontos = caminho.map(centro)
  const fim = pontos[pontos.length - 1]
  const antes = pontos[pontos.length - 2]
  if (fim === undefined || antes === undefined) return null
  // Recua a ponta para a seta não cobrir a peça inteira.
  const dx = fim[0] - antes[0]
  const dy = fim[1] - antes[1]
  const tamanho = Math.hypot(dx, dy) || 1
  const recuada = [...pontos.slice(0, -1), [fim[0] - (dx / tamanho) * RECUO_DA_PONTA, fim[1] - (dy / tamanho) * RECUO_DA_PONTA] as const]
  return (
    <polyline
      points={recuada.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ')}
      fill="none"
      stroke={cor}
      strokeOpacity={opacidade}
      strokeWidth={largura}
      strokeLinecap="round"
      strokeLinejoin="round"
      markerEnd={`url(#${marcador})`}
    />
  )
}

/** Peça que o último lance tirou: um X discreto onde ela estava. */
function Xis({ centro }: { centro: readonly [number, number] }) {
  const [x, y] = centro
  const r = RAIO_DO_XIS
  return <path d={`M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}`} stroke="#e2645a" strokeOpacity="0.85" strokeWidth="0.07" strokeLinecap="round" />
}
