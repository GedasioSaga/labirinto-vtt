/**
 * "AO ACIONAR" (automação dos acionáveis, fatia d1, 19/12/2026; plano `docs/design/mecanicas/automacao-dos-acionaveis/
 * PLANO.md` §4): a seção da ficha da alavanca, da válvula, da roda, do painel, do disjuntor e do pino Alavanca.
 * De cima para baixo, na ordem em que o olho lê:
 * 1. a frase pronta ("Ao puxar: fechar a Grande Comporta. Puxar de novo: abre.");
 * 2. a lista, uma linha por evento (o verbo que alterna, o número, o interruptor, o "⋯");
 * 3. "Ligar a um evento": o próximo clique no mapa escolhe o alvo, e o menu junto dele, a frase;
 * 4. "Acionar agora" (fatia d2): testa a lista na hora, com a frase do que fez e o Ctrl+Z;
 * 5. as ações de apoio (fatia d2): "Outros eventos" (estado, relógio pelo nome, aviso), "Modelos", copiar e colar;
 * 6. "Quem aciona" e o "Mais opções" fechado;
 * 7. o "Eco" (27/12/2026): o que a sala sente quando isto move algo pesado longe daqui.
 */
import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { fraseDaLista, partesDoEfeito, verboSeguinte, type GestoDoAcionavel } from '../../regras/automacao/frases'
import { EFEITOS_MAX } from '../../regras/automacao/limites'
import { nomeDoAlvo } from '../../regras/automacao/nomes'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { automacaoDe, useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import { armarLigacao, desarmarLigacao, DONO_DA_LIGACAO } from '../aoAcionar/ligarAoEvento'
import { AcionarAgora } from '../aoAcionar/AcionarAgora'
import { AcoesDaLista } from '../aoAcionar/AcoesDaLista'
import { LinhaDoEfeito } from '../aoAcionar/LinhaDoEfeito'
import { useNomesDeFora } from '../aoAcionar/nomesDeFora'
import { AvisoDeUsoDaPeca } from '../aoAcionar/AvisoDeUsoDaPeca'
import { EcoDoAcionavel } from '../aoAcionar/EcoDoAcionavel'
import { OpcoesDoAcionavel } from '../aoAcionar/OpcoesDoAcionavel'
import * as R from '../aoAcionar/rotulosDoAoAcionar'
import { IconeDoLivro } from './icones'
import '../aoAcionar/aoAcionar.css'

/** Separa o verbo, o resto e o verbo seguinte dentro da lista de textos (nenhum dos três tem este caractere). */
const SEPARADOR = '\u0000'

export interface AoAcionarFichaProps {
  acionavel: AcionavelDoMapa
  gesto: GestoDoAcionavel
  /** A placa de pressão que só vale enquanto há peso em cima. */
  enquanto?: boolean
}

export function AoAcionarFicha({ acionavel, gesto, enquanto = false }: AoAcionarFichaProps) {
  const automacao = useMapStore((s) => automacaoDe(s.map, acionavel))
  // Os estados da aventura e os relógios da mesa pelo nome (fatia d2: antes a frase dizia só "o relógio").
  const nomes = useNomesDeFora()
  const { estados } = nomes
  // "Mais opções" abre quando o modelo "emperrada" liga a opção (o estado e a frase moram lá).
  const [abrirMais, setAbrirMais] = useState(0)
  // Só textos (comparados um a um): o tique da vida troca o mapa a toda hora e a ficha não precisa refazer à toa.
  const [frase, ...linhas] = useMapStore(
    useShallow((s) => {
      const a = automacaoDe(s.map, acionavel)
      const nomeDe = (efeito: Parameters<typeof nomeDoAlvo>[1]) => nomeDoAlvo(s.map, efeito, nomes)
      return [fraseDaLista(a, nomeDe, gesto, enquanto), ...(a?.efeitos ?? []).map((efeito) => {
        const nome = nomeDe(efeito)
        const { verbo, resto } = partesDoEfeito(efeito, nome)
        const seguinte = verboSeguinte(efeito)
        return [verbo, resto, seguinte === null ? '' : partesDoEfeito(seguinte, nome).verbo].join(SEPARADOR)
      })]
    }),
  )
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DA_LIGACAO)
  const efeitos = automacao?.efeitos ?? []
  const cheio = efeitos.length >= EFEITOS_MAX
  return (
    <section className="lb-section lb-ao-acionar">
      <p className="lb-ao-acionar__frase" aria-live="polite">
        {frase}
      </p>
      {efeitos.length === 0 && <p className="lb-ao-acionar__dica">{R.dicaSemEvento(gesto)}</p>}
      {efeitos.length > 0 && (
        <ol className="lb-ao-acionar__lista">
          {efeitos.map((efeito, indice) => {
            const [verbo = '', resto = '', proximo = ''] = (linhas[indice] ?? '').split(SEPARADOR)
            return <LinhaDoEfeito key={`${indice}-${efeito.tipo}-${efeito.alvo}`} acionavel={acionavel} indice={indice} efeito={efeito} verbo={verbo} resto={resto} proximo={proximo} estados={estados} nomes={nomes} />
          })}
        </ol>
      )}
      <div className="lb-ao-acionar__principais">
        <button
          type="button"
          data-ligar-evento=""
          className={armado ? 'gr-bt gr-bt--latao' : 'gr-bt'}
          disabled={cheio && !armado}
          aria-describedby={cheio ? 'lb-ao-acionar-cheio' : undefined}
          onClick={() => (armado ? desarmarLigacao() : armarLigacao(acionavel))}
        >
          <IconeDoLivro nome={armado ? 'x' : 'elo'} />
          {armado ? R.CANCELAR : efeitos.length === 0 ? R.LIGAR : R.LIGAR_MAIS}
        </button>
        {/* A chave reinicia a frase do que fez ao trocar de alavanca. */}
        <AcionarAgora key={`${acionavel.tipo}:${acionavel.id}`} acionavel={acionavel} nomes={nomes} desligado={efeitos.length === 0} />
      </div>
      {cheio && (
        <p className="lb-field__hint" id="lb-ao-acionar-cheio">
          {R.NO_TETO}
        </p>
      )}
      <AcoesDaLista acionavel={acionavel} nomes={nomes} abrirMaisOpcoes={() => setAbrirMais((n) => n + 1)} />
      <OpcoesDoAcionavel acionavel={acionavel} automacao={automacao} gesto={gesto} enquanto={enquanto} estados={estados} abrirMais={abrirMais} />
      <EcoDoAcionavel acionavel={acionavel} />
      {/* "Dá para usar" é convite para a mão: a placa ninguém usa, pisa. */}
      {gesto !== 'pisar' && <AvisoDeUsoDaPeca key={`${acionavel.tipo}:${acionavel.id}`} acionavel={acionavel} />}
    </section>
  )
}
