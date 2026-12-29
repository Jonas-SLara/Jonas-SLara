
import { env } from "../../config/env.js"
import { EvolutionApiError } from "../../types/errors.js"
import { SendTextInput } from "./messages.shema.js"


export async function sendTextMessage(input: SendTextInput) {
  const baseUrl = env.app.evolutionApiUrl.replace(/\/$/, "")
  const instance = encodeURIComponent(env.app.instanceName)

  let response: Response

  try {
    response = await fetch(
      `${baseUrl}/message/sendText/${instance}`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          apikey: env.app.evolutionApiKey,
        },

        body: JSON.stringify({
          number: input.number,
          text: input.text,
        }),

        signal: AbortSignal.timeout(10_000),
      },
    )
  } catch {
    throw new Error(
      "Não foi possível conectar à Evolution API ou o tempo de espera terminou.",
    )
  }

  if (!response.ok) {
    throw new EvolutionApiError(response.status)
  }

  return response.json()
}