## Tutorial de Mongo no nodeJs

1. npm init -y
2. pnpm install mongodb
3. pnpm install -D typescript tsx @types/node
4. pnpm install zod
5. pnpm install -D migrate-mongo

```bash
npx tsc --init
npx migrate-mongo init
```

### tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "./src",
    "outDir": "./dist",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src"]
}
```

### package.json
```json
"scripts": {
  "dev": "tsx src/index.ts",
  "build": "tsc",
  "start": "node dist/index.js",
  "migration:up": "migrate-mongo up",
  "migration:down": "migrate-mongo down",
  "migration:status": "migrate-mongo status"
}
```


### migrate-mongo-config.js

```javascript
module.exports = {
  mongodb: {
    url: "mongodb://localhost:27017",
    databaseName: "linkedin",
    options: {}
  },

  migrationsDir: "migrations",
  changelogCollectionName: "changelog",
  migrationFileExtension: ".js",
  useFileHash: false,
  moduleSystem: "commonjs"
}
```

```bash
npx migrate-mongo create create-perfis
```

```javascript
module.exports = {
  async up(db) {
    await db.createCollection("perfis")

    await db.collection("perfis").createIndex({
      nome: 1
    })

    await db.collection("perfis").createIndex({
      profissao: 1
    })
  },

  async down(db) {
    await db.collection("perfis").drop()
  }
}
```

```bash
npm run migration:up
```

### 4.3 Comandos para gerenciar as migrations

| Comando | Finalidade |
| --- | --- |
| `npx migrate-mongo create nome` | Criar uma migration |
| `npx migrate-mongo up` | Executar migrations pendentes |
| `npx migrate-mongo down` | Reverter a última migration aplicada |
| `npx migrate-mongo status` | Consultar o estado das migrations |

## 5. Criando a conexão e o pool de conexões
Arquivo src/database/connection.ts:

```bash
import { MongoClient, Db } from "mongodb"

const client = new MongoClient(
  "mongodb://localhost:27017",
  {
    maxPoolSize: 10,
    minPoolSize: 2,
    maxIdleTimeMS: 30000,
    connectTimeoutMS: 5000,
    serverSelectionTimeoutMS: 5000
  }
)

let database: Db | null = null

export async function getConnection(): Promise<Db> {

  if (!database) {
    await client.connect()

    database = client.db("linkedin")

    console.log("MongoDB conectado com sucesso!")
  }

  return database
}

export async function closeConnection(): Promise<void> {
  await client.close()

  database = null

  console.log("Conexão encerrada!")
}
```

O próprio driver oficial do MongoDB é responsável por implementar e gerenciar o pool de conexões. Não precisamos instalar outra biblioteca para isso.

| Propriedade | Finalidade |
| --- | --- |
| maxPoolSize | Limita o pool a 10 conexões por servidor |
| minPoolSize | Mantém um mínimo de 2 conexões no pool |
| maxIdleTimeMS | Tempo máximo de ociosidade de uma conexão |
| connectTimeoutMS | Tempo limite para estabelecer uma conexão individual |
| serverSelectionTimeoutMS | Tempo limite para encontrar um servidor adequado |

A vantagem dessa implementação é que todas as operações do CRUD reutilizam a mesma instância do MongoClient, em vez de criar um novo cliente a cada operação.


## 6. Definindo a estrutura dos documentos com Zod
Arquivo src/schemas/perfil.schema.ts:
```typescript
import { z } from "zod"

export const perfilSchema = z.object({

  nome: z.string().min(3),

  endereco: z.object({
    cidade: z.string().min(1),
    estado: z.string().length(2)
  }),

  interesses: z.array(z.string()),

  profissao: z.string().min(1),

  habilidades: z.array(z.string())

})

export const updatePerfilSchema = perfilSchema.partial()

export type Perfil = z.infer<typeof perfilSchema>

export type UpdatePerfil = z.infer<typeof updatePerfilSchema>
```

O Zod possui duas responsabilidades nesse projeto:
- Validar os dados em tempo de execução.
- Inferir os tipos utilizados pelo TypeScript.
O método .partial() torna os campos de primeiro nível opcionais, permitindo atualizar apenas determinadas propriedades de um perfil.

O campo _id não foi declarado porque utilizaremos o ObjectId gerado automaticamente pelo MongoDB.

Um documento armazenado terá a seguinte estrutura:
```json
{
  "_id": "675de3a91f4b2c8d90123456",
  "nome": "Jonas",
  "endereco": {
    "cidade": "Santa Maria",
    "estado": "RS"
  },
  "interesses": [
    "música",
    "tecnologia",
    "livros"
  ],
  "profissao": "Engenheiro de Software Jr",
  "habilidades": [
    "Gestão de projetos",
    "AWS",
    "Spring Boot",
    "Software Architecture"
  ]
}
```

Observe que temos objetos aninhados, arrays de strings e propriedades simples dentro do mesmo documento.
## 7. Implementando as quatro funções do CRUD
Todas as funções a seguir estarão no mesmo arquivo src/services/perfil.service.ts.
### 7.1 Importações
```typescript
import { ObjectId } from "mongodb"
import { writeFile, mkdir } from "node:fs/promises"

