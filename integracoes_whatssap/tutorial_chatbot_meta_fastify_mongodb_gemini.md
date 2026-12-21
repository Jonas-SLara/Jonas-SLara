# Tutorial: chatbot WhatsApp com a API oficial da Meta, Fastify, MongoDB e Gemini

Este tutorial apresenta a construção de um backend de chatbot para WhatsApp integrado diretamente à WhatsApp Cloud API da Meta. O exemplo usa Node.js, TypeScript, Fastify, MongoDB e Gemini. O MongoDB armazena as conversas; o Gemini gera respostas; e um atendente pode consultar a fila e responder por uma API HTTP.

## Objetivos e resultado esperado

Ao concluir o guia, o backend será capaz de:

- Receber e validar notificações de mensagens enviadas pela Meta.
- Identificar mensagens de texto e armazenar o histórico por telefone.
- Gerar respostas com o Gemini para as cinco primeiras mensagens de cada conversa.
- Informar, na quinta resposta, que o atendimento será encaminhado a uma pessoa.
- Guardar mensagens posteriores e disponibilizar a conversa para atendimento humano.
- Listar atendimentos e enviar respostas manuais por rotas protegidas, documentadas no Swagger.

O exemplo é independente de outras integrações e não requer Evolution API, Redis ou PostgreSQL. As tecnologias foram escolhidas para demonstrar uma implementação possível; outras bibliotecas, bancos e provedores de IA podem atender aos mesmos objetivos, com adaptações.

> O resultado é um protótipo didático de instância única. Falhas, retentativas, concorrência e envio de mensagens exigem cuidados adicionais antes da produção. Durante os testes, use dados fictícios e evite informações pessoais sensíveis.

## Checklist do percurso

- [ ] Entender o fluxo e preparar os requisitos.
- [ ] Configurar o aplicativo e o número de teste na Meta.
- [ ] Preparar o MongoDB e criar o projeto Node.js.
- [ ] Configurar credenciais, dependências e arquivos do backend.
- [ ] Implementar configuração, serviços, controladores e rotas.
- [ ] Iniciar o servidor, expô-lo por HTTPS e cadastrar o webhook.
- [ ] Testar o envio, as cinco respostas, a fila e o atendimento humano.
- [ ] Avaliar as limitações e os próximos passos para produção.

Todos os trechos de código permanecem neste documento. Em cada etapa, o caminho acima do bloco indica o arquivo a criar no projeto de exemplo.

## 1. Entenda a arquitetura

```mermaid
flowchart TD
  A[Cliente no WhatsApp] --> B[Cloud API da Meta]
  B -->|Webhook HTTPS| C[Fastify]
  C --> D[(MongoDB)]
  C --> E[Gemini API]
  C -->|Enviar mensagem| B
  F[Atendente via Swagger] --> C
```

A Meta faz um `GET /webhook` ao cadastrar a URL para verificar se o servidor controla aquele endereço. Depois envia notificações via `POST /webhook`. O backend valida a assinatura, identifica mensagens de texto, consulta a conversa no MongoDB e envia uma resposta com a Cloud API. O serviço usa o SDK do Gemini para produzir o texto.

A organização interna separa o recebimento HTTP das regras de negócio e das integrações externas:

```mermaid
flowchart TD
  Server[server.ts] --> App[app.ts]
  App --> Config[config/env.ts]
  App --> Plugins[plugins: database e swagger]
  App --> Routes[rotas HTTP]
  Routes --> WebController[webhook controller]
  Routes --> ChatController[chat controller]
  WebController --> Schema[schemas/chat.ts]
  WebController --> Conversa[service: conversa]
  ChatController --> Schema
  ChatController --> Conversa
  ChatController --> Meta[service: Meta]
  Conversa --> Meta
  Conversa --> Gemini[service: Gemini]
  Conversa --> Mongo[(MongoDB)]
  Meta --> Cloud[WhatsApp Cloud API]
  Gemini --> IA[Gemini API]
```

As rotas definem os endereços e os schemas HTTP. Os controladores recebem as requisições e preparam as respostas; os serviços concentram as regras da conversa e as chamadas externas. Os plugins conectam infraestrutura e documentação ao Fastify.

**Definição da regra:** as cinco primeiras mensagens de texto do cliente recebem respostas da IA. A quinta resposta já inclui o aviso de encaminhamento. Depois disso, novas mensagens são guardadas e o bot deixa de responder até um humano usar a rota de atendimento.

## 2. Pré-requisitos

