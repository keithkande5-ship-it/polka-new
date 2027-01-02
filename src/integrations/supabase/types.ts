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
      admin_users: {
        Row: {
          created_at: string
          email: string
          id: string
          password_hash: string
          role: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          password_hash: string
          role?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          password_hash?: string
          role?: string | null
        }
        Relationships: []
      }
      cashier_transactions: {
        Row: {
          amount: number
          created_at: string
          fee: number
          id: string
          mpesa_receipt: string | null
          net: number | null
          palpluss_id: string | null
          phone: string
          raw_payload: Json | null
          reference: string | null
          reviewed_by: string | null
          status: string | null
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          fee?: number
          id?: string
          mpesa_receipt?: string | null
          net?: number | null
          palpluss_id?: string | null
          phone: string
          raw_payload?: Json | null
          reference?: string | null
          reviewed_by?: string | null
          status?: string | null
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          fee?: number
          id?: string
          mpesa_receipt?: string | null
          net?: number | null
          palpluss_id?: string | null
          phone?: string
          raw_payload?: Json | null
          reference?: string | null
          reviewed_by?: string | null
          status?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      eat_rounds: {
        Row: {
          closes_at: string | null
          created_at: string
          id: string
          no_multiplier: number | null
          round_date: string
          settled: boolean | null
          settled_price: number | null
          symbol: string
          target_price: number
          winning_side: string | null
          yes_multiplier: number | null
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          created_at?: string
          id?: string
          no_multiplier?: number | null
          round_date: string
          settled?: boolean | null
          settled_price?: number | null
          symbol: string
          target_price: number
          winning_side?: string | null
          yes_multiplier?: number | null
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          id?: string
          no_multiplier?: number | null
          round_date?: string
          settled?: boolean | null
          settled_price?: number | null
          symbol?: string
          target_price?: number
          winning_side?: string | null
          yes_multiplier?: number | null
        }
        Relationships: []
      }
      issues: {
        Row: {
          category: string
          contact: string | null
          created_at: string
          description: string
          email: string | null
          id: string
          page: string | null
          reference: string | null
          status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          contact?: string | null
          created_at?: string
          description: string
          email?: string | null
          id?: string
          page?: string | null
          reference?: string | null
          status?: string | null
          user_id?: string | null
        }
        Update: {
          category?: string
          contact?: string | null
          created_at?: string
          description?: string
          email?: string | null
          id?: string
          page?: string | null
          reference?: string | null
          status?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      market_ai_resolutions: {
        Row: {
          affirmative_arg: string | null
          confidence: number
          created_at: string
          id: string
          market_id: string
          market_title: string
          model_used: string | null
          negative_arg: string | null
          status: string
          synthesis: string
          winning_outcome: string | null
        }
        ComputedFields: never
        Insert: {
          affirmative_arg?: string | null
          confidence?: number
          created_at?: string
          id?: string
          market_id: string
          market_title: string
          model_used?: string | null
          negative_arg?: string | null
          status: string
          synthesis: string
          winning_outcome?: string | null
        }
        Update: {
          affirmative_arg?: string | null
          confidence?: number
          created_at?: string
          id?: string
          market_id?: string
          market_title?: string
          model_used?: string | null
          negative_arg?: string | null
          status?: string
          synthesis?: string
          winning_outcome?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "market_ai_resolutions_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      market_comments: {
        Row: {
          created_at: string
          id: string
          likes: number | null
          market_id: string
          parent_id: string | null
          stake_amount: number | null
          stake_side: string | null
          text: string
          user_handle: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          likes?: number | null
          market_id: string
          parent_id?: string | null
          stake_amount?: number | null
          stake_side?: string | null
          text: string
          user_handle: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          likes?: number | null
          market_id?: string
          parent_id?: string | null
          stake_amount?: number | null
          stake_side?: string | null
          text?: string
          user_handle?: string
          user_id?: string
        }
        Relationships: []
      }
      market_resolution_requests: {
        Row: {
          created_at: string
          id: string
          market_id: string
          notes: string | null
          outcome: string
          proof_url: string
          status: string
          user_handle: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          market_id: string
          notes?: string | null
          outcome: string
          proof_url: string
          status?: string
          user_handle: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          market_id?: string
          notes?: string | null
          outcome?: string
          proof_url?: string
          status?: string
          user_handle?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_resolution_requests_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      markets: {
        Row: {
          category: string
          closes_at: string | null
          created_at: string
          crypto: Json | null
          embed_button_text: string | null
          embed_icon: string | null
          embed_title: string | null
          embed_url: string | null
          ends: string
          featured: boolean
          hot: boolean | null
          id: string
          image: string | null
          is_public: boolean
          music: Json | null
          news: Json | null
          oracle: string
          outcomes: NonNullable<Json>
          proposed: Json | null
          resolved: boolean
          rules: string
          seed: number
          social: Json | null
          sport: Json | null
          state: string
          thumb: Json | null
          title: string
          traded: number
          updated_at: string
          versus: Json | null
          volume: string | null
          weather: Json | null
          winning_outcome: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          closes_at?: string | null
          created_at?: string
          crypto?: Json | null
          embed_button_text?: string | null
          embed_icon?: string | null
          embed_title?: string | null
          embed_url?: string | null
          ends: string
          featured?: boolean
          hot?: boolean | null
          id: string
          image?: string | null
          is_public?: boolean
          music?: Json | null
          news?: Json | null
          oracle: string
          outcomes: NonNullable<Json>
          proposed?: Json | null
          resolved?: boolean
          rules: string
          seed?: number
          social?: Json | null
          sport?: Json | null
          state?: string
          thumb?: Json | null
          title: string
          traded?: number
          updated_at?: string
          versus?: Json | null
          volume?: string | null
          weather?: Json | null
          winning_outcome?: string | null
        }
        Update: {
          category?: string
          closes_at?: string | null
          created_at?: string
          crypto?: Json | null
          embed_button_text?: string | null
          embed_icon?: string | null
          embed_title?: string | null
          embed_url?: string | null
          ends?: string
          featured?: boolean
          hot?: boolean | null
          id?: string
          image?: string | null
          is_public?: boolean
          music?: Json | null
          news?: Json | null
          oracle?: string
          outcomes?: NonNullable<Json>
          proposed?: Json | null
          resolved?: boolean
          rules?: string
          seed?: number
          social?: Json | null
          sport?: Json | null
          state?: string
          thumb?: Json | null
          title?: string
          traded?: number
          updated_at?: string
          versus?: Json | null
          volume?: string | null
          weather?: Json | null
          winning_outcome?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          href: string | null
          id: string
          kind: string
          read: boolean | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          href?: string | null
          id?: string
          kind: string
          read?: boolean | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          href?: string | null
          id?: string
          kind?: string
          read?: boolean | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      positions: {
        Row: {
          asset: string | null
          claimed: boolean | null
          created_at: string
          entry_price: number | null
          id: string
          lock_price: number | null
          market_id: string
          mult: number
          outcome: string
          payout: number
          resolves_at: string | null
          round: number | null
          settled_at: string | null
          shares: number | null
          stake: number
          status: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          asset?: string | null
          claimed?: boolean | null
          created_at?: string
          entry_price?: number | null
          id?: string
          lock_price?: number | null
          market_id: string
          mult: number
          outcome: string
          payout: number
          resolves_at?: string | null
          round?: number | null
          settled_at?: string | null
          shares?: number | null
          stake: number
          status?: string | null
          title?: string
          user_id: string
        }
        Update: {
          asset?: string | null
          claimed?: boolean | null
          created_at?: string
          entry_price?: number | null
          id?: string
          lock_price?: number | null
          market_id?: string
          mult?: number
          outcome?: string
          payout?: number
          resolves_at?: string | null
          round?: number | null
          settled_at?: string | null
          shares?: number | null
          stake?: number
          status?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar: number | null
          balance: number
          bio: string
          display_name: string | null
          email: string | null
          frozen: boolean
          handle: string
          id: string
          joined_at: string
          phone: string | null
          prefs: NonNullable<Json>
          referred_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar?: number | null
          balance?: number
          bio?: string
          display_name?: string | null
          email?: string | null
          frozen?: boolean
          handle: string
          id?: string
          joined_at?: string
          phone?: string | null
          prefs?: NonNullable<Json>
          referred_by?: string | null
          updated_at?: string
        }
        Update: {
          avatar?: number | null
          balance?: number
          bio?: string
          display_name?: string | null
          email?: string | null
          frozen?: boolean
          handle?: string
          id?: string
          joined_at?: string
          phone?: string | null
          prefs?: NonNullable<Json>
          referred_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      push_campaigns: {
        Row: {
          audience: string
          body: string
          clicks: number
          created_at: string
          created_by: string | null
          failed: number
          id: string
          image: string | null
          removed: number
          sent: number
          target_user_id: string | null
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          body: string
          clicks?: number
          created_at?: string
          created_by?: string | null
          failed?: number
          id?: string
          image?: string | null
          removed?: number
          sent?: number
          target_user_id?: string | null
          title: string
          url?: string
        }
        Update: {
          audience?: string
          body?: string
          clicks?: number
          created_at?: string
          created_by?: string | null
          failed?: number
          id?: string
          image?: string | null
          removed?: number
          sent?: number
          target_user_id?: string | null
          title?: string
          url?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      referral_bonus_claims: {
        Row: {
          credited: boolean
          friends_count: number
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          credited?: boolean
          friends_count: number
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          credited?: boolean
          friends_count?: number
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_bonus_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_commissions: {
        Row: {
          amount: number
          created_at: string
          id: string
          referred_user_id: string | null
          referrer_id: string
          source_trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          referred_user_id?: string | null
          referrer_id: string
          source_trade_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          referred_user_id?: string | null
          referrer_id?: string
          source_trade_id?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          is_public: boolean
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          is_public?: boolean
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          is_public?: boolean
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      social_metric_snapshots: {
        Row: {
          captured_at: string
          id: string
          market_id: string
          metric_value: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: string
          market_id: string
          metric_value: number
        }
        Update: {
          captured_at?: string
          id?: string
          market_id?: string
          metric_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "social_metric_snapshots_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vault_ledger: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          entry_type: string
          id: string
          ref_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          entry_type: string
          id?: string
          ref_id?: string | null
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          entry_type?: string
          id?: string
          ref_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _vault_post: {
        Args: { p_amount: number; p_ref: string; p_type: string }
        Returns: number
      }
      claim_social_metric_sync: {
        Args: { p_market_id: string }
        Returns: string
      }
      complete_social_metric_sync: {
        Args: {
          p_error_code?: string
          p_market_id: string
          p_metric_value: number
          p_probability_yes: number
        }
        Returns: Json
      }
      create_market: {
        Args: {
          p_category: string
          p_closes_at: string
          p_id: string
          p_labels: string[]
          p_oracle: string
          p_probs: number[]
          p_rules: string
          p_seed?: number
          p_title: string
        }
        Returns: string
      }
      dispatch_site_alert: {
        Args: { p_text: string; p_tone: string }
        Returns: Json
      }
      finalize_cashier: {
        Args: {
          p_id: string
          p_payload: Json
          p_receipt: string
          p_status: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      place_order: {
        Args: {
          p_asset?: string
          p_entry?: number
          p_lock?: number
          p_market_id: string
          p_multiplier: number
          p_outcome: string
          p_round?: number
          p_stake: number
          p_title?: string
        }
        Returns: Json
      }
      push_campaign_click: { Args: { cid: string }; Returns: undefined }
      request_withdrawal: {
        Args: { p_amount: number; p_fee: number; p_phone: string }
        Returns: Json
      }
      review_referral_bonus_claim: {
        Args: { p_action: string; p_id: string; p_reviewer_id: string }
        Returns: Json
      }
      review_withdrawal: {
        Args: { p_action: string; p_id: string }
        Returns: Json
      }
      save_promo_banners: { Args: { p_value: Json }; Returns: Json }
      set_frozen: { Args: { p_frozen: boolean; p_user: string }; Returns: Json }
      settle_crypto_position: {
        Args: { p_id: string; p_result: string }
        Returns: Json
      }
      settle_market: {
        Args: { p_market_id: string; p_winning_outcome: string }
        Returns: Json
      }
      submit_referral_bonus_claim: {
        Args: { p_user_id: string }
        Returns: Json
      }
      vault_topup: {
        Args: { p_amount: number; p_note: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "operator" | "finance" | "super_admin"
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
      app_role: ["operator", "finance", "super_admin"],
    },
  },
} as const
