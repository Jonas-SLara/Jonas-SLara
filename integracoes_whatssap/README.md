# Chatbot WhatsApp com Fastify e PostgreSQL

Este guia acompanha o projeto `chatbot-meta`, um backend TypeScript em construção para receber eventos da WhatsApp Cloud API. Atualmente ele sobe um servidor Fastify, conecta ao PostgreSQL com `@fastify/postgres` e disponibiliza uma rota de verificação do banco. O webhook, o histórico de conversas, o envio de mensagens e a integração com IA ainda precisam ser implementados.

## Arquitetura

O fluxo planejado é:

```mermaid
flowchart LR
  A[Cliente no WhatsApp] --> B[WhatsApp Cloud API]
  B -->|POST webhook| C[Rotas Fastify]
  C --> D[Controladores]
  D --> E[Serviços e regras de negócio]
  E --> F[(PostgreSQL)]
  E -->|Envio de mensagens| B
  E -. opcional no futuro .-> G[Serviço de IA]
```

As rotas recebem as requisições, os controladores encaminham os dados e os serviços aplicam as regras e acessam as integrações. O banco guarda conversas e mensagens. A verificação inicial da Meta utiliza `GET /webhook`; as notificações chegam por `POST /webhook`. Essas rotas ainda não existem no código.

Uma possível regra para o serviço de conversas é responder automaticamente às cinco primeiras mensagens de texto, incluir na quinta um aviso de encaminhamento e encaminhar as seguintes para atendimento humano. Essa regra é uma proposta, não um comportamento já implementado.

Estrutura atual:

```text
integracoes_whatssap/
├── .env.example                  # Exemplo de credenciais da Meta
└── chatbot-meta/
    ├── docker-compose.yml        # PostgreSQL local
    ├── package.json
    ├── src/
    │   ├── app.ts                # Cria o Fastify e registra plugins e rotas
    │   ├── server.ts             # Inicia o servidor
    │   ├── config/env.ts         # Lê variáveis de ambiente
    │   ├── plugins/db.ts         # Plugin @fastify/postgres
    │   └── healthCheck.ts        # GET /api/check
    └── tests/json/               # Exemplos de eventos da Meta
```

## Pré-requisitos