- Node.js 22 ou superior e npm.
- MongoDB local em Docker ou MongoDB Atlas; o exemplo de Docker usa um MongoDB isolado para desenvolvimento.
- Conta da Meta, acesso ao [Meta for Developers](https://developers.facebook.com/) e um app com WhatsApp.
- Seu WhatsApp pessoal, para cadastrá-lo como destinatário do ambiente de teste.
- Chave da API Gemini, criada no [Google AI Studio](https://aistudio.google.com/).
- Um endereço HTTPS público para seu webhook local, por exemplo com ngrok.
- VS Code e extensão REST Client são opcionais.

Os nomes e a ordem dos campos no painel da Meta podem mudar. O número de teste é do bot; o seu telefone pessoal será o cliente. O ambiente de teste da Meta pode exigir cadastro de conta de desenvolvedor, criação/vinculação de portfólio empresarial e uma conta WhatsApp Business de teste. As exigências de aprovação, verificação, permissões e faturamento variam conforme a conta, o recurso e a passagem para produção. **Não instale o aplicativo WhatsApp Business nem compre um número apenas para acompanhar o guia**, caso o painel forneça o número de teste.

## 3. Criar a conta e o aplicativo na Meta

1. Acesse [Meta for Developers](https://developers.facebook.com/) e entre com sua conta Meta/Facebook.
2. Conclua o cadastro como desenvolvedor e qualquer validação solicitada pelo painel.
3. Abra **Meus aplicativos / My Apps** e selecione **Criar aplicativo / Create App**.
4. Escolha o caso de uso ou produto que permita **conversar ou enviar mensagens no WhatsApp**. As telas e nomes variam; se o produto WhatsApp puder ser adicionado depois da criação, adicione-o no painel do app.
5. Siga as instruções para selecionar ou criar um portfólio empresarial e configurar a conta WhatsApp de teste. Se o painel não disponibilizar esse fluxo para sua conta, siga os requisitos apresentados nele.
6. Vá para **WhatsApp → API Setup / Configuração da API**. Procure o número de teste fornecido pela Meta.
7. Cadastre seu número pessoal como destinatário de teste, complete a verificação e selecione-o no campo de destino.
8. Envie pelo painel a mensagem de teste oferecida pela Meta. Se ela chegar ao seu celular, o caminho inicial de envio está funcionando.
9. Copie, sem compartilhar publicamente:
   - **Phone Number ID** do número de teste: identificador usado no endpoint de envio.
   - **Access token** de teste: autentica as chamadas do backend à Graph API; tokens temporários expiram.
   - **WhatsApp Business Account ID (WABA ID):** identifica a conta; ajuda no diagnóstico e na configuração do app, embora o código abaixo não o use para enviar texto.
   - **Versão da Graph API** exibida no exemplo do painel, como `vNN.N`.
10. Nas configurações básicas do app, localize o **App Secret**. Ele é usado para verificar a assinatura dos POSTs do webhook. Guarde-o no servidor e nunca no frontend.

| Informação | Finalidade | Onde será usada |
|---|---|---|
| Número de teste visível | Remetente da mensagem e número para o qual o cliente escreve | WhatsApp do celular |
| Phone Number ID | Identifica o número do bot na API | `META_PHONE_NUMBER_ID` |
| Token de acesso | Autoriza o backend a enviar mensagens | `META_ACCESS_TOKEN` |
| App Secret | Verifica a assinatura dos POSTs da Meta | `META_APP_SECRET` |
| Verify token | Segredo **definido na configuração** para verificar o webhook GET | `META_VERIFY_TOKEN` e painel da Meta |
| WABA ID | Identifica a conta WhatsApp Business de teste | Painel da Meta |

Se o token temporário expirar, gere outro no painel, altere o `.env` e reinicie o Fastify. Para produção, utilize as credenciais, permissões, número empresarial e procedimentos de gerenciamento exigidos pela Meta; não trate o token temporário do painel como credencial definitiva.

## 4. Iniciar o MongoDB

### Opção A: MongoDB local com Docker

Crie a pasta do projeto e entre nela:

```bash
mkdir chatbot-meta
cd chatbot-meta
```

Na pasta criada, adicione o arquivo `docker-compose.yml`:

```yaml
services:
  mongodb:
    image: mongo:8.0
    restart: unless-stopped
    ports:
      - "127.0.0.1:27017:27017"
    volumes:
      - mongo_data:/data/db

volumes:
  mongo_data:
```

Este container **não tem autenticação** e deve ficar restrito ao computador local. Não publique a porta na internet. Confirme se `27017` já não está sendo usada por outro MongoDB.

Depois de salvar o arquivo, inicie e confira o container:

```bash
docker compose up -d
```

```bash
docker compose ps
```

Este tutorial usa `mongodb://127.0.0.1:27017` no backend executado no seu computador. A aplicação escolhe o banco `chatbot_meta`. O MongoDB cria o banco e a coleção quando a aplicação fizer a primeira gravação; não é necessário usar `MONGO_INITDB_DATABASE` para essa finalidade.

### Opção B: MongoDB Atlas

Crie a pasta `chatbot-meta` e entre nela. No Atlas, crie um cluster, um usuário de banco e autorize o IP de onde o backend será executado. Copie a string `mongodb+srv://...`, substitua as credenciais e use-a como `MONGO_URL`. Se a senha contiver caracteres especiais, aplique percent-encoding. Em `MONGO_DB`, mantenha o nome do banco da aplicação. Nunca compartilhe a URI com senha.

## 5. Criar o projeto Fastify

Na pasta `chatbot-meta`:

```bash
mkdir backend
cd backend
npm init -y
```

Instale as bibliotecas:

```bash
npm install fastify@^5 @fastify/mongodb mongodb@^7 @fastify/swagger @fastify/swagger-ui @fastify/type-provider-zod zod fastify-plugin fastify-raw-body dotenv @google/genai
```

```bash
npm install -D typescript tsx @types/node
```

| Pacote | Para que serve |
|---|---|
| `fastify` | Servidor e rotas HTTP |
| `@fastify/mongodb` e `mongodb` | Plugin de conexão e tipos/driver para acesso ao MongoDB |
| `zod` e `@fastify/type-provider-zod` | Validação, tipos e conversão dos schemas para documentação |
| `@fastify/swagger` e `@fastify/swagger-ui` | OpenAPI e interface de teste |
| `fastify-plugin` | Compartilhar recursos de plugins entre escopos |
| `fastify-raw-body` | Obter os bytes originais para validar a assinatura do webhook |
| `@google/genai` | Comunicação com o Gemini |
| `dotenv` | Carregar o `.env` |
| `tsx`, `typescript`, `@types/node` | Desenvolvimento e compilação TypeScript |

Este guia usa Fastify 5, Zod 4 e versões compatíveis dos plugins. O `fetch` vem no Node.js, portanto não é necessário instalar Axios. Registre o `package-lock.json` do seu projeto para reproduzir as versões efetivamente instaladas.

### 5.1 Ajustar `package.json`

Após instalar, mantenha as seções `dependencies` e `devDependencies` criadas pelo npm. Ajuste os campos abaixo; **não substitua o arquivo inteiro apagando as dependências**:

```json
{
  "name": "chatbot-meta-fastify",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "typecheck": "tsc --noEmit",
    "build": "tsc",
    "start": "node dist/server.js"
  }
}
```

Os imports locais terminam em `.js` para serem compatíveis com o JavaScript compilado no modo ESM/NodeNext.

### 5.2 `tsconfig.json`



```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "NodeNext", "moduleResolution": "NodeNext",
    "rootDir": "src", "outDir": "dist", "strict": true,
    "esModuleInterop": true, "skipLibCheck": true, "forceConsistentCasingInFileNames": true
  },
  "include": ["src/**/*.ts"]
}
```

### 5.3 `.gitignore`

Inclua também qualquer arquivo `.http` que contenha tokens.

```gitignore
node_modules/
dist/
.env
*.http
```

### 5.4 `.env.example`

Copie esse arquivo para `.env` e substitua os valores pelos seus. Informe uma versão real em `META_API_VERSION`: `vXX.X` é um marcador e não inicia o servidor. `META_PHONE_NUMBER_ID` deve conter apenas dígitos.

```dotenv
HOST=0.0.0.0
PORT=3333
MONGO_URL=mongodb://127.0.0.1:27017
MONGO_DB=chatbot_meta
GEMINI_API_KEY=sua_chave_google
GEMINI_MODEL=gemini-2.5-flash
META_API_VERSION=vXX.X
META_ACCESS_TOKEN=seu_token_meta
META_PHONE_NUMBER_ID=id_do_numero_de_teste
META_VERIFY_TOKEN=gere_um_token_de_verificacao
META_APP_SECRET=segredo_do_aplicativo_meta
ADMIN_API_KEY=gere_outro_segredo_de_24_caracteres
```

```bash
cp .env.example .env
```

Use um valor secreto de pelo menos 12 caracteres para `META_VERIFY_TOKEN`, um segredo diferente de pelo menos 24 caracteres para `ADMIN_API_KEY` e o App Secret real no campo correspondente. Não envie o `.env` para o Git. A janela e a validade dos tokens são gerenciadas pelos provedores.

### 5.5 Estrutura de pastas

```text
backend/
├── src/
│   ├── config/env.ts
│   ├── controllers/chat.ts
│   ├── controllers/webhook.ts
│   ├── plugins/database.ts
│   ├── plugins/swagger.ts
│   ├── routes/chat.ts
│   ├── routes/webhook.ts
│   ├── schemas/chat.ts
│   ├── services/conversa.ts
│   ├── services/gemini.ts
│   ├── services/meta.ts
│   ├── app.ts
│   └── server.ts
├── .env
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

```bash
mkdir -p src/config src/controllers src/plugins src/routes src/schemas src/services
```

## 6. Arquivos de configuração e plugins

### 6.1 `src/config/env.ts`

O Zod valida as variáveis uma vez na inicialização. Se uma estiver inválida, o processo para e informa quais campos corrigir.

```ts
import 'dotenv/config'
import { z } from 'zod/v4'

const schema = z.object({
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  MONGO_URL: z.string().min(1),
  MONGO_DB: z.string().min(1),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1),
  META_API_VERSION: z.string().regex(/^v\d+\.\d+$/),
  META_ACCESS_TOKEN: z.string().min(1),
  META_PHONE_NUMBER_ID: z.string().regex(/^\d+$/),
  META_VERIFY_TOKEN: z.string().min(12),
  META_APP_SECRET: z.string().min(1),
  ADMIN_API_KEY: z.string().min(24),
})
const result = schema.safeParse(process.env)
if (!result.success) {
  console.error('Variáveis inválidas:', result.error.flatten().fieldErrors)
  throw new Error('Confira o arquivo .env')
}
export const env = result.data
```

### 6.2 `src/plugins/database.ts`

O plugin abre e fecha a conexão do MongoDB com o ciclo de vida do Fastify. O driver mantém um pool. O índice único impede duas conversas com o mesmo telefone nesta demonstração.

```ts
import fp from 'fastify-plugin'
import mongodb from '@fastify/mongodb'
import { env } from '../config/env.js'

export const databasePlugin = fp(async (app) => {
  await app.register(mongodb, { url: env.MONGO_URL, database: env.MONGO_DB, forceClose: true })
  if (!app.mongo.db) throw new Error('MongoDB não conectado')
  await app.mongo.db.collection('conversas').createIndex({ telefone: 1 }, { unique: true })
})
```

### 6.3 `src/plugins/swagger.ts`

O Swagger é registrado antes das rotas. `jsonSchemaTransform` converte schemas Zod em JSON Schema para gerar a documentação OpenAPI.

```ts
import fp from 'fastify-plugin'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { jsonSchemaTransform } from '@fastify/type-provider-zod'

export const swaggerPlugin = fp(async (app) => {
  await app.register(swagger, {
    openapi: {
      info: { title: 'Chatbot Meta API', version: '1.0.0' },
      components: { securitySchemes: { adminKey: { type: 'apiKey', in: 'header', name: 'x-admin-key' } } },
    },
    transform: jsonSchemaTransform,
  })
  await app.register(swaggerUi, { routePrefix: '/docs' })
})
```

### 6.4 `src/app.ts`

`fastify-raw-body` guarda o corpo original como `Buffer` somente na rota configurada. Isso permite validar a assinatura recebida sem transformar o JSON novamente.

```ts
import Fastify from 'fastify'
import rawBody from 'fastify-raw-body'
import { serializerCompiler, validatorCompiler } from '@fastify/type-provider-zod'
import { databasePlugin } from './plugins/database.js'
import { swaggerPlugin } from './plugins/swagger.js'
import { chatRoutes } from './routes/chat.js'
import { webhookRoutes } from './routes/webhook.js'

export async function buildApp() {
  const app = Fastify({ logger: true })
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  await app.register(rawBody, { field: 'rawBody', global: false, encoding: false, runFirst: true })
  await app.register(databasePlugin)
  await app.register(swaggerPlugin)
  await app.register(chatRoutes)
  await app.register(webhookRoutes)
  return app
}
```

### 6.5 `src/server.ts`



```ts
import { env } from './config/env.js'
import { buildApp } from './app.js'
try {
  const app = await buildApp()
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (error) {
  console.error(error)
  process.exit(1)
}
```

### 6.6 `src/schemas/chat.ts`

O schema do webhook aceita campos adicionais, pois a Meta pode enviar informações que este protótipo não utiliza. Eventos de status não são mensagens de texto e serão ignorados.

```ts
import { z } from 'zod/v4'
export const phone = z.string().regex(/^\d{10,15}$/)
export const sendSchema = z.object({ telefone: phone, mensagem: z.string().trim().min(1).max(3000) })
export const paramsSchema = z.object({ telefone: phone })
export const replySchema = z.object({ mensagem: z.string().trim().min(1).max(3000) })
export const okSchema = z.object({ ok: z.boolean() })
export const errorSchema = z.object({ erro: z.string() })
export const webhookSchema = z.object({
  object: z.string(),
  entry: z.array(z.object({
    changes: z.array(z.object({
      field: z.string(),
      value: z.object({
        metadata: z.object({ phone_number_id: z.string() }).optional(),
        messages: z.array(z.object({
          id: z.string(), from: z.string(), type: z.string(),
          text: z.object({ body: z.string() }).optional(),
        }).passthrough()).optional(),
      }).passthrough(),
    }).passthrough()),
  }).passthrough()),
}).passthrough()
```

## 7. Serviços de mensagem, IA e conversa

### Criar a chave Gemini

Entre no [Google AI Studio](https://aistudio.google.com/), crie uma API key e coloque-a em `GEMINI_API_KEY`. Verifique se o modelo escolhido está disponível na sua conta, assim como cotas e preços. O Gemini recebe trechos do histórico: use dados fictícios no teste e avalie a política do provedor antes de tratar dados reais.

### 7.1 `src/services/meta.ts`

A requisição é enviada diretamente à Graph API. Um retorno aceito não significa necessariamente que a mensagem foi entregue ou lida; esses resultados chegam em notificações de status.

```ts
import { env } from '../config/env.js'

export async function enviarTexto(telefone: string, texto: string): Promise<string | undefined> {
  const url = `https://graph.facebook.com/${env.META_API_VERSION}/${env.META_PHONE_NUMBER_ID}/messages`
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: telefone, type: 'text', text: { body: texto } }),
    signal: AbortSignal.timeout(15000),
  })
  if (!res.ok) {
    // A resposta pode conter detalhes sensíveis. Em produção, filtre-a antes de registrar.
    const details = await res.text()
    throw new Error(`Meta HTTP ${res.status}: ${details.slice(0, 500)}`)
  }
  const data = await res.json() as { messages?: Array<{ id?: string }> }
  return data.messages?.[0]?.id
}
```

### 7.2 `src/services/gemini.ts`

O serviço manda ao modelo até as últimas 12 mensagens e uma instrução de sistema. O histórico não precisa estar todo na memória do servidor: ele vem do MongoDB.

```ts
import { GoogleGenAI } from '@google/genai'
import { env } from '../config/env.js'

