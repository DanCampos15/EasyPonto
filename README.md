# EasyPonto — Controle de Ponto & Banco de Horas

Web app full-stack local, moderno e responsivo para **controle de ponto diário** e **gestão de banco de horas** em jornadas de **42 horas semanais**, com alternância semanal entre **Escala Normal (5x2)** e **Escala de Plantão**.

Todos os dados são salvos automaticamente em um **banco de dados SQLite local** (`data/easyponto.db`) com suporte a **Exportar / Importar Backup em JSON**, modo **Claro / Escuro** e formato estrito **24h (`HH:mm`)** em **Português (PT-BR)**.

---

## Principais Recursos

- **Escalas Semanais Configuráveis (42h/semana):** alterne semana a semana entre *Escala Normal (5x2)* e *Escala de Plantão* sem afetar semanas anteriores ou futuras.
- **Registro Rápido & Edição Manual Inline:** botão **"Registrar Ponto Agora"** com relógio digital ao vivo + edição manual em campos 24h (`HH:mm`), adaptando-se automaticamente para **2 batidas** no Sábado de Plantão.
- **Previsão Dinâmica de Saída (Dia Atual):** calcula automaticamente que horas você precisa sair para fechar o dia zerado (`00:00`), considerando o intervalo padrão antes do almoço e o intervalo real após o retorno.
- **Saldo Inicial do Banco de Horas:** configure um saldo anterior positivo (`+`) ou negativo (`-`) somado exclusivamente ao **Banco Total Acumulado**, sem distorcer os saldos isolados do dia, da semana ou do mês.
- **Feriados, Faltas e Horas Extras em Folgas:** marque dias como *Feriado / Abonado* (meta `00:00`), *Falta / Folga compensada* (abate a meta do dia) ou registre trabalho em dias de folga com crédito 100% positivo.
- **Persistência Durável em SQLite Local + Backup JSON:** backend Node.js + Express usando SQLite nativo (`node:sqlite`, modo WAL) e transações atômicas na importação de backups.
- **Cálculos Imunes a Fuso Horário:** todas as datas utilizam calendário local (`YYYY-MM-DD`) e toda aritmética de tempo usa **minutos inteiros com sinal**.
- **Light Mode & Dark Mode** e layout totalmente responsivo (Desktop e Mobile).

---

## Regras de Escala (42h Semanais)

| Escala | Dias | Horário Padrão | Intervalo | Batidas | Meta Diária | Total Semanal |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **Normal (5x2)** | Segunda a Sexta | `08:00` · `12:24` · `14:00` · `18:00` | `1h36` | 4 | `08h24` | **42h00** |
| **Normal (5x2)** | Sábado e Domingo | Folga | — | até 4* | `00h00` | — |
| **Plantão** | Segunda a Quinta | `07:30` · `11:30` · `12:30` · `18:00` | `1h00` | 4 | `09h30` | **42h00** |
| **Plantão** | Sexta-feira | Folga | — | até 4* | `00h00` | — |
| **Plantão** | Sábado | `08:00` · `12:00` | Sem almoço | **2** | `04h00` | — |
| **Plantão** | Domingo | Folga | — | até 4* | `00h00` | — |

> \* Em dias de **Folga** ou **Feriado / Abonado**, você pode registrar tanto 2 batidas diretas (`Entrada` + `Saída`) quanto 4 batidas com almoço — todas as horas trabalhadas somam integralmente como saldo positivo.

---

## Stack Tecnológica

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Lucide React
- **Backend Local:** Node.js 24 LTS, Express 5, TypeScript (`tsx`)
- **Banco de Dados:** SQLite nativo do Node (`node:sqlite` / `DatabaseSync`, modo WAL)
- **Testes:** Vitest + Supertest (testes unitários de regras de negócio + integração REST/SQLite)

---

## Pré-requisitos

- **Node.js 22.13+ ou 24 LTS** (recomendado **Node.js 24 LTS**, que inclui `node:sqlite` habilitado nativamente sem compilação C++).
- **npm 10+**

Verifique suas versões:

```bash
node -v
npm -v
```

---

## Instalação e Execução

1. **Clone o repositório e instale as dependências:**

```bash
git clone <URL_DO_SEU_REPOSITORIO>
cd EasyPonto
npm install
```

2. **Escolha como executar:**

### Modo Uso Diário / Produção Local (recomendado)

Compila o frontend e sobe um único servidor (API + Interface Web) em **http://127.0.0.1:3001**:

```bash
npm run build
npm start
```

### Modo Desenvolvimento (com Hot Reload)

