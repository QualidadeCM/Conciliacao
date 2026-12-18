# Manual de Uso — Plataforma de Conciliação da Produção

Guia rápido de como usar o dia a dia da plataforma. Para instalação/migração do
serviço, veja `MIGRAR_PLATAFORMA_PARA_SERVIDOR.md`.

---

## 1. Acesso

Abra a plataforma pelo endereço combinado com a Garantia da Qualidade
(ex.: `http://192.168.21.28:3001/`). O acesso é feito com e-mail e senha da
Confiance — não existe cadastro próprio na tela de login: quem precisa de
conta nova recebe um **convite por e-mail** (feito em Configurações →
Usuários, por quem tem permissão de admin/gestor).

Se aparecer "conexão recusada" ou a página não carregar, o serviço pode estar
fora do ar — avise a Qualidade.

---

## 2. Menu lateral

| Item | Para quê |
|---|---|
| **Dashboard** | Indicadores gerais: total de análises, conformes/ressalvas/corrigidas, documentos mais corrigidos, retorno das correções por setor, melhorias regulatórias sugeridas. Tem o botão **Gerar relatório**. |
| **Análise** | Onde se sobe os documentos de um lote e roda a conciliação. |
| **Histórico** | Lista de todas as análises já feitas, com filtros, exportações e reenvio de cobranças. |
| **NFs de venda** | Rastreabilidade: liga cada número de série a sua nota fiscal de saída. |
| **Cadastro** | Catálogo de produtos, Fichas Mestres, Tempos de estágio e o template do FORM-GQ-0047. |
| **Solicitações** | Pedidos de ações sensíveis (excluir, refazer etc.) que precisam de aprovação de quem tem mais permissão. |
| **Configurações** | Pasta de destino do pacote, usuários, operadores, planilha do PCP, pasta de rede das NFs. |

Clique no ícone de seta ao lado do logo para recolher o menu e ganhar mais
espaço de tela.

Atalhos de teclado: `g d` Dashboard, `g a` Análise, `g h` Histórico,
`g c` Cadastro, `/` foca a busca, `?` mostra a lista de atalhos.

---

## 3. Fazer uma análise (tela "Análise")

1. Escolha uma OP pendente na lista, ou clique em "Nova análise avulsa".
2. Envie os documentos do lote — pode **arrastar a pasta inteira**: a
   plataforma separa sozinha OP, RC, etiqueta externa, etiquetas de
   acessório, reprocesso, RNC e FORM. Se preferir, anexe um por um nos
   quadros à direita.
3. Os 4 primeiros documentos (OP, RC, Etiqueta Externa, FORM-GQ-0047) são
   obrigatórios; os demais só se existirem no lote.
4. Clique em **Analisar lote**. O resultado (parecer) aparece na tela, com
   os apontamentos encontrados, se houver.
5. Se a análise for bloqueada com a mensagem de que a **Ficha Mestre** do
   produto não existe ou não está apta, aparece um aviso com o botão
   **"Abrir a Ficha Mestre"** — ele abre o cadastro por cima da tela, já
   com os documentos anexados prontos para pré-preencher a ficha. Ao salvar
   e fechar, clique em "Analisar lote" de novo.
6. Com o parecer pronto, é possível: baixar o pacote completo (ZIP), enviar
   NC ao Slack, justificar ressalvas, ou navegar para a próxima/anterior
   análise do histórico sem sair da tela (setas do teclado).
7. **Lote que já tem análise:** se a OP + série já foi analisada (com NC ou
   ressalva), a plataforma pergunta como registrar a nova análise:
   **Documentos corrigidos** (conta como correção) ou **Erro da plataforma**
   (com motivo; não conta como NC nem correção). Ela fica ligada à análise
   anterior, sem duplicar o lote.
8. **Pacote que não foi para a rede:** se aparecer o aviso vermelho "O pacote
   NÃO foi salvo na pasta da rede", o lote continua pendente. Confira o motivo,
   feche o arquivo se estiver aberto em outro programa e clique em "Baixar
   pacote" de novo.

### Analisar várias pastas

Em **Análise → Analisar várias pastas**, escolha a pasta-mãe (uma subpasta por
OP). Confira a lista e clique em **Analisar N lote(s)**: os lotes são
analisados um a um. Depois, **Ver parecer** abre cada um, com as setas de
anterior/próximo para percorrer a fila.

- Fechou a aba no meio? Selecione a mesma pasta-mãe: o que já foi analisado
  aparece como "Já analisada" (com parecer) e o resto continua na fila.
- **Lote com situação "Ficha/produto"** (produto não cadastrado, sem Ficha ou Ficha
  não apta): para quem tem permissão de cadastro, a linha mostra **Cadastrar
  produto**, **Cadastrar Ficha** ou **Abrir Ficha**. O editor abre por cima da
  fila, com os documentos da pasta prontos em "Importar de documentos". Revise,
  marque **Ficha revisada e apta para análise** e salve: todos os lotes do mesmo
  produto são conferidos de novo e passam a "Pronta".
- **Análise retroativa** (para quem pode refazer análise): marque a opção para
  registrar cada lote com a **data da conciliação** da OP, para lotes do
  passado que não foram analisados na época.

---

## 4. Histórico

Lista todas as análises. Filtros disponíveis: período, equipamento, modelo,
origem, status, e (quando o status é "Em aberto", "Não conforme" ou
"Conforme com ressalvas") um filtro extra por **Problema** — Etiqueta, OP ou
os dois juntos. Também dá para filtrar só pendentes ou só lotes sem NF de
venda vinculada.

