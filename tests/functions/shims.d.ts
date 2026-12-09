// Minimal typings for the test-only SQLite-backed D1 fake (the functions tsconfig
// targets the Workers runtime and has no node types).
declare module 'node:sqlite' {
  interface StatementSync {
    get(...args: unknown[]): Record<string, unknown> | undefined
    all(...args: unknown[]): Record<string, unknown>[]
    run(...args: unknown[]): unknown
  }
  export class DatabaseSync {
    constructor(path: string)
    exec(sql: string): void
    prepare(sql: string): StatementSync
  }
}
declare module '*.sql?raw' {
  const sql: string
  export default sql
}