import { getConnection } from "../database/connection"

import {
  perfilSchema,
  updatePerfilSchema,
  type Perfil,
  type UpdatePerfil
} from "../schemas/perfil.schema"
```

### 7.2 CREATE — Cadastrar perfil
```typescript
export async function criarPerfil(dados: Perfil) {

  const perfil = perfilSchema.parse(dados)

  const db = await getConnection()

  const resultado = await db
    .collection<Perfil>("perfis")
    .insertOne(perfil)

  console.log("Perfil cadastrado!")
  console.log("ID:", resultado.insertedId)

  return resultado.insertedId
}
```

O método insertOne() insere um documento na collection e retorna informações sobre a operação, incluindo o identificador gerado.
### 7.3 READ — Consultar perfis e exportar JSON
```typescript
export async function listarPerfis() {

  const db = await getConnection()

  const perfis = await db
    .collection<Perfil>("perfis")
    .find({})
    .toArray()

  console.log("Perfis encontrados:")

  console.log(JSON.stringify(perfis, null, 2))

  await mkdir("exports", { recursive: true })

  await writeFile(
    "exports/perfis.json",
    JSON.stringify(perfis, null, 2),
    "utf-8"
  )

  console.log("Consulta exportada para exports/perfis.json")

  return perfis
}
```

O método find() retorna um cursor que permite percorrer os documentos encontrados. O método toArray() transforma esses resultados em um array JavaScript.

A função writeFile() pertence ao próprio Node.js, portanto não é necessário instalar uma biblioteca adicional para gerar o arquivo.
### 7.4 UPDATE — Atualizar perfil
```typescript
export async function atualizarPerfil(
  id: string,
  dados: UpdatePerfil
) {

  const perfil = updatePerfilSchema.parse(dados)

  const db = await getConnection()

  const resultado = await db
    .collection<Perfil>("perfis")
    .updateOne(
      { _id: new ObjectId(id) },
      { $set: perfil }
    )

  console.log("Perfis encontrados:", resultado.matchedCount)

  console.log("Perfis atualizados:", resultado.modifiedCount)

  return resultado
}
```

O operador $set permite modificar propriedades específicas sem substituir todo o documento.

Nesse exemplo, caso seja informado o campo endereco, o objeto inteiro será substituído. Para alterar somente uma propriedade interna, podemos utilizar a notação de ponto, como endereco.cidade.
### 7.5 DELETE — Excluir perfil
```typescript
export async function excluirPerfil(id: string) {

  const db = await getConnection()

  const resultado = await db
    .collection<Perfil>("perfis")
    .deleteOne({
      _id: new ObjectId(id)
    })

  console.log("Perfis excluídos:", resultado.deletedCount)

  return resultado
}
```

## 8. Executando a aplicação
Arquivo src/index.ts:
```typescript
import {
  criarPerfil,
  listarPerfis,
  atualizarPerfil,
  excluirPerfil
} from "./services/perfil.service"

import {
  closeConnection
} from "./database/connection"

async function main() {

  try {

    // CREATE
    console.log("\n--- CADASTRANDO PERFIL ---")

    const id = await criarPerfil({
      nome: "Jonas",

      endereco: {
        cidade: "Santa Maria",
        estado: "RS"
      },

      interesses: [
        "música",
        "tecnologia",
        "livros"
      ],

      profissao: "Engenheiro de Software Jr",

      habilidades: [
        "Gestão de projetos",
        "AWS",
        "Spring Boot",
        "Software Architecture"
      ]
    })

    // READ
    console.log("\n--- CONSULTANDO PERFIS ---")

    await listarPerfis()

    // UPDATE
    console.log("\n--- ATUALIZANDO PERFIL ---")

    await atualizarPerfil(id.toString(), {
      profissao: "Engenheiro de Software Pleno",
      habilidades: [
        "AWS",
        "Spring Boot",
        "Docker",
        "MongoDB"
      ]
    })

    // READ
    console.log("\n--- CONSULTANDO PERFIS ATUALIZADOS ---")

    await listarPerfis()

    // DELETE
    console.log("\n--- EXCLUINDO PERFIL ---")

    await excluirPerfil(id.toString())

  } catch (error) {

    console.error("Erro na aplicação:", error)

  } finally {

    await closeConnection()

  }
}