export type Mensagem = { papel: 'cliente' | 'assistente' | 'humano'; texto: string; criadaEm: Date }
const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })
export async function gerarResposta(historico: Mensagem[]): Promise<string> {
  const response = await ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: historico.slice(-12).map((item) => ({
      role: item.papel === 'cliente' ? 'user' : 'model', parts: [{ text: item.texto }],
    })),
    config: { systemInstruction: 'Você é um atendente virtual. Responda em português brasileiro, com clareza e brevidade. Não invente informações.' },
  })
  const resposta = response.text?.trim()
  if (!resposta) throw new Error('Modelo não retornou texto')
  return resposta.slice(0, 2800)
}
```

### 7.3 `src/services/conversa.ts`

Cada conversa é um documento MongoDB, com telefone, status, contagem, histórico e IDs de mensagens já processadas. A fila local serializa operações de um mesmo telefone **apenas neste processo**.

```ts
import type { Db, Collection } from 'mongodb'
import { enviarTexto } from './meta.js'
import { gerarResposta, type Mensagem } from './gemini.js'

export type Conversa = {
  telefone: string
  status: 'BOT' | 'AGUARDANDO_HUMANO' | 'EM_ATENDIMENTO'
  quantidade: number
  idsProcessados: string[]
  historico: Mensagem[]
  criadaEm: Date
  atualizadaEm: Date
}
function colecao(db: Db): Collection<Conversa> { return db.collection<Conversa>('conversas') }
// A fila existe apenas neste processo: não coordena múltiplas réplicas.
const filas = new Map<string, Promise<void>>()
function serializar(telefone: string, task: () => Promise<void>): Promise<void> {
  const anterior = filas.get(telefone) ?? Promise.resolve()
  const atual = anterior.catch(() => undefined).then(task)
  filas.set(telefone, atual)
  void atual.finally(() => { if (filas.get(telefone) === atual) filas.delete(telefone) }).catch(() => undefined)
  return atual
}

