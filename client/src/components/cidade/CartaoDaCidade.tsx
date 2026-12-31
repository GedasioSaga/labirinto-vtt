import { useDeferredValue, useEffect, useMemo, useRef } from 'react'
import { casasAbertas } from '../../regras/cidade/abertas'
import { CASAS_PARA_ENCHER, QUANTAS_RUAS_GRANDES, QUANTOS_BAIRROS, TAMANHO_DA_PRONTA, TRACADOS } from '../../regras/cidade/pronta/escolhas'
import { bairrosEmTexto, casasEmTexto, monumentosEmTexto, oQueSaiEmTexto } from '../../regras/cidade/emTexto'
import { TIPOS_DE_CIDADE } from '../../regras/cidade/mar/escolhas'
import { PALETAS } from '../../regras/cidade/modelos'
import { NOME_DA_BRANCA, brancaEAzul } from '../../regras/cidade/pronta/brancaEAzul'
import { ficaNoLugarDela, lugarDaCidade, type LugarDaCidade } from '../../regras/cidade/pronta/lugar'
import { plantaDaCidade } from '../../regras/cidade/pronta/planta'
import { casasDoBotao, comecarVazio, pararAObra, perguntaDeAgora, sementeDaProxima, useObraDaCidade, type PerguntaDaCidade } from '../../stores/cidade/obra'
import { erguerABranca, erguerACidade } from '../../stores/cidade/fazerACidade'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { BotaoDaCidade, EscolhasDaCidade, PaletaDoBairro } from '../../types/mapa/cidade'
import type { TipoComMar } from '../../types/mapa/cidadeDoMar'
import { CollapsibleSection } from '../CollapsibleSection'
import { PontosTuristicos } from '../lugares/PontosTuristicos'
import { Toggle } from '../Toggle'
import { Cabeca } from './Cabeca'
import { Escolha } from './Escolha'
import { EscolhasDaCosta } from './EscolhasDaCosta'
import { EscolhasDasCasas } from './EscolhasDasCasas'
import { EscolhasDasIlhas } from './EscolhasDasIlhas'
import { EscolhasDasLuzes } from './EscolhasDasLuzes'
import { EscolhasDoImperio, ImperiosProntos } from './EscolhasDoImperio'
import { EscolhasDaAguaDentro } from './EscolhasDaAguaDentro'
import { CidadesProntas, EmVoltaEPorDentro, EscolhasDoFormato } from './EscolhasDoFormato'
import { EscolhasDosMoinhos } from './EscolhasDosMoinhos'
import { EscolhasDoTerreno } from './EscolhasDoTerreno'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { QuadroDosBairros } from './QuadroDosBairros'
import { Regua } from './Regua'
import { Semente } from './Semente'

/**
 * O CARTÃO DA CIDADE INTEIRA (P35), o primeiro da ferramenta Cidade: o tipo, os botões que a fazem na hora e, só depois, as escolhas em detalhe
 * (31/12/2026: os botões ficavam no fim da rolagem e ninguém os achava). O tamanho a que o mapa vai aparece antes do clique, em cada botão;
 * enquanto os bairros nascem, a barra e o Parar ficam no lugar do Encher.
 */

const milhar = (n: number): string => n.toLocaleString('pt-BR')
const lados = (largura: number, altura: number): string => `${milhar(largura)} × ${milhar(altura)}`

const UMA_CAPITAL = 'Um mapa tem uma capital só, e já há uma aqui.'

/** O que o clique no botão vai fazer com o mapa. */
function oQueVaiAcontecer(map: MapData, casas: number, lugar: LugarDaCidade): string {
  if (lugar.tipo === 'perguntar') return `${lugar.umaCapital === true ? UMA_CAPITAL : 'Não cabe ao lado da cidade que está aqui.'} Antes de trocar, a pergunta aparece.`
  if (lugar.tipo === 'semLugar') return lugar.porCausaDe === 'imagem' ? 'Não cabe ao lado da imagem de fundo.' : 'Não cabe ao lado do que já está no mapa.'
  const cabem = lugar.casas < casas ? `Aqui cabem ${milhar(lugar.casas)}. ` : ''
  const daQueSai = ficaNoLugarDela(map, lugar) ? 'A nova fica no lugar da que está aqui. ' : 'A que está aqui sai, e a nova nasce ao lado do que você fez. '
  const onde = lugar.sai !== 'nada' ? daQueSai : map.cidade === undefined ? '' : 'A nova nasce ao lado da que está aqui. '
  const tamanho = lugar.largura === map.width && lugar.altura === map.height ? `O mapa continua com ${lados(map.width, map.height)} quadrados.` : `O mapa vai de ${lados(map.width, map.height)} para ${lados(lugar.largura, lugar.altura)} quadrados.`
  return `${cabem}${onde}${tamanho}`
}

