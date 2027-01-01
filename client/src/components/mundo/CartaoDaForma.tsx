import { type ReactNode, useMemo } from 'react'
import { BIOMAS } from '../../regras/mundo/clima'
import { FLORESTAS, type Pego, ehPintura, estradaSolta, foiPuxada, formaDe, nomeDaForma, tracoDe } from '../../regras/mundo/naMao'
import { NOME_DO_SOLTO } from '../../regras/mundo/soltos'
import type { Mundo } from '../../regras/mundo/tipos'
import { emKm } from '../../regras/mundo/viagem'
import { useMapStore } from '../../stores/mapStore'
import { useTelaDoMundo } from '../../stores/mundo/telaDoMundo'
import type { GestoDoMundo, IdDoBioma, QualSolto } from '../../types/mapa/mundo'
import { Regua } from '../cidade/Regua'
import { Botao } from '../grimorio/Botao'
import { CampoSel } from '../grimorio/CampoTexto'
import { TituloDaPagina } from '../livro/FolhaDoLivro'
import { CampoDeNome } from './CampoDeNome'
import { Icone } from './Icone'
import { BotaoDeIcone } from './pecas'

const CHAOS = BIOMAS.filter((b) => b.id !== 'mar').map((b) => ({ valor: b.id, rotulo: b.nome }))
const MATAS = CHAOS.filter((b) => FLORESTAS.includes(b.valor))
const SOLTOS: { valor: QualSolto; rotulo: string }[] = [{ valor: 'navio', rotulo: NOME_DO_SOLTO.navio }, { valor: 'monstro', rotulo: NOME_DO_SOLTO.monstro }]
const MENOR = 8, MAIOR = 300, ALTURA_MAXIMA = 1.2
/** O navio é pequeno: os limites dele são outros. */
const SOLTO_MENOR = 4, SOLTO_MAIOR = 120

function comoMudar(pego: Pego, traco: GestoDoMundo | null | undefined): string {
  if (pego.qual === 'divisa') return 'Puxe um ponto dourado para dentro de um reino: o vizinho avança até onde você soltar.'
  if (pego.qual === 'estrada') return 'Puxe um ponto dourado no mapa para a estrada passar por ali.'
  if (pego.qual === 'mata' || (pego.qual === 'gesto' && pego.tipo === 'mata')) return 'Leve pelo botão Mover da barrinha: arrastar por cima dela anda o mapa. O nome vai junto.'
  if (pego.qual === 'ilha' || (traco?.tipo === 'pedaco' && traco.qual === 'ilha')) return 'Arraste no mapa para mudar de lugar. Ela anda com a mesma costa, e o que está em cima vai junto.'
  if (pego.qual === 'lago' || pego.qual === 'solto' || traco?.tipo === 'pedaco') return 'Arraste no mapa para mudar de lugar.'
  return `Arraste no mapa para mudar de lugar${pego.qual === 'vulcao' || (pego.qual === 'gesto' && ['vulcao', 'ilha', 'lago'].includes(pego.tipo)) ? '.' : ', ou puxe um ponto dourado para mudar o traço.'}`
}

