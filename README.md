# Faça Contas

Calculadoras de investimento, matemática e estudo — feitas para quem está começando.

**Site no ar:** [facacontas.com.br](https://facacontas.com.br)

## O que tem no site

Três calculadoras, pensadas para quem está dando os primeiros passos nos investimentos:

1. **Juros compostos com aporte corrigido todo ano** — simula o crescimento de um valor inicial com aportes mensais, com a opção de corrigir o aporte todo ano por uma taxa (por exemplo, a inflação).
2. **Aposentadoria e renda passiva** — calcula quanto juntar para viver de renda, separando o rendimento do investimento da correção da meta pela inflação (IPCA).
3. **Quanto aportar para chegar na meta** — a conta inversa: você diz quanto quer juntar e em quanto tempo, e a calculadora mostra quanto guardar por mês.

E três guias rápidos, em linguagem simples:

- O que são juros compostos?
- Quanto preciso juntar para me aposentar?
- Quanto guardar por mês para chegar na minha meta?

As calculadoras são ligadas entre si: mudar o aporte, o prazo ou a taxa em uma atualiza as outras.

## Como foi feito

- HTML, CSS e JavaScript puros, em um único arquivo (`index.html`) — sem servidor e sem banco de dados.
- Todos os cálculos rodam no navegador do visitante: nenhum valor digitado é enviado ou guardado.
- Hospedado na Cloudflare, com domínio próprio.
- Publicação automática: toda mudança salva na branch `main` deste repositório é publicada no site pela Cloudflare, sem upload manual. Mudanças em outras branches geram um link de prévia para revisão antes de publicar.

## Autor

Marcelo Mota — projeto pessoal para aprender programação e ajudar quem está começando a investir.
