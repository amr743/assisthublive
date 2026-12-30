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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      action_permissions: {
        Row: {
          action_id: string
          can_execute: boolean | null
          conditions: Json | null
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          scope_type: string | null
        }
        ComputedFields: never
        Insert: {
          action_id: string
          can_execute?: boolean | null
          conditions?: Json | null
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          scope_type?: string | null
        }
        Update: {
          action_id?: string
          can_execute?: boolean | null
          conditions?: Json | null
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          scope_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "action_permissions_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "system_actions"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          action_type: string
          admin_id: string
          created_at: string
          id: string
          ip_address: string | null
          target_details: Json | null
          target_id: string | null
          target_type: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          admin_id: string
          created_at?: string
          id?: string
          ip_address?: string | null
          target_details?: Json | null
          target_id?: string | null
          target_type: string
          user_agent?: string | null
        }
        Update: {
          action_type?: string
          admin_id?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          target_details?: Json | null
          target_id?: string | null
          target_type?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      agent_metrics: {
        Row: {
          calls_monitored: number | null
          class_1_plus_pct: number | null
          class_12_plus_pct: number | null
          class_8_plus_pct: number | null
          coaching_tickets_completed: number | null
          coaching_tickets_pending: number | null
          created_at: string
          id: string
          iur_achievement_pct: number | null
          period_end: string
          period_start: string
          quality_score_avg: number | null
          referral_leads_achieved: number | null
          referral_leads_target: number | null
          referral_paid_achieved: number | null
          referral_paid_target: number | null
          sop_absence_ontime_pct: number | null
          sop_absence_total: number | null
          sop_avg_ontime_pct: number | null
          sop_class_interruption_ontime_pct: number | null
          sop_class_interruption_total: number | null
          sop_first_call_ontime_pct: number | null
          sop_first_call_total: number | null
          sop_total: number | null
          total_audits: number | null
          total_leads: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calls_monitored?: number | null
          class_1_plus_pct?: number | null
          class_12_plus_pct?: number | null
          class_8_plus_pct?: number | null
          coaching_tickets_completed?: number | null
          coaching_tickets_pending?: number | null
          created_at?: string
          id?: string
          iur_achievement_pct?: number | null
          period_end: string
          period_start: string
          quality_score_avg?: number | null
          referral_leads_achieved?: number | null
          referral_leads_target?: number | null
          referral_paid_achieved?: number | null
          referral_paid_target?: number | null
          sop_absence_ontime_pct?: number | null
          sop_absence_total?: number | null
          sop_avg_ontime_pct?: number | null
          sop_class_interruption_ontime_pct?: number | null
          sop_class_interruption_total?: number | null
          sop_first_call_ontime_pct?: number | null
          sop_first_call_total?: number | null
          sop_total?: number | null
          total_audits?: number | null
          total_leads?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          calls_monitored?: number | null
          class_1_plus_pct?: number | null
          class_12_plus_pct?: number | null
          class_8_plus_pct?: number | null
          coaching_tickets_completed?: number | null
          coaching_tickets_pending?: number | null
          created_at?: string
          id?: string
          iur_achievement_pct?: number | null
          period_end?: string
          period_start?: string
          quality_score_avg?: number | null
          referral_leads_achieved?: number | null
          referral_leads_target?: number | null
          referral_paid_achieved?: number | null
          referral_paid_target?: number | null
          sop_absence_ontime_pct?: number | null
          sop_absence_total?: number | null
          sop_avg_ontime_pct?: number | null
          sop_class_interruption_ontime_pct?: number | null
          sop_class_interruption_total?: number | null
          sop_first_call_ontime_pct?: number | null
          sop_first_call_total?: number | null
          sop_total?: number | null
          total_audits?: number | null
          total_leads?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_tasks: {
        Row: {
          agent_id: string
          assigned_by: string
          created_at: string | null
          description: string | null
          due_at: string | null
          id: string
          status: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          assigned_by: string
          created_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          status?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          agent_id?: string
          assigned_by?: string
          created_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          status?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      ai_access_settings: {
        Row: {
          ai_enabled: boolean | null
          created_at: string | null
          daily_limit: number | null
          id: string
          last_reset_date: string | null
          requests_today: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_enabled?: boolean | null
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          last_reset_date?: string | null
          requests_today?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          ai_enabled?: boolean | null
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          last_reset_date?: string | null
          requests_today?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ai_generated_reports: {
        Row: {
          analysis_type: string | null
          content_json: Json | null
          created_at: string
          file_url: string | null
          generated_by: string
          id: string
          report_period_end: string | null
          report_period_start: string | null
          report_title: string
          report_type: Database["public"]["Enums"]["report_type"]
          status: string | null
        }
        ComputedFields: never
        Insert: {
          analysis_type?: string | null
          content_json?: Json | null
          created_at?: string
          file_url?: string | null
          generated_by: string
          id?: string
          report_period_end?: string | null
          report_period_start?: string | null
          report_title: string
          report_type: Database["public"]["Enums"]["report_type"]
          status?: string | null
        }
        Update: {
          analysis_type?: string | null
          content_json?: Json | null
          created_at?: string
          file_url?: string | null
          generated_by?: string
          id?: string
          report_period_end?: string | null
          report_period_start?: string | null
          report_title?: string
          report_type?: Database["public"]["Enums"]["report_type"]
          status?: string | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          business_unit_id: string | null
          category: string | null
          content: string
          created_at: string | null
          created_by: string
          id: string
          is_active: boolean | null
          is_system_generated: boolean | null
          source_id: string | null
          source_table: string | null
          team_id: string | null
          thread_type: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          business_unit_id?: string | null
          category?: string | null
          content: string
          created_at?: string | null
          created_by: string
          id?: string
          is_active?: boolean | null
          is_system_generated?: boolean | null
          source_id?: string | null
          source_table?: string | null
          team_id?: string | null
          thread_type?: string | null
          title: string
        }
        Update: {
          business_unit_id?: string | null
          category?: string | null
          content?: string
          created_at?: string | null
          created_by?: string
          id?: string
          is_active?: boolean | null
          is_system_generated?: boolean | null
          source_id?: string | null
          source_table?: string | null
          team_id?: string | null
          thread_type?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_business_unit_id_fkey"
            columns: ["business_unit_id"]
            isOneToOne: false
            referencedRelation: "business_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      approved_oauth_emails: {
        Row: {
          approved_at: string
          approved_by: string
          created_at: string
          email: string
          id: string
          is_active: boolean
          notes: string | null
          provider: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by: string
          created_at?: string
          email: string
          id?: string
          is_active?: boolean
          notes?: string | null
          provider?: string
        }
        Update: {
          approved_at?: string
          approved_by?: string
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          provider?: string
        }
        Relationships: []
      }
      audit_rule_evaluations: {
        Row: {
          audit_id: string
          created_at: string
          evidence: string | null
          id: string
          passed: boolean | null
          points_awarded: number
          points_deducted: number
          rule_code: string
          rule_type: Database["public"]["Enums"]["sop_rule_type"]
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          created_at?: string
          evidence?: string | null
          id?: string
          passed?: boolean | null
          points_awarded?: number
          points_deducted?: number
          rule_code: string
          rule_type: Database["public"]["Enums"]["sop_rule_type"]
        }
        Update: {
          audit_id?: string
          created_at?: string
          evidence?: string | null
          id?: string
          passed?: boolean | null
          points_awarded?: number
          points_deducted?: number
          rule_code?: string
          rule_type?: Database["public"]["Enums"]["sop_rule_type"]
        }
        Relationships: [
          {
            foreignKeyName: "audit_rule_evaluations_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "call_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_scorecard_items: {
        Row: {
          attribute_id: string
          audit_id: string
          created_at: string
          id: string
          notes: string | null
          passed: boolean | null
        }
        ComputedFields: never
        Insert: {
          attribute_id: string
          audit_id: string
          created_at?: string
          id?: string
          notes?: string | null
          passed?: boolean | null
        }
        Update: {
          attribute_id?: string
          audit_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          passed?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_scorecard_items_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "quality_attributes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_scorecard_items_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "call_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_sla_flags: {
        Row: {
          audit_id: string
          breach_type: Database["public"]["Enums"]["sla_breach_type"]
          created_at: string
          id: string
          notes: string | null
          penalty_applied: number
          sla_rule_code: string
          time_delta_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          breach_type: Database["public"]["Enums"]["sla_breach_type"]
          created_at?: string
          id?: string
          notes?: string | null
          penalty_applied?: number
          sla_rule_code: string
          time_delta_minutes?: number | null
        }
        Update: {
          audit_id?: string
          breach_type?: Database["public"]["Enums"]["sla_breach_type"]
          created_at?: string
          id?: string
          notes?: string | null
          penalty_applied?: number
          sla_rule_code?: string
          time_delta_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_sla_flags_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "call_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      backend_metrics: {
        Row: {
          created_at: string | null
          data_size_bytes: number | null
          id: string
          last_sync_at: string | null
          metric_date: string
          sync_operations_count: number | null
          table_name: string
          total_records: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_size_bytes?: number | null
          id?: string
          last_sync_at?: string | null
          metric_date?: string
          sync_operations_count?: number | null
          table_name: string
          total_records?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          data_size_bytes?: number | null
          id?: string
          last_sync_at?: string | null
          metric_date?: string
          sync_operations_count?: number | null
          table_name?: string
          total_records?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      business_units: {
        Row: {
          created_at: string | null
          id: string
          manager_id: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          manager_id?: string | null
          name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          manager_id?: string | null
          name?: string
        }
        Relationships: []
      }
      call_audits: {
        Row: {
          agent_id: string
          ai_analysis: Json | null
          audio_url: string | null
          auditor_id: string
          call_id: string | null
          coaching_data: Json | null
          created_at: string
          customer_id: string | null
          id: string
          overall_score: number | null
          pipeline_status: string | null
          remark_audit_result: Json | null
          remark_screenshot_url: string | null
          scorecard_data: Json | null
          status: Database["public"]["Enums"]["audit_status"]
          student_id: string | null
          transcript: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          ai_analysis?: Json | null
          audio_url?: string | null
          auditor_id: string
          call_id?: string | null
          coaching_data?: Json | null
          created_at?: string
          customer_id?: string | null
          id?: string
          overall_score?: number | null
          pipeline_status?: string | null
          remark_audit_result?: Json | null
          remark_screenshot_url?: string | null
          scorecard_data?: Json | null
          status?: Database["public"]["Enums"]["audit_status"]
          student_id?: string | null
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string
          ai_analysis?: Json | null
          audio_url?: string | null
          auditor_id?: string
          call_id?: string | null
          coaching_data?: Json | null
          created_at?: string
          customer_id?: string | null
          id?: string
          overall_score?: number | null
          pipeline_status?: string | null
          remark_audit_result?: Json | null
          remark_screenshot_url?: string | null
          scorecard_data?: Json | null
          status?: Database["public"]["Enums"]["audit_status"]
          student_id?: string | null
          transcript?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_audits_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "call_audits_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      calls: {
        Row: {
          agent_id: string
          ai_generated_remark: string | null
          call_type: Database["public"]["Enums"]["call_type"]
          customer_id: string | null
          duration_seconds: number | null
          ended_at: string | null
          id: string
          recording_url: string | null
          started_at: string
          status: Database["public"]["Enums"]["call_status"]
          transcription: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          ai_generated_remark?: string | null
          call_type: Database["public"]["Enums"]["call_type"]
          customer_id?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          recording_url?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["call_status"]
          transcription?: string | null
        }
        Update: {
          agent_id?: string
          ai_generated_remark?: string | null
          call_type?: Database["public"]["Enums"]["call_type"]
          customer_id?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          recording_url?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["call_status"]
          transcription?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calls_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_conversations: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_group: boolean
          name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_group?: boolean
          name?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_group?: boolean
          name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_participants: {
        Row: {
          conversation_id: string
          id: string
          joined_at: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          joined_at?: string
          last_read_at?: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          joined_at?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          created_at: string
          created_by: string
          id: string
          industry: string | null
          name: string
          notes: string | null
          owner_id: string | null
          primary_contact_email: string | null
          primary_contact_name: string | null
          primary_contact_phone: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          industry?: string | null
          name: string
          notes?: string | null
          owner_id?: string | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          primary_contact_phone?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          industry?: string | null
          name?: string
          notes?: string | null
          owner_id?: string | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          primary_contact_phone?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      coaching_tickets: {
        Row: {
          action_items: NonNullable<Json>
          agent_id: string
          audit_id: string | null
          closing_remark: string | null
          coaching_minutes: number | null
          coaching_points: NonNullable<Json>
          completed_at: string | null
          created_at: string
          created_by: string
          id: string
          scheduled_date: string | null
          status: Database["public"]["Enums"]["coaching_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_items?: NonNullable<Json>
          agent_id: string
          audit_id?: string | null
          closing_remark?: string | null
          coaching_minutes?: number | null
          coaching_points?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          created_by: string
          id?: string
          scheduled_date?: string | null
          status?: Database["public"]["Enums"]["coaching_status"]
          updated_at?: string
        }
        Update: {
          action_items?: NonNullable<Json>
          agent_id?: string
          audit_id?: string | null
          closing_remark?: string | null
          coaching_minutes?: number | null
          coaching_points?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          scheduled_date?: string | null
          status?: Database["public"]["Enums"]["coaching_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaching_tickets_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "call_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          against_user_id: string | null
          category: string | null
          created_at: string
          description: string
          id: string
          raised_by: string
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          against_user_id?: string | null
          category?: string | null
          created_at?: string
          description: string
          id?: string
          raised_by?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          updated_at?: string
        }
        Update: {
          against_user_id?: string | null
          category?: string | null
          created_at?: string
          description?: string
          id?: string
          raised_by?: string
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      contracts: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string
          currency: string | null
          end_date: string | null
          id: string
          notes: string | null
          owner_id: string | null
          signed_pdf_url: string | null
          start_date: string | null
          status: string | null
          title: string
          updated_at: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string
          currency?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          signed_pdf_url?: string | null
          start_date?: string | null
          status?: string | null
          title: string
          updated_at?: string
          value?: number | null
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string
          currency?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          owner_id?: string | null
          signed_pdf_url?: string | null
          start_date?: string | null
          status?: string | null
          title?: string
          updated_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      credential_logs: {
        Row: {
          action_type: string
          created_at: string | null
          details: Json | null
          id: string
          ip_address: string | null
          performed_by: string
          target_crm_name: string | null
          target_email: string
          target_role: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          performed_by: string
          target_crm_name?: string | null
          target_email: string
          target_role?: string | null
          user_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          performed_by?: string
          target_crm_name?: string | null
          target_email?: string
          target_role?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      customer_feedback: {
        Row: {
          agent_id: string
          call_id: string | null
          created_at: string | null
          customer_id: string | null
          feedback_text: string | null
          id: string
          nps_score: number | null
          rating: number | null
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          call_id?: string | null
          created_at?: string | null
          customer_id?: string | null
          feedback_text?: string | null
          id?: string
          nps_score?: number | null
          rating?: number | null
        }
        Update: {
          agent_id?: string
          call_id?: string | null
          created_at?: string | null
          customer_id?: string | null
          feedback_text?: string | null
          id?: string
          nps_score?: number | null
          rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_feedback_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_feedback_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_interactions: {
        Row: {
          created_at: string | null
          customer_id: string | null
          customer_name: string
          id: string
          interaction_type: string
          source_id: string | null
          student_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          customer_id?: string | null
          customer_name: string
          id?: string
          interaction_type: string
          source_id?: string | null
          student_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          customer_id?: string | null
          customer_name?: string
          id?: string
          interaction_type?: string
          source_id?: string | null
          student_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_interactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_referrals: {
        Row: {
          customer_id: string
          id: string
          import_batch: string | null
          imported_at: string | null
          referral_student_id: string
          referral_student_name: string | null
        }
        ComputedFields: never
        Insert: {
          customer_id: string
          id?: string
          import_batch?: string | null
          imported_at?: string | null
          referral_student_id: string
          referral_student_name?: string | null
        }
        Update: {
          customer_id?: string
          id?: string
          import_batch?: string | null
          imported_at?: string | null
          referral_student_id?: string
          referral_student_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_referrals_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_remarks: {
        Row: {
          agent_id: string
          created_at: string
          customer_id: string
          id: string
          remark_text: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          customer_id: string
          id?: string
          remark_text: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          remark_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_remarks_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_sentiment_analysis: {
        Row: {
          agent_id: string | null
          analyzed_at: string | null
          analyzed_by: string | null
          call_id: string | null
          customer_id: string | null
          frustration_moments: Json | null
          id: string
          recommendations: Json | null
          root_causes: Json | null
          severity_level: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          analyzed_at?: string | null
          analyzed_by?: string | null
          call_id?: string | null
          customer_id?: string | null
          frustration_moments?: Json | null
          id?: string
          recommendations?: Json | null
          root_causes?: Json | null
          severity_level?: string | null
        }
        Update: {
          agent_id?: string | null
          analyzed_at?: string | null
          analyzed_by?: string | null
          call_id?: string | null
          customer_id?: string | null
          frustration_moments?: Json | null
          id?: string
          recommendations?: Json | null
          root_causes?: Json | null
          severity_level?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customer_sentiment_analysis_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_sentiment_analysis_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          age: number
          behavior_remark: string | null
          class_consumption_last_month: number | null
          class_consumption_pct: number | null
          created_at: string
          created_by: string
          cv_url: string | null
          experience_years: number | null
          fixed_schedule_data: Json | null
          follow_up_day: string | null
          follow_up_plan: Database["public"]["Enums"]["follow_up_plan"] | null
          follow_up_time: string | null
          freeze_months: string[]
          goal_description: string | null
          goal_type: Database["public"]["Enums"]["goal_type"] | null
          has_fixed_schedule: boolean
          id: string
          iur_booking_status: string | null
          iur_unit: string | null
          name: string
          phone: string
          pipeline_stage: string | null
          pool_category: string | null
          position_applied: string | null
          potential: string | null
          registration_date: string | null
          source: string | null
          student_id: string
          student_level: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age: number
          behavior_remark?: string | null
          class_consumption_last_month?: number | null
          class_consumption_pct?: number | null
          created_at?: string
          created_by: string
          cv_url?: string | null
          experience_years?: number | null
          fixed_schedule_data?: Json | null
          follow_up_day?: string | null
          follow_up_plan?: Database["public"]["Enums"]["follow_up_plan"] | null
          follow_up_time?: string | null
          freeze_months?: string[]
          goal_description?: string | null
          goal_type?: Database["public"]["Enums"]["goal_type"] | null
          has_fixed_schedule?: boolean
          id?: string
          iur_booking_status?: string | null
          iur_unit?: string | null
          name: string
          phone: string
          pipeline_stage?: string | null
          pool_category?: string | null
          position_applied?: string | null
          potential?: string | null
          registration_date?: string | null
          source?: string | null
          student_id: string
          student_level?: string | null
          updated_at?: string
        }
        Update: {
          age?: number
          behavior_remark?: string | null
          class_consumption_last_month?: number | null
          class_consumption_pct?: number | null
          created_at?: string
          created_by?: string
          cv_url?: string | null
          experience_years?: number | null
          fixed_schedule_data?: Json | null
          follow_up_day?: string | null
          follow_up_plan?: Database["public"]["Enums"]["follow_up_plan"] | null
          follow_up_time?: string | null
          freeze_months?: string[]
          goal_description?: string | null
          goal_type?: Database["public"]["Enums"]["goal_type"] | null
          has_fixed_schedule?: boolean
          id?: string
          iur_booking_status?: string | null
          iur_unit?: string | null
          name?: string
          phone?: string
          pipeline_stage?: string | null
          pool_category?: string | null
          position_applied?: string | null
          potential?: string | null
          registration_date?: string | null
          source?: string | null
          student_id?: string
          student_level?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      daily_game_plan_history: {
        Row: {
          after_state: Json | null
          before_state: Json | null
          changed_at: string
          changed_by: string | null
          event_type: string
          id: string
          plan_id: string | null
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          after_state?: Json | null
          before_state?: Json | null
          changed_at?: string
          changed_by?: string | null
          event_type: string
          id?: string
          plan_id?: string | null
          task_id?: string | null
          user_id: string
        }
        Update: {
          after_state?: Json | null
          before_state?: Json | null
          changed_at?: string
          changed_by?: string | null
          event_type?: string
          id?: string
          plan_id?: string | null
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_game_plan_history_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "daily_game_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_game_plans: {
        Row: {
          ai_generated: boolean | null
          ai_prompt_used: string | null
          created_at: string | null
          created_by: string
          generated_tasks: Json | null
          id: string
          plan_date: string
          plan_rules: Json | null
          status: string | null
          target_user_crm_name: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_generated?: boolean | null
          ai_prompt_used?: string | null
          created_at?: string | null
          created_by: string
          generated_tasks?: Json | null
          id?: string
          plan_date: string
          plan_rules?: Json | null
          status?: string | null
          target_user_crm_name?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          ai_generated?: boolean | null
          ai_prompt_used?: string | null
          created_at?: string | null
          created_by?: string
          generated_tasks?: Json | null
          id?: string
          plan_date?: string
          plan_rules?: Json | null
          status?: string | null
          target_user_crm_name?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      data_flow_logs: {
        Row: {
          created_at: string | null
          destination_table: string
          error_message: string | null
          flow_name: string
          id: string
          payload_hash: string | null
          processing_time_ms: number | null
          records_count: number | null
          source_endpoint: string | null
          status: string | null
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          destination_table: string
          error_message?: string | null
          flow_name: string
          id?: string
          payload_hash?: string | null
          processing_time_ms?: number | null
          records_count?: number | null
          source_endpoint?: string | null
          status?: string | null
          triggered_by?: string | null
        }
        Update: {
          created_at?: string | null
          destination_table?: string
          error_message?: string | null
          flow_name?: string
          id?: string
          payload_hash?: string | null
          processing_time_ms?: number | null
          records_count?: number | null
          source_endpoint?: string | null
          status?: string | null
          triggered_by?: string | null
        }
        Relationships: []
      }
      dpr_report_history: {
        Row: {
          agent_count: number | null
          created_at: string | null
          created_by: string | null
          id: string
          kpi_targets_used: Json | null
          report_data: NonNullable<Json>
          snapshot_date: string
        }
        ComputedFields: never
        Insert: {
          agent_count?: number | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          kpi_targets_used?: Json | null
          report_data: NonNullable<Json>
          snapshot_date?: string
        }
        Update: {
          agent_count?: number | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          kpi_targets_used?: Json | null
          report_data?: NonNullable<Json>
          snapshot_date?: string
        }
        Relationships: []
      }
      dpr_reports: {
        Row: {
          agent_crm_name: string | null
          agent_id: string
          class_0_pct: number | null
          class_1_plus_pct: number | null
          class_10_plus_pct: number | null
          class_11_plus_pct: number | null
          class_12_plus_pct: number | null
          class_2_plus_pct: number | null
          class_3_plus_pct: number | null
          class_4_plus_pct: number | null
          class_5_plus_pct: number | null
          class_6_plus_pct: number | null
          class_7_plus_pct: number | null
          class_8_plus_pct: number | null
          class_9_plus_pct: number | null
          created_at: string
          id: string
          import_batch_id: string | null
          import_source:
            | Database["public"]["Enums"]["metrics_import_type"]
            | null
          imported_at: string | null
          iur_absent_classes: number | null
          iur_achievement_pct: number | null
          iur_attended_classes: number | null
          iur_attended_rate: number | null
          iur_attended_students: number | null
          iur_booked_classes: number | null
          iur_booked_rate: number | null
          iur_booked_students: number | null
          iur_class_attended_rate: number | null
          iur_class_booked_rate: number | null
          iur_class_coverage_rate: number | null
          iur_coverage_rate: number | null
          iur_target_pct: number | null
          iur_total_classes: number | null
          iur_total_students: number | null
          quality_score: number | null
          referral_leads_achieved: number | null
          referral_leads_gap: number | null
          referral_leads_target: number | null
          referral_paid_achieved: number | null
          referral_paid_count: number | null
          referral_paid_gap: number | null
          referral_paid_target: number | null
          referral_show_up: number | null
          referral_submissions: number | null
          report_date: string
          sop_absence_pct: number | null
          sop_absence_total: number | null
          sop_average_pct: number | null
          sop_avg_ontime_pct: number | null
          sop_class_interruption_pct: number | null
          sop_class_interruption_total: number | null
          sop_first_call_pct: number | null
          sop_first_call_total: number | null
          sop_iur_feedback_pct: number | null
          sop_iur_feedback_total: number | null
          sop_iur_invitation_pct: number | null
          sop_iur_invitation_total: number | null
          sop_monthly_1_7_pct: number | null
          sop_monthly_1_7_total: number | null
          sop_monthly_12_plus_pct: number | null
          sop_monthly_12_plus_total: number | null
          sop_monthly_8_11_pct: number | null
          sop_monthly_8_11_total: number | null
          sop_rank_in_team: number | null
          sop_total_count: number | null
          sop_total_score: number | null
          team_name: string | null
          total_audits: number | null
          total_leads: number | null
          updated_at: string
          weighted_kpi_score: number | null
        }
        ComputedFields: never
        Insert: {
          agent_crm_name?: string | null
          agent_id: string
          class_0_pct?: number | null
          class_1_plus_pct?: number | null
          class_10_plus_pct?: number | null
          class_11_plus_pct?: number | null
          class_12_plus_pct?: number | null
          class_2_plus_pct?: number | null
          class_3_plus_pct?: number | null
          class_4_plus_pct?: number | null
          class_5_plus_pct?: number | null
          class_6_plus_pct?: number | null
          class_7_plus_pct?: number | null
          class_8_plus_pct?: number | null
          class_9_plus_pct?: number | null
          created_at?: string
          id?: string
          import_batch_id?: string | null
          import_source?:
            | Database["public"]["Enums"]["metrics_import_type"]
            | null
          imported_at?: string | null
          iur_absent_classes?: number | null
          iur_achievement_pct?: number | null
          iur_attended_classes?: number | null
          iur_attended_rate?: number | null
          iur_attended_students?: number | null
          iur_booked_classes?: number | null
          iur_booked_rate?: number | null
          iur_booked_students?: number | null
          iur_class_attended_rate?: number | null
          iur_class_booked_rate?: number | null
          iur_class_coverage_rate?: number | null
          iur_coverage_rate?: number | null
          iur_target_pct?: number | null
          iur_total_classes?: number | null
          iur_total_students?: number | null
          quality_score?: number | null
          referral_leads_achieved?: number | null
          referral_leads_gap?: number | null
          referral_leads_target?: number | null
          referral_paid_achieved?: number | null
          referral_paid_count?: number | null
          referral_paid_gap?: number | null
          referral_paid_target?: number | null
          referral_show_up?: number | null
          referral_submissions?: number | null
          report_date?: string
          sop_absence_pct?: number | null
          sop_absence_total?: number | null
          sop_average_pct?: number | null
          sop_avg_ontime_pct?: number | null
          sop_class_interruption_pct?: number | null
          sop_class_interruption_total?: number | null
          sop_first_call_pct?: number | null
          sop_first_call_total?: number | null
          sop_iur_feedback_pct?: number | null
          sop_iur_feedback_total?: number | null
          sop_iur_invitation_pct?: number | null
          sop_iur_invitation_total?: number | null
          sop_monthly_1_7_pct?: number | null
          sop_monthly_1_7_total?: number | null
          sop_monthly_12_plus_pct?: number | null
          sop_monthly_12_plus_total?: number | null
          sop_monthly_8_11_pct?: number | null
          sop_monthly_8_11_total?: number | null
          sop_rank_in_team?: number | null
          sop_total_count?: number | null
          sop_total_score?: number | null
          team_name?: string | null
          total_audits?: number | null
          total_leads?: number | null
          updated_at?: string
          weighted_kpi_score?: number | null
        }
        Update: {
          agent_crm_name?: string | null
          agent_id?: string
          class_0_pct?: number | null
          class_1_plus_pct?: number | null
          class_10_plus_pct?: number | null
          class_11_plus_pct?: number | null
          class_12_plus_pct?: number | null
          class_2_plus_pct?: number | null
          class_3_plus_pct?: number | null
          class_4_plus_pct?: number | null
          class_5_plus_pct?: number | null
          class_6_plus_pct?: number | null
          class_7_plus_pct?: number | null
          class_8_plus_pct?: number | null
          class_9_plus_pct?: number | null
          created_at?: string
          id?: string
          import_batch_id?: string | null
          import_source?:
            | Database["public"]["Enums"]["metrics_import_type"]
            | null
          imported_at?: string | null
          iur_absent_classes?: number | null
          iur_achievement_pct?: number | null
          iur_attended_classes?: number | null
          iur_attended_rate?: number | null
          iur_attended_students?: number | null
          iur_booked_classes?: number | null
          iur_booked_rate?: number | null
          iur_booked_students?: number | null
          iur_class_attended_rate?: number | null
          iur_class_booked_rate?: number | null
          iur_class_coverage_rate?: number | null
          iur_coverage_rate?: number | null
          iur_target_pct?: number | null
          iur_total_classes?: number | null
          iur_total_students?: number | null
          quality_score?: number | null
          referral_leads_achieved?: number | null
          referral_leads_gap?: number | null
          referral_leads_target?: number | null
          referral_paid_achieved?: number | null
          referral_paid_count?: number | null
          referral_paid_gap?: number | null
          referral_paid_target?: number | null
          referral_show_up?: number | null
          referral_submissions?: number | null
          report_date?: string
          sop_absence_pct?: number | null
          sop_absence_total?: number | null
          sop_average_pct?: number | null
          sop_avg_ontime_pct?: number | null
          sop_class_interruption_pct?: number | null
          sop_class_interruption_total?: number | null
          sop_first_call_pct?: number | null
          sop_first_call_total?: number | null
          sop_iur_feedback_pct?: number | null
          sop_iur_feedback_total?: number | null
          sop_iur_invitation_pct?: number | null
          sop_iur_invitation_total?: number | null
          sop_monthly_1_7_pct?: number | null
          sop_monthly_1_7_total?: number | null
          sop_monthly_12_plus_pct?: number | null
          sop_monthly_12_plus_total?: number | null
          sop_monthly_8_11_pct?: number | null
          sop_monthly_8_11_total?: number | null
          sop_rank_in_team?: number | null
          sop_total_count?: number | null
          sop_total_score?: number | null
          team_name?: string | null
          total_audits?: number | null
          total_leads?: number | null
          updated_at?: string
          weighted_kpi_score?: number | null
        }
        Relationships: []
      }
      follow_up_schedules: {
        Row: {
          agent_id: string
          created_at: string
          customer_id: string
          id: string
          notes: string | null
          scheduled_date: string
          scheduled_time: string
          status: Database["public"]["Enums"]["follow_up_status"]
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          customer_id: string
          id?: string
          notes?: string | null
          scheduled_date: string
          scheduled_time: string
          status?: Database["public"]["Enums"]["follow_up_status"]
        }
        Update: {
          agent_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          notes?: string | null
          scheduled_date?: string
          scheduled_time?: string
          status?: Database["public"]["Enums"]["follow_up_status"]
        }
        Relationships: [
          {
            foreignKeyName: "follow_up_schedules_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      game_plan_tasks: {
        Row: {
          action_items: Json | null
          actual_end_time: string | null
          actual_start_time: string | null
          alarm_enabled: boolean | null
          completed_at: string | null
          created_at: string | null
          customer_id: string | null
          description: string | null
          due_at: string | null
          estimated_duration_minutes: number | null
          id: string
          is_locked: boolean | null
          is_overdue: boolean | null
          original_plan_id: string | null
          plan_id: string | null
          pool_category: string | null
          priority: number | null
          rolled_from_date: string | null
          scheduled_time: string | null
          source_type: string | null
          status: string | null
          task_type: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_items?: Json | null
          actual_end_time?: string | null
          actual_start_time?: string | null
          alarm_enabled?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          estimated_duration_minutes?: number | null
          id?: string
          is_locked?: boolean | null
          is_overdue?: boolean | null
          original_plan_id?: string | null
          plan_id?: string | null
          pool_category?: string | null
          priority?: number | null
          rolled_from_date?: string | null
          scheduled_time?: string | null
          source_type?: string | null
          status?: string | null
          task_type: string
          title: string
          user_id: string
        }
        Update: {
          action_items?: Json | null
          actual_end_time?: string | null
          actual_start_time?: string | null
          alarm_enabled?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          customer_id?: string | null
          description?: string | null
          due_at?: string | null
          estimated_duration_minutes?: number | null
          id?: string
          is_locked?: boolean | null
          is_overdue?: boolean | null
          original_plan_id?: string | null
          plan_id?: string | null
          pool_category?: string | null
          priority?: number | null
          rolled_from_date?: string | null
          scheduled_time?: string | null
          source_type?: string | null
          status?: string | null
          task_type?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_plan_tasks_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_plan_tasks_original_plan_id_fkey"
            columns: ["original_plan_id"]
            isOneToOne: false
            referencedRelation: "daily_game_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_plan_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "daily_game_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      google_activity_log: {
        Row: {
          action_type: string
          created_at: string
          id: string
          target_details: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          target_details?: Json | null
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          target_details?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      iur_bookings: {
        Row: {
          booked_by: string
          created_at: string
          customer_id: string
          id: string
          slot_id: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          booked_by: string
          created_at?: string
          customer_id: string
          id?: string
          slot_id: string
          week_number: number
        }
        Update: {
          booked_by?: string
          created_at?: string
          customer_id?: string
          id?: string
          slot_id?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "iur_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "iur_bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "iur_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      iur_slots: {
        Row: {
          created_at: string
          id: string
          slot_date: string
          slot_time: string
          unit_number: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          slot_date: string
          slot_time: string
          unit_number: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          slot_date?: string
          slot_time?: string
          unit_number?: number
          user_id?: string
        }
        Relationships: []
      }
      kb_article_assets: {
        Row: {
          article_id: string
          asset_type: string
          created_at: string
          id: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          asset_type?: string
          created_at?: string
          id?: string
          title: string
          url: string
        }
        Update: {
          article_id?: string
          asset_type?: string
          created_at?: string
          id?: string
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_article_assets_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_article_graph: {
        Row: {
          created_at: string
          edge_type: string
          id: string
          source_article_id: string
          target_article_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edge_type?: string
          id?: string
          source_article_id: string
          target_article_id: string
        }
        Update: {
          created_at?: string
          edge_type?: string
          id?: string
          source_article_id?: string
          target_article_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_article_graph_source_article_id_fkey"
            columns: ["source_article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_article_graph_target_article_id_fkey"
            columns: ["target_article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_article_kpis: {
        Row: {
          article_id: string
          created_at: string
          id: string
          kpi_name: string
          measurement_method: string | null
          target_value: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          kpi_name: string
          measurement_method?: string | null
          target_value: string
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          kpi_name?: string
          measurement_method?: string | null
          target_value?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_article_kpis_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_article_scripts: {
        Row: {
          article_id: string
          channel: string
          created_at: string
          display_order: number
          id: string
          language: string
          script_text: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          channel?: string
          created_at?: string
          display_order?: number
          id?: string
          language?: string
          script_text: string
        }
        Update: {
          article_id?: string
          channel?: string
          created_at?: string
          display_order?: number
          id?: string
          language?: string
          script_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_article_scripts_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_article_workflows: {
        Row: {
          article_id: string
          created_at: string
          description: string
          escalation_rule: string | null
          id: string
          required_fields: NonNullable<Json>
          sla_minutes: number | null
          step_number: number
          title: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          description: string
          escalation_rule?: string | null
          id?: string
          required_fields?: NonNullable<Json>
          sla_minutes?: number | null
          step_number: number
          title: string
        }
        Update: {
          article_id?: string
          created_at?: string
          description?: string
          escalation_rule?: string | null
          id?: string
          required_fields?: NonNullable<Json>
          sla_minutes?: number | null
          step_number?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_article_workflows_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_categories: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          icon: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      kb_intent_article_map: {
        Row: {
          article_id: string
          created_at: string
          id: string
          intent_id: string
          relevance_score: number
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          intent_id: string
          relevance_score?: number
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          intent_id?: string
          relevance_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "kb_intent_article_map_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_intent_article_map_intent_id_fkey"
            columns: ["intent_id"]
            isOneToOne: false
            referencedRelation: "kb_intents"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_intents: {
        Row: {
          created_at: string
          description: string | null
          id: string
          intent_name: string
          is_active: boolean
          parent_intent_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          intent_name: string
          is_active?: boolean
          parent_intent_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          intent_name?: string
          is_active?: boolean
          parent_intent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kb_intents_parent_intent_id_fkey"
            columns: ["parent_intent_id"]
            isOneToOne: false
            referencedRelation: "kb_intents"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_search_queries: {
        Row: {
          created_at: string
          id: string
          intent_detected: string | null
          query_text: string
          results_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          intent_detected?: string | null
          query_text: string
          results_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          intent_detected?: string | null
          query_text?: string
          results_count?: number
          user_id?: string
        }
        Relationships: []
      }
      kb_topics: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_topics_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "kb_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_usage_events: {
        Row: {
          article_id: string | null
          created_at: string
          event_type: string
          had_results: boolean | null
          id: string
          metadata: NonNullable<Json>
          query_text: string | null
          results_count: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          created_at?: string
          event_type: string
          had_results?: boolean | null
          id?: string
          metadata?: NonNullable<Json>
          query_text?: string | null
          results_count?: number | null
          user_id: string
        }
        Update: {
          article_id?: string | null
          created_at?: string
          event_type?: string
          had_results?: boolean | null
          id?: string
          metadata?: NonNullable<Json>
          query_text?: string | null
          results_count?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kb_usage_events_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_articles: {
        Row: {
          article_number: string | null
          category: string
          content: string
          created_at: string | null
          created_by: string
          difficulty_level: string | null
          embedding: string | null
          id: string
          is_published: boolean | null
          summary: string | null
          tags: Json | null
          title: string
          topic_id: string | null
          updated_at: string | null
          view_count: number | null
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          article_number?: string | null
          category: string
          content: string
          created_at?: string | null
          created_by: string
          difficulty_level?: string | null
          embedding?: string | null
          id?: string
          is_published?: boolean | null
          summary?: string | null
          tags?: Json | null
          title: string
          topic_id?: string | null
          updated_at?: string | null
          view_count?: number | null
          visibility?: string | null
        }
        Update: {
          article_number?: string | null
          category?: string
          content?: string
          created_at?: string | null
          created_by?: string
          difficulty_level?: string | null
          embedding?: string | null
          id?: string
          is_published?: boolean | null
          summary?: string | null
          tags?: Json | null
          title?: string
          topic_id?: string | null
          updated_at?: string | null
          view_count?: number | null
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_articles_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "kb_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_target_settings: {
        Row: {
          class_target: number | null
          class_weight: number | null
          created_at: string | null
          created_by: string
          id: string
          iur_target: number | null
          iur_weight: number | null
          month: string
          quality_gateway: number | null
          referral_target: number | null
          referral_weight: number | null
          sop_target: number | null
          sop_weight: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          class_target?: number | null
          class_weight?: number | null
          created_at?: string | null
          created_by: string
          id?: string
          iur_target?: number | null
          iur_weight?: number | null
          month: string
          quality_gateway?: number | null
          referral_target?: number | null
          referral_weight?: number | null
          sop_target?: number | null
          sop_weight?: number | null
          updated_at?: string | null
        }
        Update: {
          class_target?: number | null
          class_weight?: number | null
          created_at?: string | null
          created_by?: string
          id?: string
          iur_target?: number | null
          iur_weight?: number | null
          month?: string
          quality_gateway?: number | null
          referral_target?: number | null
          referral_weight?: number | null
          sop_target?: number | null
          sop_weight?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      leads_database: {
        Row: {
          class_consumption_last_month: number | null
          class_consumption_this_month: number | null
          class_consumption_total: number | null
          cm_name: string | null
          created_at: string
          follow_up_status: string | null
          id: string
          import_batch_id: string | null
          import_date: string
          last_contact_date: string | null
          pool_category: string | null
          registration_date: string | null
          student_id: string
          student_level: string | null
          student_name: string | null
          team_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_consumption_last_month?: number | null
          class_consumption_this_month?: number | null
          class_consumption_total?: number | null
          cm_name?: string | null
          created_at?: string
          follow_up_status?: string | null
          id?: string
          import_batch_id?: string | null
          import_date?: string
          last_contact_date?: string | null
          pool_category?: string | null
          registration_date?: string | null
          student_id: string
          student_level?: string | null
          student_name?: string | null
          team_name?: string | null
          updated_at?: string
        }
        Update: {
          class_consumption_last_month?: number | null
          class_consumption_this_month?: number | null
          class_consumption_total?: number | null
          cm_name?: string | null
          created_at?: string
          follow_up_status?: string | null
          id?: string
          import_batch_id?: string | null
          import_date?: string
          last_contact_date?: string | null
          pool_category?: string | null
          registration_date?: string | null
          student_id?: string
          student_level?: string | null
          student_name?: string | null
          team_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      metrics_import_history: {
        Row: {
          created_at: string
          file_name: string
          id: string
          import_date: string
          import_type: Database["public"]["Enums"]["metrics_import_type"]
          imported_by: string
          matched_count: number | null
          record_count: number
          unmatched_count: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          id?: string
          import_date?: string
          import_type: Database["public"]["Enums"]["metrics_import_type"]
          imported_by: string
          matched_count?: number | null
          record_count?: number
          unmatched_count?: number | null
        }
        Update: {
          created_at?: string
          file_name?: string
          id?: string
          import_date?: string
          import_type?: Database["public"]["Enums"]["metrics_import_type"]
          imported_by?: string
          matched_count?: number | null
          record_count?: number
          unmatched_count?: number | null
        }
        Relationships: []
      }
      metrics_snapshots: {
        Row: {
          agent_crm_name: string
          created_at: string
          created_by: string | null
          data_type: Database["public"]["Enums"]["metrics_data_type"]
          id: string
          import_date: string
          raw_data: NonNullable<Json>
          team_name: string | null
        }
        ComputedFields: never
        Insert: {
          agent_crm_name: string
          created_at?: string
          created_by?: string | null
          data_type: Database["public"]["Enums"]["metrics_data_type"]
          id?: string
          import_date?: string
          raw_data?: NonNullable<Json>
          team_name?: string | null
        }
        Update: {
          agent_crm_name?: string
          created_at?: string
          created_by?: string | null
          data_type?: Database["public"]["Enums"]["metrics_data_type"]
          id?: string
          import_date?: string
          raw_data?: NonNullable<Json>
          team_name?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string
          source_id: string | null
          source_type: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message: string
          source_id?: string | null
          source_type?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string
          source_id?: string | null
          source_type?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      password_reset_otp: {
        Row: {
          attempts: number
          created_at: string
          email_sent_to: string
          expires_at: string
          id: string
          otp_hash: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          email_sent_to: string
          expires_at?: string
          id?: string
          otp_hash: string
          user_id: string
          verified?: boolean
        }
        Update: {
          attempts?: number
          created_at?: string
          email_sent_to?: string
          expires_at?: string
          id?: string
          otp_hash?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: []
      }
      password_reset_requests: {
        Row: {
          admin_notes: string | null
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          denied_at: string | null
          expires_at: string | null
          id: string
          reason: string | null
          requested_by: string
          status: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          denied_at?: string | null
          expires_at?: string | null
          id?: string
          reason?: string | null
          requested_by: string
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          denied_at?: string | null
          expires_at?: string | null
          id?: string
          reason?: string | null
          requested_by?: string
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payroll_summaries: {
        Row: {
          base: number | null
          commission: number | null
          created_at: string
          created_by: string
          deductions: number | null
          id: string
          is_locked: boolean | null
          period_month: string
          total: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base?: number | null
          commission?: number | null
          created_at?: string
          created_by?: string
          deductions?: number | null
          id?: string
          is_locked?: boolean | null
          period_month: string
          total?: never
          updated_at?: string
          user_id: string
        }
        Update: {
          base?: number | null
          commission?: number | null
          created_at?: string
          created_by?: string
          deductions?: number | null
          id?: string
          is_locked?: boolean | null
          period_month?: string
          total?: never
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          business_unit_id: string | null
          created_at: string
          crm_name: string | null
          email: string
          fiftyone_email: string | null
          gmail_email: string | null
          id: string
          is_active: boolean
          must_reset_password: boolean | null
          name: string
          phone_number: string | null
          position: string | null
          quality_supervisor_id: string | null
          recovery_email: string | null
          small_team_id: string | null
          team_id: string | null
          trainer_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          business_unit_id?: string | null
          created_at?: string
          crm_name?: string | null
          email: string
          fiftyone_email?: string | null
          gmail_email?: string | null
          id?: string
          is_active?: boolean
          must_reset_password?: boolean | null
          name: string
          phone_number?: string | null
          position?: string | null
          quality_supervisor_id?: string | null
          recovery_email?: string | null
          small_team_id?: string | null
          team_id?: string | null
          trainer_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          business_unit_id?: string | null
          created_at?: string
          crm_name?: string | null
          email?: string
          fiftyone_email?: string | null
          gmail_email?: string | null
          id?: string
          is_active?: boolean
          must_reset_password?: boolean | null
          name?: string
          phone_number?: string | null
          position?: string | null
          quality_supervisor_id?: string | null
          recovery_email?: string | null
          small_team_id?: string | null
          team_id?: string | null
          trainer_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_profiles_team"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_small_team_id_fkey"
            columns: ["small_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      quality_attributes: {
        Row: {
          attribute_name: string
          category: string
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          kb_article_id: string | null
          weight: number
        }
        ComputedFields: never
        Insert: {
          attribute_name: string
          category: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          kb_article_id?: string | null
          weight?: number
        }
        Update: {
          attribute_name?: string
          category?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          kb_article_id?: string | null
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "quality_attributes_kb_article_id_fkey"
            columns: ["kb_article_id"]
            isOneToOne: false
            referencedRelation: "knowledge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_followup_access: {
        Row: {
          created_at: string
          granted_by: string
          granted_to_crm_name: string
          granted_to_user_id: string | null
          id: string
          team_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by: string
          granted_to_crm_name: string
          granted_to_user_id?: string | null
          id?: string
          team_id?: string | null
        }
        Update: {
          created_at?: string
          granted_by?: string
          granted_to_crm_name?: string
          granted_to_user_id?: string | null
          id?: string
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_followup_access_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_followup_bank: {
        Row: {
          created_at: string
          customer_name: string | null
          customer_phone: string
          disposition: string | null
          follow_up_status: string | null
          follow_up_time: string | null
          id: string
          referral_status: string | null
          student_id: string | null
          submitted_by: string
          submitted_by_crm_name: string | null
          updated_at: string
          updated_by: string | null
          updated_by_crm_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name?: string | null
          customer_phone: string
          disposition?: string | null
          follow_up_status?: string | null
          follow_up_time?: string | null
          id?: string
          referral_status?: string | null
          student_id?: string | null
          submitted_by: string
          submitted_by_crm_name?: string | null
          updated_at?: string
          updated_by?: string | null
          updated_by_crm_name?: string | null
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          customer_phone?: string
          disposition?: string | null
          follow_up_status?: string | null
          follow_up_time?: string | null
          id?: string
          referral_status?: string | null
          student_id?: string | null
          submitted_by?: string
          submitted_by_crm_name?: string | null
          updated_at?: string
          updated_by?: string | null
          updated_by_crm_name?: string | null
        }
        Relationships: []
      }
      referral_targets: {
        Row: {
          agent_id: string
          created_at: string
          created_by: string | null
          crm_name: string
          id: string
          leads_target: number
          month: string
          paid_target: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          created_by?: string | null
          crm_name: string
          id?: string
          leads_target?: number
          month: string
          paid_target?: number
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          created_by?: string | null
          crm_name?: string
          id?: string
          leads_target?: number
          month?: string
          paid_target?: number
          updated_at?: string
        }
        Relationships: []
      }
      role_hierarchy: {
        Row: {
          created_at: string
          id: string
          level: number
          reports_to: Database["public"]["Enums"]["app_role"] | null
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          level: number
          reports_to?: Database["public"]["Enums"]["app_role"] | null
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          id?: string
          level?: number
          reports_to?: Database["public"]["Enums"]["app_role"] | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      shift_schedules: {
        Row: {
          aux_schedule: Json | null
          created_at: string | null
          created_by: string | null
          id: string
          shift_date: string
          shift_end: string
          shift_start: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aux_schedule?: Json | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          shift_date: string
          shift_end: string
          shift_start: string
          user_id: string
        }
        Update: {
          aux_schedule?: Json | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          shift_date?: string
          shift_end?: string
          shift_start?: string
          user_id?: string
        }
        Relationships: []
      }
      sla_rules: {
        Row: {
          affected_attribute: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          penalty_points: number
          rule_code: string
          sla_type: Database["public"]["Enums"]["sla_breach_type"]
          time_requirement_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          affected_attribute: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          penalty_points?: number
          rule_code: string
          sla_type: Database["public"]["Enums"]["sla_breach_type"]
          time_requirement_minutes?: number | null
        }
        Update: {
          affected_attribute?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          penalty_points?: number
          rule_code?: string
          sla_type?: Database["public"]["Enums"]["sla_breach_type"]
          time_requirement_minutes?: number | null
        }
        Relationships: []
      }
      sop_rules: {
        Row: {
          auto_deduct_conditions: Json | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          nlp_signals: Json | null
          required_actions: NonNullable<Json>
          rule_code: string
          rule_type: Database["public"]["Enums"]["sop_rule_type"]
          scoring_impact: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          auto_deduct_conditions?: Json | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          nlp_signals?: Json | null
          required_actions?: NonNullable<Json>
          rule_code: string
          rule_type: Database["public"]["Enums"]["sop_rule_type"]
          scoring_impact?: NonNullable<Json>
        }
        Update: {
          auto_deduct_conditions?: Json | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          nlp_signals?: Json | null
          required_actions?: NonNullable<Json>
          rule_code?: string
          rule_type?: Database["public"]["Enums"]["sop_rule_type"]
          scoring_impact?: NonNullable<Json>
        }
        Relationships: []
      }
      sync_operations: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_details: Json | null
          id: string
          metadata: Json | null
          operation_type: Database["public"]["Enums"]["sync_operation_type"]
          records_failed: number | null
          records_processed: number | null
          source_system: string
          started_at: string | null
          status: Database["public"]["Enums"]["sync_operation_status"]
          target_table: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_details?: Json | null
          id?: string
          metadata?: Json | null
          operation_type: Database["public"]["Enums"]["sync_operation_type"]
          records_failed?: number | null
          records_processed?: number | null
          source_system: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["sync_operation_status"]
          target_table: string
          triggered_by?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_details?: Json | null
          id?: string
          metadata?: Json | null
          operation_type?: Database["public"]["Enums"]["sync_operation_type"]
          records_failed?: number | null
          records_processed?: number | null
          source_system?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["sync_operation_status"]
          target_table?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      system_actions: {
        Row: {
          action_code: string
          action_name: string
          category: string
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          is_dangerous: boolean | null
          requires_confirmation: boolean | null
        }
        ComputedFields: never
        Insert: {
          action_code: string
          action_name: string
          category: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_dangerous?: boolean | null
          requires_confirmation?: boolean | null
        }
        Update: {
          action_code?: string
          action_name?: string
          category?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_dangerous?: boolean | null
          requires_confirmation?: boolean | null
        }
        Relationships: []
      }
      system_tabs: {
        Row: {
          created_at: string | null
          description: string | null
          display_order: number
          icon: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          display_order?: number
          icon: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          display_order?: number
          icon?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      tab_permissions: {
        Row: {
          access_restrictions: Json | null
          can_access: boolean | null
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          tab_id: string
        }
        ComputedFields: never
        Insert: {
          access_restrictions?: Json | null
          can_access?: boolean | null
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          tab_id: string
        }
        Update: {
          access_restrictions?: Json | null
          can_access?: boolean | null
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          tab_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tab_permissions_tab_id_fkey"
            columns: ["tab_id"]
            isOneToOne: false
            referencedRelation: "system_tabs"
            referencedColumns: ["id"]
          },
        ]
      }
      task_comments: {
        Row: {
          comment_text: string
          created_at: string
          id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_text: string
          created_at?: string
          id?: string
          task_id: string
          user_id: string
        }
        Update: {
          comment_text?: string
          created_at?: string
          id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "game_plan_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_productivity_metrics: {
        Row: {
          created_at: string | null
          id: string
          metric_date: string
          productivity_score: number | null
          tasks_completed: number | null
          tasks_on_time: number | null
          tasks_overdue: number | null
          tasks_planned: number | null
          tasks_rolled_over: number | null
          total_actual_minutes: number | null
          total_estimated_minutes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          metric_date: string
          productivity_score?: number | null
          tasks_completed?: number | null
          tasks_on_time?: number | null
          tasks_overdue?: number | null
          tasks_planned?: number | null
          tasks_rolled_over?: number | null
          total_actual_minutes?: number | null
          total_estimated_minutes?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          metric_date?: string
          productivity_score?: number | null
          tasks_completed?: number | null
          tasks_on_time?: number | null
          tasks_overdue?: number | null
          tasks_planned?: number | null
          tasks_rolled_over?: number | null
          total_actual_minutes?: number | null
          total_estimated_minutes?: number | null
          user_id?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          created_at: string
          id: string
          leader_id: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          leader_id?: string | null
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          leader_id?: string | null
          name?: string
        }
        Relationships: []
      }
      ticket_remarks: {
        Row: {
          created_at: string
          id: string
          remark_text: string
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          remark_text: string
          ticket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          remark_text?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_remarks_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          assigned_to: string | null
          call_id: string | null
          created_at: string
          customer_id: string | null
          deleted_at: string | null
          description: string | null
          id: string
          priority: Database["public"]["Enums"]["ticket_priority"]
          screenshot_url: string | null
          status: Database["public"]["Enums"]["ticket_status"]
          subject: string
          submitted_by: string
          ticket_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          assigned_to?: string | null
          call_id?: string | null
          created_at?: string
          customer_id?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          screenshot_url?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject: string
          submitted_by: string
          ticket_type: string
          updated_at?: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          assigned_to?: string | null
          call_id?: string | null
          created_at?: string
          customer_id?: string | null
          deleted_at?: string | null
          description?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["ticket_priority"]
          screenshot_url?: string | null
          status?: Database["public"]["Enums"]["ticket_status"]
          subject?: string
          submitted_by?: string
          ticket_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_call_id_fkey"
            columns: ["call_id"]
            isOneToOne: false
            referencedRelation: "calls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tickets_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_action_log: {
        Row: {
          action_detail: string
          action_type: string
          created_at: string
          id: string
          metadata: Json | null
          target_entity: string | null
          target_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_detail: string
          action_type: string
          created_at?: string
          id?: string
          metadata?: Json | null
          target_entity?: string | null
          target_id?: string | null
          user_id: string
        }
        Update: {
          action_detail?: string
          action_type?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          target_entity?: string | null
          target_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_google_tokens: {
        Row: {
          access_token: string
          created_at: string
          expires_at: string
          id: string
          refresh_token: string | null
          scopes: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          expires_at: string
          id?: string
          refresh_token?: string | null
          scopes?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          expires_at?: string
          id?: string
          refresh_token?: string | null
          scopes?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          ai_language: string | null
          auto_read_ai: boolean | null
          compact_view: boolean
          dark_mode: boolean
          date_format: string | null
          email_notifications: boolean
          first_day_of_week: string | null
          language: string
          notify_chat: boolean | null
          notify_leads: boolean | null
          notify_tasks: boolean | null
          notify_tickets: boolean | null
          push_notifications: boolean
          session_timeout_enabled: boolean
          sound_alerts: boolean
          theme: string | null
          time_format: string | null
          timezone: string
          tts_enabled: boolean | null
          two_factor_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_language?: string | null
          auto_read_ai?: boolean | null
          compact_view?: boolean
          dark_mode?: boolean
          date_format?: string | null
          email_notifications?: boolean
          first_day_of_week?: string | null
          language?: string
          notify_chat?: boolean | null
          notify_leads?: boolean | null
          notify_tasks?: boolean | null
          notify_tickets?: boolean | null
          push_notifications?: boolean
          session_timeout_enabled?: boolean
          sound_alerts?: boolean
          theme?: string | null
          time_format?: string | null
          timezone?: string
          tts_enabled?: boolean | null
          two_factor_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_language?: string | null
          auto_read_ai?: boolean | null
          compact_view?: boolean
          dark_mode?: boolean
          date_format?: string | null
          email_notifications?: boolean
          first_day_of_week?: string | null
          language?: string
          notify_chat?: boolean | null
          notify_leads?: boolean | null
          notify_tasks?: boolean | null
          notify_tickets?: boolean | null
          push_notifications?: boolean
          session_timeout_enabled?: boolean
          sound_alerts?: boolean
          theme?: string | null
          time_format?: string | null
          timezone?: string
          tts_enabled?: boolean | null
          two_factor_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_status: {
        Row: {
          created_at: string
          id: string
          status: Database["public"]["Enums"]["user_status_type"]
          status_started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["user_status_type"]
          status_started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status?: Database["public"]["Enums"]["user_status_type"]
          status_started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_status_history: {
        Row: {
          created_at: string
          duration_minutes: number | null
          ended_at: string | null
          id: string
          started_at: string
          status: Database["public"]["Enums"]["user_status_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          started_at: string
          status: Database["public"]["Enums"]["user_status_type"]
          user_id: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number | null
          ended_at?: string | null
          id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["user_status_type"]
          user_id?: string
        }
        Relationships: []
      }
      voice_behavior_analysis: {
        Row: {
          agent_attitude_summary: string | null
          agent_crm_name: string | null
          agent_id: string
          agent_patience_score: number | null
          agent_proactiveness_score: number | null
          agent_professionalism_score: number | null
          agent_warmth_score: number | null
          ai_recommendations: Json | null
          ai_report_summary: string | null
          analyzed_at: string | null
          analyzed_by: string | null
          call_audit_id: string | null
          call_type: string | null
          churn_risk: string | null
          customer_behavior_type: string | null
          customer_emotion_summary: string | null
          customer_id: string | null
          customer_name: string | null
          customer_tone_trajectory: Json | null
          id: string
          overall_experience_score: number | null
          platform_satisfaction_score: number | null
          risk_classification: string | null
          service_satisfaction_score: number | null
          student_id: string | null
          verbatim_feedback: Json | null
        }
        ComputedFields: never
        Insert: {
          agent_attitude_summary?: string | null
          agent_crm_name?: string | null
          agent_id: string
          agent_patience_score?: number | null
          agent_proactiveness_score?: number | null
          agent_professionalism_score?: number | null
          agent_warmth_score?: number | null
          ai_recommendations?: Json | null
          ai_report_summary?: string | null
          analyzed_at?: string | null
          analyzed_by?: string | null
          call_audit_id?: string | null
          call_type?: string | null
          churn_risk?: string | null
          customer_behavior_type?: string | null
          customer_emotion_summary?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_tone_trajectory?: Json | null
          id?: string
          overall_experience_score?: number | null
          platform_satisfaction_score?: number | null
          risk_classification?: string | null
          service_satisfaction_score?: number | null
          student_id?: string | null
          verbatim_feedback?: Json | null
        }
        Update: {
          agent_attitude_summary?: string | null
          agent_crm_name?: string | null
          agent_id?: string
          agent_patience_score?: number | null
          agent_proactiveness_score?: number | null
          agent_professionalism_score?: number | null
          agent_warmth_score?: number | null
          ai_recommendations?: Json | null
          ai_report_summary?: string | null
          analyzed_at?: string | null
          analyzed_by?: string | null
          call_audit_id?: string | null
          call_type?: string | null
          churn_risk?: string | null
          customer_behavior_type?: string | null
          customer_emotion_summary?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_tone_trajectory?: Json | null
          id?: string
          overall_experience_score?: number | null
          platform_satisfaction_score?: number | null
          risk_classification?: string | null
          service_satisfaction_score?: number | null
          student_id?: string | null
          verbatim_feedback?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_behavior_analysis_call_audit_id_fkey"
            columns: ["call_audit_id"]
            isOneToOne: false
            referencedRelation: "call_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      website_intake_submissions: {
        Row: {
          application_answers: NonNullable<Json>
          company: string | null
          created_at: string
          full_name: string
          id: string
          job_slug: string | null
          linkedin_url: string | null
          message: string | null
          phone: string | null
          resume_url: string | null
          reviewer_notes: string | null
          role: string | null
          source: string
          status: string
          submission_id: string
          submission_type: string
          updated_at: string
          work_email: string
        }
        ComputedFields: never
        Insert: {
          application_answers?: NonNullable<Json>
          company?: string | null
          created_at?: string
          full_name: string
          id?: string
          job_slug?: string | null
          linkedin_url?: string | null
          message?: string | null
          phone?: string | null
          resume_url?: string | null
          reviewer_notes?: string | null
          role?: string | null
          source?: string
          status?: string
          submission_id: string
          submission_type: string
          updated_at?: string
          work_email: string
        }
        Update: {
          application_answers?: NonNullable<Json>
          company?: string | null
          created_at?: string
          full_name?: string
          id?: string
          job_slug?: string | null
          linkedin_url?: string | null
          message?: string | null
          phone?: string | null
          resume_url?: string | null
          reviewer_notes?: string | null
          role?: string | null
          source?: string
          status?: string
          submission_id?: string
          submission_type?: string
          updated_at?: string
          work_email?: string
        }
        Relationships: []
      }
      website_public_listings: {
        Row: {
          created_at: string
          created_by: string
          description: string
          details: NonNullable<Json>
          display_order: number
          id: string
          is_published: boolean
          listing_type: string
          location: string | null
          slug: string
          summary: string
          title: string
          updated_at: string
          work_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          description: string
          details?: NonNullable<Json>
          display_order?: number
          id?: string
          is_published?: boolean
          listing_type: string
          location?: string | null
          slug: string
          summary: string
          title: string
          updated_at?: string
          work_type?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          details?: NonNullable<Json>
          display_order?: number
          id?: string
          is_published?: boolean
          listing_type?: string
          location?: string | null
          slug?: string
          summary?: string
          title?: string
          updated_at?: string
          work_type?: string | null
        }
        Relationships: []
      }
      whatsapp_messages: {
        Row: {
          body: string
          candidate_id: string | null
          created_at: string
          direction: string
          from_phone: string | null
          id: string
          media_url: string | null
          message_type: string | null
          read_at: string | null
          sender_id: string | null
          sent_at: string
          status: string | null
          thread_id: string | null
          to_phone: string | null
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          candidate_id?: string | null
          created_at?: string
          direction?: string
          from_phone?: string | null
          id?: string
          media_url?: string | null
          message_type?: string | null
          read_at?: string | null
          sender_id?: string | null
          sent_at?: string
          status?: string | null
          thread_id?: string | null
          to_phone?: string | null
          wa_message_id?: string | null
        }
        Update: {
          body?: string
          candidate_id?: string | null
          created_at?: string
          direction?: string
          from_phone?: string | null
          id?: string
          media_url?: string | null
          message_type?: string | null
          read_at?: string | null
          sender_id?: string | null
          sent_at?: string
          status?: string | null
          thread_id?: string | null
          to_phone?: string | null
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_messages_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_threads: {
        Row: {
          assigned_to: string | null
          contact_name: string | null
          created_at: string
          customer_id: string | null
          id: string
          last_message_at: string
          last_message_preview: string | null
          phone: string
          unread_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          contact_name?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          last_message_at?: string
          last_message_preview?: string | null
          phone: string
          unread_count?: number
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          contact_name?: string | null
          created_at?: string
          customer_id?: string | null
          id?: string
          last_message_at?: string
          last_message_preview?: string | null
          phone?: string
          unread_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_threads_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          inputs: Json | null
          outputs: Json | null
          started_at: string | null
          status: string | null
          trigger_event: string | null
          triggered_by: string | null
          workflow_id: string | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          inputs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string | null
          trigger_event?: string | null
          triggered_by?: string | null
          workflow_id?: string | null
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          inputs?: Json | null
          outputs?: Json | null
          started_at?: string | null
          status?: string | null
          trigger_event?: string | null
          triggered_by?: string | null
          workflow_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workflow_runs_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflows: {
        Row: {
          created_at: string
          definition: NonNullable<Json>
          description: string | null
          id: string
          is_published: boolean | null
          name: string
          owner_id: string
          scope: string
          updated_at: string
          version: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          definition?: NonNullable<Json>
          description?: string | null
          id?: string
          is_published?: boolean | null
          name: string
          owner_id?: string
          scope?: string
          updated_at?: string
          version?: number | null
        }
        Update: {
          created_at?: string
          definition?: NonNullable<Json>
          description?: string | null
          id?: string
          is_published?: boolean | null
          name?: string
          owner_id?: string
          scope?: string
          updated_at?: string
          version?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      profiles_public: {
        Row: {
          avatar_url: string | null
          business_unit_id: string | null
          created_at: string | null
          crm_name: string | null
          id: string | null
          name: string | null
          position: string | null
          quality_supervisor_id: string | null
          small_team_id: string | null
          team_id: string | null
          trainer_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          business_unit_id?: string | null
          created_at?: string | null
          crm_name?: string | null
          id?: string | null
          name?: string | null
          position?: string | null
          quality_supervisor_id?: string | null
          small_team_id?: string | null
          team_id?: string | null
          trainer_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          business_unit_id?: string | null
          created_at?: string | null
          crm_name?: string | null
          id?: string | null
          name?: string | null
          position?: string | null
          quality_supervisor_id?: string | null
          small_team_id?: string | null
          team_id?: string | null
          trainer_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_profiles_team"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_small_team_id_fkey"
            columns: ["small_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      can_access_tab: {
        Args: { _tab_slug: string; _user_id: string }
        Returns: boolean
      }
      can_perform_action: {
        Args: { _action_code: string; _target_id?: string; _user_id: string }
        Returns: {
          allowed: boolean
          is_dangerous: boolean
          reason: string
          requires_confirmation: boolean
          scope_type: string
        }[]
      }
      compute_pool_category: { Args: { reg_date: string }; Returns: string }
      get_hierarchy_members: { Args: { _user_id: string }; Returns: string[] }
      get_hierarchy_profiles: {
        Args: { _user_id: string }
        Returns: {
          avatar_url: string
          business_unit_id: string
          created_at: string
          crm_name: string
          id: string
          name: string
          position: string
          quality_supervisor_id: string
          small_team_id: string
          team_id: string
          trainer_id: string
          updated_at: string
          user_id: string
        }[]
      }
      get_leads_by_cm_name: {
        Args: { p_cm_name: string }
        Returns: {
          class_consumption_last_month: number
          class_consumption_this_month: number
          class_consumption_total: number
          cm_name: string
          follow_up_status: string
          id: string
          import_date: string
          last_contact_date: string
          pool_category: string
          registration_date: string
          student_id: string
          student_level: string
          student_name: string
          team_name: string
        }[]
      }
      get_login_email_by_crm: {
        Args: { crm_name_input: string }
        Returns: {
          email: string
          gmail_email: string
        }[]
      }
      get_small_team_members: { Args: { _user_id: string }; Returns: string[] }
      get_tab_restrictions: {
        Args: { _tab_slug: string; _user_id: string }
        Returns: Json
      }
      get_team_member_email: {
        Args: { _target_user_id: string }
        Returns: string
      }
      get_team_member_ids: { Args: { _team_id: string }; Returns: string[] }
      get_trainer_trainees: { Args: { _trainer_id: string }; Returns: string[] }
      get_user_action_permissions: {
        Args: { _user_id: string }
        Returns: {
          action_code: string
          action_name: string
          allowed: boolean
          category: string
          is_dangerous: boolean
          requires_confirmation: boolean
          scope_type: string
        }[]
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_team_id: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role_or_higher: {
        Args: { _min_level: number; _user_id: string }
        Returns: boolean
      }
      is_agent_team_leader: {
        Args: { _agent_id: string; _user_id: string }
        Returns: boolean
      }
      is_chat_participant: { Args: { conv_id: string }; Returns: boolean }
      kb_semantic_search: {
        Args: {
          filter_category_slug?: string
          filter_visibility?: string
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          article_number: string
          category: string
          content: string
          id: string
          similarity: number
          summary: string
          title: string
        }[]
      }
      log_admin_action: {
        Args: {
          _action_type: string
          _target_details?: Json
          _target_id?: string
          _target_type: string
        }
        Returns: string
      }
      role_level: {
        Args: { _role: Database["public"]["Enums"]["app_role"] }
        Returns: number
      }
      search_lead_by_student_id: {
        Args: { _student_id: string }
        Returns: {
          class_consumption_this_month: number
          class_consumption_total: number
          cm_name: string
          fixed_status: string
          follow_up_status: string
          id: string
          last_contact_date: string
          pool_category: string
          student_id: string
          student_level: string
          student_name: string
          team_name: string
        }[]
      }
      update_customer_freeze_months: {
        Args: { _customer_id: string; _freeze_months: string[] }
        Returns: {
          age: number
          behavior_remark: string | null
          class_consumption_last_month: number | null
          class_consumption_pct: number | null
          created_at: string
          created_by: string
          cv_url: string | null
          experience_years: number | null
          fixed_schedule_data: Json | null
          follow_up_day: string | null
          follow_up_plan: Database["public"]["Enums"]["follow_up_plan"] | null
          follow_up_time: string | null
          freeze_months: string[]
          goal_description: string | null
          goal_type: Database["public"]["Enums"]["goal_type"] | null
          has_fixed_schedule: boolean
          id: string
          iur_booking_status: string | null
          iur_unit: string | null
          name: string
          phone: string
          pipeline_stage: string | null
          pool_category: string | null
          position_applied: string | null
          potential: string | null
          registration_date: string | null
          source: string | null
          student_id: string
          student_level: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "customers"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role:
        | "business_line_manager"
        | "operation_manager"
        | "team_leader"
        | "agent"
        | "coach"
        | "senior_agent"
        | "admin"
        | "realtime_analyst"
        | "reporting_team"
        | "lnd_management"
        | "trainer"
        | "trainee"
        | "quality"
      audit_status: "draft" | "completed" | "submitted"
      call_status: "in_progress" | "completed" | "cancelled"
      call_type:
        | "service_class_consumption"
        | "service_referral"
        | "service_technical"
        | "service_followup"
        | "sop_first_call"
        | "sop_warning_absence"
        | "sop_warning_class_interruption"
        | "sop_monthly_12plus"
        | "sop_monthly_8_11"
        | "sop_monthly_1_7"
      coaching_status:
        | "pending"
        | "scheduled"
        | "completed"
        | "closed"
        | "coached"
      follow_up_plan: "weekly" | "bi_weekly"
      follow_up_status: "pending" | "completed" | "missed"
      goal_type: "work" | "learning_field" | "achievement"
      metrics_data_type: "referral" | "sop" | "class_consumption" | "quality"
      metrics_import_type: "class_consumption" | "sop" | "referrals" | "iur"
      report_type: "excel" | "powerpoint"
      sla_breach_type: "hard" | "soft"
      sop_rule_type: "common_concern" | "soft_skill" | "sla"
      sync_operation_status: "pending" | "in_progress" | "completed" | "failed"
      sync_operation_type:
        | "import"
        | "export"
        | "backup"
        | "sync"
        | "delete"
        | "restore"
      ticket_priority: "low" | "medium" | "high" | "urgent" | "critical"
      ticket_status: "open" | "in_progress" | "resolved" | "closed"
      user_status_type:
        | "unavailable"
        | "available"
        | "coaching"
        | "break_15"
        | "lunch_60"
        | "management_activity"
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
      app_role: [
        "business_line_manager",
        "operation_manager",
        "team_leader",
        "agent",
        "coach",
        "senior_agent",
        "admin",
        "realtime_analyst",
        "reporting_team",
        "lnd_management",
        "trainer",
        "trainee",
        "quality",
      ],
      audit_status: ["draft", "completed", "submitted"],
      call_status: ["in_progress", "completed", "cancelled"],
      call_type: [
        "service_class_consumption",
        "service_referral",
        "service_technical",
        "service_followup",
        "sop_first_call",
        "sop_warning_absence",
        "sop_warning_class_interruption",
        "sop_monthly_12plus",
        "sop_monthly_8_11",
        "sop_monthly_1_7",
      ],
      coaching_status: [
        "pending",
        "scheduled",
        "completed",
        "closed",
        "coached",
      ],
      follow_up_plan: ["weekly", "bi_weekly"],
      follow_up_status: ["pending", "completed", "missed"],
      goal_type: ["work", "learning_field", "achievement"],
      metrics_data_type: ["referral", "sop", "class_consumption", "quality"],
      metrics_import_type: ["class_consumption", "sop", "referrals", "iur"],
      report_type: ["excel", "powerpoint"],
      sla_breach_type: ["hard", "soft"],
      sop_rule_type: ["common_concern", "soft_skill", "sla"],
      sync_operation_status: ["pending", "in_progress", "completed", "failed"],
      sync_operation_type: [
        "import",
        "export",
        "backup",
        "sync",
        "delete",
        "restore",
      ],
      ticket_priority: ["low", "medium", "high", "urgent", "critical"],
      ticket_status: ["open", "in_progress", "resolved", "closed"],
      user_status_type: [
        "unavailable",
        "available",
        "coaching",
        "break_15",
        "lunch_60",
        "management_activity",
      ],
    },
  },
} as const