- Node.js 22 ou superior e npm.
- Docker e Docker Compose para executar o PostgreSQL localmente, ou um PostgreSQL acessível por URL.
- Para a futura integração real: conta no [Meta for Developers](https://developers.facebook.com/), aplicativo com produto WhatsApp e número de teste.
- Para receber eventos reais em desenvolvimento: endereço HTTPS público para o webhook. Mantenha o servidor local enquanto a validação e a segurança ainda não estiverem implementadas.
- Opcionalmente, uma conta e chave de um provedor de IA, caso essa integração seja desenvolvida.

## 1. Instalar e executar o projeto atual

A partir da raiz deste repositório:

```bash
cd integracoes_whatssap/chatbot-meta
npm ci
```

As dependências declaradas em `package.json` são:

| Pacote | Uso no projeto |
|---|---|
| `fastify` | Servidor e rotas HTTP. |
| `@fastify/postgres`, `pg` e `fastify-plugin` | Pool PostgreSQL e disponibilização de `app.pg` às rotas. |
| `@fastify/swagger` e `@fastify/swagger-ui` | Documentação HTTP; estão instalados, mas ainda não registrados em `app.ts`. |
| `dotenv` | Carregamento de variáveis; o script de desenvolvimento já usa `tsx --env-file`. |
| `typescript`, `tsx`, `@types/node` e `@types/pg` | Compilação, execução em desenvolvimento e tipos. |

Crie `chatbot-meta/.env` com valores locais, sem substituir credenciais que você já tenha configurado:

```dotenv
APP_PORT=3333
POSTGRES_USER=chatbot
POSTGRES_PASSWORD=chatbot_local
POSTGRES_DB=chatbot_meta
POSTGRES_PORT=5432
DATABASE_URL=postgresql://chatbot:chatbot_local@127.0.0.1:5432/chatbot_meta
VERIFY_TOKEN=escolha_um_token_local
```

O Compose lê `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` e `POSTGRES_PORT` do `.env` na pasta `chatbot-meta`. A aplicação lê `APP_PORT`, `DATABASE_URL` e `VERIFY_TOKEN`. Ajuste a URL se alterar usuário, senha, banco ou porta. Se uma senha tiver caracteres especiais, codifique-os para uso em URL. O token será usado na implementação futura do webhook.

Suba o banco e, em seguida, o servidor:

```bash
docker compose up -d
npm run dev
```

Em outro terminal, confira a conexão:

```bash
curl http://localhost:3333/api/check
```

A resposta inclui o resultado de `SELECT NOW()` em `timeNow`. O servidor escuta em `0.0.0.0`; use um ambiente de desenvolvimento confiável. Para compilar e iniciar o código compilado:

```bash
npm run build
node --env-file=.env dist/server.js
```

O script `npm start` atual não carrega o `.env` por conta própria: `src/config/env.ts` contém `dotenv.config` sem chamá-lo. O comando acima carrega as variáveis pelo Node. Alternativamente, corrija essa linha para `dotenv.config()` e então use `npm start`. Em desenvolvimento, `npm run dev` já carrega o arquivo.

Para inspecionar o banco com os valores do exemplo:

```bash
docker compose exec postgres psql -U chatbot -d chatbot_meta
```

## 2. Configurar TypeORM com PostgreSQL

O TypeORM **ainda não está instalado nem configurado**. Os passos abaixo são uma proposta para adotá-lo no projeto existente. O `pg` já instalado é o driver PostgreSQL necessário. Ao concluir a troca, o TypeORM terá seu próprio pool; remova o registro do plugin `@fastify/postgres` e adapte as consultas que usam `app.pg` para evitar manter dois pools sem necessidade.

### Instalar e habilitar decorators

Na pasta `chatbot-meta`:

```bash
npm install typeorm reflect-metadata
mkdir -p src/database/migrations src/entities
```

Em `tsconfig.json`, acrescente estas opções dentro de `compilerOptions`, preservando as demais:

```json
"experimentalDecorators": true,
"emitDecoratorMetadata": true
```

O projeto usa `"type": "commonjs"` e `"module": "NodeNext"`. Os exemplos abaixo seguem essa configuração; não é necessário mudar para ESM.

### Criar uma entidade

Crie `src/entities/Conversa.ts`:

```ts
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity("conversas")
export class Conversa {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: "varchar", length: 20, unique: true })
  telefone!: string;

  @Column({ type: "varchar", length: 30, default: "BOT" })
  status!: string;

  @Column({ type: "integer", default: 0 })
  quantidade!: number;

  @CreateDateColumn({ name: "criada_em", type: "timestamptz" })
  criadaEm!: Date;
}
```

Esta entidade é um ponto de partida para armazenar conversas. Mensagens, relacionamento com conversas e regras de atendimento ainda precisam ser modelados.

### Criar o DataSource

Crie `src/database/data-source.ts`:

```ts
import "reflect-metadata";
import "dotenv/config";
import { DataSource } from "typeorm";
import { Conversa } from "../entities/Conversa";

if (!process.env.DATABASE_URL) {
  throw new Error("Configure DATABASE_URL no arquivo .env");
}

export const AppDataSource = new DataSource({
  type: "postgres",
  url: process.env.DATABASE_URL,
  entities: [Conversa],
  migrations: [__dirname + "/migrations/*{.ts,.js}"],
  synchronize: false,
  logging: false,
});
```

Execute os comandos a partir de `chatbot-meta`, onde está o `.env`. A importação de `dotenv/config` carrega as variáveis tanto para a CLI quanto para a aplicação. `synchronize: false` deixa a evolução do esquema sob controle das migrations. O caminho das migrations atende ao TypeScript em `src` e ao JavaScript compilado em `dist`.

### Gerar e executar migrations

Adicione os scripts abaixo ao objeto `scripts` de `package.json`, preservando os existentes:

```json
"typeorm": "tsx ./node_modules/typeorm/cli.js",
"migration:generate": "npm run typeorm -- migration:generate -d src/database/data-source.ts",
"migration:run": "npm run typeorm -- migration:run -d src/database/data-source.ts",
"migration:revert": "npm run typeorm -- migration:revert -d src/database/data-source.ts",
"migration:show": "npm run typeorm -- migration:show -d src/database/data-source.ts"
```

Com o PostgreSQL ativo e a entidade criada, gere a primeira migration comparando as entidades ao banco configurado:

```bash
npm run migration:generate -- src/database/migrations/CriarConversas
npm run migration:run
npm run migration:show
```

Revise o arquivo gerado antes de executá-lo: a geração compara o modelo com o banco atual, podendo propor alterações ou remoções inesperadas em um banco existente. A CLI registra as migrations executadas em uma tabela própria. Se não houver diferenças, a geração informa que não há alterações a criar.

Para desfazer a última migration executada:

```bash
npm run migration:revert
```

O método `down` da migration determina o que será desfeito e pode apagar dados. Para evoluir o esquema, altere as entidades, gere outra migration com um nome descritivo, revise-a e execute `npm run migration:run`. Mantenha as migrations no controle de versão.

### Usar a conexão na aplicação

Depois de criar e executar a migration, substitua o uso do plugin atual. Em `src/app.ts`, remova o import e o registro de `postgresPlugin`, importe o DataSource, inicialize-o e feche a conexão ao encerrar o Fastify:

```ts
import { AppDataSource } from "./database/data-source";

// Dentro de buildApp(), após criar app e antes de registrar as rotas:
await AppDataSource.initialize();
app.addHook("onClose", async () => {
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
});
```

A rota atual depende de `fastify.pg`; adapte `src/healthCheck.ts` para usar o DataSource antes de remover o plugin:

```ts
import { FastifyPluginAsync } from "fastify";
import { AppDataSource } from "./database/data-source";

const healthCheckDbRoute: FastifyPluginAsync = async (app) => {
  app.get("/check", async () => {
    const rows = await AppDataSource.query("SELECT NOW() AS agora");
    return { timeNow: rows[0].agora };
  });
};

export default healthCheckDbRoute;
```

Reinicie `npm run dev` e acesse novamente `/api/check`. Para manipular conversas nos futuros serviços, use `AppDataSource.getRepository(Conversa)`. Em seguida, o projeto pode remover `@fastify/postgres` e `fastify-plugin` se nenhum outro código os utilizar; mantenha `pg`, pois o TypeORM o utiliza.

## 3. Preparar a integração com a Meta

Estas etapas são necessárias para a integração real, ainda não implementada:

1. No [Meta for Developers](https://developers.facebook.com/), crie um aplicativo com o produto ou caso de uso do WhatsApp. Siga os requisitos apresentados para a conta e o portfólio empresarial.
2. Em **WhatsApp → API Setup**, localize o número de teste e cadastre seu telefone como destinatário de teste. Envie a mensagem de teste pelo painel.
3. Guarde o Phone Number ID, o token de acesso e o App Secret. Tokens temporários podem expirar. O arquivo `integracoes_whatssap/.env.example` lista nomes sugeridos para essas credenciais; copie os valores necessários para o `.env` de `chatbot-meta` sem versionar segredos.
4. Implemente `GET /webhook` para comparar `hub.verify_token` com `VERIFY_TOKEN` e retornar `hub.challenge`; implemente `POST /webhook` para processar os eventos.
5. Valide a assinatura dos POSTs usando o corpo bruto e o App Secret antes de processar eventos. Depois exponha o servidor por HTTPS e cadastre a URL e o mesmo token de verificação no painel da Meta.
6. Implemente o envio de mensagens pela Graph API e o tratamento de mensagens repetidas e notificações de status. Os arquivos em `chatbot-meta/tests/json/` são exemplos de payloads para apoiar testes; o projeto ainda não possui um endpoint para recebê-los.

Para o atendimento humano, acrescente entidades e migrations para mensagens e estados de conversa, serviços para aplicar as regras e rotas protegidas para consultar e responder. Antes de produção, trate autenticação, privacidade, retentativas, observabilidade e as permissões e credenciais exigidas pela Meta.