Sobe simultaneamente o backend Express (`:3001`) e o frontend Vite (`:5173`, com proxy automático `/api` → `:3001`):

```bash
npm run dev
```

Acesse **http://localhost:5173** no navegador.

### Testes e Verificação de Build

```bash
npm test        # Executa todos os testes unitários e de integração API/SQLite
npm run build   # Executa checagem estrita de TypeScript + build de produção Vite
```

> Variáveis opcionais de ambiente (`PORT`, `HOST`, `EASYPONTO_DB_PATH`) estão documentadas em [`.env.example`](.env.example).

---

## Como Utilizar o App no Dia a Dia

### 1. Entendendo os 4 Cards do Topo (Dashboard)
- **Saldo de Hoje:** mostra o saldo fechado do dia atual (`+HH:mm` em verde, `-HH:mm` em vermelho ou `00:00`). Enquanto você estiver trabalhando (Entrada preenchida e ainda sem Saída), exibe **Em aberto** sem descontar prematuramente a jornada do seu banco.
- **Semana Atual / Selecionada:** soma os saldos dos dias contabilizados na semana exibida, junto com o progresso de horas trabalhadas sobre a meta semanal (`42:00`, ajustada automaticamente em caso de feriados).
- **Mês:** soma os saldos de todos os dias contabilizados do mês selecionado. Use as setas `<` e `>` no card para navegar pelos meses e clique em **Ver resumo** para abrir o detalhamento semanal clicável daquele mês.
- **Banco Total:** soma o **Saldo Inicial** configurado com todos os saldos diários já registrados no histórico (`Inicial + Registros`).

### 2. Registrando Pontos (Batidas)
- **Botão rápido (`Registrar ... Agora`):** preenche automaticamente o próximo campo vazio do dia atual usando a hora atual do relógio (`HH:mm`). No Sábado de Plantão, preenche diretamente `Entrada` → `Saída`.
- **Edição manual inline:** clique em qualquer campo de horário da tabela/cards e digite no formato 24h (ex.: `0800` formata automaticamente para `08:00`, ou digite `08:00`). Pressione `Enter` ou saia do campo para salvar automaticamente no SQLite.
- **Validação automática:** se algum horário ficar fora de ordem cronológica (ex.: Saída anterior à Entrada), o dia exibe um aviso inline para correção antes de entrar nos totais.

### 3. Previsão de Saída (Dia Atual)
Assim que você registra a **Entrada** do dia atual, o painel **Previsão de Saída (Hoje)** calcula em tempo real o horário exato para encerrar o expediente com saldo `00:00`:
- **Após a Entrada:** considera o intervalo padrão da escala ativa (`1h36` na Normal ou `1h00` no Plantão).
- **Após a Saída Almoço:** sugere o horário de retorno do almoço e mantém a previsão atualizada.
- **Após o Retorno Almoço:** recalcula o horário exato de saída com base no **tempo real de almoço** realizado.
- **Sábado de Plantão:** calcula diretamente `Entrada + 04:00`.

### 4. Alternando a Escala por Semana (Normal ↔ Plantão)
Na barra acima da tabela semanal:
- Use as setas `<` e `>` para navegar entre semanas (e o botão **Semana Atual** para voltar rapidamente a hoje).
- Alterne entre **Escala Normal (5x2)** e **Escala de Plantão**. Todas as metas diárias, placeholders, o modo de 2 batidas do Sábado, a previsão de saída e os saldos daquela semana, do mês e do banco total são recalculados instantaneamente.

### 5. Feriados, Faltas e Horas Extras em Folgas
Na coluna **Ações** de cada dia:
- **Feriado / Abonado** (ícone de calendário riscado): zera a meta do dia para `00:00`, evitando horas negativas. Se você trabalhar nesse dia, todas as horas contam como saldo positivo.
- **Falta / Folga compensada** (ícone de calendário com X, visível em dias úteis sem batidas): abate a meta daquele dia útil do banco de horas (ex.: `-08:24`, `-09:30` ou `-04:00`).
- **Limpar dia** (ícone de lixeira): remove todas as batidas e marcações daquele dia.
- **Horas extras em folgas:** basta preencher `Entrada` e `Saída` (ou os 4 horários) em um dia de folga; 100% do tempo trabalhado soma como crédito positivo.