/** O cartão da serra, do rio, da estrada, da fronteira e do que ele pintou: o nome, o tamanho e tirar do mapa. */
export function CartaoDaForma({ mundo, pego }: { mundo: Mundo; pego: Pego }) {
  const cena = useMapStore((s) => s.map.mundo), palco = useTelaDoMundo((s) => s.palco), gestos = cena?.gestos
  const { forma, traco, nome } = useMemo(() => ({ forma: formaDe(pego, mundo, gestos ?? []), traco: tracoDe(pego, mundo, gestos ?? []), nome: nomeDaForma(pego, mundo, gestos ?? []) }), [pego, mundo, gestos])
  if (!cena || !palco || !forma) return null
  const emVolta = pego.qual === 'estrada' ? [pego.a, pego.b].map((id) => mundo.lugares.find((l) => l.id === id)?.nome ?? '') : pego.qual === 'divisa' ? [pego.a, pego.b].map((id) => mundo.reinos.lista.find((r) => r.id === id)?.nome ?? 'terra sem dono') : null
  const solto = pego.qual === 'solto' ? mundo.soltos.find((q) => q.id === pego.solto) : undefined, levado = traco?.tipo === 'pedaco' || traco?.tipo === 'mata'
  const doTraco = levado ? `${forma.nome} do sorteio, no lugar que você escolheu` : `${nome ? `${forma.nome}, ` : ''}${ehPintura(pego) ? 'pintado por você' : 'posto por você'}`
  const deQuem = pego.qual === 'gesto' ? doTraco : solto && cena.soltos ? 'No lugar que você escolheu' : `${forma.nome} do sorteio: ao mudar, fica do seu jeito`
  const tamanho = (rotulo: string): ReactNode => <Regua id="lb-mundo-forma-tamanho" rotulo={rotulo} valor={Math.round(forma.raio)} limites={[solto ? SOLTO_MENOR : MENOR, Math.max(solto ? SOLTO_MAIOR : MAIOR, Math.ceil(forma.raio))]} passo={solto ? 1 : 2} dizer={(v) => emKm(v * 2 * mundo.km)} aoMudar={(raio, junta) => palco.mexerNoEscolhido({ tipo: 'trocou', raio }, junta)} />
  return (
    <div className="lb-mundo-painel">
      <div className="lb-mundo-topo">
        <div><TituloDaPagina titulo={nome?.nome ?? forma.nome} sub={emVolta ? `Entre ${emVolta[0]} e ${emVolta[1]}` : deQuem} /></div>
        <BotaoDeIcone icone="fechar" nome="Voltar ao mundo" dica="Voltar ao mundo (Esc)" aoClicar={() => palco.escolher(null)} />
      </div>
      <p className="lb-mundo-nota">{comoMudar(pego, traco)}</p>
      {nome && <CampoDeNome key={nome.id} id={nome.id} nome={nome.nome} reino={0} />}
      {traco?.tipo === 'clima' && <CampoSel<IdDoBioma> rotulo="Que chão é" opcoes={CHAOS} valor={traco.bioma} onChange={(bioma) => palco.mexerNoEscolhido({ tipo: 'trocou', bioma })} />}
      {traco?.tipo === 'mata' && <CampoSel<IdDoBioma> rotulo="Que floresta é" opcoes={MATAS} valor={traco.bioma} onChange={(bioma) => palco.mexerNoEscolhido({ tipo: 'trocou', bioma })} />}
      {solto && <CampoSel<QualSolto> rotulo="O que é" opcoes={SOLTOS} valor={solto.qual} onChange={(qual) => palco.mexerNoEscolhido({ tipo: 'trocou', solto: qual })} />}
      {traco?.tipo === 'serra' && <Regua id="lb-mundo-forma-altura" rotulo="Altura" valor={traco.altura} limites={[0.1, Math.max(ALTURA_MAXIMA, traco.altura)]} passo={0.05} dizer={(v) => `${Math.round(v * 100)}%`} aoMudar={(altura, junta) => palco.mexerNoEscolhido({ tipo: 'trocou', altura }, junta)} />}
      {(solto || (traco && traco.tipo !== 'rio')) && tamanho(forma.feitio === 'faixa' ? 'Largura' : 'Tamanho')}
      {pego.qual === 'estrada' && foiPuxada(cena, pego.a, pego.b) && <Botao largo onClick={() => useMapStore.getState().mudarMundo((c) => estradaSolta(c, pego.a, pego.b))}>Voltar ao caminho de antes</Botao>}
      {forma.pode.apagar && <Botao largo onClick={palco.apagarEscolhido}><Icone nome="lixo" />Tirar do mapa</Botao>}
    </div>
  )
}
