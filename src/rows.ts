import type { SupabaseClient } from '@supabase/supabase-js'

// Stable ordering and exact counts prevent a PostgREST page cap silently
// truncating history. Callers must include a unique tie-breaker in order.
export async function ownerRows<T>(
  client: SupabaseClient, userId: string, signal: AbortSignal,
  table: string, fields: string, order = 'id', version?: string,
): Promise<T[]> {
  const rows: T[] = []
  let total: number | undefined
  for (;;) {
    const query = client.from(table).select(fields, { count: 'exact' }).eq('user_id', userId)
    if (version) query.eq('version_id', version)
    for (const column of order.split(',')) query.order(column)
    const { data, count, error } = await query.range(rows.length, rows.length + 499).abortSignal(signal)
    if (error || !data || count == null || (total !== undefined && total !== count)) throw new Error('Incomplete result')
    rows.push(...data as unknown as T[])
    total = count
    if (rows.length === total) return rows
    if (!data.length || rows.length > total) throw new Error('Incomplete result')
  }
}
