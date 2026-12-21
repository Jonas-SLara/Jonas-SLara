# Tutorial: chatbot WhatsApp com Fastify, Evolution API e Gemini

Neste tutorial você criará um protótipo em Node.js e TypeScript que recebe mensagens pelo WhatsApp, envia o histórico ao Gemini, responde e, depois de cinco mensagens do cliente, muda para atendimento humano. Você documentará as rotas com Swagger e validará dados e variáveis de ambiente com Zod.

**Caminho escolhido:** Evolution API usando a **WhatsApp Cloud API oficial da Meta**. A Evolution é um serviço separado, entre a Meta e seu Fastify. Existe também a conexão por QR Code baseada em Baileys/WhatsApp Web; ela não é a Cloud API oficial e não é o caminho implementado aqui.

> Escopo: protótipo educacional para um processo Fastify, com memória em `Map`. Não é uma solução pronta para produção. O encaminhamento cria uma fila em memória e permite que um atendente responda via endpoint; não existe distribuição automática de atendentes nem painel nesta versão.

## 1. Entendendo o fluxo

```mermaid
flowchart TD
    A[Cliente no WhatsApp] --> B[Cloud API da Meta]
    B -->|Webhook HTTPS| C[Evolution API]
    C -->|Webhook da instância| D[Fastify]
    D --> E[Gemini]
    E --> D
    D -->|Enviar texto| C
    C --> B
    B --> A
```

Existem **dois webhooks**:

1. **Meta → Evolution:** a Meta chama `https://URL-DA-EVOLUTION/webhook/meta`. A verificação é feita pela Evolution.
2. **Evolution → Fastify:** a Evolution chama `http://ENDERECO-DO-FASTIFY:3333/webhooks/evolution` com o evento de mensagem. Nosso backend autentica essa chamada com um cabeçalho configurado na Evolution.

Uma URL `localhost` representa a própria máquina ou contêiner que faz a chamada. Portanto, `localhost:3333` dentro da Evolution em Docker **não aponta** automaticamente para o Fastify rodando no sistema hospedeiro.

## 2. Requisitos