export async function processar(db: Db, id: string, telefone: string, texto: string): Promise<void> {
  await serializar(telefone, async () => {
    const c = colecao(db)
    const now = new Date()
    await c.updateOne({ telefone }, { $setOnInsert: {
      telefone, status: 'BOT', quantidade: 0, idsProcessados: [], historico: [], criadaEm: now, atualizadaEm: now,
    } }, { upsert: true })
    const conversa = await c.findOne({ telefone })
    if (!conversa || conversa.idsProcessados.includes(id)) return
    const cliente: Mensagem = { papel: 'cliente', texto, criadaEm: now }
    if (conversa.status !== 'BOT') {
      await c.updateOne({ telefone }, { $push: { historico: cliente, idsProcessados: id }, $set: { atualizadaEm: now } })
      return
    }
    const resposta = await gerarResposta([...conversa.historico, cliente])
    const quinta = conversa.quantidade + 1 >= 5
    const mensagem = quinta ? `${resposta}\n\nVou encaminhar você para atendimento humano.` : resposta
    await enviarTexto(telefone, mensagem)
    const assistente: Mensagem = { papel: 'assistente', texto: mensagem, criadaEm: new Date() }
    await c.updateOne({ telefone }, {
      $push: { historico: { $each: [cliente, assistente] }, idsProcessados: id },
      $inc: { quantidade: 1 },
      $set: { status: quinta ? 'AGUARDANDO_HUMANO' : 'BOT', atualizadaEm: new Date() },
    })
  })
}
export async function listar(db: Db): Promise<Conversa[]> {
  return colecao(db).find({ status: { $in: ['AGUARDANDO_HUMANO', 'EM_ATENDIMENTO'] } }, { projection: { _id: 0 } }).limit(100).toArray()
}
export async function responder(db: Db, telefone: string, texto: string): Promise<boolean> {
  let ok = false
  await serializar(telefone, async () => {
    const c = colecao(db)
    const conversa = await c.findOne({ telefone, status: { $in: ['AGUARDANDO_HUMANO', 'EM_ATENDIMENTO'] } })
    if (!conversa) return
    await enviarTexto(telefone, texto)
    await c.updateOne({ telefone }, { $set: { status: 'EM_ATENDIMENTO', atualizadaEm: new Date() }, $push: { historico: { papel: 'humano', texto, criadaEm: new Date() } } })
    ok = true
  })
  return ok
}
```

O envio da quinta resposta e o aviso são feitos em uma única mensagem. A função muda o status para `AGUARDANDO_HUMANO` depois que o envio é aceito e a atualização MongoDB termina. Mensagens posteriores são guardadas para o humano. A lista `idsProcessados` reduz duplicações após uma atualização concluída, mas **não garante exatamente uma resposta**: se a Meta aceitar um envio e houver falha antes da gravação no MongoDB, uma retentativa poderá enviar outra resposta. Do mesmo modo, uma fila em memória não coordena vários processos. Consulte a seção de produção.

## 8. Criar os endpoints

### 8.1 Controlador do webhook: `src/controllers/webhook.ts`

O controlador responde ao desafio de verificação e processa eventos recebidos. Antes de confiar no conteúdo de um POST, valida `X-Hub-Signature-256` com o App Secret e os bytes originais. Somente mensagens de texto do Phone Number ID configurado são processadas; eventos de status e outros tipos são ignorados.

```ts
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'
import { webhookSchema } from '../schemas/chat.js'
import { processar } from '../services/conversa.js'

