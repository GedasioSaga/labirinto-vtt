import { LARGURA_LIVRE_DO_TUNEL } from '../../regras/caverna/gestos'
import { ABISMO, ALTO, CELULAS, FUNDO_DA_CAVERNA, MAIS_ALTO } from '../../regras/caverna/malha'
import { celulasDe, codigoDaParte, ehEspaco } from '../../regras/caverna/partes/celulas'
import { larguraDaParte } from '../../regras/caverna/partes/editar'
import { useFerramentaDaCaverna, type MexerNaParte } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import { apagarAEscolhida, copiarAParte, crescerAParte, girarAParte, mudarAParte } from '../../stores/parteEscolhida'
import type { ParteDaCaverna } from '../../types/mapa/caverna'
import { ApagarNoFim, Cabeca } from '../cidade/Cabeca'
import { Chave, Escolha } from '../cidade/Escolha'
import { Regua } from '../cidade/Regua'
import { ID_DO_CARTAO_DA_PARTE } from './BarrinhaDaParte'
import { FormaDoModo } from './FormaDoModo'
import { quadrados } from './ReguaDeMedida'

/** O CARTÃO DA PARTE que o clique escolheu: o salão, o túnel, o nível ou o abismo. Tudo aqui vale já nela, e cada botão é um passo do Ctrl+Z. */

const NOMES: Readonly<Record<ParteDaCaverna['que'], { readonly nome: string; readonly apagar: string }>> = {
  salao: { nome: 'Salão', apagar: 'Apagar este salão' },
  tunel: { nome: 'Túnel', apagar: 'Apagar este túnel' },
  nivel: { nome: 'Nível', apagar: 'Apagar este nível' },
  abismo: { nome: 'Abismo', apagar: 'Apagar este abismo' },
}
const CONTORNO: readonly { readonly id: MexerNaParte; readonly nome: string }[] = [{ id: 'nada', nome: 'Deixar' }, { id: 'somar', nome: 'Aumentar' }, { id: 'tirar', nome: 'Tirar um pedaço' }]
const DICA_DO_CONTORNO: Readonly<Record<MexerNaParte, string>> = {
  nada: 'Escolha Aumentar ou Tirar um pedaço e passe no mapa.',
  somar: 'O que você cobrir entra nele. Alt tira.',
  tirar: 'O que você cobrir sai dele. Alt aumenta.',
}
const ALTURAS = [{ id: MAIS_ALTO, nome: 'Mais alto' }, { id: ALTO, nome: 'Alto' }, { id: FUNDO_DA_CAVERNA, nome: 'Fundo' }, { id: ABISMO, nome: 'Abismo' }]
const GIRO = 15

function Botoes({ rotulo, botoes }: { readonly rotulo: string; readonly botoes: readonly { readonly nome: string; readonly faz: () => void }[] }) {
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">{rotulo}</p>
      <div className="lb-caverna-tocam" role="group" aria-label={rotulo}>
        {botoes.map(({ nome, faz }) => <button key={nome} type="button" className="lb-btn lb-btn--compact" onClick={faz}>{nome}</button>)}
      </div>
    </div>
  )
}

export function CartaoDaParte({ parte }: { readonly parte: ParteDaCaverna }) {
  const mexer = useFerramentaDaCaverna((s) => s.mexer)
  const setMexer = useFerramentaDaCaverna((s) => s.setMexer)
  const setModo = useFerramentaDaCaverna((s) => s.setModo)
  const pegarParte = useFerramentaDaCaverna((s) => s.pegarParte)
  const comASeta = useMapStore((s) => s.activeTool === 'select')
  const noMover = useFerramentaDaCaverna((s) => s.modo === 'mover') || comASeta
  const { L, A } = celulasDe(parte)
  const trancada = parte.trancada === true
  return (
    <div id={ID_DO_CARTAO_DA_PARTE} className="lb-caverna-parte" tabIndex={-1}>
      <Cabeca titulo={NOMES[parte.que].nome}>{`${(L / CELULAS).toLocaleString('pt-BR')} x ${(A / CELULAS).toLocaleString('pt-BR')} quadrados. O que você mudar aqui vale já nele`}</Cabeca>
      <button type="button" className="lb-btn lb-btn--block" onClick={() => pegarParte(null)}>Soltar</button>
      {!trancada && (
        <>
          <p className="lb-field__hint">Puxe os pontos do contorno no mapa. Dois cliques num ponto o tiram; no meio da linha nasce outro.</p>
          {noMover ? (
            <p className="lb-field__hint">{`Arraste no mapa para levar.${ehEspaco(parte) ? ' A água, as luzes, as pontes e os níveis de dentro vão junto.' : ''}`}</p>
          ) : (
            <button type="button" className="lb-btn lb-btn--block" onClick={() => setModo('mover')}>Mover</button>
          )}
          <Escolha rotulo="Contorno" opcoes={CONTORNO} valor={mexer} aoEscolher={setMexer} />
          <p className="lb-field__hint">{DICA_DO_CONTORNO[mexer]}</p>
          {mexer !== 'nada' && <FormaDoModo faz="parte" />}
          {parte.que === 'tunel' && <Regua id="lb-caverna-parte-largura" rotulo="Largura" limites={[LARGURA_LIVRE_DO_TUNEL.min, LARGURA_LIVRE_DO_TUNEL.max]} passo={LARGURA_LIVRE_DO_TUNEL.passo} dizer={quadrados} valor={larguraDaParte(parte)} aoMudar={(largura, juntar) => mudarAParte({ como: 'largura', largura }, juntar)} />}
          {!ehEspaco(parte) && <Escolha rotulo="Altura" opcoes={ALTURAS} valor={codigoDaParte(parte)} aoEscolher={(nivel) => mudarAParte({ como: 'nivel', nivel })} />}
          <Botoes rotulo="Tamanho" botoes={[{ nome: 'Menor', faz: () => crescerAParte('menor') }, { nome: 'Maior', faz: () => crescerAParte('maior') }]} />
          <Botoes rotulo="Girar" botoes={[{ nome: 'Para a esquerda', faz: () => girarAParte(-GIRO) }, { nome: 'Para a direita', faz: () => girarAParte(GIRO) }, { nome: '90 graus', faz: () => girarAParte(90) }]} />
        </>
      )}
      <button type="button" className="lb-btn lb-btn--block" onClick={copiarAParte}>Copiar</button>
      <Chave nome="Trancar" ajuda="Trancado, nada muda este lugar: nem o pincel, nem outra caverna pronta." valor={trancada} aoMudar={(sim) => mudarAParte({ como: 'trancar', trancada: sim })} />
      {!trancada && <ApagarNoFim onClick={apagarAEscolhida}>{NOMES[parte.que].apagar}</ApagarNoFim>}
    </div>
  )
}
