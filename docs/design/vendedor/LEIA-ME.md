# Protótipo da loja

Abra `index.html` com dois cliques. Não precisa de internet nem de servidor. Nada aqui mexe no programa.

## O que existe hoje

A banca do ponto "!" já vende: até 30 mercadorias com nome, preço e estoque, algumas escondidas debaixo do balcão. A jogadora vê a lista e aperta "Quero"; o mestre aprova, pode comprar da ficha por metade do preço e pode desfazer.

O que é fraco: é uma lista com botões. As coisas do mestre aparecem pequenas, cada uma entra por um formulário, o preço nunca muda, não há conversa, leva-se uma coisa por vez e o mestre não vê o que ela está olhando.

## O que mudou

- **Não há mais boneco.** Sem rosto, sem corpo e sem "aparência". O centro da tela é a vitrine, com as coisas do mestre.
- **Qualquer imagem serve.** Desenho recortado fica em pé na prateleira; foto e retrato ganham moldura; fundo branco liso some; coisa sem imagem vira um cartão escrito, com o ícone da categoria.
- **Pôr coisa é rápido.** O Acervo fica ao lado: clique, arraste uma, várias ou a pasta inteira, ou busque e aperte Enter. Solte um arquivo do computador (ou cole com Ctrl+V) e a coisa nasce na hora, já pedindo nome e preço.
- **Muda-se em cima da coisa:** nome e preço na plaqueta; quantidade, destaque, escondida e tirar ao passar o mouse. Prateleiras com nome, páginas, preço em lote e loja guardada para usar em outra cena.
- **Onze cenários sem gente,** e a sua imagem também serve de fundo. Quem vende é só um nome, e uma imagem sua, se quiser.
- **A pechincha ficou nas coisas da loja:** a balança pende conforme a oferta, a vela é a paciência, a etiqueta mostra o preço riscado e o novo, e a loja responde por bilhete.

## Como mexer

A página abre na **Tela do mestre**, com a loja vazia. Encha do seu jeito ou aperte **Encher com mercadorias de exemplo**. Depois passe para a **Tela da jogadora**: é a mesma loja, no mesmo momento. Na do mestre, duas pessoas de mentira fazem compras sozinhas; dá para desligar.

Na plaqueta, Enter vai do nome para o preço e do preço para a próxima coisa. Ctrl ou Shift marca várias; Delete tira da loja; Ctrl+Z desfaz. Dois cliques no nome da prateleira mudam o nome dela.

De fábrica só vem o simples. **Tudo ligado** acende o resto: troca, fiado, encomenda, notícias que mudam o preço, estoque que renova, novidade da semana, senha, fila e disputa pelo último. Cada mecânica tem a sua chave e o seu valor na aba **Regras**, com "Voltar ao de fábrica".

As imagens do Acervo de mentira foram feitas para o teste: quadradas, em pé, em faixa, minúsculas, escuras, claras, com e sem fundo.

## Três perguntas

1. Solte três imagens suas na loja. Alguma ficou feia ou pequena? Qual?
2. Ponha umas dez coisas. Em que momento você teve de parar para pensar?
3. Sem rosto, a balança, a vela e a etiqueta bastaram para você saber se a loja ia aceitar?

## Decisões do Claude, para você trocar se quiser

- A mesma coisa posta duas vezes soma na quantidade, em vez de ocupar dois lugares.
- Pasta solta em "+ Prateleira" vira uma prateleira com o nome da pasta.
- O que está na bandeja de alguém não sai da loja nem quando se esvazia a vitrine.
- O preço da etiqueta sempre vale: pechinchar nunca é obrigatório.
- Até onde a loja desce, o humor exato e o que está debaixo do balcão só aparecem na tela do mestre.
- Quem ofende não perde a loja, só aquela mercadoria naquele dia. O mestre pode mandar esquecer.
- Vender e comprar de volta nunca dá lucro.

## Para quem mexe no código

As fontes estão em `fonte/`: `conta/` é a regra pura, `arte/` desenha, `tela/` é a página, `imagens/` são as imagens de teste. Rode da raiz do repositório:

- `node docs/design/vendedor/fonte/montar.cjs` monta o `index.html`.
- `node --test docs/design/vendedor/vendedor.test.mjs` roda os testes e os robôs.
- `node docs/design/vendedor/fonte/passeio.cjs <pasta>` usa a página com mouse e teclado, mede o tempo de pôr 20 coisas e os quadros, e faz a folha de contato.
- `node docs/design/vendedor/fonte/ouvir.cjs <pasta>` grava e mede os sons.
- `node docs/design/vendedor/fonte/folha.cjs <pasta> cenarios` pinta os cenários, sem navegador (também `itens`).
- `node docs/design/vendedor/fonte/imagens.cjs` refaz as imagens de teste.
