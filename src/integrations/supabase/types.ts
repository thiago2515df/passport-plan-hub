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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      access_activity: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          target_id: string | null
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          target_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          target_id?: string | null
        }
        Relationships: []
      }
      destination_images: {
        Row: {
          content: string
          created_at: string
          slug: string
        }
        Insert: {
          content: string
          created_at?: string
          slug: string
        }
        Update: {
          content?: string
          created_at?: string
          slug?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          email: string
          id: string
          name: string
          phone: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email?: string
          id: string
          name?: string
          phone?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      proposal_acceptances: {
        Row: {
          accepted_at: string
          code: string
          commission: number
          commission_kind: string
          commission_value: number
          extras_cost: number
          hotel_cost: number
          hotel_index: number
          payload: string
          payment_fee: number
          total: number
          transport_cost: number
        }
        Insert: {
          accepted_at?: string
          code: string
          commission: number
          commission_kind: string
          commission_value: number
          extras_cost: number
          hotel_cost: number
          hotel_index: number
          payload: string
          payment_fee?: number
          total: number
          transport_cost: number
        }
        Update: {
          accepted_at?: string
          code?: string
          commission?: number
          commission_kind?: string
          commission_value?: number
          extras_cost?: number
          hotel_cost?: number
          hotel_index?: number
          payload?: string
          payment_fee?: number
          total?: number
          transport_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "proposal_acceptances_code_fkey"
            columns: ["code"]
            isOneToOne: true
            referencedRelation: "proposals"
            referencedColumns: ["code"]
          },
        ]
      }
      proposals: {
        Row: {
          code: string
          created_at: string
          owner_id: string | null
          payload: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          owner_id?: string | null
          payload: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          owner_id?: string | null
          payload?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "proposals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_commissions: {
        Row: {
          air_kind: string
          air_value: number
          bus_kind: string
          bus_value: number
          configured_at: string | null
          configured_by: string | null
          hotel_kind: string
          hotel_value: number
          user_id: string
        }
        Insert: {
          air_kind?: string
          air_value?: number
          bus_kind?: string
          bus_value?: number
          configured_at?: string | null
          configured_by?: string | null
          hotel_kind?: string
          hotel_value?: number
          user_id: string
        }
        Update: {
          air_kind?: string
          air_value?: number
          bus_kind?: string
          bus_value?: number
          configured_at?: string | null
          configured_by?: string | null
          hotel_kind?: string
          hotel_value?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seller_commissions_configured_by_fkey"
            columns: ["configured_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seller_commissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_permissions: {
        Row: {
          create_proposals: boolean
          manage_transport: boolean
          search_flights: boolean
          search_hotels: boolean
          user_id: string
        }
        Insert: {
          create_proposals?: boolean
          manage_transport?: boolean
          search_flights?: boolean
          search_hotels?: boolean
          user_id: string
        }
        Update: {
          create_proposals?: boolean
          manage_transport?: boolean
          search_flights?: boolean
          search_hotels?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seller_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          agency_name: string
          id: number
          logo_url: string | null
          payment_rules: Json
          whatsapp: string
        }
        Insert: {
          agency_name?: string
          id?: number
          logo_url?: string | null
          payment_rules?: Json
          whatsapp?: string
        }
        Update: {
          agency_name?: string
          id?: number
          logo_url?: string | null
          payment_rules?: Json
          whatsapp?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: string
          user_id: string
        }
        Insert: {
          id?: string
          role: string
          user_id: string
        }
        Update: {
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_proposal_package: {
        Args: { _code: string; _expected_total: number; _index: number }
        Returns: boolean
      }
      agency_contact: { Args: never; Returns: Json }
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean }
      consume_seller_signup_slot: { Args: { _email: string }; Returns: boolean }
      maintain_proposal_retention: { Args: { _code?: string }; Returns: undefined }
      my_proposal_acceptances: { Args: never; Returns: Json }
      proposal_acceptance_status: { Args: { _code: string }; Returns: Json }
      public_proposal: { Args: { _code: string }; Returns: string }
      seller_can: { Args: { _permission: string }; Returns: boolean }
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
