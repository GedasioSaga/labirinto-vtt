/**
 * O ESTALEIRO (25/12/2026): o barco visto de lado, com cada avaria (ou melhoria) no lugar dela, e a folha com o que cada uma
 * pede. O material vai da mochila para a obra, no barco ou na folha; com tudo ali, a parte pede um gesto curto
 * (`GestoDaObra.tsx`), e o conserto aparece no desenho. Terminado, a maré sobe e o barco flutua.
 *
 * Quem decide é o host. O passo do gesto aparece na hora (`aCaminho`) e é pedido de novo se a resposta não vier. Sem
 * `onTrabalhar` (o editor e a miniatura), tudo é só para ver.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { useImagemDaMesa } from '../../components/ImagemDaMesa'
import { classes } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import type { AvariaDoBarco, BarcoNaVista, MaterialNaVista, ObraDoBarco, ObraNaVista } from '../tipos'
import { GESTO_DA_OBRA, NOME_DA_OBRA, NOME_DO_LUGAR } from './barco'
import { andando, GANCHO, naMaoAgora, nascendo } from './carga'
import { camadasDoBarco, comMaterial, type CamadaNoBarco } from './desenho'
import { useFocoQueVolta } from './focoQueVolta'
import { FOLHA, LADO_DO_ALVO, lugarDaObra, medidasDo, noLugar, noLugarComEixo, pontosDaObra } from './geometria'
import type { Ponto } from './gesto'
import { GestoDaObra } from './GestoDaObra'
import { trazerDesenhosDosMateriais, urlDoBarco, urlDoMaterial, useCascoPintado, useImagensDoBarco } from './imagens'
import { AGUA, type CantoETamanho } from './medidas'
import { somDoPasso, tocarSomDoBarco } from './somDoBarco'
import './barco.css'

/** O desfecho espera a maré subir e o barco flutuar. */
export const DURACAO_DO_BARCO_MS = 1900
/** Sem a resposta do host neste tempo, o gesto é pedido de novo; depois de tantas vezes, a tela volta ao que ele diz. */
const ESPERA_DO_HOST_MS = 900
const PEDIDOS_MAX = 4

export function BaseDoBarco() {
  return (
    <div className="qpz__arte">
      <img src={urlDoBarco('fundo', 'base')} alt="" draggable={false} />
    </div>
  )
}

export interface AcoesDoBarco {
  onMaterial: (vagaId: string, obra: ObraDoBarco) => void
  /** Sem nada na mão: tudo o que a obra pede e a pessoa tem. */
  onTudo: (obra: ObraDoBarco) => void
  onPegarDeVolta: (obra: ObraDoBarco) => void
  onTrabalhar: (obra: ObraDoBarco, ate: number) => void
  onExaminar: (lugar: AvariaDoBarco) => void
  /** O item escolhido na mochila. */
  naMao: { vagaId: string; nome: string } | null
}

export interface PropsDoPainelDoBarco {
  barco: BarcoNaVista
  resolvido: boolean
  eu?: string
  /** Ausentes = só para ver (o editor e a miniatura). */
  acoes?: AcoesDoBarco
  teclado?: RefObject<TecladoDoControle | null>
}

function estiloDaCamada(barco: BarcoNaVista['barco'], { nome, eixo, giro = 0, dx = 0, dy = 0, mostra, parte, janela }: CamadaNoBarco): CSSProperties {
  const { camadas, pivos } = medidasDo(barco)
  const caixa = camadas[nome]
  if (caixa === undefined) return { display: 'none' }
  const lugar = eixo === undefined ? noLugar(caixa) : noLugarComEixo(caixa, pivos[eixo])
  const mexe = giro !== 0 || dx !== 0 || dy !== 0 || eixo !== undefined || parte !== undefined
  const recorte = janela ?? (mostra === undefined ? undefined : nascendo(mostra.de, mostra.quanto))
  return { ...lugar, ...(mexe ? { transform: andando(dx, dy, giro) } : {}), ...(recorte === undefined ? {} : { clipPath: recorte }) }
}

