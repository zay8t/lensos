/**
 * Compatibility boundary for the original API payloads during the storefront port.
 * Oxygen types JSON as unknown; existing views handle heterogeneous legacy shapes.
 * Keep that permissive contract local rather than weakening global Response types.
 * New integrations should provide an explicit response type and validate on the server.
 */
export async function readLegacyJson<T = any>(response: Pick<Response, 'json'>): Promise<T> {
  return response.json() as Promise<T>;
}
