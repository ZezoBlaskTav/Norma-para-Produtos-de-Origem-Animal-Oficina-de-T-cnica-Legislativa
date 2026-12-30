export function sanitizeFileName(base: string): string {
  return base
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getSuggestedFileBaseName(base: string): string {
  return sanitizeFileName(base) || 'minuta-normativa';
}