- Node.js 22 ou superior e npm.
- Docker e Docker Compose para executar a Evolution, PostgreSQL e Redis.
- Conta no [Meta for Developers](https://developers.facebook.com/), app com WhatsApp e, se disponível, número de teste da Meta.
- Número de WhatsApp pessoal cadastrado como destinatário de teste.
- Chave do [Google AI Studio](https://aistudio.google.com/) e acesso a um modelo Gemini.
- Túnel HTTPS (como ngrok) para que a Meta consiga acessar a Evolution local.
- VS Code e a extensão REST Client, opcionalmente.

A interface da Meta e os requisitos para teste e produção podem mudar. A documentação da Evolution descreve conta empresarial aprovada para a integração oficial. A disponibilidade do ambiente de teste, portfólio, verificação empresarial e permissões deve ser confirmada no painel da sua conta; não suponha que a aprovação para produção seja igual à exigência para todos os testes. A licença da Evolution também pode exigir ativação: o README informa que a partir da versão 2.4.0 os endpoints operacionais podem retornar `503 LICENSE_REQUIRED` até a ativação. Confira as condições e custos atuais do fornecedor antes de prosseguir.

## 3. Preparar o ambiente da Meta

1. No [Meta for Developers](https://developers.facebook.com/), crie um aplicativo com o produto/caso de uso **WhatsApp**.
2. Siga o assistente de configuração do portfólio empresarial e da conta de WhatsApp de teste, conforme oferecido para sua conta.
3. Em **Configuração da API / API Setup**, anote o **Phone Number ID**, o **WhatsApp Business Account ID (WABA ID)** e o **token de acesso de teste**. O número visível do WhatsApp é diferente do ID do número.
4. Cadastre e confirme seu WhatsApp pessoal como destinatário de teste. Use o botão de teste do painel para conferir o envio inicial.
5. Não publique o token em prints ou repositórios. Tokens temporários expiram: quando isso ocorrer, atualize também a credencial armazenada na instância Evolution, usando o procedimento suportado pela sua versão, ou recrie a instância de teste.

Para produção, confirme as permissões, verificação, número, validade e gestão do token e preços na documentação da Meta. A escolha de envio de texto livre também respeita a janela de atendimento e as regras de templates.

## 4. Instalar e configurar a Evolution API

A Evolution é outro projeto e não é instalada via `npm install` no Fastify. O guia oficial exige PostgreSQL e Redis e aponta o arquivo de ambiente completo do repositório. Para evitar que uma atualização incompatível quebre o tutorial, **escolha uma versão estável explícita**, consulte suas instruções e sua licença. Não utilize `latest` sem conhecer a versão.

Crie uma pasta ao lado do futuro backend:

```bash
mkdir -p chatbot-whatsapp/evolution
cd chatbot-whatsapp/evolution
```

Crie `.env` para a Evolution. Ajuste a versão e gere segredos próprios. `SERVER_URL` será atualizado depois que o túnel for criado.

```dotenv
EVOLUTION_IMAGE=evoapicloud/evolution-api:v2.4.0
EVOLUTION_API_KEY=gere_uma_chave_forte_aqui
POSTGRES_PASSWORD=gere_uma_senha_forte_aqui
META_VERIFY_TOKEN=gere_outro_token_forte_aqui
EVOLUTION_PUBLIC_URL=https://substitua-pelo-tunel
META_GRAPH_VERSION=vXX.X
```

Consulte o registro oficial para verificar se a tag escolhida existe e substitua `vXX.X` por uma versão Graph suportada pela sua versão da Evolution e pela Meta. A ativação/licença da versão escolhida pode ser necessária.

Crie `docker-compose.yml`:

```yaml
services:
  postgres:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: evolution
      POSTGRES_USER: evolution
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U evolution -d evolution"]
      interval: 5s
      timeout: 5s
      retries: 20

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: ["redis-server", "--appendonly", "yes"]
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 20

  evolution:
    image: ${EVOLUTION_IMAGE}
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    ports:
      - "127.0.0.1:8080:8080"
    extra_hosts:
      - "host.docker.internal:host-gateway"
    environment:
      SERVER_TYPE: http
      SERVER_PORT: 8080
      SERVER_URL: ${EVOLUTION_PUBLIC_URL}
      AUTHENTICATION_API_KEY: ${EVOLUTION_API_KEY}
      DATABASE_ENABLED: "true"
      DATABASE_PROVIDER: postgresql
      DATABASE_CONNECTION_URI: postgresql://evolution:${POSTGRES_PASSWORD}@postgres:5432/evolution
      DATABASE_CONNECTION_CLIENT_NAME: chatbot
      CACHE_REDIS_ENABLED: "true"
      CACHE_REDIS_URI: redis://redis:6379/1
      CACHE_REDIS_PREFIX_KEY: chatbot
      CACHE_LOCAL_ENABLED: "false"
      WA_BUSINESS_TOKEN_WEBHOOK: ${META_VERIFY_TOKEN}
      WA_BUSINESS_URL: https://graph.facebook.com
      WA_BUSINESS_VERSION: ${META_GRAPH_VERSION}
      WA_BUSINESS_LANGUAGE: pt_BR
    volumes:
      - evolution_instances:/evolution/instances

volumes:
  postgres_data:
  redis_data:
  evolution_instances:
```

Use uma senha sem caracteres especiais na URI neste exemplo, ou faça o devido *percent-encoding*. O Compose é um ponto de partida: confira as variáveis exigidas pela versão escolhida no `.env.example` oficial. Não reutilize segredos de exemplo.

### 4.1 Expor a Evolution para a Meta

Com ngrok configurado na máquina hospedeira:

```bash
ngrok http 8080
```

Copie a URL HTTPS exibida, como `https://abc123.ngrok-free.app`, e ajuste `EVOLUTION_PUBLIC_URL` no `.env` da Evolution. A URL não deve ter `/webhook/meta` ao final; a Evolution monta o caminho.

Em outro terminal, na pasta `evolution`:

```bash
docker compose up -d
```

```bash
docker compose logs -f evolution
```

Acesse `http://localhost:8080/manager` ou siga a URL do manager exibida nos logs. Se a versão exigir ativação, conclua-a conforme a documentação oficial; não é possível garantir que a ativação, o plano ou as condições sejam os mesmos para todas as versões. Se o endereço do ngrok mudar, atualize `EVOLUTION_PUBLIC_URL`, recrie o serviço e atualize a URL cadastrada na Meta:

```bash
docker compose up -d --force-recreate evolution
```

O túnel é público: mantenha a chave da API privada e não exponha seu manager desnecessariamente. Para produção, use domínio HTTPS, controle de acesso e confirme a verificação de origem/assinatura dos webhooks suportada pela versão escolhida da Evolution.

## 5. Criar a instância oficial da Evolution

No REST Client, crie `evolution.http` **fora do Git**, pois conterá credenciais. A opção `number` abaixo é o **Phone Number ID** e `businessId` é o ID da conta WhatsApp/WABA, não o número digitável nem o ID do portfólio empresarial.

```http
@evolution = http://localhost:8080
@apiKey = SUA_CHAVE_EVOLUTION
@metaToken = SEU_TOKEN_META
@phoneNumberId = SEU_PHONE_NUMBER_ID
@wabaId = SEU_WABA_ID

### Criar instância no canal oficial
POST {{evolution}}/instance/create
Content-Type: application/json
apikey: {{apiKey}}

{
  "instanceName": "chatbot-teste",
  "token": "{{metaToken}}",
  "number": "{{phoneNumberId}}",
  "businessId": "{{wabaId}}",
  "qrcode": false,
  "integration": "WHATSAPP-BUSINESS"
}
```

A instância deve retornar informações como `webhookWaBusiness` e `accessTokenWaBusiness`. **Não compartilhe a resposta:** ela pode conter credenciais. Se o nome já existir, não crie outra sem necessidade; confira a instância no manager. Se o token Meta mudar, confira na versão instalada como atualizá-lo.

## 6. Configurar Meta → Evolution

No app da Meta, em WhatsApp → Configuração/Webhooks:

1. Preencha a callback URL com `https://SUA-URL-PUBLICA/webhook/meta`, ou use `webhookWaBusiness` retornado pela Evolution.
2. Informe o valor de `META_VERIFY_TOKEN`, que é repassado para a Evolution como `WA_BUSINESS_TOKEN_WEBHOOK`.
3. Clique em verificar e salvar.
4. Inscreva o campo `messages` nos eventos do WhatsApp. Confirme também a associação/assinatura do app à conta de WhatsApp de teste conforme o painel da Meta.

Não confunda este token de verificação com o **token de acesso da Meta**, a **chave da Evolution** ou o **segredo Evolution → Fastify** que criaremos a seguir. O desafio GET confirma a configuração; para produção, confira como a versão da Evolution valida a autenticidade dos POSTs da Meta e configure as proteções necessárias.

## 7. Criar a aplicação Fastify

A partir da pasta `chatbot-whatsapp`:

```bash
mkdir backend
cd backend
npm init -y
```

```bash
npm install fastify fastify-plugin @fastify/swagger @fastify/swagger-ui @fastify/type-provider-zod zod dotenv @google/genai
```

```bash
npm install -D typescript tsx @types/node
```

Este tutorial usa Zod 4 e o pacote `@fastify/type-provider-zod`. Confira a compatibilidade de versões se instalar depois da publicação deste guia. O Node já possui `fetch` nativo.

### 7.1 `package.json`

Após instalar, mantenha as dependências que o npm adicionou e ajuste os campos principais. Não apague `dependencies` nem `devDependencies`:

```json
{
  "name": "chatbot-whatsapp",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "typecheck": "tsc --noEmit"
  }
}
```

### 7.2 `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src/**/*.ts"]
}
```

Em imports locais, usamos extensão `.js`: o TypeScript a resolve para `.ts` no desenvolvimento e a preserva para o Node executar os arquivos compilados.

### 7.3 Estrutura

```text
backend/
├── src/
│   ├── config/env.ts
│   ├── plugins/swagger.ts
│   ├── routes/chat.routes.ts
│   ├── routes/webhook.routes.ts
│   ├── schemas/chat.schemas.ts
│   ├── services/conversation.service.ts
│   ├── services/evolution.service.ts
│   ├── services/gemini.service.ts
│   ├── app.ts
│   └── server.ts
├── .env
├── .env.example
├── .gitignore
├── package.json
└── tsconfig.json
```

Crie as pastas:

```bash
mkdir -p src/config src/plugins src/routes src/schemas src/services
```

### 7.4 Variáveis de ambiente

Crie `.env.example` e copie para `.env`:

```dotenv
HOST=0.0.0.0
PORT=3333
GEMINI_API_KEY=COLOQUE_SUA_CHAVE
GEMINI_MODEL=gemini-2.5-flash
EVOLUTION_BASE_URL=http://127.0.0.1:8080
EVOLUTION_API_KEY=COLOQUE_A_MESMA_CHAVE_DA_EVOLUTION
EVOLUTION_INSTANCE=chatbot-teste
WEBHOOK_SECRET=gere_um_segredo_com_pelo_menos_24_caracteres
ADMIN_API_KEY=gere_outro_segredo_com_pelo_menos_24_caracteres
```

```bash
cp .env.example .env
```

Preencha `.env`. `WEBHOOK_SECRET` é um segredo compartilhado para Evolution → Fastify. `ADMIN_API_KEY` protege as rotas de teste. Em um backend rodando dentro do Docker, `EVOLUTION_BASE_URL` precisa apontar para o nome do serviço na rede Docker, não para `127.0.0.1`.

Crie `.gitignore`:

```gitignore
node_modules/
dist/
.env
*.http
```

O `.env` da pasta `evolution` também precisa ficar fora do Git.

### 7.5 `src/config/env.ts`

```ts
import 'dotenv/config'
import { z } from 'zod/v4'

const envSchema = z.object({
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  EVOLUTION_BASE_URL: z.url().transform((url) => url.replace(/\/$/, '')),
  EVOLUTION_API_KEY: z.string().min(1),
  EVOLUTION_INSTANCE: z.string().min(1),
  WEBHOOK_SECRET: z.string().min(24),
  ADMIN_API_KEY: z.string().min(24),
})

const parsed = envSchema.safeParse(process.env)
if (!parsed.success) {
  console.error('Variáveis inválidas:', parsed.error.flatten().fieldErrors)
  throw new Error('Não foi possível iniciar a aplicação.')
}
export const env = parsed.data
```

Evite `z.coerce.boolean()` para variáveis `true`/`false`: a string `'false'` é verdadeira em JavaScript. Se precisar de booleanos, faça uma conversão explícita.

## 8. Plugins Fastify e Swagger

### 8.1 `src/plugins/swagger.ts`

```ts
import fp from 'fastify-plugin'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { jsonSchemaTransform } from '@fastify/type-provider-zod'

export const swaggerPlugin = fp(async (app) => {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Chatbot WhatsApp API',
        description: 'Protótipo Fastify + Evolution + Gemini',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          adminKey: { type: 'apiKey', in: 'header', name: 'x-admin-key' },
        },
      },
    },
    transform: jsonSchemaTransform,
  })
  await app.register(swaggerUi, { routePrefix: '/docs' })
})
```

`fastify-plugin` permite que o plugin registre recursos úteis fora do escopo encapsulado. O Swagger deve ser registrado **antes das rotas** para descobri-las.

### 8.2 `src/app.ts`

```ts
import Fastify from 'fastify'
import { serializerCompiler, validatorCompiler } from '@fastify/type-provider-zod'
import { swaggerPlugin } from './plugins/swagger.js'
import { chatRoutes } from './routes/chat.routes.js'
import { webhookRoutes } from './routes/webhook.routes.js'

