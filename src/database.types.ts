export type Database = {
  public: {
    Tables: {
      transactions: {
        Row: {
          id: string
          user_id: string
          kind: 'income' | 'expense'
          amount: number
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          kind: 'income' | 'expense'
          amount: number
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          kind?: 'income' | 'expense'
          amount?: number
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