/** O casco na tinta escolhida. A pintura é um canvas já pronto: aqui só se copia. */
function Casco({ barco, tela, estilo }: { barco: BarcoNaVista['barco']; tela: HTMLCanvasElement | null; estilo: CSSProperties }) {
  const papel = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const el = papel.current
    if (el === null || tela === null) return
    el.width = tela.width
    el.height = tela.height
    el.getContext('2d')?.drawImage(tela, 0, 0)
  }, [tela])
  return tela === null ? <img className="qpz-bc__camada" src={urlDoBarco(barco, 'casco')} alt="" draggable={false} style={estilo} /> : <canvas ref={papel} className="qpz-bc__camada" style={estilo} />
}

/** Onde fica a cabeça de cada prego ou rebite; as outras obras não deixam nenhuma. */
function pregosDa(obra: ObraDoBarco, pontos: readonly Ponto[]): readonly Ponto[] {
  if (obra === 'casco' || obra === 'cabine' || obra === 'reforco') return pontos
  // Os dois primeiros passos da figura são trazê-la do gancho.
  return obra === 'figura' ? pontos.slice(2) : []
}

/** O que o gesto já deixou no barco: os pregos batidos, a costura, o piche, o cabo. */
function Feito({ barco, obra, passos }: { barco: BarcoNaVista['barco']; obra: ObraDoBarco; passos: number }) {
  if (passos === 0) return null
  const pontos = pontosDaObra(barco, obra).slice(0, passos)
  const pregos = pregosDa(obra, pontos)
  if (pregos.length > 0) return pregos.map(({ x, y }, i) => <img key={i} className="qpz-bc__prego" src={urlDoMaterial('cabecaDoPrego')} alt="" draggable={false} style={noLugar([x - 11, y - 11, 22, 22])} />)
  if (obra !== 'vela' && obra !== 'conves' && obra !== 'amarras' && obra !== 'velaMaior') return null
  // A adriça desce esticada do alto do mastro até onde a mão a deixou.
  const linha = obra === 'velaMaior' ? [{ x: pontos[0].x, y: medidasDo(barco).medidas.topo + 40 }, ...pontos.slice(-1)] : pontos
  const traco = linha.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  return (
    <svg className="qpz-bc__traco" viewBox="0 0 1600 1000" data-obra={obra} aria-hidden="true">
      <polyline points={traco} className="qpz-bc__traco-fundo" />
      <polyline points={traco} />
    </svg>
  )
}

/** O halo da lanterna acesa, em volta do vidro. */
function luzDaLanterna(barco: BarcoNaVista['barco']): CantoETamanho {
  const { x, y } = lugarDaObra(barco, 'lanterna')
  return [x - 95, y - 95, 190, 190]
}

const contaDo = ({ nome, quantidade, posto }: MaterialNaVista): string => (nome === null || quantidade === null ? 'Um material que ninguém descobriu' : `${nome} ${Math.min(posto, quantidade)} de ${quantidade}`)

/** A peça pendurada no gancho da talha. */
function Alca({ largura, topo }: { largura: number; topo: number }) {
  const lado = largura * 0.36
  return (
    <svg className="qpz-bc__traco qpz-bc__alca" viewBox="0 0 1600 1000" aria-hidden="true">
      <polyline points={`${GANCHO.x - lado},${topo + 6} ${GANCHO.x},${GANCHO.y} ${GANCHO.x + lado},${topo + 6}`} />
    </svg>
  )
}

function Material({ material, imagem }: { material: MaterialNaVista; imagem?: string }) {
  const completo = material.quantidade !== null && material.posto >= material.quantidade
  return (
    <li className={classes('qpz-bc__material', completo && 'is-completo')}>
      <span className="qpz-bc__icone" aria-hidden="true">
        {imagem !== undefined && imagem !== '' ? <img src={imagem} alt="" draggable={false} /> : (material.nome?.slice(0, 1) ?? '?')}
      </span>
      <span>{material.nome === null ? 'Algo que ainda não se sabe' : contaDo(material)}</span>
    </li>
  )
}

/** A frase do último feito: é o recado de quem está do outro lado da mesa. */
function relatoDe({ ultima }: BarcoNaVista, eu: string | undefined): string {
  if (ultima === null) return ''
  const quem = ultima.por === '' || ultima.por === eu ? 'Você' : ultima.por
  const obra = NOME_DA_OBRA[ultima.obra]
  switch (ultima.fez) {
    case 'material':
      return `${quem} pôs material. ${obra}.`
    case 'tirou':
      return `${quem} devolveu o material. ${obra}.`
    case 'passo':
      return `${quem} está trabalhando. ${obra}.`
    case 'pronta':
      return `${quem} terminou. ${obra}: pronto.`
    case 'achou':
      return `${quem} achou um estrago. ${obra}.`
    case 'nada': {
      const lugar = Object.entries(NOME_DO_LUGAR).find(([id]) => id === ultima.obra)?.[1] ?? 'o barco'
      return `${quem} examinou ${lugar}. Nada quebrado ali.`
    }
  }
}