export async function buildApp() {
  const app = Fastify({ logger: true })
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  await app.register(swaggerPlugin)
  await app.register(chatRoutes)
  await app.register(webhookRoutes)
  return app
}
```

### 8.3 `src/server.ts`

```ts
import { buildApp } from './app.js'
import { env } from './config/env.js'

try {
  const app = await buildApp()
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (error) {
  console.error(error)
  process.exit(1)
}
```

## 9. Schemas e serviços

### 9.1 `src/schemas/chat.schemas.ts`

```ts
import { z } from 'zod/v4'

export const phoneSchema = z.string().regex(/^\d{10,15}$/, 'Use DDI + DDD + número, somente dígitos')
export const sendBodySchema = z.object({
  telefone: phoneSchema,
  mensagem: z.string().trim().min(1).max(3000),
})
export const phoneParamsSchema = z.object({ telefone: phoneSchema })
export const okSchema = z.object({ ok: z.boolean() })
export const errorSchema = z.object({ erro: z.string() })

// Aceita campos adicionais enviados pela Evolution. Processe apenas o formato reconhecido.
export const webhookSchema = z.object({
  event: z.string(),
  instance: z.string().optional(),
  data: z.unknown().optional(),
}).passthrough()

export const messageDataSchema = z.object({
  key: z.object({
    id: z.string().min(1),
    remoteJid: z.string().min(1),
    fromMe: z.boolean(),
  }).passthrough(),
  message: z.object({
    conversation: z.string().optional(),
    extendedTextMessage: z.object({ text: z.string().optional() }).passthrough().optional(),
  }).passthrough().optional(),
}).passthrough()
```

O formato real de eventos pode variar conforme a versão e o canal. Compare com um evento real de teste da sua instância; este exemplo aceita apenas texto simples e `extendedTextMessage`. Outros formatos são ignorados.

### 9.2 `src/services/evolution.service.ts`

```ts
import { env } from '../config/env.js'

export async function enviarTexto(telefone: string, mensagem: string): Promise<void> {
  const url = `${env.EVOLUTION_BASE_URL}/message/sendText/${encodeURIComponent(env.EVOLUTION_INSTANCE)}`
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: env.EVOLUTION_API_KEY },
    body: JSON.stringify({ number: telefone, text: mensagem }),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) {
    // Não registre tokens nem mensagens completas em logs.
    throw new Error(`Evolution recusou o envio: HTTP ${response.status}`)
  }
}
```

Uma resposta HTTP aceita pela Evolution não comprova entrega no aparelho. Confirme pelos eventos de status e pelo WhatsApp.

### 9.3 `src/services/gemini.service.ts`

```ts
import { GoogleGenAI } from '@google/genai'
import { env } from '../config/env.js'