main()
```


## 9. Executando o projeto pelo terminal
Primeiramente, execute as migrations:
```bash
npm run migration:up
```


Depois, execute a aplicação:
```bash
npm run dev
```


### Terminal — saída esperada
```text
jonas@localhost:~/linkedin-mongo$ npm run dev

--- CADASTRANDO PERFIL ---
MongoDB conectado com sucesso!
Perfil cadastrado!
ID: new ObjectId('675de3a91f4b2c8d90123456')

--- CONSULTANDO PERFIS ---
Perfis encontrados:[
  {
    "_id": "675de3a91f4b2c8d90123456",
    "nome": "Jonas",
    "endereco": {
      "cidade": "Santa Maria",
      "estado": "RS"
    },
    "interesses": [
      "música", "tecnologia", "livros"
    ],
    "profissao": "Engenheiro de Software Jr",
    "habilidades": [
      "Gestão de projetos",
      "AWS",
      "Spring Boot",
      "Software Architecture"
    ]
  }
]Consulta exportada para exports/perfis.json

--- ATUALIZANDO PERFIL ---
Perfis encontrados: 1
Perfis atualizados: 1

--- CONSULTANDO PERFIS ATUALIZADOS ---
Perfis encontrados:
...

Consulta exportada para exports/perfis.json

--- EXCLUINDO PERFIL ---
Perfis excluídos: 1
Conexão encerrada!
```

Para consultar o arquivo gerado pelo terminal:
```bash
cat exports/perfis.json
```


Cada consulta sobrescreve o arquivo JSON anterior. Como a última consulta acontece antes da exclusão, o arquivo manterá os dados do perfil atualizado, mesmo após sua remoção do banco.

## 10. Resumo dos principais métodos do MongoDB

| Método | Operação | Finalidade |
| --- | --- | --- |
| connect() | Conexão | Conectar ao servidor |
| db() | Database | Selecionar um banco |
| collection() | Collection | Selecionar uma coleção |
| insertOne() | CREATE | Inserir um documento |
| find() | READ | Consultar documentos |
| findOne() | READ | Consultar um documento |
| toArray() | READ | Converter um cursor em array |
| updateOne() | UPDATE | Atualizar um documento |
| deleteOne() | DELETE | Excluir um documento |
| createIndex() | Indexação | Criar um índice |
| close() | Conexão | Encerrar o cliente e seu pool |

## 11. Documentações oficiais

| Tecnologia | Documentação |
| --- | --- |
| MongoDB Driver | mongodb.com/docs/drivers/node |
| TypeScript | typescriptlang.org |
| Zod | zod.dev |
| Migrate Mongo | GitHub – migrate-mongo |
| Node.js File System | nodejs.org/api/fs.html |


## criando com o Next

1. pnpm create next-app@latest my-app --yes


```text
meu-projeto/
├── .env.local                  # Variáveis de ambiente (MONGODB_URI)
├── next.config.mjs             # Configurações do Next.js
├── package.json
└── src/
    ├── app/                    # Rotas do Frontend e Endpoints de API
    │   ├── (auth)/             # Grupo de rotas (não afeta a URL)
    │   │   ├── login/
    │   │   │   └── page.tsx
    │   │   └── registro/
    │   │       └── page.tsx
    │   ├── dashboard/
    │   │   └── page.tsx
    │   ├── api/                # Backend (Route Handlers)
    │   │   └── usuarios/
    │   │       ├── route.ts    # GET (listar) e POST (criar)
    │   │       └── [id]/
    │   │           └── route.ts # GET, PUT, DELETE por ID
    │   ├── layout.tsx          # Layout raiz da aplicação
    │   └── page.tsx            # Página inicial (/)
    │
    ├── components/             # Componentes React reutilizáveis
    │   ├── ui/                 # Botões, inputs, modais genéricos
    │   └── forms/              # Formulários específicos (ex: FormUsuario.tsx)
    │
    ├── lib/                    # Configurações de terceiros e utilitários
    │   └── mongodb.ts          # Singleton de conexão com o MongoDB
    │
    ├── models/                 # Schemas e Models do Mongoose (ou tipagens do driver nativo)
    │   └── Usuario.ts
    │
    ├── services/               # Regras de negócio e chamadas ao banco
    │   └── usuarioService.ts
    │
    └── types/                  # Interfaces e tipos TypeScript globais
        └── usuario.ts
  ```
