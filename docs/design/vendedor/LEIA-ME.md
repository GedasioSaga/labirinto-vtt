# Protótipo do vendedor

Abra `index.html` com dois cliques. Não precisa de internet nem de servidor. Nada aqui mexe no programa.

## O que existe hoje

A banca do ponto "!" já vende: até 30 mercadorias com nome, preço e estoque, algumas escondidas debaixo do balcão. A jogadora vê a lista e aperta "Quero"; o mestre aprova, pode comprar da ficha por metade do preço e pode desfazer. As lojas da população abrem e fecham pela hora, têm equipe, fila que anda e boato.

O que é fraco: é uma lista com botões. O vendedor não tem cara nem voz, o preço nunca muda, não há conversa, leva-se uma coisa por vez, não se compara com o que já se usa, o mundo não mexe em nada e o mestre não vê o que ela está olhando.

## O que mudou

- **A banca virou uma loja.** O vendedor fica atrás do balcão e reage. A jogadora clica para olhar de perto e arrasta para a bandeja.
- **Dá para pechinchar.** Arraste a sua marca na régua e ofereça. A cara dele muda antes de você soltar, e a vela é a paciência dele. Elogiar, apontar um defeito que você achou, levar mais de um ou ameaçar ir embora muda a resposta, e cada vendedor tem um jeito.
- **Vender é igual a comprar:** arraste da mochila para a bandeja.
- **O mestre vê tudo ao vivo** e pode responder, dar outro preço, falar pela boca do vendedor e desfazer.
- **Nove lojas num clique,** com rosto, nome e estoque sorteados. Tudo pode ser editado.

## Como mexer

Na barra de cima, troque entre **Tela da jogadora** e **Tela do mestre**: é a mesma loja, no mesmo momento. Na do mestre, duas pessoas de mentira fazem compras sozinhas; dá para desligar.

De fábrica só vem o simples. **Tudo ligado** acende o resto: troca, fiado, encomenda, notícias que mudam o preço, estoque que renova, novidade da semana, senha, fila e disputa pelo último. Cada mecânica tem a sua chave e o seu valor em **Mais escolhas**, com "Voltar ao de fábrica".

Vale experimentar: o **Leilão**, a **senha** do Clandestino (está na aba "O mundo") e, em Mais escolhas, **Eu respondo no lugar dele** e **Teste de perícia no lugar da conversa** (esses dois mudam o jogo todo, por isso ficam fora do "Tudo ligado").

## Três perguntas

1. Foi gostoso pechinchar ou cansou? Em que momento?
2. O que faltou no lado do mestre?
3. Qual tipo de vendedor você usaria primeiro?

## Decisões do Claude, para você trocar se quiser

- O preço da etiqueta sempre vale: pechinchar nunca é obrigatório.
- A margem dele, o humor exato e o que está debaixo do balcão só aparecem na tela do mestre.
- Quem ofende não perde a loja, só aquela mercadoria naquele dia. O mestre pode mandar ele esquecer.
- Vender e comprar de volta nunca dá lucro.
- No leilão, quem dá o maior lance fica com as moedas presas até a vela apagar.

## Para quem mexe no código

As fontes estão em `fonte/`: `conta/` é a regra pura, `arte/` desenha, `tela/` é a página. Rode da raiz do repositório:

- `node docs/design/vendedor/fonte/montar.cjs` monta o `index.html`.
- `node --test docs/design/vendedor/vendedor.test.mjs` roda os testes e os robôs.
- `node docs/design/vendedor/fonte/passeio.cjs <pasta>` joga com o mouse e mede os quadros; com `--fotos`, faz a folha de contato.
- `node docs/design/vendedor/fonte/ouvir.cjs <pasta>` grava e mede os sons.
- `node docs/design/vendedor/fonte/folha.cjs <pasta> vendedores` pinta os rostos, sem navegador (também `itens` e `cenas`).