export type Mensagem = { papel: 'cliente' | 'assistente'; texto: string }
const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })

export async function gerarResposta(historico: Mensagem[]): Promise<string> {
  const response = await ai.models.generateContent({
    model: env.GEMINI_MODEL,
    contents: historico.slice(-12).map((item) => ({
      role: item.papel === 'cliente' ? 'user' : 'model',
      parts: [{ text: item.texto }],
    })),
    config: {
      systemInstruction: 'Você é um atendente virtual. Responda em português do Brasil, com clareza e brevidade. Não invente dados da empresa.',
    },
  })
  const texto = response.text?.trim()
  if (!texto) throw new Error('Gemini não retornou texto')
  return texto.slice(0, 3000)
}
```

O modelo recebe as mensagens incluídas no histórico; portanto, não envie dados reais sensíveis sem avaliar a política do provedor e a finalidade do tratamento. A disponibilidade do modelo, cotas e cobrança dependem da conta Google.

### 9.4 `src/services/conversation.service.ts`

```ts
import { enviarTexto } from './evolution.service.js'
import { gerarResposta, type Mensagem } from './gemini.service.js'

type Status = 'BOT' | 'AGUARDANDO_HUMANO' | 'EM_ATENDIMENTO'
type Conversa = {
  telefone: string
  status: Status
  quantidade: number
  historico: Mensagem[]
}
const conversas = new Map<string, Conversa>()
const processados = new Set<string>()
const filas = new Map<string, Promise<void>>()