function assinaturaValida(raw: Buffer | string | undefined, header: string | undefined): boolean {
  if (!raw || !header || !/^sha256=[a-f0-9]{64}$/i.test(header)) return false
  const recebido = Buffer.from(header.slice(7), 'hex')
  const esperado = createHmac('sha256', env.META_APP_SECRET).update(raw).digest()
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado)
}
export async function verificarWebhook(request: FastifyRequest<{ Querystring: Record<string, string | undefined> }>, reply: FastifyReply) {
  const q = request.query
  if (q['hub.mode'] === 'subscribe' && q['hub.verify_token'] === env.META_VERIFY_TOKEN && q['hub.challenge']) {
    return reply.code(200).type('text/plain').send(q['hub.challenge'])
  }
  return reply.code(403).send({ erro: 'Verificação inválida' })
}

export function receberWebhook(app: FastifyInstance) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const signature = request.headers['x-hub-signature-256']
    if (!assinaturaValida(request.rawBody, typeof signature === 'string' ? signature : undefined)) {
      return reply.code(401).send({ erro: 'Assinatura inválida' })
    }
    const parsed = webhookSchema.safeParse(request.body)
    if (!parsed.success || parsed.data.object !== 'whatsapp_business_account') return reply.code(200).send({ ok: true })
    try {
      for (const entry of parsed.data.entry) for (const change of entry.changes) {
        if (change.field !== 'messages' || change.value.metadata?.phone_number_id !== env.META_PHONE_NUMBER_ID) continue
        for (const msg of change.value.messages ?? []) {
          if (msg.type !== 'text' || !msg.text?.body.trim() || !/^\d{10,15}$/.test(msg.from)) continue
          await processar(app.mongo.db!, msg.id, msg.from, msg.text.body.trim())
        }
      }
      return reply.code(200).send({ ok: true })
    } catch (error) {
      request.log.error({ err: error }, 'Falha ao processar mensagem')
      return reply.code(503).send({ erro: 'Falha temporária' })
    }
  }
}
```

### 8.2 Rotas do webhook: `src/routes/webhook.ts`

As rotas associam cada endereço ao controlador correspondente e habilitam o corpo bruto somente no POST.

```ts
import type { FastifyInstance } from 'fastify'
import { receberWebhook, verificarWebhook } from '../controllers/webhook.js'

