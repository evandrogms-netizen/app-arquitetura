/** Remove acentos e converte para minúsculas para busca amigável */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Formata número decimal com vírgula brasileira (ex.: 4.5 -> "4,5") */
export function formatDecimalBr(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}
