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
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: number
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: never
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_items: {
        Row: {
          active: boolean
          code: string
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          id?: never
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          id?: never
          name?: string
        }
        Relationships: []
      }
      budgets: {
        Row: {
          assigned_amount: number
          department_id: number
          fiscal_year: number
          id: number
        }
        ComputedFields: never
        Insert: {
          assigned_amount: number
          department_id: number
          fiscal_year: number
          id?: never
        }
        Update: {
          assigned_amount?: number
          department_id?: number
          fiscal_year?: number
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "budgets_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      department_budget_items: {
        Row: {
          budget_item_id: number
          department_id: number
        }
        ComputedFields: never
        Insert: {
          budget_item_id: number
          department_id: number
        }
        Update: {
          budget_item_id?: number
          department_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "department_budget_items_budget_item_id_fkey"
            columns: ["budget_item_id"]
            isOneToOne: false
            referencedRelation: "budget_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_budget_items_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          active: boolean
          created_at: string
          id: number
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: never
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: never
          name?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: number
          read_at: string | null
          request_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: never
          read_at?: string | null
          request_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: never
          read_at?: string | null
          request_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "payment_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_settings: {
        Row: {
          app_url: string | null
          company_name: string
          current_fiscal_year: number
          email_notifications: boolean
          id: boolean
          second_approval_threshold: number | null
          setup_completed: boolean
          updated_at: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          app_url?: string | null
          company_name?: string
          current_fiscal_year?: number
          email_notifications?: boolean
          id?: boolean
          second_approval_threshold?: number | null
          setup_completed?: boolean
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          app_url?: string | null
          company_name?: string
          current_fiscal_year?: number
          email_notifications?: boolean
          id?: boolean
          second_approval_threshold?: number | null
          setup_completed?: boolean
          updated_at?: string
          vat_rate?: number
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          bank_account_last4: string | null
          bank_name: string
          beneficiary_name: string
          budget_item_id: number
          card_number: string | null
          clabe: string | null
          concept: string
          created_at: string
          department_id: number
          first_approved_at: string | null
          first_approved_by: string | null
          fiscal_year: number
          folio: number
          id: string
          invoice_date: string
          invoice_file_path: string | null
          invoice_number: string
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_reference: string | null
          receipt_file_path: string | null
          rejection_reason: string | null
          requester_id: string
          status: Database["public"]["Enums"]["request_status"]
          subtotal: number
          supplier_name: string
          supplier_rfc: string | null
          tax_amount: number
          total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          bank_account_last4?: never
          bank_name: string
          beneficiary_name: string
          budget_item_id: number
          card_number?: string | null
          clabe?: string | null
          concept: string
          created_at?: string
          department_id?: number
          first_approved_at?: string | null
          first_approved_by?: string | null
          fiscal_year: number
          folio?: never
          id?: string
          invoice_date: string
          invoice_file_path?: string | null
          invoice_number: string
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_reference?: string | null
          receipt_file_path?: string | null
          rejection_reason?: string | null
          requester_id?: string
          status?: Database["public"]["Enums"]["request_status"]
          subtotal: number
          supplier_name: string
          supplier_rfc?: string | null
          tax_amount?: number
          total?: never
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          bank_account_last4?: never
          bank_name?: string
          beneficiary_name?: string
          budget_item_id?: number
          card_number?: string | null
          clabe?: string | null
          concept?: string
          created_at?: string
          department_id?: number
          first_approved_at?: string | null
          first_approved_by?: string | null
          fiscal_year?: number
          folio?: never
          id?: string
          invoice_date?: string
          invoice_file_path?: string | null
          invoice_number?: string
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          payment_reference?: string | null
          receipt_file_path?: string | null
          rejection_reason?: string | null
          requester_id?: string
          status?: Database["public"]["Enums"]["request_status"]
          subtotal?: number
          supplier_name?: string
          supplier_rfc?: string | null
          tax_amount?: number
          total?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_budget_item_id_fkey"
            columns: ["budget_item_id"]
            isOneToOne: false
            referencedRelation: "budget_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_first_approved_by_fkey"
            columns: ["first_approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          department_id: number | null
          email: string
          full_name: string
          id: string
          must_change_password: boolean
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          department_id?: number | null
          email: string
          full_name: string
          id: string
          must_change_password?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          department_id?: number | null
          email?: string
          full_name?: string
          id?: string
          must_change_password?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      request_events: {
        Row: {
          actor_id: string | null
          comment: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["request_status"] | null
          id: number
          request_id: string
          to_status: Database["public"]["Enums"]["request_status"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          comment?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["request_status"] | null
          id?: never
          request_id: string
          to_status: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          actor_id?: string | null
          comment?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["request_status"] | null
          id?: never
          request_id?: string
          to_status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "request_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "payment_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      system_config: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_request: { Args: { p_request_id: string }; Returns: string }
      attach_invoice: {
        Args: { p_path: string; p_request_id: string }
        Returns: undefined
      }
      cancel_request: { Args: { p_request_id: string }; Returns: undefined }
      get_branding: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_name: string
          setup_completed: boolean
        }[]
      }
      get_budget_breakdown: {
        Args: { p_department?: number; p_year?: number }
        Returns: {
          budget_item_id: number
          committed: number
          department_id: number
          department_name: string
          exercised: number
          in_process_count: number
          item_code: string
          item_name: string
          paid_count: number
          request_count: number
        }[]
      }
      get_budget_summary: {
        Args: { p_year?: number }
        Returns: {
          assigned: number
          available: number
          committed: number
          department_id: number
          department_name: string
          exercised: number
          paid_count: number
        }[]
      }
      get_department_requests: {
        Args: {
          p_department: number
          p_limit?: number
          p_offset?: number
          p_status?: Database["public"]["Enums"]["request_status"]
          p_year?: number
        }
        Returns: {
          concept: string
          created_at: string
          folio: number
          id: string
          item_code: string
          item_name: string
          paid_at: string
          requester_id: string
          requester_name: string
          status: Database["public"]["Enums"]["request_status"]
          supplier_name: string
          total: number
        }[]
      }
      get_fiscal_years: {
        Args: Record<PropertyKey, never>
        Returns: {
          fiscal_year: number
        }[]
      }
      get_status_summary: {
        Args: { p_department?: number; p_year?: number }
        Returns: {
          amount: number
          request_count: number
          status: Database["public"]["Enums"]["request_status"]
        }[]
      }
      is_valid_card: { Args: { p: string }; Returns: boolean }
      is_valid_clabe: { Args: { p: string }; Returns: boolean }
      mark_request_paid: {
        Args: {
          p_payment_reference: string
          p_receipt_path: string
          p_request_id: string
        }
        Returns: undefined
      }
      reject_request: {
        Args: { p_reason: string; p_request_id: string }
        Returns: undefined
      }
      reveal_bank_details: {
        Args: { p_request_id: string }
        Returns: {
          card_number: string
          clabe: string
        }[]
      }
    }
    Enums: {
      app_role: "solicitante" | "finanzas" | "admin"
      payment_method: "transferencia" | "tarjeta"
      request_status:
        | "enviada"
        | "preaprobada"
        | "aprobada"
        | "rechazada"
        | "pagada"
        | "cancelada"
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
    Enums: {
      app_role: ["solicitante", "finanzas", "admin"],
      payment_method: ["transferencia", "tarjeta"],
      request_status: [
        "enviada",
        "preaprobada",
        "aprobada",
        "rechazada",
        "pagada",
        "cancelada",
      ],
    },
  },
} as const
