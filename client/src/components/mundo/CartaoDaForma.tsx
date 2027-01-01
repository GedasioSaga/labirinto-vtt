import { type ReactNode, useMemo } from 'react'
import { BIOMAS } from '../../regras/mundo/clima'
import { type Pego, ehPintura, estradaSolta, foiPuxada, formaDe, nomeDaForma, tracoDe } from '../../regras/mundo/naMao'
import type { Mundo } from '../../regras/mundo/tipos'
import { emKm } from '../../regras/mundo/viagem'
import { useMapStore } from '../../stores/mapStore'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { IdDoBioma } from '../../types/mapa/mundo'
import { Regua } from '../cidade/Regua'
import { Botao } from '../grimorio/Botao'
import { CampoSel } from '../grimorio/CampoTexto'
import { TituloDaPagina } from '../livro/FolhaDoLivro'
import { CampoDeNome } from './CampoDeNome'
import { Icone } from './Icone'
import { BotaoDeIcone } from './pecas'

const CHAOS = BIOMAS.filter((b) => b.id !== 'mar').map((b) => ({ valor: b.id, rotulo: b.nome }))
const MENOR = 8, MAIOR = 300, ALTURA_MAXIMA = 1.2

function comoMudar(pego: Pego): string {
  if (pego.qual === 'divisa') return 'Puxe um ponto dourado para dentro de um reino: o vizinho avança até onde você soltar.'
  if (pego.qual === 'estrada') return 'Puxe um ponto dourado no mapa para a estrada passar por ali.'
  return `Arraste no mapa para mudar de lugar${pego.qual === 'vulcao' || (pego.qual === 'gesto' && ['vulcao', 'ilha', 'lago'].includes(pego.tipo)) ? '.' : ', ou puxe um ponto dourado para mudar o traço.'}`
}

/** O cartão da serra, do rio, da estrada, da fronteira e do que ele pintou: o nome, o tamanho e tirar do mapa. */
export function CartaoDaForma({ mundo, pego }: { mundo: Mundo; pego: Pego }) {
  const cena = useMapStore((s) => s.map.mundo), palco = useTelaDoMundo((s) => s.palco), gestos = cena?.gestos
  const { forma, traco, nome } = useMemo(() => ({ forma: formaDe(pego, mundo, gestos ?? []), traco: tracoDe(pego, mundo, gestos ?? []), nome: nomeDaForma(pego, mundo, gestos ?? []) }), [pego, mundo, gestos])
  if (!cena || !palco || !forma) return null
  const emVolta = pego.qual === 'estrada' ? [pego.a, pego.b].map((id) => mundo.lugares.find((l) => l.id === id)?.nome ?? '') : pego.qual === 'divisa' ? [pego.a, pego.b].map((id) => mundo.reinos.lista.find((r) => r.id === id)?.nome ?? 'terra sem dono') : null
  const tamanho = (rotulo: string): ReactNode => <Regua id="lb-mundo-forma-tamanho" rotulo={rotulo} valor={Math.round(forma.raio)} limites={[MENOR, Math.max(MAIOR, Math.ceil(forma.raio))]} passo={2} dizer={(v) => emKm(v * 2 * mundo.km)} aoMudar={(raio, junta) => palco.mexerNoEscolhido({ tipo: 'trocou', raio }, junta)} />
  return (
    <div className="lb-mundo-painel">
      <div className="lb-mundo-topo">
        <div><TituloDaPagina titulo={nome?.nome ?? forma.nome} sub={emVolta ? `Entre ${emVolta[0]} e ${emVolta[1]}` : pego.qual === 'gesto' ? `${nome ? `${forma.nome}, ` : ''}${ehPintura(pego) ? 'pintado por você' : 'posto por você'}` : `${forma.nome} do sorteio: ao mudar, passa a ser seu`} /></div>
        <BotaoDeIcone icone="fechar" nome="Voltar ao mundo" dica="Voltar ao mundo (Esc)" aoClicar={() => palco.escolher(null)} />
      </div>
      <p className="lb-mundo-nota">{comoMudar(pego)}</p>
      {nome && <CampoDeNome key={nome.id} id={nome.id} nome={nome.nome} reino={0} />}
      {traco?.tipo === 'clima' && <CampoSel<IdDoBioma> rotulo="Que chão é" opcoes={CHAOS} valor={traco.bioma} onChange={(bioma) => palco.mexerNoEscolhido({ tipo: 'trocou', bioma })} />}
      {traco?.tipo === 'serra' && <Regua id="lb-mundo-forma-altura" rotulo="Altura" valor={traco.altura} limites={[0.1, Math.max(ALTURA_MAXIMA, traco.altura)]} passo={0.05} dizer={(v) => `${Math.round(v * 100)}%`} aoMudar={(altura, junta) => palco.mexerNoEscolhido({ tipo: 'trocou', altura }, junta)} />}
      {traco && traco.tipo !== 'rio' && tamanho(forma.feitio === 'faixa' ? 'Largura' : 'Tamanho')}
      {pego.qual === 'estrada' && foiPuxada(cena, pego.a, pego.b) && <Botao largo onClick={() => useMapStore.getState().mudarMundo((c) => estradaSolta(c, pego.a, pego.b))}>Voltar ao caminho de antes</Botao>}
      {forma.pode.apagar && <Botao largo onClick={palco.apagarEscolhido}><Icone nome="lixo" />Tirar do mapa</Botao>}
    </div>
  )
}