### 6. Configurando o Saldo Inicial
1. Clique em **Saldo Inicial** no cabeçalho (ou em **Inicial** no card **Banco Total**).
2. Escolha **Positivo (+)** ou **Negativo (-)**, informe as horas (sem limite de 23h) e os minutos (`00`–`59`).
3. Clique em **Salvar Saldo**. O valor é gravado no SQLite, entra no backup JSON e soma apenas ao **Banco Total Acumulado**.

### 7. Backup e Restauração (JSON)
Clique em **Backup JSON** no cabeçalho para:
- **Exportar Backup:** baixa um arquivo `easyponto-backup-YYYY-MM-DD.json` contendo todas as batidas, escalas semanais, saldo inicial e preferência de tema.
- **Importar Backup:** selecione um arquivo `.json` exportado, confira o resumo de validação exibido na tela e clique em **Confirmar e Restaurar no Banco** (a substituição é transacional: ou tudo é restaurado com sucesso ou nada é alterado).
- **Zerar Banco de Dados Local:** opção com dupla confirmação para limpar todos os registros.

---

## Armazenamento de Dados e Privacidade

- O banco de dados fica armazenado localmente em **`./data/easyponto.db`**.
- A pasta `data/` e arquivos `*.db*` estão listados no `.gitignore` para que seus registros pessoais de ponto **nunca** sejam enviados ao GitHub por acidente.

---

## Opcional: Iniciar Automaticamente no Linux (`systemd --user`)

Se você usa Linux com `systemd` e quer que o EasyPonto rode automaticamente em segundo plano toda vez que iniciar o computador:

1. Gere o build de produção:
   ```bash
   npm run build
   ```
2. Crie o arquivo `~/.config/systemd/user/easyponto.service` ajustando os caminhos para o seu usuário e diretório do projeto:
   ```ini
   [Unit]
   Description=EasyPonto — Controle de Ponto e Banco de Horas (Local SQLite)
   After=network.target

   [Service]
   Type=simple
   WorkingDirectory=/caminho/para/EasyPonto
   Environment=NODE_ENV=production
   Environment=HOST=127.0.0.1
   Environment=PORT=3001
   ExecStart=/caminho/para/node /caminho/para/EasyPonto/node_modules/tsx/dist/cli.mjs /caminho/para/EasyPonto/server/index.ts
   Restart=on-failure
   RestartSec=3

   [Install]
   WantedBy=default.target
   ```
3. Ative e inicie o serviço:
   ```bash
   systemctl --user daemon-reload
   systemctl --user enable --now easyponto.service
   ```
4. Comandos úteis:
   ```bash
   systemctl --user status easyponto.service
   systemctl --user restart easyponto.service
   systemctl --user stop easyponto.service
   journalctl --user -u easyponto.service -f
   ```

---

## Estrutura do Projeto

```text
EasyPonto/
├── .github/workflows/ci.yml    # CI GitHub Actions (testes + typecheck + build)
├── server/
│   ├── db.ts                   # Repositório SQLite local (node:sqlite, WAL)
│   ├── app.ts                  # API REST Express + entrega do frontend buildado
│   ├── index.ts                # Ponto de entrada do servidor local
│   └── __tests__/api.test.ts   # Testes de integração da API e persistência SQLite
├── src/
│   ├── api/pontoApi.ts         # Cliente HTTP para /api/*
│   ├── components/             # Dashboard, Header, QuickPunchBar, WeekView, Modais
│   ├── hooks/useTimeTracker.ts # Estado otimista sincronizado com SQLite
│   └── shared/                 # Tipos, datas locais, motor de escalas, cálculos e backup
│       └── utils/__tests__/    # Testes unitários das regras de negócio
├── data/                       # Banco SQLite gerado em runtime (ignorado pelo Git)
└── dist/                       # Build de produção Vite (ignorado pelo Git)
```

### Endpoints da API Local (`/api/*`)

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status do backend e caminho do arquivo SQLite |
| `GET` | `/api/state` | Estado completo (registros, escalas, saldo inicial e tema) |
| `PUT` | `/api/records/:date` | Cria ou atualiza as batidas/marcações de um dia (`YYYY-MM-DD`) |
| `DELETE` | `/api/records/:date` | Remove o registro de um dia |
| `PUT` | `/api/week-schedules/:weekStart` | Define escala (`normal` ou `plantao`) de uma semana |
| `PUT` | `/api/settings` | Atualiza `initialBalanceMinutes` e/ou `theme` |
| `GET` | `/api/backup/export` | Exporta backup completo em JSON |
| `POST` | `/api/backup/import` | Valida e restaura backup JSON em transação SQLite |
| `POST` | `/api/reset` | Limpa todos os registros e zera o saldo inicial |

---

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.