/** Onde a cidade deste botão nasceria agora. Só refaz a conta com o que ela lê: a ficha que anda não a refaz. */
function useLugarDoBotao(botao: BotaoDaCidade, escolhas: EscolhasDaCidade): { readonly frase: string; readonly casas: number } {
  const map = useMapStore((s) => s.map)
  const semente = useObraDaCidade(sementeDaProxima)
  const { cidade, floor, walls, width, height, grid, background, aguas, props, regions, drawings } = map
  return useMemo(() => {
    const pedidas = casasDoBotao(escolhas, botao)
    const lugar = lugarDaCidade(map, pedidas, escolhas, false, semente)
    return { frase: oQueVaiAcontecer(map, pedidas, lugar), casas: lugar.tipo === 'nasce' ? lugar.casas : pedidas }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botao, escolhas, semente, cidade, floor, walls, width, height, grid, background, aguas, props, regions, drawings])
}

/** O que o clique no botão faz com o mapa. Cada frase é contada à parte e depois da régua: um arquipélago de milhares de casas não prende a mão. */
function OQueVai({ id, botao, escolhas, antes = '', depois = '' }: { readonly id: string; readonly botao: BotaoDaCidade; readonly escolhas: EscolhasDaCidade; readonly antes?: string; readonly depois?: string }) {
  const { frase } = useLugarDoBotao(botao, useDeferredValue(escolhas))
  return <p className="lb-field__hint lb-field__hint--fixa" id={id}>{`${antes}${frase}${depois}`}</p>
}

function BotaoDaBranca({ tipo, escolhas }: { readonly tipo: TipoComMar; readonly escolhas: EscolhasDaCidade }) {
  const dela = useMemo(() => brancaEAzul(escolhas, tipo), [escolhas, tipo])
  return (
    <>
      <button type="button" className="lb-btn lb-btn--primary lb-btn--block" aria-describedby="lb-cidade-branca-vai" onClick={() => erguerABranca(tipo)}>{NOME_DA_BRANCA[tipo]}</button>
      <OQueVai id="lb-cidade-branca-vai" botao="pronta" escolhas={dela} antes="Nasce pronta, e as escolhas dela vão para os controles daqui. " />
    </>
  )
}

function Erguendo({ feitas, total }: { readonly feitas: number; readonly total: number }) {
  const parar = useRef<HTMLButtonElement>(null)
  // O botão Encher, que tinha o foco, deu lugar a este.
  // Sem rolar: quem clicou num desenho lá em cima continua vendo o desenho.
  useEffect(() => parar.current?.focus({ preventScroll: true }), [])
  return (
    <div className="lb-cidade-obra">
      <p className="lb-label lb-cidade-titulo">
        Enchendo
        <output>{`${milhar(feitas)} de ${milhar(total)}`}</output>
      </p>
      <div className="lb-cidade-barra" role="progressbar" aria-label="Casas prontas" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(feitas, total)}>
        <span style={{ transform: `scaleX(${Math.min(1, feitas / total)})` }} />
      </div>
      <button ref={parar} type="button" className="lb-btn lb-btn--block" onClick={pararAObra}>Parar</button>
    </div>
  )
}

