
## Type provider no fastify

Para configurar um Type Provider no Fastify (TypeScript), você chama .withTypeProvider<SeuProvider>() na instância do servidor para que o Fastify infira automaticamente os tipos de body, querystring, params, headers e response a partir dos seus schemas.

Os principais providers suportados são TypeBox, JSON Schema to TS e Zod.

```bash
npm i fastify-type-provider-zod
```

```ts
import fastify from 'fastify'
import {
  ZodTypeProvider,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod'
import { z } from 'zod/v4'

const app = fastify().withTypeProvider<ZodTypeProvider>()

app.setValidatorCompiler(validatorCompiler)
app.setSerializerCompiler(serializerCompiler)
```