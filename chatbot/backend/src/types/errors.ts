
export class EvolutionApiError extends Error {
  constructor(public readonly status: number) {
    super("A Evolution API recusou ou não conseguiu processar o envio.")
    this.name = "EvolutionApiError"
  }
}