export async function webhookRoutes(app: FastifyInstance) {
  app.get<{ Querystring: Record<string, string | undefined> }>('/webhook', {
    schema: { tags: ['Webhook'], description: 'Verificação inicial da Meta' },
  }, verificarWebhook)
  app.post('/webhook', {
    config: { rawBody: true },
    schema: { tags: ['Webhook'], description: 'Recebe eventos assinados pela Meta' },
  }, receberWebhook(app))
}
```

### 8.3 Controladores e schemas HTTP do atendimento: `src/controllers/chat.ts`

Este módulo agrupa os handlers e os schemas das rotas administrativas. A chave em `x-admin-key` protege os endpoints de envio e atendimento. No Swagger, a opção **Authorize** recebe o valor de `ADMIN_API_KEY`. As datas da listagem são convertidas para ISO 8601.

```ts
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from '@fastify/type-provider-zod'
import { z } from 'zod/v4'
import { env } from '../config/env.js'
import { errorSchema, okSchema, paramsSchema, replySchema, sendSchema } from '../schemas/chat.js'
import { enviarTexto } from '../services/meta.js'
import { listar, responder } from '../services/conversa.js'

export async function registrarControladoresChat(app: FastifyInstance) {
  const api = app.withTypeProvider<ZodTypeProvider>()
  const admin = async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.headers['x-admin-key'] !== env.ADMIN_API_KEY) return reply.code(401).send({ erro: 'Não autorizado' })
  }
  api.get('/health', { schema: { tags: ['Sistema'], response: { 200: okSchema } } }, async () => ({ ok: true }))
  api.post('/mensagens', { preHandler: admin, schema: {
    tags: ['Mensagens'], security: [{ adminKey: [] }], body: sendSchema,
    response: { 200: okSchema, 401: errorSchema },
  } }, async (request) => { await enviarTexto(request.body.telefone, request.body.mensagem); return { ok: true } })
  const conversaSchema = z.object({
    telefone: z.string(), status: z.string(), quantidade: z.number(), idsProcessados: z.array(z.string()),
    historico: z.array(z.object({ papel: z.string(), texto: z.string(), criadaEm: z.iso.datetime() })),
    criadaEm: z.iso.datetime(), atualizadaEm: z.iso.datetime(),
  })
  api.get('/atendimentos', { preHandler: admin, schema: {
    tags: ['Atendimento'], security: [{ adminKey: [] }], response: { 200: z.array(conversaSchema), 401: errorSchema },
  } }, async () => (await listar(app.mongo.db!)).map((c) => ({ ...c, criadaEm: c.criadaEm.toISOString(), atualizadaEm: c.atualizadaEm.toISOString(), historico: c.historico.map((m) => ({ ...m, criadaEm: m.criadaEm.toISOString() })) })))
  api.post('/atendimentos/:telefone/responder', { preHandler: admin, schema: {
    tags: ['Atendimento'], security: [{ adminKey: [] }], params: paramsSchema, body: replySchema,
    response: { 200: okSchema, 401: errorSchema, 404: errorSchema },
  } }, async (request, reply) => {
    if (!await responder(app.mongo.db!, request.params.telefone, request.body.mensagem)) return reply.code(404).send({ erro: 'Atendimento não encontrado' })
    return { ok: true }
  })
}
```

### 8.4 Rotas de atendimento: `src/routes/chat.ts`

O módulo de rotas registra o grupo de controladores no Fastify. Nesse exemplo compacto, os schemas e a associação dos handlers permanecem juntos no módulo de controladores.

```ts
import type { FastifyInstance } from 'fastify'
import { registrarControladoresChat } from '../controllers/chat.js'