function obter(telefone: string): Conversa {
  let conversa = conversas.get(telefone)
  if (!conversa) {
    conversa = { telefone, status: 'BOT', quantidade: 0, historico: [] }
    conversas.set(telefone, conversa)
  }
  return conversa
}

// Serializa operações por telefone, inclusive respostas humanas.
function enfileirar(telefone: string, tarefa: () => Promise<void>): Promise<void> {
  const anterior = filas.get(telefone) ?? Promise.resolve()
  const atual = anterior.catch(() => undefined).then(tarefa)
  filas.set(telefone, atual)
  void atual.finally(() => {
    if (filas.get(telefone) === atual) filas.delete(telefone)
  }).catch(() => undefined)
  return atual
}

export async function processarMensagem(id: string, telefone: string, texto: string): Promise<void> {
  return enfileirar(telefone, async () => {
    if (processados.has(id)) return
    const conversa = obter(telefone)
    if (conversa.status !== 'BOT') {
      conversa.historico.push({ papel: 'cliente', texto })
      processados.add(id)
      return
    }
    const candidato: Mensagem[] = [...conversa.historico, { papel: 'cliente', texto }]
    const resposta = await gerarResposta(candidato)
    await enviarTexto(telefone, resposta)
    conversa.historico = [...candidato, { papel: 'assistente', texto: resposta }]
    conversa.quantidade += 1
    processados.add(id)
    if (conversa.quantidade >= 5) {
      conversa.status = 'AGUARDANDO_HUMANO'
      // Uma única resposta é enviada para cada mensagem; o aviso é separado.
      await enviarTexto(telefone, 'Vou encaminhar sua conversa para um atendente humano.')
    }
  })
}

export function listarAguardando() {
  return [...conversas.values()].filter((c) => c.status !== 'BOT')
}

export async function responderHumano(telefone: string, texto: string): Promise<boolean> {
  let encontrada = false
  await enfileirar(telefone, async () => {
    const conversa = conversas.get(telefone)
    if (!conversa || conversa.status === 'BOT') return
    await enviarTexto(telefone, texto)
    conversa.status = 'EM_ATENDIMENTO'
    conversa.historico.push({ papel: 'assistente', texto })
    encontrada = true
  })
  return encontrada
}
```

A contagem considera mensagens de texto do cliente respondidas pelo bot. Na quinta, o bot responde, muda o estado e envia o aviso. As próximas mensagens são guardadas para o atendente, sem resposta automática. A memória e os IDs processados somem ao reiniciar. Em caso de timeout após um envio ser aceito, uma nova tentativa pode duplicar mensagens; falha no envio do aviso após a quinta resposta também exige intervenção. Este código não oferece transações, fila persistente ou entrega garantida.

## 10. Criar os endpoints

### 10.1 `src/routes/chat.routes.ts`

```ts
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from '@fastify/type-provider-zod'
import { z } from 'zod/v4'
import { env } from '../config/env.js'
import { errorSchema, okSchema, phoneParamsSchema, sendBodySchema } from '../schemas/chat.schemas.js'
import { listarAguardando, responderHumano } from '../services/conversation.service.js'
import { enviarTexto } from '../services/evolution.service.js'

