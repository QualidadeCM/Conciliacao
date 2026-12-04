# Plataforma de Conciliação da Produção — índice do repositório

Onde encontrar cada coisa. A raiz tem só o que o sistema usa para rodar; o resto está organizado por assunto.

## O que roda

| Item | O que é |
|---|---|
| `plataforma.html` | A plataforma inteira (telas e motor de análise). O servidor lê este arquivo pelo caminho definido em `PLATAFORMA_HTML` no `.env`, por isso ele **fica na raiz**. |
| `conversor-pdf-local/` | Serviço Node (PM2) no servidor: converte PDFs, grava pacotes na rede, varre NFs, envia ao Slack, gera relatórios. Também tem `backup-banco.js` e `arquivar-storage.js`. **Fica na raiz** (o PM2 roda dali). |

## `docs/` — documentação

| Pasta | Conteúdo |
|---|---|
| `docs/manual/` | `MANUAL_DE_USO.md` — como usar a plataforma no dia a dia. |
| `docs/sistema/` | `SISTEMA_ATUAL_E_MIGRACAO_PD.md` (como o sistema funciona hoje, todas as telas, e o que o P&D precisa para a migração), `MELHORIAS_E_CORRECOES.md` (pontos para decisão) e `MIGRAR_PLATAFORMA_PARA_SERVIDOR.md`. |
| `docs/regras/` | Regras da análise: `CLASSIFICACAO_VERIFICACOES_NC_RESSALVA.md` (o que é NC e o que é ressalva), `COMO_CONFIGURAR_ALERTA_SLACK.md`, `PROTOCOLO_AGENTE_CONCILIACAO.md` e `FORM-GQ-0047_Rev9_mapa_celulas.md`. |

## `sql/` — scripts do banco (rodam no SQL Editor do Supabase)

| Pasta | Conteúdo |
|---|---|
| `sql/migrations/` | `migration-*.sql`: histórico de alterações do banco, em ordem de criação. |
| `sql/manutencao/` | Consultas e correções pontuais: espaço no Supabase, FORM em branco, falso "RC sem lote", reclassificar erro da plataforma. |
| `sql/backup/` | `extrair-estrutura-banco.sql` — extrai a estrutura do banco para o P&D. |

## `referencias/` — arquivos de exemplo e documentos-base

PDFs, planilhas e etiquetas de exemplo (OP, RC, Ficha Mestre, Template de Fichas, Manual de Conciliação, Guia para Análise da OP, Instrução do Projeto, FORM-GQ-0085-01). Servem para consulta e testes; o sistema não os lê.

## Publicar uma alteração

```
cd C:\conciliacao
git add -u
git commit -m "descrição da alteração"
git push
```

No servidor: `git pull` e, só se o `server.js` mudou, `pm2 restart conversor-pdf`. Depois, todos atualizam a plataforma com Ctrl+F5.
