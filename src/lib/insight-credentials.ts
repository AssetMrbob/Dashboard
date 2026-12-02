/** Internal credentials never fall back to the public-sharing key.
 * OPENAI_API_KEY is the legacy internal-only alias for existing local installs.
 * Project membership and sharing settings still require operator verification.
 */
export function resolveInternalInsightKey(env:Record<string,string|undefined>):string|null {
  const internal=env.OPENAI_INTERNAL_API_KEY?.trim()||env.OPENAI_API_KEY?.trim();
  const publicKey=env.OPENAI_PUBLIC_API_KEY?.trim();
  return internal&&internal!==publicKey?internal:null;
}