function Pergunta({ botao, sai, semente, nosPontos, umaCapital }: PerguntaDaCidade) {
  const porque = umaCapital === true ? UMA_CAPITAL
    : nosPontos === true ? 'Você mudou algo num ponto turístico desta cidade, e ele sai com ela.'
      : semente === undefined ? 'Não cabe ao lado.' : 'Você mudou esta cidade, e refazer apaga essas mudanças.'
  const fica = sai.abertas > 0 ? 'As fichas, as outras salas e os objetos fora das casas abertas ficam.' : sai.pontos > 0 ? 'As fichas, as outras salas e os outros objetos ficam.' : 'Salas, fichas e objetos ficam.'
  const deixar = useRef<HTMLButtonElement>(null)
  useEffect(() => deixar.current?.focus(), [])
  return (
    <div className="lb-cidade-pergunta" role="alertdialog" aria-labelledby="lb-cidade-pergunta-texto">
      <p id="lb-cidade-pergunta-texto">{`${porque} Trocar a cidade que está aqui? Saem ${oQueSaiEmTexto(sai)}. ${fica}`}</p>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => erguerACidade(botao, true, semente)}>Trocar a cidade</button>
      <button ref={deixar} type="button" className="lb-btn lb-btn--block" onClick={() => useObraDaCidade.getState().largarAPergunta()}>Deixar como está</button>
    </div>
  )
}