Botão **Ações** reúne:

- **Importar planilha** — dá entrada em várias OPs de uma vez via XLSX.
- **Reanalisar documentos corrigidos** — reprocessa lotes cujos documentos
  foram corrigidos (qualquer documento, inclusive pastas inteiras). Conta
  como **correção** nos indicadores. Se o problema foi da plataforma (e os
  documentos estavam certos), marque **"Erro da plataforma"** e descreva o
  erro: a reanálise **não** conta como não conformidade nem como correção.
- **Enviar problema em pacote** — agrupa o mesmo apontamento em várias OPs e
  manda uma única mensagem ao Slack do setor responsável, marcando quem
  executou o estágio responsável (Almoxarifado → Estágio 50; PCP → Estágio
  60). OPs já cobradas por aquele mesmo problema aparecem com a marca "já
  enviada há X dias" e vêm desmarcadas — só reenvia se você marcar de novo.
  Itens tratados só pela Garantia da Qualidade (aptidão de inspetor, FORM,
  Ficha Mestre) não entram no envio.
- **Exportar OPs em aberto** — planilha com uma linha por apontamento
  pendente (o que falta corrigir, de quem e onde).
- **Exportar Histórico** — planilha com todas as análises do período filtrado,
  incluindo a **NF de venda** vinculada (número, emissão, cliente e tipo de
  saída).

**Acompanhamento de correções.** Cada envio ao Slack fica registrado. Na
linha da análise aparece o chip de situação (aguardando, atrasada ou
retornou) e há filtros para isso. O prazo é de **1 dia útil** quando o lote
já saiu com NF de venda e de **3 dias úteis** nos demais (segunda a sexta,
sem feriados). No Dashboard, o cartão "Retorno das correções por setor"
resume o cenário.

**Refazer a análise de um lote.** Na tela do parecer, **Refazer** reanalisa
com documentos corrigidos; **Refazer — erro da plataforma** reanalisa com os
mesmos documentos e exige o motivo (fica registrado e a reanálise não é
contada como correção).
- **Exportar p/ auditoria** — formato específico para auditoria externa. Lista os
  lotes cujo pacote já foi baixado; o pacote de cada um é gerado na hora (alguns
  segundos por lote — não feche a aba durante a geração).
- **Backup mensal** — gera um arquivo de backup das análises do mês.

---

## 5. NFs de venda

Cruza os números de série analisados com as notas fiscais de saída (venda,
comodato, demonstração etc.) lidas da pasta de rede configurada.

Abas:

- **OPs sem NF** — série já analisada, mas nenhuma nota encontrada ainda.
- **Vinculadas** — nota encontrada e análise já encerrada (conforme).
- **Saiu com análise em aberto** — saiu numa nota, mas a análise ainda tem
  pendência (ressalva ou não conformidade) — atenção redobrada.
- **Não lidos** — arquivos que a plataforma tentou ler e não conseguiu
  (nota corrompida, formato inesperado etc.).

A plataforma faz uma varredura automática da pasta de rede **todo dia** (a
frequência pode ser trocada para mensal em Configurações → pasta de rede das
NFs). O botão **Varrer agora** dispara uma nova leitura na hora (só lê
arquivo novo ou alterado — não reprocessa o que já foi lido). Se a nota não
foi lida corretamente, use **Vincular NF** na aba "OPs sem NF" para informar
manualmente ou reenviar o PDF daquela nota.

Clique no número de série de qualquer linha para ver a linha do tempo de
todas as notas daquele equipamento.

---

## 6. Cadastro

- **Catálogo de Produtos** — cadastro de cada modelo (código Sapiens,
  registro ANVISA etc.). Sem produto cadastrado, a análise não roda.
- **Fichas Mestres** — cada ficha define uma derivação de um produto:
  acessórios esperados, estágios aplicáveis, dados do fabricante. Uma ficha
  precisa estar marcada como **"Ficha revisada e apta para análise"** para
  que o sistema aceite analisar lotes daquele produto. Dá para importar os
  dados a partir de documentos exemplo (OP, RC, etiquetas) em vez de digitar
  tudo.
- **Tempos de estágio** — configura, por equipamento e estágio, o tempo
  médio esperado, a tolerância (%) e uma margem em minutos; liga/desliga a
  checagem por estágio. Mostra a mediana observada no histórico como
  referência para calibrar.
- **Template FORM-GQ-0047** — arquivo XLSX usado para gerar o formulário
  preenchido após a análise.

---

## 7. Configurações

- **Pasta de destino do pacote** — onde o ZIP baixado é salvo na rede.
- **Usuários** — convidar pessoas (por e-mail) e definir nível de permissão.
- **Operadores** — cadastro de nome, código e Slack ID (usado nas menções
  automáticas de NC).
- **Planilha do PCP** — origem da lista de OPs pendentes.
- **Pasta de rede das NFs** — caminho(s) onde ficam os PDFs de nota fiscal,
  com suporte a `{ANO}`/`{ANO-1}` no caminho.

---

## 8. Dúvidas comuns

**"A página não carrega"** — confira se o serviço (`conversor-pdf-local`)
está no ar na máquina onde ele está rodando (`pm2 list`).

**"Diz que a Ficha Mestre não está apta"** — normal para produto ainda não
revisado; use o botão "Abrir a Ficha Mestre" que aparece no próprio aviso.

**"Baixei o pacote e não salvou na pasta certa"** — confira em
Configurações → Pasta de destino do pacote.

**Dúvida técnica ou sobre a stack** — falar com Maria Luiza (Garantia da
Qualidade).
