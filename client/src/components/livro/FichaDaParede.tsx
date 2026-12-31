import { Essencial } from '../grimorio/Cartoes'
import { Fichas } from '../grimorio/Ficha'
import { WallStyleControls, type WallStyleControlsProps } from '../WallStyleControls'
import { CurvaDaParede } from './CurvaDaParede'
import { FichaLembrada, type FichaLembradaProps } from './FichaLembrada'
import { alturaDaParede } from '../../regras/sombra/alturas'
import { InteriorDasParedes } from '../interior/InteriorDasParedes'
import type { Wall } from '../../types/map'
import { AlturaDaSombra } from '../sombra/AlturaDaSombra'
import './fichaDoItem.css'

/*
 * FICHA DA PAREDE (fatia 16a do design consolidado, docs/design/consolidado/PLANO.md;
 * decisão 4.1: a gramática da porta, sem perder controle). Abaixo da cabeça, a
 * ficha "Curva" (`CurvaDaParede`, 31/12/2026, aberta na primeira vez), o essencial — Cor da parede, Espessura, Ajuste fino e o Avançado com "Ponta e
 * canto" — e, recolhidas, as fichas "O que a parede deixa" (Janela, Deixa passar,
 * Deixa ver) e "Tipo" (Parede interna; a de pedra não tem, porque o desenho
 * dela não muda com isso) e, na parede de uma casa feita só de paredes, "Interior"
 * (`InteriorDasParedes`, 27/12/2026). "Virar porta" mora no "Mais ações" da
 * cabeça (`virarPortaAction`). Os controles e os handlers são os de
 * `WallStyleControls`, que segue inteiro na ferramenta Parede e na ficha
 * "Parede em volta" da porta. Parede presa a um desenho não chega aqui: o
 * painel mostra só o aviso (`AvisoParedePresa`).
 */

/** Chave da escolha lembrada de cada ficha: a família `lb-section:<id>` das seções recolhíveis. */
const PREFIXO_LEMBRADO = 'lb-section:ficha-parede-'

export interface FichaDaParedeProps {
  /** A ligação da parede selecionada, com o Avançado ("Ponta e canto") montado pelo painel. */
  estilo: WallStyleControlsProps
  /** A parede selecionada, para a altura da sombra dela. */
  parede: Pick<Wall, 'id' | 'thickness' | 'alturaDaSombra'>
}

/** O que atravessa a parede, numa palavra: a janela e as duas passagens. */
function resumoDoQueDeixa({ janela, grade, passagem }: WallStyleControlsProps): string {
  const passa = passagem?.deixaPassar === true
  const ve = janela === true || passagem?.deixaVer === true
  if (passa && ve) return 'Ver e passar'
  if (passa) return 'Passar'
  if (janela === true) return grade?.ligada === true ? 'Grade' : 'Janela'
  return ve ? 'Ver' : 'Nada'
}

/** Ficha da parede com a escolha lembrada: todas nascem fechadas, como as da porta. */
function FichaDaParedeLembrada(props: Omit<FichaLembradaProps, 'prefixo' | 'padrao'>) {
  return <FichaLembrada prefixo={PREFIXO_LEMBRADO} padrao={false} {...props} />
}

export function FichaDaParede({ estilo, parede }: FichaDaParedeProps) {
  // Sem os handlers da janela e da passagem a ficha não teria o que mostrar.
  const temOQueDeixa = estilo.onJanelaChange !== undefined || estilo.passagem !== undefined
  return (
    <section className="lb-ficha-da-parede">
      {/* O título que as jornadas procuram ("Parede"), só para o leitor de tela: a cabeça já diz o tipo. */}
      <h2 className="gr-sr">Parede</h2>
      {/* Em cima: com textura, a lista de materiais do essencial ocupa a altura toda do painel. */}
      <CurvaDaParede id={parede.id} prefixo={PREFIXO_LEMBRADO} />
      <Essencial>
        <WallStyleControls {...estilo} parte="essencial" />
      </Essencial>
      <Fichas>
        {temOQueDeixa && (
          <FichaDaParedeLembrada id="deixa" titulo="O que a parede deixa" icone="olho" resumo={resumoDoQueDeixa(estilo)}>
            <WallStyleControls {...estilo} parte="deixa" />
          </FichaDaParedeLembrada>
        )}
        {!estilo.emPedra && (
          <FichaDaParedeLembrada id="tipo" titulo="Tipo" icone="parede" resumo={estilo.wallKind === 'interior' ? 'Interna' : 'Externa'}>
            <WallStyleControls {...estilo} parte="tipo" />
            <AlturaDaSombra alvo={{ tipo: 'parede', id: parede.id }} valor={parede.alturaDaSombra} doTipo={alturaDaParede({ thickness: parede.thickness })} />
          </FichaDaParedeLembrada>
        )}
        <InteriorDasParedes key={parede.id} clique={{ parede: parede.id }} prefixo={PREFIXO_LEMBRADO} />
      </Fichas>
    </section>
  )
}