/** As cores que os bairros revezam: quantas o mestre quiser, e pelo menos uma. */
function CoresDosTelhados({ valor, aoMudar }: { readonly valor: readonly PaletaDoBairro[]; readonly aoMudar: (cores: readonly PaletaDoBairro[]) => void }) {
  return (
    <div className="lb-field" role="group" aria-labelledby="lb-cidade-cores-titulo">
      <p className="lb-label lb-cidade-titulo" id="lb-cidade-cores-titulo">
        Cores dos telhados
        <output>{valor.length === PALETAS.length ? 'Todas' : valor.length === 1 ? PALETAS.find((p) => p.id === valor[0])?.nome : `${valor.length} cores`}</output>
      </p>
      <div className="lb-cidade-cores">
        {PALETAS.map(({ id, nome, tons }) => {
          const marcada = valor.includes(id)
          return (
            <button
              key={id}
              type="button"
              className="lb-cidade-cor"
              aria-pressed={marcada}
              aria-label={nome}
              title={nome}
              disabled={marcada && valor.length === 1}
              onClick={() => aoMudar(PALETAS.map((p) => p.id).filter((cor) => (cor === id ? !marcada : valor.includes(cor))))}
            >
              <span className="lb-cidade-cor__tons" aria-hidden="true">{tons.slice(0, 4).map(([, cor], i) => <span key={i} style={{ background: cor }} />)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

const MURALHAS = [{ valor: 0, nome: 'Nenhuma' }, { valor: 1, nome: 'Uma' }, { valor: 2, nome: 'Duas' }] as const // as const: os valores são os do tipo das escolhas

/** A régua que também pode ficar por conta do programa começa um passo antes do menor número. */
const semNumero = (minimo: number): number => minimo - 1

/**
 * O que a régua pedida dá em cada botão: a cidade pequena não tem lugar para vinte bairros, e a grade só tem linhas inteiras. A conta é a
 * da própria planta.
 */
function oQueSaiDasReguas(escolhas: EscolhasDaCidade, semente: number, daPronta: number, doEncher: number): { readonly bairros: string; readonly ruas: string } {
  const [pronta, encher] = [daPronta, doEncher].map((n) => plantaDaCidade(n, escolhas, semente))
  const emTexto = (daPronta: number, doEncher: number): string => `Outra cidade pronta: ${daPronta}. Encher: ${doEncher}.`
  return { bairros: emTexto(pronta.bairros.length, encher.bairros.length), ruas: emTexto(pronta.ruasGrandes, encher.ruasGrandes) }
}

/** As réguas da cidade murada. A com mar não as tem: a costa e as ilhas dizem quantos bairros cabem. */
function EscolhasDaMurada({ escolhas, mudar }: { readonly escolhas: EscolhasDaCidade; readonly mudar: (muda: Partial<EscolhasDaCidade>) => void }) {
  const semente = useObraDaCidade(sementeDaProxima)
  const [{ casas: pronta }, { casas: encher }] = [useLugarDoBotao('pronta', escolhas), useLugarDoBotao('encher', escolhas)]
  const vaoSair = useMemo(() => oQueSaiDasReguas(escolhas, semente, pronta, encher), [escolhas, semente, pronta, encher])
  const automatico = (minimo: number, dizer: (n: number) => string) => (v: number): string => (v < minimo ? 'Automático' : dizer(v))
  const ouNulo = (minimo: number, v: number): number | null => (v < minimo ? null : v)
  const { minimo: menosBairros, maximo: maisBairros } = QUANTOS_BAIRROS
  const { minimo: menosRuas, maximo: maisRuas } = QUANTAS_RUAS_GRANDES
  return (
    <>
      <Regua id="lb-cidade-pronta" rotulo="Tamanho da cidade pronta" limites={[TAMANHO_DA_PRONTA.minimo, TAMANHO_DA_PRONTA.maximo]} passo={50} dizer={casasEmTexto} valor={escolhas.tamanhoDaPronta} aoMudar={(tamanhoDaPronta) => mudar({ tamanhoDaPronta })} />
      <Escolha rotulo="Traçado" opcoes={TRACADOS} valor={escolhas.tracado} aoEscolher={(tracado) => mudar({ tracado })} />
      <Regua id="lb-cidade-bairros" rotulo="Bairros" limites={[semNumero(menosBairros), maisBairros]} passo={1} dizer={automatico(menosBairros, bairrosEmTexto)} valor={escolhas.bairros ?? semNumero(menosBairros)} aoMudar={(v) => mudar({ bairros: ouNulo(menosBairros, v) })} />
      <p className="lb-field__hint lb-field__hint--fixa">{vaoSair.bairros}</p>
      <Regua id="lb-cidade-ruas-grandes" rotulo="Ruas grandes" limites={[semNumero(menosRuas), maisRuas]} passo={1} dizer={automatico(menosRuas, String)} valor={escolhas.ruasGrandes ?? semNumero(menosRuas)} aoMudar={(v) => mudar({ ruasGrandes: ouNulo(menosRuas, v) })} />
      <p className="lb-field__hint lb-field__hint--fixa">{vaoSair.ruas}</p>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Muralha</p>
        <GrupoDeEscolha rotulo="Muralha" className="lb-cidade-opcoes" opcaoClassName="lb-cidade-opcao" opcoes={MURALHAS} valor={escolhas.muralhas} aoEscolher={(muralhas) => mudar({ muralhas })} />
      </div>
    </>
  )
}

function EscolhasDaCidadeInteira() {
  const escolhas = useObraDaCidade((s) => s.escolhas)
  const mudar = useObraDaCidade((s) => s.mudarEscolhas)
  return (
    <CollapsibleSection id="cidade-escolhas" title="Escolhas da cidade" defaultOpen={false} headingLevel={3} lazy>
      {/* Com formato, a forma, os bairros e as praças são os dos blocos dele, e a cor é a da cara de cada bairro. */}
      {escolhas.tipo === undefined && escolhas.formato === undefined && <EscolhasDaMurada escolhas={escolhas} mudar={mudar} />}
      {escolhas.estilo === undefined && escolhas.tipo !== 'imperio' && escolhas.formato === undefined && <CoresDosTelhados valor={escolhas.telhados} aoMudar={(telhados) => mudar({ telhados })} />}
      {/* Na capital, quem mora no bairro dá a distância, e no meio dela está o palácio. */}
      {escolhas.tipo !== 'imperio' && escolhas.formato === undefined && (
        <>
          <Regua id="lb-cidade-juntas" rotulo="Distância entre as casas" menos="Espaçadas" mais="Juntas" valor={escolhas.juntas} aoMudar={(juntas) => mudar({ juntas })} />
          <div className="lb-field"><Toggle label="Praça no centro" checked={escolhas.praca} onChange={(praca) => mudar({ praca })} /></div>
        </>
      )}
      <div className="lb-field"><Toggle label="Campo em volta" checked={escolhas.campo} onChange={(campo) => mudar({ campo })} /></div>
    </CollapsibleSection>
  )
}

export function CartaoDaCidade() {
  const map = useMapStore((s) => s.map)
  const { escolhas, obra, mudarEscolhas, mudarTipo, pergunta: feita } = useObraDaCidade()
  const encher = useRef<HTMLButtonElement>(null)
  const erguia = useRef(false)
  const { casas, tipo } = escolhas
  const { cidade } = map
  const pronta = cidade?.pronta
  const pergunta = perguntaDeAgora(feita, map)
  useEffect(() => {
    // Acabou: o foco que estava no Parar volta para o Encher.
    if (obra === null && erguia.current && (document.activeElement === null || document.activeElement === document.body)) encher.current?.focus({ preventScroll: true })
    erguia.current = obra !== null
  }, [obra])
  const quantas = (cidade?.casas.length ?? 0) + casasAbertas(map).length
  const ocupado = obra !== null
  return (
    <>
      <Cabeca titulo="A cidade">{quantas === 0 ? 'Nenhuma casa ainda' : `${casasEmTexto(quantas)} em ${bairrosEmTexto(cidade?.bairros.length ?? 0)}${cidade?.imperio === undefined ? '' : `, com ${monumentosEmTexto(cidade.monumentos?.length ?? 0)}`}`}</Cabeca>
      <Escolha rotulo="Tipo de cidade" opcoes={TIPOS_DE_CIDADE} valor={escolhas.tipo ?? 'murada'} aoEscolher={mudarTipo} />
      {tipo === 'imperio' && !ocupado && <ImperiosProntos />}
      {tipo !== undefined && tipo !== 'imperio' && !ocupado && <BotaoDaBranca tipo={tipo} escolhas={escolhas} />}
      <CidadesProntas ocupado={ocupado} />
      <button type="button" className="lb-btn lb-btn--block" disabled={ocupado} aria-describedby="lb-cidade-pronta-vai" onClick={() => erguerACidade('pronta')}>Outra cidade pronta</button>
      {!ocupado && <OQueVai id="lb-cidade-pronta-vai" botao="pronta" escolhas={escolhas} />}
      {pronta !== undefined && (
        <>
          <button type="button" className="lb-btn lb-btn--block" disabled={ocupado} aria-describedby="lb-cidade-refazer-vai" onClick={() => erguerACidade(pronta.botao, false, pronta.semente)}>Refazer esta cidade</button>
          <p className="lb-field__hint lb-field__hint--fixa" id="lb-cidade-refazer-vai">A mesma semente, com as escolhas de agora.</p>
        </>
      )}
      {pergunta !== null ? <Pergunta {...pergunta} /> : obra !== null ? <Erguendo {...obra} /> : (
        <>
          <Regua id="lb-cidade-quantas" rotulo="Quantas casas" limites={[CASAS_PARA_ENCHER.minimo, CASAS_PARA_ENCHER.maximo]} passo={1000} dizer={milhar} valor={casas} aoMudar={(v) => mudarEscolhas({ casas: v })} />
          <button ref={encher} type="button" className="lb-btn lb-btn--block" aria-describedby="lb-cidade-vai" onClick={() => erguerACidade('encher')}>{`Encher com ${casasEmTexto(casas)}`}</button>
          <OQueVai id="lb-cidade-vai" botao="encher" escolhas={escolhas} depois=" Os bairros nascem aos poucos. Um Ctrl+Z traz a cidade de antes." />
        </>
      )}
      <button type="button" className="lb-btn lb-btn--block" disabled={ocupado || cidade === undefined} onClick={comecarVazio}>Começar vazio</button>
      <h3 className="lb-cidade-detalhes">Escolhas em detalhe</h3>
      <EscolhasDoFormato ocupado={ocupado} />
      {tipo === 'costeira' && <EscolhasDaCosta />}
      {tipo === 'arquipelago' && <EscolhasDasIlhas />}
      {tipo === 'imperio' && <EscolhasDoImperio />}
      {!ocupado && (
        <>
          <EscolhasDoTerreno />
        </>
      )}
      <EscolhasDaAguaDentro ocupado={ocupado} />
      <QuadroDosBairros ocupado={ocupado} />
      <EmVoltaEPorDentro ocupado={ocupado} />
      {!ocupado && (
        <>
          {tipo !== 'imperio' && <EscolhasDasCasas />}
          {tipo !== 'imperio' && <EscolhasDosMoinhos />}
          <EscolhasDasLuzes />
          <PontosTuristicos />
          <Semente />
        </>
      )}
      {!ocupado && <EscolhasDaCidadeInteira />}
    </>
  )
}
