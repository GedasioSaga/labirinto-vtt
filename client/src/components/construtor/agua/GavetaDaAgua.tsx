/** A GAVETA ÁGUA E MUROS: o rio, o canal, o lago, o mar, a terra, o quebra-mar, o píer, o cais e a muralha, cada um com a forma e a medida dele. */
import type { ReactNode } from 'react'
import { marDaCosta } from '../../../regras/cidade/obstaculos'
import { LIMITES_DA_MURALHA } from '../../../regras/cidade/muralha'
import { pecaQueVale } from '../../../stores/construtor/gestosDaTela'
import { useMaoDoConstrutor, type FormaDoTraco, type PecaDaAgua } from '../../../stores/construtor/maoDoConstrutor'
import { useMapStore } from '../../../stores/mapStore'
import { Escolha } from '../../cidade/Escolha'
import { Toggle } from '../../Toggle'
import { Medida, Quadros, emCasas, miniatura } from '../pecas'

const PECAS: readonly { readonly id: PecaDaAgua; readonly nome: string; readonly frase: string }[] = [
  { id: 'rio', nome: 'Rio', frase: 'O rio corre por onde você desenhar. Onde ele cruza uma rua sua, a ponte nasce sozinha.' },
  { id: 'canal', nome: 'Canal', frase: 'O canal tem a beira de pedra. Onde ele cruza uma rua sua, a ponte nasce sozinha.' },
  { id: 'lago', nome: 'Lago', frase: 'Dê a volta onde o lago fica.' },
  { id: 'mar', nome: 'Mar', frase: 'O mar entra onde você pintar, e as casas dali saem.' },
  { id: 'terra', nome: 'Terra', frase: 'O mar vira terra onde você pintar.' },
  { id: 'quebramar', nome: 'Quebra-mar', frase: 'Puxe da terra para dentro do mar.' },
  { id: 'pier', nome: 'Píer', frase: 'Puxe da margem para dentro da água.' },
  { id: 'cais', nome: 'Cais', frase: 'Acompanhe a margem: o cais encosta nela sozinho.' },
  { id: 'muro', nome: 'Muralha', frase: 'Onde uma rua atravessa, o portão se abre sozinho. Terminou perto de onde começou, ela se fecha.' },
]
/** Sem costa, o mar que ele desenha é uma água inteira: a beira dele se puxa pelos pontos, como a do lago. */
const MAR_SEM_COSTA = 'O mar entra onde você pintar, e as casas dali saem. Depois, escolha o mar e puxe a beira dele pelos pontos.'
const DE_LINHA: readonly FormaDoTraco[] = ['mao', 'curva', 'reta']
const FECHADAS: readonly FormaDoTraco[] = ['laco', 'retangulo', 'circulo', 'poligono']
const FORMAS_DA_PECA: Readonly<Record<PecaDaAgua, readonly FormaDoTraco[]>> = {
  rio: DE_LINHA, canal: DE_LINHA, lago: FECHADAS, mar: ['pincel', ...FECHADAS], terra: ['pincel', ...FECHADAS], quebramar: DE_LINHA, pier: ['reta', 'mao', 'curva'], cais: DE_LINHA, muro: [...DE_LINHA, 'circulo', 'retangulo', 'poligono'],
}
/** Do mais estreito ao mais largo que a gaveta oferece, em casas; na ficha vai mais longe. */
const LARGURAS: Readonly<Record<Exclude<PecaDaAgua, 'lago'>, readonly [number, number]>> = { rio: [1, 40], canal: [1, 20], mar: [3, 60], terra: [3, 60], quebramar: [1.4, 14], pier: [1.4, 14], cais: [1.4, 14], muro: LIMITES_DA_MURALHA.largura }

const QUADROS = PECAS.map(({ id, nome }) => ({ id, nome, img: miniatura(`agua-${id === 'canal' ? 'rio' : id}`) }))

export function GavetaDaAgua({ alto, formas, dicaDa }: {
  /** As peças que todas as gavetas usam moram na barra, e chegam daqui prontas. */
  readonly alto: (dica: string) => ReactNode
  readonly formas: (formas: readonly FormaDoTraco[], valor: FormaDoTraco, aoEscolher: (forma: FormaDoTraco) => void) => ReactNode
  readonly dicaDa: (forma: FormaDoTraco) => string
}) {
  const o = useMaoDoConstrutor((s) => s.agua)
  const mexer = useMaoDoConstrutor((s) => s.mexer)
  const temMar = useMapStore((s) => marDaCosta(s.map) !== undefined)
  const peca = useMapStore((s) => pecaQueVale(o.peca, s.map))
  const forma = o.forma[peca]
  const noMar = peca === 'mar' || peca === 'terra'
  const frase = peca === 'mar' && !temMar ? MAR_SEM_COSTA : (PECAS.find((p) => p.id === peca)?.frase ?? '')
  return (
    <>
      {alto(`${frase} ${dicaDa(forma)}`)}
      <div className="lb-ctr-pecas">
        <Quadros rotulo="O que pôr" opcoes={temMar ? QUADROS : QUADROS.filter(({ id }) => id !== 'terra')} valor={peca} aoEscolher={(nova) => mexer('agua', { peca: nova })} />
      </div>
      <div className="lb-ctr-controles">
        {formas(FORMAS_DA_PECA[peca], forma, (nova) => mexer('agua', { peca, forma: { ...o.forma, [peca]: nova } }))}
        {peca !== 'lago' && (!noMar || forma === 'pincel') && (
          <Medida key={peca} rotulo={noMar ? 'Tamanho do pincel' : peca === 'muro' ? 'Grossura' : 'Largura'} limites={LARGURAS[peca]} passo={peca === 'muro' ? 0.2 : noMar ? 1 : 0.5} valor={o.largo[peca]} dizer={emCasas} aoMudar={(v) => mexer('agua', { largo: { ...o.largo, [peca]: v } })} />
        )}
        {noMar && temMar && <Escolha rotulo="A beira nova" opcoes={[{ id: 'praia', nome: 'Praia' }, { id: 'falesia', nome: 'Pedra' }]} valor={o.beira} aoEscolher={(beira) => mexer('agua', { beira })} />}
        {peca === 'muro' && (
          <>
            <Medida rotulo="Uma torre a cada" limites={LIMITES_DA_MURALHA.cadaTorre} passo={1} valor={o.cadaTorre} dizer={emCasas} aoMudar={(cadaTorre) => mexer('agua', { cadaTorre })} />
            <Toggle label="Para na água" checked={o.paraNaAgua} onChange={(paraNaAgua) => mexer('agua', { paraNaAgua })} />
          </>
        )}
      </div>
    </>
  )
}