export async function chatRoutes(app: FastifyInstance) {
  await registrarControladoresChat(app)
}
```

O Swagger documenta `GET /health`, `POST /mensagens`, `GET /atendimentos`, `POST /atendimentos/:telefone/responder` e as duas rotas de webhook. A chave de administrador é suficiente apenas para uma demonstração: em produção, use autenticação individual e permissões por atendente e proteja a documentação.

## 9. Iniciar a aplicação

Em um terminal na pasta `backend`:

```bash
npm run typecheck
```

```bash
npm run dev
```

Abra `http://localhost:3333/health` e `http://localhost:3333/docs`. O servidor deve iniciar apenas se o MongoDB estiver acessível e as variáveis obrigatórias forem válidas.

Para gerar JavaScript e iniciar o build:

```bash
npm run build
```

```bash
npm start
```

## 10. Expor o Fastify e configurar o webhook da Meta

O servidor local precisa de uma URL pública HTTPS. Depois de instalar e configurar o ngrok em sua conta, execute em outro terminal:

```bash
ngrok http 3333
```

Copie a URL HTTPS exibida, por exemplo `https://exemplo.ngrok-free.app`. No painel do app Meta:

1. Abra **WhatsApp → Configuration / Configuração** e localize Webhooks.
2. Em **Callback URL**, informe `https://exemplo.ngrok-free.app/webhook`.
3. Em **Verify token**, informe o mesmo valor de `META_VERIFY_TOKEN` no backend.
4. Clique em **Verify and save**. O painel envia o GET e o Fastify devolve o `hub.challenge`.
5. Em campos do webhook, assine **messages**. Confirme a associação da conta de WhatsApp de teste ao app, conforme o painel.
6. Mantenha o Fastify e o túnel ativos. Se a URL do túnel mudar, atualize a callback na Meta.

O verify token só participa da verificação do GET. As notificações POST são verificadas separadamente com `META_APP_SECRET` e o corpo bruto. Não envie tokens para pessoas que estiverem ajudando no diagnóstico.

## 11. Testar o fluxo completo

### 11.1 Primeiro teste: conexão com o Gemini

Com a aplicação e o webhook configurados, envie uma mensagem curta do seu WhatsApp pessoal verificado para o número de teste da Meta. A resposta deve aparecer na mesma conversa. Se não chegar, confira os logs de servidor e as seções de configuração do webhook e do modelo.

### 11.2 Testar envio manual pelo Swagger ou REST Client

O usuário deve ter iniciado a conversa e estar dentro da janela de atendimento adequada para receber texto livre. Para iniciar ou retomar conversas fora dessa janela, podem ser necessários templates aprovados pela Meta.

```http
POST http://localhost:3333/mensagens
Content-Type: application/json
x-admin-key: SUA_CHAVE_ADMIN

{
  "telefone": "5555999999999",
  "mensagem": "Olá! Esta é uma mensagem de teste."
}
```

Troque o telefone pelo seu, com DDI e DDD, apenas dígitos. Não confunda com o `Phone Number ID`.

### 11.3 Testar as cinco mensagens

1. Considere a mensagem já enviada no teste 11.1 como a primeira da conversa. Envie mais quatro mensagens de texto, aguardando cada resposta.
2. Caso o teste 11.1 não tenha sido realizado, envie cinco mensagens, aguardando cada resposta.
3. A quinta resposta deverá conter o aviso de atendimento humano.
4. Envie uma sexta mensagem: ela será salva no MongoDB e não terá resposta automática.
5. Liste os atendimentos e envie uma resposta manual:

```http
GET http://localhost:3333/atendimentos
x-admin-key: SUA_CHAVE_ADMIN
```

```http
POST http://localhost:3333/atendimentos/5555999999999/responder
Content-Type: application/json
x-admin-key: SUA_CHAVE_ADMIN

{
  "mensagem": "Olá! Sou Jonas e vou continuar seu atendimento."
}
```

A resposta sai pelo mesmo número de teste da Meta. A fila não envia automaticamente uma mensagem para outro atendente e não há painel nesta etapa. Se nenhuma conversa aparecer, confirme que a quinta resposta foi enviada e persistida. As rotas de envio respeitam as políticas da Meta e a janela de atendimento.

