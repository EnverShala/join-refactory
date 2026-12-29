// @ts-check
// Eigener Kontakt: Server-Modus aus dem Konto, lokal aus meta (D-04).

/**
 * @param {{ meta: { get(key: string): Promise<any> } }} repo
 * @param {{ mode?: string, contactId?: string | null } | null | undefined} account
 * @returns {Promise<string | null>}
 */
export async function selfContactId(repo, account) {
  // Server: meta gehört zum Board und damit allen, nie als Identität verwenden.
  if (account?.mode === 'server') return account.contactId ?? null;
  return (await repo.meta.get('selfContactId').catch(() => null)) ?? null;
}
