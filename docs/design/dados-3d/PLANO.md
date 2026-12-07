# Dados 3D no programa: o plano desta frente

Pedido do dono (07/12/2026, literal): "eu gostei demais dos dados 3d, você vai manter o da reação mas qualquer outro dados vai ser esses: você vai adicionar 3d o: D4, D6, D8, D10, D12, D20, D100." e "pode aplicar no programa".
Junto vai o conserto do bug: o teste contra CD (Marca, sair do selo, fim da vez) chega como efeito 'reacao' e a tela diz "Esquivou"; tem de dizer a palavra do teste.

Fontes: o plano de encaixe `tmp/dado-de-teste/plano.md` (etapas E0 a E10, decisões D-1 a D-8), `tmp/dado-de-teste/mapa-dos-dados.md`, `tmp/dado-de-teste/bug.md`, o protótipo aprovado `docs/design/dado-de-teste/dados-3d.html` e as provas `docs/design/dado-de-teste/medir-dados.cjs`.

Regras que valem para todas as etapas: o hash do guarda (`client/src/lib/treino/lutaAutomatica.igual.test.ts`) nunca muda; `lib/batalha`, `lib/treino`, `lib/dbt` e `lobby/nuvem` nunca importam `dados3d`; `VERSAO_DA_MECANICA` fica 15 e `VERSAO_DO_MOTOR_DA_LUTA` não muda; cada teste novo é visto vermelho antes do conserto (saída em `tmp/dados-3d/vermelhos/`).

Fora desta frente por ordem do dono (07/12, "Não precisa fazer nada em dragon ball"): tudo do Dragon Ball. As etapas E8a e E8b e as sobras do Dragon Ball do plano de encaixe estão canceladas.

## Decisões

Decisões do Claude (o dono não respondeu; valem): estilo A (papel e carimbo) é o padrão, B e C escolhíveis numa preferência; D6 com números; 20 e 1 natural só destacam, quem decide é o total; o som é o 'dado' que o app já tem, sem tocar duas vezes; o dado da REAÇÃO continua o de hoje (o hexágono `.bt-dado`).
As decisões D-1 a D-8 do plano de encaixe valem como decisões do Claude.

## E0. Compatibilidade (feita em 07/12)

O que mudou:
- `client/src/net/protocoloDaBatalha.ts` (D-4): `lerEfeito` devolve `'desconhecido'` quando o `seq` é válido e o `tipo` é um texto de 1 a 32 letras que este leitor não conhece (host de versão mais nova). O novo `lerEfeitos`, usado só pelo `parseBatalhaEfeitos`, pula esses efeitos e fica com o resto do lote. Continuam recusando a mensagem inteira: o tipo CONHECIDO com campo torto, o tipo que não é texto ou passa de 32 letras, a lista acima de `EFEITOS_POR_MENSAGEM` e o `seq` fora de ordem, contando também os efeitos pulados. O `lerLista` genérico continua estrito para as outras listas.
- `client/src/components/batalha/dadosDoMenu.ts`: `TIPOS_TOCAVEIS` lista os tipos que a tela sabe tocar e anunciar, e só ali (uma coisa, um lugar). `efeitoTocavel(efeito)` diz se o efeito é de um desses tipos. `anuncioDoEfeito` aceita também `EfeitoDeOutraVersao` (`seq` e `tipo`) e devolve `''` para o tipo que não conhece, inclusive no `default`.
- `client/src/components/batalha/EfeitosDaBatalha.tsx`: só o efeito tocável entra na fila. O que não é tocável só avança o `seq`: não toca nem anuncia. A `Tarefa` leva `EfeitoTocavel`, e o fim do `tocar` só desenha o número se `efeito.tipo === 'dano'` (antes, um tipo desconhecido do fio do site caía na bolha do dano com `valor` ausente e aparecia "NaN"). O `Palco` ganhou `pulaveis: Set<() => void>`, que o `pular()` chama.

Testes (1 por caso, os dois vistos vermelhos antes do conserto):
- `client/src/net/protocoloDaBatalha.efeitoDesconhecido.test.ts`: o lote [golpe, {tipo 'futuro'}, dano] volta [golpe, dano], e o lote só com o futuro volta []. O golpe torto, o tipo 42, o tipo de 200 letras e o `seq` repetido ou 0 no efeito pulado recusam. O vermelho está em `tmp/dados-3d/vermelhos/E0-T1-leitorTolerante.log`: hoje tudo dá `null`.
- `client/src/components/batalha/efeitoTocavel.test.ts`: `anuncioDoEfeito` do futuro dá `''` e `efeitoTocavel` dá false para o futuro e true para o dano, cujo anúncio segue "Juggernaut: 12 de dano". O vermelho está em `tmp/dados-3d/vermelhos/E0-T2-efeitoTocavel.log`: hoje o anúncio sai `undefined`.

Execução fora dos testes: um smoke de descarte, já apagado, montou o `EfeitosDaBatalha` no jsdom sem nenhuma prop opcional. Os efeitos {tipo 'futuro'} e {tipo 'teste', com campos} não puseram nada na camada nem no anúncio. O dano seguinte pôs "12" e anunciou "Juggernaut: 12 de dano", sem "NaN".

Decisões do Claude nesta etapa:
- O `seq` de cada item é conferido no item cru, antes de ler o efeito, para contar também os pulados. O `lerEfeito` continua devolvendo só o que leu.
- O teto do nome do tipo desconhecido é 32 letras. Acima disso, ou se não for texto, a mensagem é tratada como forjada, não como versão nova.
- `efeitoTocavel` é um predicado de tipo que olha só o `tipo`, o discriminante da união. Quem confere os outros campos do tipo conhecido é o leitor do fio: estrito na LAN e, no site, o motor do DO.
- O tipo novo da união que ainda não tem desenho fica FORA de `TIPOS_TOCAVEIS`. Assim, entre a E2 e a E4 o efeito 'teste' não mostra nada na tela, e nunca "Esquivou". A E2 não precisa editar a tela para compilar: a `Tarefa` só leva tipos tocáveis.

Para a E4, que é quem desenha o 'teste':
- pôr `teste: true` em `TIPOS_TOCAVEIS`;
- pôr o ramo do 'teste' no `tocar` ANTES do `motor.posicao(consultar, efeito.tokenId)`, porque o 'teste' não tem `tokenId` no topo e o tsc acusa;
- pôr o `case 'teste'` no `anuncioDoEfeito`, porque o `default: ''` esconde o esquecimento;
- usar o `pulaveis` do Palco: a mesa registra o próprio `pular` e o tira ao acabar.

O que sobra da E0, com dono e motivo:
- `pulaveis` ainda não tem quem o use. Dono: E4, a mesa 3D. Na E0 não houve execução que o exercitasse, porque o `Palco` não é exportado e nada se registra nele ainda.
- A aba do jogador LAN aberta ANTES desta versão (leitor estrito antigo) ainda derruba o lote que tiver um 'teste'. Dono: o Claude, na publicação. Motivo: não há como consertar código que já está carregado no navegador; as notas da versão dizem "jogador: recarregue a página".
- O site com cache anterior a esta versão e o DO novo ainda podem mostrar "NaN" uma vez por teste, até a página recarregar. Dono: quem publica. Motivo: o DO não sabe a versão da aba; publicar o Pages ANTES do Worker/DO.
