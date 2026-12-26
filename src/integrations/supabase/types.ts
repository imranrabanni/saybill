export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_usage: {
        Row: {
          day: string
          requests: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          requests: number
          user_id: string
        }
        Update: {
          day?: string
          requests?: number
          user_id?: string
        }
        Relationships: []
      }
      business_settings: {
        Row: {
          details: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          details: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          details?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      credit_notes: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          invoice_id: string
          position: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          id: string
          invoice_id?: never
          position?: never
          user_id?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          invoice_id?: never
          position?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_notes_user_id_invoice_id_fkey"
            columns: ["user_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      document_counters: {
        Row: {
          kind: string
          last: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          last: number
          user_id: string
        }
        Update: {
          kind?: string
          last?: number
          user_id?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          position: number
          quote_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          id: string
          position?: never
          quote_id?: never
          user_id?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          position?: never
          quote_id?: never
          user_id?: string
        }
        Relationships: []
      }
      logos: {
        Row: {
          id: string
          image: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id: string
          image: string
          user_id?: string
        }
        Update: {
          id?: string
          image?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          marked: boolean
          method: string
          note: string
          paid_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id: string
          invoice_id: string
          marked?: boolean
          method: string
          note?: string
          paid_on: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          marked?: boolean
          method?: string
          note?: string
          paid_on?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_user_id_invoice_id_fkey"
            columns: ["user_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      share_links: {
        Row: {
          document_id: string
          switch_off_key: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          document_id: string
          switch_off_key: string
          token: string
          user_id?: string
        }
        Update: {
          document_id?: string
          switch_off_key?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      shared_documents: {
        Row: {
          created_at: string
          document: Json | null
          switch_off_hash: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document?: Json | null
          switch_off_hash: string
          token: string
        }
        Update: {
          created_at?: string
          document?: Json | null
          switch_off_hash?: string
          token?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_trn: { Args: { value: string }; Returns: boolean }
      save_payment: {
        Args: {
          p_amount: number
          p_date: string
          p_id: string
          p_invoice: string
          p_marked: boolean
          p_method: string
          p_note: string
          p_total: number
          p_user: string
        }
        Returns: undefined
      }
      use_ai_request: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