### 11.4 Conferir no MongoDB

Com Docker local, execute na pasta `chatbot-meta`, onde está o `docker-compose.yml`:

```bash
docker compose exec mongodb mongosh chatbot_meta
```

No `mongosh`:

```javascript
db.conversas.find({}, { _id: 0 }).pretty()
```

Um documento terá esta estrutura aproximada:

```javascript
{
  telefone: "5555999999999",
  status: "AGUARDANDO_HUMANO",
  quantidade: 5,
  idsProcessados: ["wamid...."],
  historico: [
    { papel: "cliente", texto: "Olá!", criadaEm: ISODate("...") },
    { papel: "assistente", texto: "Olá! Como posso ajudar?", criadaEm: ISODate("...") }
  ],
  criadaEm: ISODate("..."),
  atualizadaEm: ISODate("...")
}
```

O histórico acima é apenas ilustrativo. Para um novo teste, use outro contato ou adicione posteriormente uma operação autenticada de encerrar/reiniciar atendimento. Apagar ou alterar documentos manualmente elimina dados; faça isso apenas em um banco de teste.

## 12. Problemas comuns

| Problema | Onde investigar |
|---|---|
| Webhook não valida | Fastify e ngrok ativos; URL com `/webhook`; `META_VERIFY_TOKEN` igual no painel e no `.env`. |
| `401 Assinatura inválida` no POST | `META_APP_SECRET` deve ser do mesmo app Meta; use o corpo bruto e não altere os bytes no proxy. |
| Webhook valida, mas não chegam mensagens | Assine `messages`, confira a conta WABA e o telefone de teste associado ao app e inspecione os logs. |
| Evento recebido, mas nada acontece | Confira se `metadata.phone_number_id` coincide com o `.env` e se a mensagem é de texto. O exemplo ignora outros tipos e status. |
| Resposta não chega | Confira token temporário, destinatário de teste, versão Graph API, Phone Number ID, janela de atendimento e erro retornado pela Meta. |
| MongoDB recusa conexão | Verifique `docker compose ps`, porta, `MONGO_URL`, credenciais do Atlas e acesso de rede. |
| Erro de Gemini | Confira a chave, acesso ao modelo, cotas, faturamento e conectividade. |
| `503` no webhook | Houve erro durante processamento. Veja os logs e avalie possível envio duplicado antes de repetir. |
| Chave administrativa não funciona | Use `x-admin-key` no REST Client ou **Authorize** no Swagger com o valor do `.env`. |

## 13. O que falta antes da produção

Este projeto faz requisições ao Gemini e à Meta dentro do webhook e só então retorna HTTP 200. Isso é fácil de entender, mas pode demorar e provocar retentativas. Na evolução do sistema:

1. Grave de forma durável o evento recebido, reconheça o webhook rapidamente e processe em segundo plano com controle de erros e retentativas.
2. Utilize índices únicos por ID de mensagem, atualização atômica, fila por conversa e locks/controle de concorrência entre réplicas. A fila `Map` deste exemplo não é distribuída.
3. Lide com falhas entre o envio externo e a persistência. Mesmo com transações no MongoDB, não há transação atômica envolvendo a API externa da Meta: planeje reconciliação, estados de envio e tratamento de resultados incertos.
4. Se optar por transações de múltiplos documentos, utilize uma configuração compatível com replica set/Atlas; o MongoDB standalone do Compose deste guia não oferece transações entre documentos.
5. Evite crescimento indefinido de um único documento e do array de IDs; use coleções de mensagens/eventos, paginação e políticas de retenção. O MongoDB possui limite de tamanho por documento.
6. Implemente atribuição e encerramento de atendimentos, autenticação por usuário, autorização por perfil, auditoria e painel para o atendente.
7. Configure HTTPS, segredos, observabilidade com dados minimizados e políticas de retenção e privacidade. Não registre tokens nem mensagens completas em logs desnecessariamente.
8. Trate outros tipos de mensagem, status de envio, limites do provedor, janelas de atendimento, templates, timeout e custos do modelo.

## 14. Documentação e fontes

- [Meta — visão geral da WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/)
- [Meta — primeiros passos com WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started)
- [Meta — Webhooks e verificação de assinatura](https://developers.facebook.com/docs/graph-api/webhooks/getting-started)
- [Meta — envio de mensagens de texto (coleção oficial Postman)](https://www.postman.com/meta/whatsapp-business-platform/request/8gvd47s/send-text-message)
- [Fastify — Type Providers](https://fastify.dev/docs/latest/Reference/Type-Providers/)
- [Fastify — plugin MongoDB](https://github.com/fastify/fastify-mongodb)
- [Fastify — schemas Zod](https://github.com/fastify/fastify-type-provider-zod)
- [Fastify raw body](https://github.com/Eomm/fastify-raw-body)
- [MongoDB — driver Node.js](https://www.mongodb.com/docs/drivers/node/current/)
- [MongoDB — transações](https://www.mongodb.com/docs/manual/core/transactions/)
- [Google — SDK JavaScript para Gemini](https://googleapis.github.io/js-genai/)

Interfaces, versões, regras de acesso e preços podem mudar. Consulte as fontes para confirmar os requisitos atuais.
