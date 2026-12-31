import { numerosNaTela, RECEITAS } from '../../regras/atmosfera/receitas'
import { useAdventureStore } from '../../stores/adventureStore'
import { atmosferaQueValeAqui } from '../../stores/atmosferaDaCampanha'
import { useMapStore } from '../../stores/mapStore'

const emFrase = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** Na ferramenta Clima: o que a atmosfera da cena já põe, para o mestre não procurar aqui a neve que ele não ligou. */
export function AvisoDaAtmosfera() {
  const map = useMapStore((s) => s.map)
  // Só a escolha guardada: `atmosferaQueValeAqui` devolve um objeto novo a cada leitura, e a tela se redesenharia sem parar.
  const escolha = useAdventureStore(() => atmosferaQueValeAqui(map)?.escolha)
  if (escolha === undefined) return null
  const n = numerosNaTela(escolha)
  const { nome, vento } = RECEITAS[escolha.pronta]
  const soma = [
    n.nevoa > 0 && 'neblina', n.chuva > 0 && 'chuva', n.brasas > 0 && 'brasas', n.neve > 0 && 'neve', n.cinzas > 0 && 'cinzas', n.areia > 0 && 'areia',
    vento !== null && map.ambiente?.vento === undefined && 'vento',
  ].filter((parte): parte is string => parte !== false)
  if (soma.length === 0) return null
  return <p className="lb-field__hint">{`A atmosfera ${nome} soma ${emFrase.format(soma)} ao que você ligar aqui. Ela se escolhe em "Esta cena".`}</p>
}