export async function chatRoutes(app: FastifyInstance) {
  const api = app.withTypeProvider<ZodTypeProvider>()
  const admin = async (request: import('fastify').FastifyRequest, reply: import('fastify').FastifyReply) => {
    if (request.headers['x-admin-key'] !== env.ADMIN_API_KEY) {
      return reply.code(401).send({ erro: 'Não autorizado' })
    }
  }
  api.get('/health', {
    schema: { tags: ['Sistema'], response: { 200: okSchema } },
  }, async () => ({ ok: true }))

  api.post('/mensagens', {
    preHandler: admin,
    schema: {
      tags: ['Mensagens'], security: [{ adminKey: [] }],
      body: sendBodySchema, response: { 200: okSchema, 401: errorSchema },
    },
  }, async (request) => {
    await enviarTexto(request.body.telefone, request.body.mensagem)
    return { ok: true }
  })

  const conversaSchema = z.object({
    telefone: z.string(), status: z.enum(['BOT', 'AGUARDANDO_HUMANO', 'EM_ATENDIMENTO']),
    quantidade: z.number(),
    historico: z.array(z.object({ papel: z.enum(['cliente', 'assistente']), texto: z.string() })),
  })
  api.get('/atendimentos', {
    preHandler: admin,
    schema: { tags: ['Atendimento'], security: [{ adminKey: [] }], response: { 200: z.array(conversaSchema), 401: errorSchema } },
  }, async () => listarAguardando())

  api.post('/atendimentos/:telefone/responder', {
    preHandler: admin,
    schema: {
      tags: ['Atendimento'], security: [{ adminKey: [] }],
      params: phoneParamsSchema,
      body: z.object({ mensagem: z.string().trim().min(1).max(3000) }),
      response: { 200: okSchema, 401: errorSchema, 404: errorSchema },
    },
  }, async (request, reply) => {
    const ok = await responderHumano(request.params.telefone, request.body.mensagem)
    if (!ok) return reply.code(404).send({ erro: 'Conversa aguardando atendimento não encontrada' })
    return { ok: true }
  })
}
```

A chave de administração é uma proteção simples de protótipo. Para uso real, implemente identidade individual, autorização, HTTPS e auditoria; restrinja também o acesso ao Swagger.

### 10.2 `src/routes/webhook.routes.ts`

```ts
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from '@fastify/type-provider-zod'
import { env } from '../config/env.js'
import { errorSchema, messageDataSchema, okSchema, webhookSchema } from '../schemas/chat.schemas.js'
import { processarMensagem } from '../services/conversation.service.js'

export async function webhookRoutes(app: FastifyInstance) {
  const api = app.withTypeProvider<ZodTypeProvider>()
  api.post('/webhooks/evolution', {
    schema: {
      tags: ['Webhook'], body: webhookSchema,
      response: { 200: okSchema, 401: errorSchema, 503: errorSchema },
    },
  }, async (request, reply) => {
    if (request.headers['x-webhook-secret'] !== env.WEBHOOK_SECRET) {
      return reply.code(401).send({ erro: 'Não autorizado' })
    }
    const body = request.body
    if (body.instance !== env.EVOLUTION_INSTANCE || body.event.toLowerCase().replace(/_/g, '.') !== 'messages.upsert') {
      return { ok: true }
    }
    const parsed = messageDataSchema.safeParse(body.data)
    if (!parsed.success) return { ok: true }
    const data = parsed.data
    if (data.key.fromMe || !data.key.remoteJid.endsWith('@s.whatsapp.net')) return { ok: true }
    const telefone = data.key.remoteJid.split('@')[0]
    if (!/^\d{10,15}$/.test(telefone)) return { ok: true }
    const texto = (data.message?.conversation ?? data.message?.extendedTextMessage?.text ?? '').trim()
    if (!texto) return { ok: true }
    try {
      await processarMensagem(data.key.id, telefone, texto)
      return { ok: true }
    } catch (error) {
      request.log.error({ error }, 'Falha ao processar webhook')
      return reply.code(503).send({ erro: 'Falha temporária' })
    }
  })
}
```

O código não registra o corpo do evento. `fromMe` evita responder às próprias mensagens e criar um loop. O filtro `@s.whatsapp.net` ignora grupos e identificadores que não estejam no formato esperado: se o seu canal/versão usar outro formato, inspecione um evento de teste e adapte a identificação antes de utilizar com clientes. O segredo de cabeçalho é uma autenticação simples entre seus serviços; confira também os mecanismos de assinatura da versão instalada.

Nesta demonstração o webhook aguarda Gemini e Evolution antes de responder. Em produção, grave o evento de forma durável e confirme rapidamente; processe em fila, com deduplicação, ordenação e retentativas seguras. O `503` não garante por si só que toda versão ou configuração da Evolution tentará novamente.

## 11. Iniciar e conferir o projeto

Na pasta `backend`:

```bash
npm run typecheck
```

```bash
npm run dev
```

Acesse:

- Saúde: `http://localhost:3333/health`
- Swagger: `http://localhost:3333/docs`

