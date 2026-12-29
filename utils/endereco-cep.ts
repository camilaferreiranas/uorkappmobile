import type { CepResult } from "../services/api";

export function entradaPareceCep(valor: string): boolean {
  return /^(?:cep\s*:?\s*)?[\d.\s-]+$/i.test(valor.trim());
}

export function montarEnderecoDoCep(endereco: CepResult): string {
  const cep = endereco.cep.replace(/\D/g, "");
  const cepFormatado = `${cep.slice(0, 5)}-${cep.slice(5)}`;
  return [
    endereco.rua,
    endereco.bairro,
    [endereco.cidade, endereco.estado].filter(Boolean).join(" - "),
    `CEP ${cepFormatado}`,
  ].filter(Boolean).join(", ");
}
