import type { ReactNode } from 'react'
import { AJUSTE_PADRAO, larguraDoRio, liquidoDa, nomeDaAgua, type Liquido } from '../../lib/agua/dados'
import { SEM_VIVA, vivaDa } from '../../lib/agua/viva'
import type { CaraDaAgua } from '../../regras/caverna/aguaDaCaverna'
import { aguaTrancada } from '../../regras/relevo/aguaTrancada'
import { prenderRio, soltarForma } from '../../regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo, linhaDaAgua } from '../../regras/relevo/noMapa'
import { LARGURA_DO_RIO_NO_RELEVO, PINCEL_DO_RELEVO, useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import type { Agua } from '../../types/map'
import type { LagoDoRelevo, RioDoRelevo } from '../../types/mapa/relevo'
import { CollapsibleSection } from '../CollapsibleSection'
import { BarraNoCartao, CorDaAguaNoCartao, JeitoDaAguaNoCartao, LIQUIDOS } from '../caverna/CartaoDaAgua'
import { Cabeca } from '../cidade/Cabeca'
import { Regua } from '../cidade/Regua'
import { SomDaQuedaNoCartao } from '../SomDaQueda'
import { Chave, Opcoes } from './EscolhasDoRelevo'

/**
 * O CARTÃO DA ÁGUA DO RELEVO (tecla 8): o próximo rio ou lago, ou a água que o clique pegou. Quem guarda cor, correnteza e som é a
 * `Agua` do mapa, a mesma da ferramenta Água; aqui entra só o que é do relevo, "Desce pelo relevo".
 */

type Mudar = (muda: Partial<CaraDaAgua>, juntar?: string) => void

const FORMAS = [{ valor: 'rio', nome: 'Rio' }, { valor: 'lago', nome: 'Lago' }] as const // `as const`: os valores são os do tipo da água, e não texto solto
const quadrados = (n: number): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'quadrado' : 'quadrados'}`

const LarguraDoRio = ({ valor, aoMudar }: { readonly valor: number; readonly aoMudar: (v: number, juntar: string) => void }) => (
  <Regua id="lb-relevo-agua-largura" rotulo="Largura do rio" limites={[LARGURA_DO_RIO_NO_RELEVO.min, LARGURA_DO_RIO_NO_RELEVO.max]} passo={LARGURA_DO_RIO_NO_RELEVO.passo} dizer={quadrados} valor={valor} aoMudar={aoMudar} />
)

/** O que muda pouco fica fechado. As réguas partem do valor de fábrica da água, e não do zero. */
function MaisDaAgua({ cara, tipo, mudar }: { readonly cara: CaraDaAgua; readonly tipo: Agua['tipo']; readonly mudar: Mudar }) {
  return (
    <CollapsibleSection id="relevo-agua-mais" title="Mais escolhas" defaultOpen={false} headingLevel={3} lazy>
      <JeitoDaAguaNoCartao cara={{ ...AJUSTE_PADRAO, ...cara }} tipo={tipo} mudar={mudar} />
      {tipo === 'rio' && <SomDaQuedaNoCartao som={cara.som} liquido={liquidoDa(cara)} aoMudar={(som, juntar) => mudar({ som }, juntar)} />}
    </CollapsibleSection>
  )
}

export function CartaoDaAguaNova() {
  const { tipo, largura, tamanho, liquido, caras } = useFerramentaDoRelevo((s) => s.novo.agua)
  const cara = caras[liquido]
  const mudarNovo = useFerramentaDoRelevo((s) => s.mudarNovo)
  const comPincel = useFerramentaDoRelevo((s) => s.formaPara.lago === 'pincel')
  const mudar: Mudar = (muda) => mudarNovo('agua', { caras: { ...caras, [liquido]: { ...cara, ...muda } } })
  const rio = tipo === 'rio'
  const deLava = liquido === 'lava' ? ' de lava' : ''
  return (
    <>
      <Cabeca titulo={`${rio ? 'Rio' : 'Lago'}${deLava} novo`}>Vale para o próximo que você puxar</Cabeca>
      <Opcoes rotulo="Líquido" opcoes={LIQUIDOS} valor={liquido} aoEscolher={(l) => mudarNovo('agua', { liquido: l })} />
      <Opcoes rotulo="O que é" opcoes={FORMAS} valor={tipo} aoEscolher={(t) => mudarNovo('agua', { tipo: t })} />
      {rio ? (
        <LarguraDoRio valor={largura} aoMudar={(v) => mudarNovo('agua', { largura: v })} />
      ) : comPincel && (
        <Regua id="lb-relevo-pincel" rotulo="Tamanho do pincel" limites={[PINCEL_DO_RELEVO.min, PINCEL_DO_RELEVO.max]} passo={PINCEL_DO_RELEVO.passo} dizer={quadrados} valor={tamanho} aoMudar={(v) => mudarNovo('agua', { tamanho: v })} />
      )}
      {!rio && <p className="lb-field__hint">{`O lago fica no andar ${comPincel ? 'em que você começa' : 'que ocupa mais da área'}: não sobe a parede nem cai na beira.`}</p>}
      <CorDaAguaNoCartao cara={cara} mudar={mudar} />
      <BarraNoCartao cara={cara} mudar={mudar} />
      <MaisDaAgua cara={cara} tipo={tipo} mudar={mudar} />
    </>
  )
}

/** `forma` ausente = a água é do mapa, mas não do relevo. */
export function CartaoDaAguaEscolhida({ aguaId, forma, desenho, apagar }: { readonly aguaId: string; readonly forma?: RioDoRelevo | LagoDoRelevo; readonly desenho?: ReactNode; readonly apagar?: ReactNode }) {
  const aguas = useMapStore((s) => s.map.aguas)
  const mudarAgua = useMapStore((s) => s.mudarAgua)
  const noRelevo = useMapStore((s) => s.noRelevo)
  const trancada = useMapStore((s) => aguaTrancada(s.map, aguaId))
  const { dizer, escolher, tocarAgua } = useFerramentaDoRelevo()
  const caras = useFerramentaDoRelevo((s) => s.novo.agua.caras)
  const agua = aguas?.find((a) => a.id === aguaId)
  if (agua === undefined) return null
  const mudar: Mudar = (muda, juntar) => mudarAgua(aguaId, muda, juntar)
  const larga = larguraDoRio(agua)
  /** A cara inteira vem da que a mão guarda para o outro líquido: a cor da água não serve na lava. Som, largura e lugar ficam. */
  function trocarOLiquido(liquido: Liquido): void {
    const { cor, corPronta, velocidade, ondas, margemMolhada, brilhoDaLava, barra } = caras[liquido]
    mudar({ liquido: liquido === 'lava' ? 'lava' : undefined, cor, corPronta, velocidade, ondas, margemMolhada, brilhoDaLava, barra, ...SEM_VIVA, ...vivaDa(caras[liquido]) })
  }

  function descer(liga: boolean): void {
    if (agua === undefined) return
    const r = noRelevo((map, piso) => {
      const cena = cenaDoRelevo(map, piso)
      return comOGestoNoRelevo(map, piso, liga ? prenderRio(cena, aguaId, linhaDaAgua(agua, cena.piso.grade), (larga * map.grid) / cena.piso.grade) : soltarForma(cena, forma?.id ?? ''))
    })
    if (r === null) return
    if (r.id === null) tocarAgua(aguaId)
    else escolher(r.id)
    dizer(r.avisos.join(' '))
  }

  return (
    <>
      <Cabeca titulo={nomeDaAgua(agua, aguas ?? [])}>{forma === undefined ? 'Desenhado na ferramenta Água' : agua.tipo === 'rio' ? 'Corta o relevo e cai em cada beira' : 'Fica no andar em que foi pintado'}</Cabeca>
      {desenho}
      <Opcoes rotulo="Líquido" opcoes={LIQUIDOS} valor={liquidoDa(agua)} aoEscolher={trocarOLiquido} />
      {/* Trancado, o rio não sai do relevo nem muda de largura; a cor, o jeito e o som continuam livres. */}
      {agua.tipo === 'rio' && (
        <fieldset className="lb-relevo-presa" disabled={trancada}>
          {agua.anel !== true && (
            <Chave ligada={forma !== undefined} aoMudar={descer} dica={forma === undefined ? 'Ligada, o rio corta a montanha e cai em cada degrau.' : 'Desligada, a garganta fecha e o rio passa por cima, como era antes.'}>Desce pelo relevo</Chave>
          )}
          <LarguraDoRio valor={larga} aoMudar={(largura, juntar) => mudarAgua(aguaId, { largura }, `largura-${juntar}`)} />
        </fieldset>
      )}
      <CorDaAguaNoCartao cara={agua} mudar={mudar} />
      <BarraNoCartao cara={agua} mudar={mudar} />
      <MaisDaAgua cara={agua} tipo={agua.tipo} mudar={mudar} />
      {apagar}
    </>
  )
}