No Swagger, clique em **Authorize** e informe o valor de `ADMIN_API_KEY` para testar as rotas protegidas. Para testar o webhook pela interface, forneça `x-webhook-secret` manualmente via REST Client; ele não está modelado como autorização do Swagger neste exemplo.

## 12. Configurar Evolution → Fastify

No Linux, com Evolution no Compose e Fastify na máquina hospedeira, o `extra_hosts` do Compose torna `host.docker.internal` acessível ao contêiner. O Fastify deve estar ouvindo em `0.0.0.0`.

Confirme a versão instalada: a referência atual mostra um corpo direto, mas algumas versões usam um objeto `webhook` externo. Comece com o formato da referência e confirme o resultado usando `GET /webhook/find/chatbot-teste`.

```http
### Configurar eventos da instância
POST http://localhost:8080/webhook/set/chatbot-teste
Content-Type: application/json
apikey: SUA_CHAVE_EVOLUTION

{
  "enabled": true,
  "url": "http://host.docker.internal:3333/webhooks/evolution",
  "events": ["MESSAGES_UPSERT"],
  "headers": {
    "x-webhook-secret": "O_MESMO_VALOR_DE_WEBHOOK_SECRET"
  },
  "base64": false
}

### Conferir configuração
GET http://localhost:8080/webhook/find/chatbot-teste
apikey: SUA_CHAVE_EVOLUTION
```

Mantenha desativada a opção de criar um caminho por evento (`webhookByEvents`/`byEvents`, conforme a versão), para que a Evolution envie exatamente para `/webhooks/evolution`. A URL entre Evolution e Fastify não precisa de ngrok quando ambos conseguem se alcançar localmente. Se ambos estiverem em contêineres da mesma rede, use o nome DNS do serviço Fastify, por exemplo `http://backend:3333/webhooks/evolution`.

**Importante:** a documentação da Evolution apresenta formatos diferentes em páginas distintas. Verifique no endpoint de consulta se URL, evento e cabeçalho foram realmente persistidos. Se não foram, consulte a referência ou o código da versão instalada; não considere o webhook configurado apenas porque o POST retornou sucesso.

## 13. Testar as mensagens

### 13.1 Envio manual pelo Fastify

Envie uma mensagem ao seu WhatsApp cadastrado para teste, dentro da janela de atendimento aplicável:

```http
POST http://localhost:3333/mensagens
Content-Type: application/json
x-admin-key: SUA_CHAVE_ADMIN

{
  "telefone": "5555999999999",
  "mensagem": "Olá! Mensagem de teste enviada pelo Fastify."
}
```

Use o seu número real com DDI e DDD, apenas dígitos. Para iniciar conversas fora da janela de atendimento, a Meta pode exigir um template aprovado. Uma resposta `ok` confirma que a requisição foi aceita, não que a entrega ocorreu.

### 13.2 Conversar com a IA

1. Abra o WhatsApp pessoal verificado como destinatário na Meta.
2. Envie uma mensagem ao número de teste da Meta.
3. Observe os logs do Fastify e aguarde a resposta.
4. Envie cinco mensagens de texto, uma de cada vez, aguardando a resposta anterior.
5. Após a quinta resposta, o sistema tentará enviar o aviso de encaminhamento.
6. Envie uma sexta mensagem: ela será guardada para o atendente.

### 13.3 Atendimento humano simulado

```http
### Listar conversas aguardando ou em atendimento
GET http://localhost:3333/atendimentos
x-admin-key: SUA_CHAVE_ADMIN

### Atendente responde
POST http://localhost:3333/atendimentos/5555999999999/responder
Content-Type: application/json
x-admin-key: SUA_CHAVE_ADMIN

{
  "mensagem": "Olá! Sou Jonas e vou continuar seu atendimento."
}
```