function tituloDaFolha({ modo, obras, quantas, porOlhar }: BarcoNaVista): string {
  if (modo === 'reparar') return obras.length === 0 && porOlhar !== undefined ? 'Nada quebrado à vista' : 'O que consertar'
  return quantas < obras.length ? `Escolham ${quantas} de ${obras.length}` : 'O que fazer no barco'
}

export function PainelDoBarco({ barco, resolvido, eu, acoes, teclado }: PropsDoPainelDoBarco) {
  const { obras } = barco
  const interativo = acoes !== undefined && !resolvido
  const naMao = interativo ? acoes.naMao : null
  const daMesa = useImagemDaMesa()
  /** A mesma ordem da mochila: a imagem que o mestre pôs no item, o desenho do estaleiro e, sem nenhum, a letra. */
  const imagemDo = ({ arte, imagem }: MaterialNaVista): string | undefined => daMesa(imagem ?? null) ?? (arte === null ? undefined : urlDoMaterial(arte))

  // Todos os desenhos de material, desde a abertura: o do estrago achado depois não pisca vazio, e o pedido não conta qual é.
  useEffect(trazerDesenhosDosMateriais, [])

  // ---------------------------------------------------------------- o passo vai na hora; o host confirma
  const [aCaminho, setACaminho] = useState<{ obra: ObraDoBarco; passos: number; pedidos: number } | null>(null)
  const doHost = (id: ObraDoBarco): number => obras.find((obra) => obra.id === id)?.passos ?? 0
  if (aCaminho !== null && doHost(aCaminho.obra) >= aCaminho.passos) setACaminho(null)
  const passosDe = (id: ObraDoBarco): number => Math.max(doHost(id), aCaminho?.obra === id ? aCaminho.passos : 0)
  const onTrabalhar = acoes?.onTrabalhar
  const pedir = useRef(onTrabalhar)
  useEffect(() => {
    pedir.current = onTrabalhar
  })
  useEffect(() => {
    if (aCaminho === null || aCaminho.pedidos === 0) return
    const { obra, passos, pedidos } = aCaminho
    const volta = window.setTimeout(() => {
      if (pedidos >= PEDIDOS_MAX) {
        setACaminho(null)
        return
      }
      pedir.current?.(obra, passos)
      setACaminho({ obra, passos, pedidos: pedidos + 1 })
    }, ESPERA_DO_HOST_MS)
    return () => window.clearTimeout(volta)
  }, [aCaminho])

  const aberta = ({ id, por }: ObraNaVista): boolean => interativo && por === undefined && passosDe(id) < GESTO_DA_OBRA[id].passos
  const [escolhida, setEscolhida] = useState<ObraDoBarco | null>(null)
  const prontas = obras.filter((obra) => aberta(obra) && comMaterial(obra.materiais))
  const mexendo = (prontas.find(({ id }) => id === escolhida) ?? prontas[0])?.id ?? null
  const comAFolhaAberta = obras.length <= 3 || resolvido ? null : (obras.find(({ id }) => id === escolhida)?.id ?? mexendo)
  // A lista rola quando há muitas obras: a que abriu fica inteira à vista, com o pedido do gesto.
  const lista = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const quadro = lista.current
    const item = quadro?.querySelector(`[data-obra="${comAFolhaAberta}"]`)
    if (quadro === null || !item) return
    const [fora, dentro] = [quadro.getBoundingClientRect(), item.getBoundingClientRect()]
    if (dentro.bottom > fora.bottom) quadro.scrollTop += dentro.bottom - fora.bottom
    else if (dentro.top < fora.top) quadro.scrollTop -= fora.top - dentro.top
  }, [comAFolhaAberta, prontas.length])

  const andar = (obra: ObraDoBarco, passos: number, manda: boolean) => {
    if (acoes === undefined) return
    tocarSomDoBarco(somDoPasso(obra, passos))
    setACaminho({ obra, passos, pedidos: manda ? 1 : 0 })
    if (manda) acoes.onTrabalhar(obra, passos)
  }
  const tocar = (obra: ObraNaVista) => {
    if (naMao !== null && acoes !== undefined && obra.por === undefined) acoes.onMaterial(naMao.vagaId, obra.id)
    else setEscolhida(obra.id)
  }
  /** Na folha o nome só abre a obra; no barco, tocar na parte também leva o material. O que ninguém descobriu não vai assim. */
  const tocarNoBarco = (obra: ObraNaVista) => {
    tocar(obra)
    if (naMao === null && obra.materiais.some(({ quantidade, posto }) => quantidade !== null && posto < quantidade)) acoes?.onTudo(obra.id)
  }
  /** O item da mão tem o nome de algo que falta aqui; sem certeza, toda obra aberta serve de alvo. */
  const pede = (obra: ObraNaVista): boolean => naMao !== null && obra.materiais.some(({ nome, quantidade, posto }) => nome === naMao.nome && (quantidade === null || posto < quantidade))
  const algumaPede = obras.some((obra) => aberta(obra) && pede(obra))
  const eAlvo = (obra: ObraNaVista): boolean => naMao !== null && aberta(obra) && !comMaterial(obra.materiais) && (!algumaPede || pede(obra))

  // ---------------------------------------------------------------- a peça vai com a mão, sem desenhar o painel de novo
  const quadro = useRef<HTMLDivElement>(null)
  const carga = useRef<{ el: HTMLElement; passos: number; pegou: Ponto; antes: { transform: string; clipPath: string } } | null>(null)
  const levar = (obra: ObraDoBarco, passos: number, mao: Ponto | null) => {
    const levando = carga.current
    if (levando !== null && (mao === null || levando.passos !== passos)) {
      delete levando.el.dataset.naMao
      // Largou no meio: ela volta para onde esperava. Chegou: o lugar novo vem do próximo desenho do painel.
      if (mao === null) Object.assign(levando.el.style, levando.antes)
      carga.current = null
    }
    if (mao === null) return
    const pegou = carga.current?.pegou ?? mao
    const agora = naMaoAgora(barco.barco, obra, passos, pegou, mao, pontosDaObra(barco.barco, obra))
    if (agora === null) return
    if (carga.current === null) {
      const el = quadro.current?.querySelector<HTMLElement>(agora.parte === null ? '[data-camada="vela-maior"]:not(.is-sombra)' : `[data-da-obra="${obra}"][data-parte="${agora.parte}"]`)
      if (el === null || el === undefined) return
      el.dataset.naMao = ''
      carga.current = { el, passos, pegou, antes: { transform: el.style.transform, clipPath: el.style.clipPath } }
    }
    if (agora.parte === null) carga.current.el.style.clipPath = agora.clipPath
    else carga.current.el.style.transform = agora.transform
  }

  // ---------------------------------------------------------------- o som do que voltou do host
  const { ultima } = barco
  const chaveDoFeito = ultima === null ? '' : `${ultima.fez}|${ultima.obra}|${ultima.por}|${obras.map(({ passos, materiais }) => `${passos}:${materiais.map(({ posto }) => posto).join('.')}`).join(',')}|${resolvido ? 1 : 0}`
  const feitoAntes = useRef(chaveDoFeito)
  useLayoutEffect(() => {
    const antes = feitoAntes.current
    feitoAntes.current = chaveDoFeito
    if (acoes === undefined || antes === chaveDoFeito || ultima === null) return
    if (ultima.fez === 'material') tocarSomDoBarco('poe')
    else if (ultima.fez === 'pronta') tocarSomDoBarco('pronta')
    else if (ultima.fez === 'achou' || ultima.fez === 'nada') tocarSomDoBarco(ultima.fez)
    // O passo de outra pessoa também se ouve; o meu já tocou na mão.
    else if (ultima.fez === 'passo' && ultima.por !== eu) tocarSomDoBarco(somDoPasso(ultima.obra, passosDe(ultima.obra)))
    if (resolvido) tocarSomDoBarco('agua')
    // `chaveDoFeito` resume o que voltou: a mesma vista repetida pela rede não toca de novo.
  }, [chaveDoFeito, resolvido, eu])

  // ---------------------------------------------------------------- o Esc no meio do risco solta a mão, e não fecha o puzzle
  const soltar = useRef<(() => boolean) | null>(null)
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => {
      if (evento.key !== 'Escape' || soltar.current?.() !== true) return false
      evento.preventDefault()
      return true
    }
    return () => {
      teclado.current = null
    }
  }, [teclado])

  const painel = useRef<HTMLDivElement>(null)
  const foco = useFocoQueVolta(painel)

  const camadas = camadasDoBarco(barco, passosDe)
  const { pronto, demora } = useImagensDoBarco(barco.barco, [...new Set(camadas.map(({ nome }) => nome))])
  const casco = useCascoPintado(barco.barco, barco.corpo, barco.faixa)
  if (!pronto || (casco.tela === null && !casco.falhou)) {
    return (
      <div className="qpz-bc">
        <p className="qpz-bc__carregando" role="status">
          {demora ? 'Trazendo o barco. As imagens estão demorando a chegar.' : 'Trazendo o barco'}
        </p>
      </div>
    )
  }

  const relato = acoes === undefined ? '' : relatoDe(barco, eu)
  return (
    <div ref={painel} {...foco} className={classes('qpz-bc', resolvido && 'is-resolvido', naMao !== null && 'is-com-material')} data-barco={barco.barco} data-modo={barco.modo}>
      <div ref={quadro} className="qpz-bc__barco">
        {camadas.map((camada) => {
          const estilo = estiloDaCamada(barco.barco, camada)
          const chave = camada.sombra === true ? `${camada.nome}-sombra` : `${camada.nome}-${camada.parte ?? 'inteira'}`
          if (camada.nome === 'casco') return <Casco key={chave} barco={barco.barco} tela={casco.tela} estilo={estilo} />
          return <img key={chave} className={classes('qpz-bc__camada', camada.sombra && 'is-sombra', camada.apagada && 'is-apagada')} data-camada={camada.nome} data-da-obra={camada.parte === undefined ? undefined : camada.nome} data-parte={camada.parte} src={urlDoBarco(barco.barco, camada.nome)} alt="" draggable={false} style={estilo} />
        })}
        {camadas.map(({ nome, parte, alca }) => (alca === undefined ? null : <Alca key={`${nome}-${parte}`} {...alca} />))}
        {obras.some(({ id, por }) => id === 'lanterna' && por !== undefined) && <span className="qpz-bc__luz" style={noLugar(luzDaLanterna(barco.barco))} />}
        {obras.map(({ id, por }) => (por === undefined ? <Feito key={id} barco={barco.barco} obra={id} passos={passosDe(id)} /> : null))}
      </div>
      <img className="qpz-bc__agua" src={urlDoBarco('fundo', 'agua')} alt="" draggable={false} style={noLugar(AGUA)} />

      {interativo && (
        <div role="group" aria-label="O barco">
          {obras.filter((obra) => aberta(obra) && obra.id !== mexendo).map((obra) => {
            const onde = lugarDaObra(barco.barco, obra.id)
            const falta = obra.materiais.find(({ quantidade, posto }) => quantidade === null || posto < quantidade)
            const icone = falta === undefined ? undefined : imagemDo(falta)
            return (
              <button
                key={obra.id}
                type="button"
                className={classes('qpz-bc__alvo', eAlvo(obra) && 'is-alvo', escolhida === obra.id && 'is-escolhida')}
                style={noLugar([onde.x - LADO_DO_ALVO / 2, onde.y - LADO_DO_ALVO / 2, LADO_DO_ALVO, LADO_DO_ALVO])}
                data-alvo="obra"
                data-obra={obra.id}
                aria-label={`${NOME_DA_OBRA[obra.id]}: ${falta === undefined ? GESTO_DA_OBRA[obra.id].pedido : `falta ${contaDo(falta)}`}`}
                onClick={() => tocarNoBarco(obra)}
              >
                <span aria-hidden="true">{falta === undefined ? <Martelo /> : icone !== undefined ? <img src={icone} alt="" draggable={false} /> : (falta.nome?.slice(0, 1) ?? '?')}</span>
              </button>
            )
          })}
          {(barco.porOlhar ?? []).map((lugar) => {
            const onde = lugarDaObra(barco.barco, lugar)
            return (
              <button key={lugar} type="button" className="qpz-bc__lupa" style={noLugar([onde.x - LADO_DO_ALVO / 2, onde.y - LADO_DO_ALVO / 2, LADO_DO_ALVO, LADO_DO_ALVO])} data-lugar={lugar} aria-label={`Examinar ${NOME_DO_LUGAR[lugar]}`} title={`Examinar ${NOME_DO_LUGAR[lugar]}`} onClick={() => acoes.onExaminar(lugar)}>
                <span aria-hidden="true">
                  <Lupa />
                </span>
              </button>
            )
          })}
          {mexendo !== null && <GestoDaObra key={mexendo} barco={barco.barco} obra={mexendo} passos={passosDe(mexendo)} aoAndar={(passos, manda) => andar(mexendo, passos, manda)} aoLevar={(passos, mao) => levar(mexendo, passos, mao)} soltar={soltar} />}
        </div>
      )}

      <section className="qpz-bc__folha" style={noLugar(FOLHA)} aria-label={tituloDaFolha(barco)}>
        <h2>{tituloDaFolha(barco)}</h2>
        <ul ref={lista} className="qpz-bc__obras">
          {obras.map((obra) => {
            const { id, por, materiais } = obra
            const naLista = comAFolhaAberta === null || comAFolhaAberta === id
            const completo = comMaterial(materiais)
            const passos = passosDe(id)
            const { pedido, passos: total } = GESTO_DA_OBRA[id]
            const daParaPegar = aberta(obra) && passos === 0 && materiais.some(({ posto }) => posto > 0)
            return (
              <li key={id} className={classes('qpz-bc__obra', por !== undefined && 'is-pronta', eAlvo(obra) && 'is-alvo', mexendo === id && 'is-mexendo')} data-alvo="obra" data-obra={id} aria-disabled={!aberta(obra) || undefined}>
                <button type="button" className="qpz-bc__nome" aria-expanded={por === undefined ? naLista : undefined} aria-disabled={!interativo || por !== undefined || undefined} onClick={() => interativo && tocar(obra)}>
                  <span>{NOME_DA_OBRA[id]}</span>
                  {por !== undefined && <Certo />}
                </button>
                {obra.soNoDesenho === true && <p className="qpz-bc__enfeite">Só no desenho</p>}
                {por !== undefined ? (
                  por !== '' && <p className="qpz-bc__por">por {por}</p>
                ) : naLista ? (
                  <>
                    <ul className="qpz-bc__materiais">
                      {materiais.map((material, i) => (
                        <Material key={i} material={material} imagem={imagemDo(material)} />
                      ))}
                    </ul>
                    {completo && interativo && (
                      <p className="qpz-bc__pedido">
                        {pedido}
                        <b>
                          {passos} de {total}
                        </b>
                      </p>
                    )}
                    {daParaPegar && (
                      <button type="button" className="qpz-bc__volta" onClick={() => acoes?.onPegarDeVolta(id)}>
                        Devolver o material
                      </button>
                    )}
                  </>
                ) : (
                  <ul className="qpz-bc__resumo">
                    {materiais.map((material, i) => {
                      const imagem = imagemDo(material)
                      return (
                        <li key={i} aria-label={contaDo(material)}>
                          <span className="qpz-bc__icone" aria-hidden="true">
                            {imagem !== undefined ? <img src={imagem} alt="" draggable={false} /> : (material.nome?.slice(0, 1) ?? '?')}
                          </span>
                          <span aria-hidden="true">{material.quantidade === null ? '?' : `${Math.min(material.posto, material.quantidade)} de ${material.quantidade}`}</span>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
        {barco.porOlhar !== undefined && interativo && (barco.aindaFalta === true || obras.length === 0) && <p className="qpz-bc__falta">{obras.length === 0 ? 'Examinem o barco, parte por parte.' : 'O barco ainda não está inteiro. Falta um estrago que ninguém achou.'}</p>}
        <p className="qpz-bc__relato" aria-live="polite">
          {relato}
        </p>
      </section>
    </div>
  )
}

const Martelo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20l8.5-8.5M10 6.5l4-3 6.5 6.5-3 4z" />
  </svg>
)
const Lupa = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
    <circle cx="10.5" cy="10.5" r="5.5" />
    <path d="M15 15l5 5" />
  </svg>
)
const Certo = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Pronto">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)