Essa resposta é enviada pelo **mesmo número da instância**. O teste não envia a conversa a outro telefone ou painel automaticamente. Para reiniciar a simulação em memória, reinicie o backend; uma implementação real precisa de uma operação de encerramento controlada.

## 14. Problemas comuns

| Sintoma | Verificação |
|---|---|
| `503 LICENSE_REQUIRED` na Evolution | Siga a ativação da versão instalada e confira as condições da licença. |
| Meta não verifica o webhook | A URL pública deve apontar para a Evolution em `/webhook/meta`; confira o túnel e `WA_BUSINESS_TOKEN_WEBHOOK`. |
| Meta verifica, mas mensagens não chegam | Confira assinatura do campo `messages`, associação da conta WABA ao app, número de teste, logs e URL pública. |
| Evolution não consegue chamar o Fastify | De dentro do contêiner, `localhost` é o contêiner. Confira `host.docker.internal`, porta 3333 e `HOST=0.0.0.0`. |
| Webhook recebe 401 | Verifique se o cabeçalho `x-webhook-secret` foi salvo e corresponde ao `.env` do Fastify. |
| Webhook é chamado, mas nada acontece | Confira `instance`, evento, `fromMe`, formato de `remoteJid` e o corpo real da sua versão/canal. Não exponha conteúdo pessoal em logs públicos. |
| Evolution não envia mensagens | Confira instância, token da Meta, Phone Number ID, destinatário cadastrado, janela e resposta de erro da Evolution. |
| Gemini retorna erro | Confira chave, modelo habilitado, cotas, cobrança e acesso de rede. |
| Contagem reiniciou | Isso é esperado: o protótipo usa memória. |
| Swagger apresenta erro de schema | Confira compatibilidade entre Fastify, Zod e `@fastify/type-provider-zod`; registre Swagger antes das rotas. |

## 15. Próximos passos para produção

- Substituir `Map` e `Set` por armazenamento persistente; criar índices e chaves únicas para IDs de eventos.
- Usar fila durável com processamento por conversa, confirmações, observabilidade e política de tentativas; tratar o caso em que o provedor aceita um envio, mas a aplicação não recebe a confirmação.
- Implementar transições de estado, encerramento e atribuição de atendimento com concorrência controlada.
- Proteger o webhook de ponta a ponta, conferir assinatura Meta/Evolution de acordo com a versão, usar TLS e autenticação individual para atendentes.
- Implementar painel, autorização por perfil, logs de auditoria sem segredos, retenção e exclusão de conversas.
- Tratar textos longos, áudio, imagens, mensagens interativas e formatos reais de identificadores conforme o canal.
- Avaliar privacidade e dados enviados ao modelo; configurar limites de custo, timeouts e resposta de contingência.
- Adicionar gestão de templates e das janelas de conversa e confirmar preços e restrições da Meta e do Gemini.

## 16. Fontes oficiais

- [Evolution API — visão geral](https://docs.evolutionfoundation.com.br/en/evolution-api)
- [Evolution API — instalação com Docker](https://docs.evolutionfoundation.com.br/evolution-api/install/docker)
- [Evolution API — integração oficial Cloud API](https://docs.evolutionfoundation.com.br/evolution-api/integrations/cloudapi)
- [Evolution API — criar instância](https://docs.evolutionfoundation.com.br/evolution-api/create-instance)
- [Evolution API — configurar webhook](https://docs.evolutionfoundation.com.br/evolution-api/set-webhook)
- [Evolution API — eventos de webhook](https://docs.evolutionfoundation.com.br/evolution-api/configuration/webhooks)
- [Evolution API — enviar texto](https://docs.evolutionfoundation.com.br/evolution-api/send-text-message)
- [Evolution API — repositório e ativação](https://github.com/evolution-foundation/evolution-api)
- [Evolution API — exemplo de variáveis](https://github.com/evolution-foundation/evolution-api/blob/main/.env.example)
- [Meta — WhatsApp Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started)
- [Fastify — type providers](https://fastify.dev/docs/latest/Reference/Type-Providers/)
- [Fastify Zod type provider](https://github.com/fastify/fastify-type-provider-zod)
- [Google — SDK JavaScript Gemini](https://googleapis.github.io/js-genai/)

Documentação consultada em dezembro de 2026. APIs, preços, licenças e interfaces podem mudar; valide as instruções para as versões efetivamente instaladas.
