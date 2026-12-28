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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          created_at: string | null
          doctor_id: string | null
          event_type: string
          id: string
          patient_id: string | null
          payload: NonNullable<Json>
          source: string
          telegram_update_id: string | null
          waha_event_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          doctor_id?: string | null
          event_type: string
          id?: string
          patient_id?: string | null
          payload?: NonNullable<Json>
          source: string
          telegram_update_id?: string | null
          waha_event_id?: string | null
        }
        Update: {
          created_at?: string | null
          doctor_id?: string | null
          event_type?: string
          id?: string
          patient_id?: string | null
          payload?: NonNullable<Json>
          source?: string
          telegram_update_id?: string | null
          waha_event_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          created_at: string | null
          doctor_id: string | null
          doctor_name: string
          id: string
          notes: string | null
          patient_id: string
          scheduled_at: string
          status: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          doctor_id?: string | null
          doctor_name: string
          id?: string
          notes?: string | null
          patient_id: string
          scheduled_at: string
          status?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          doctor_id?: string | null
          doctor_name?: string
          id?: string
          notes?: string | null
          patient_id?: string
          scheduled_at?: string
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointments_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_patients: {
        Row: {
          care_note: string | null
          created_at: string
          full_name: string
          id: string
          join_token: string | null
          join_token_expires_at: string | null
          phone_number: string | null
          telegram_chat_id: string | null
          telegram_joined_at: string | null
          telegram_status: string
          telegram_stopped_at: string | null
          telegram_username: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          care_note?: string | null
          created_at?: string
          full_name: string
          id?: string
          join_token?: string | null
          join_token_expires_at?: string | null
          phone_number?: string | null
          telegram_chat_id?: string | null
          telegram_joined_at?: string | null
          telegram_status?: string
          telegram_stopped_at?: string | null
          telegram_username?: string | null
          visitor_id?: string
        }
        Update: {
          care_note?: string | null
          created_at?: string
          full_name?: string
          id?: string
          join_token?: string | null
          join_token_expires_at?: string | null
          phone_number?: string | null
          telegram_chat_id?: string | null
          telegram_joined_at?: string | null
          telegram_status?: string
          telegram_stopped_at?: string | null
          telegram_username?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      demo_reminders: {
        Row: {
          created_at: string
          delivery_status: string
          demo_patient_id: string
          id: string
          message_text: string
          reminder_type: string
          reply_status: string
          sent_at: string | null
          telegram_message_id: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_status?: string
          demo_patient_id: string
          id?: string
          message_text: string
          reminder_type?: string
          reply_status?: string
          sent_at?: string | null
          telegram_message_id?: string | null
          visitor_id: string
        }
        Update: {
          created_at?: string
          delivery_status?: string
          demo_patient_id?: string
          id?: string
          message_text?: string
          reminder_type?: string
          reply_status?: string
          sent_at?: string | null
          telegram_message_id?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_reminders_demo_patient_id_fkey"
            columns: ["demo_patient_id"]
            isOneToOne: false
            referencedRelation: "demo_patients"
            referencedColumns: ["id"]
          },
        ]
      }
      doctors: {
        Row: {
          breakfast_time: string
          clinic_name: string
          created_at: string | null
          dinner_time: string
          full_name: string
          id: string
          lunch_time: string
          waha_session: string
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          breakfast_time?: string
          clinic_name: string
          created_at?: string | null
          dinner_time?: string
          full_name: string
          id: string
          lunch_time?: string
          waha_session?: string
          whatsapp_number?: string | null
        }
        Update: {
          breakfast_time?: string
          clinic_name?: string
          created_at?: string | null
          dinner_time?: string
          full_name?: string
          id?: string
          lunch_time?: string
          waha_session?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      follow_ups: {
        Row: {
          created_at: string | null
          doctor_id: string | null
          due_date: string
          id: string
          patient_id: string
          reason: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          doctor_id?: string | null
          due_date: string
          id?: string
          patient_id: string
          reason: string
          status?: string
        }
        Update: {
          created_at?: string | null
          doctor_id?: string | null
          due_date?: string
          id?: string
          patient_id?: string
          reason?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_schedules: {
        Row: {
          active: boolean
          breakfast: boolean
          dinner: boolean
          doctor_id: string | null
          dose: string
          end_date: string | null
          id: string
          lunch: boolean
          medicine_name: string
          patient_id: string
          start_date: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          breakfast?: boolean
          dinner?: boolean
          doctor_id?: string | null
          dose: string
          end_date?: string | null
          id?: string
          lunch?: boolean
          medicine_name: string
          patient_id: string
          start_date?: string
        }
        Update: {
          active?: boolean
          breakfast?: boolean
          dinner?: boolean
          doctor_id?: string | null
          dose?: string
          end_date?: string | null
          id?: string
          lunch?: boolean
          medicine_name?: string
          patient_id?: string
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_schedules_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_schedules_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_schedules_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          consent_status: string
          created_at: string | null
          doctor_id: string | null
          full_name: string
          id: string
          join_token: string | null
          join_token_expires_at: string | null
          med_miss_threshold: number
          phone_number: string
          telegram_chat_id: string | null
          telegram_joined_at: string | null
          telegram_status: string
          telegram_stopped_at: string | null
          telegram_username: string | null
          waha_lid: string | null
          welcome_sent_at: string | null
          whatsapp_verified: boolean | null
        }
        ComputedFields: never
        Insert: {
          consent_status?: string
          created_at?: string | null
          doctor_id?: string | null
          full_name: string
          id?: string
          join_token?: string | null
          join_token_expires_at?: string | null
          med_miss_threshold?: number
          phone_number: string
          telegram_chat_id?: string | null
          telegram_joined_at?: string | null
          telegram_status?: string
          telegram_stopped_at?: string | null
          telegram_username?: string | null
          waha_lid?: string | null
          welcome_sent_at?: string | null
          whatsapp_verified?: boolean | null
        }
        Update: {
          consent_status?: string
          created_at?: string | null
          doctor_id?: string | null
          full_name?: string
          id?: string
          join_token?: string | null
          join_token_expires_at?: string | null
          med_miss_threshold?: number
          phone_number?: string
          telegram_chat_id?: string | null
          telegram_joined_at?: string | null
          telegram_status?: string
          telegram_stopped_at?: string | null
          telegram_username?: string | null
          waha_lid?: string | null
          welcome_sent_at?: string | null
          whatsapp_verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          appointment_id: string | null
          claimed_at: string | null
          created_at: string | null
          delivery_status: string
          doctor_id: string | null
          follow_up_id: string | null
          id: string
          idempotency_key: string
          meal_slot: string | null
          message_text: string
          nudge_sent_at: string | null
          patient_id: string
          reminder_type: string
          reply_status: string
          report_id: string | null
          retry_count: number
          scheduled_at: string
          sent_at: string | null
          telegram_message_id: string | null
          waha_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          claimed_at?: string | null
          created_at?: string | null
          delivery_status?: string
          doctor_id?: string | null
          follow_up_id?: string | null
          id?: string
          idempotency_key: string
          meal_slot?: string | null
          message_text: string
          nudge_sent_at?: string | null
          patient_id: string
          reminder_type: string
          reply_status?: string
          report_id?: string | null
          retry_count?: number
          scheduled_at: string
          sent_at?: string | null
          telegram_message_id?: string | null
          waha_message_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          claimed_at?: string | null
          created_at?: string | null
          delivery_status?: string
          doctor_id?: string | null
          follow_up_id?: string | null
          id?: string
          idempotency_key?: string
          meal_slot?: string | null
          message_text?: string
          nudge_sent_at?: string | null
          patient_id?: string
          reminder_type?: string
          reply_status?: string
          report_id?: string | null
          retry_count?: number
          scheduled_at?: string
          sent_at?: string | null
          telegram_message_id?: string | null
          waha_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reminders_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_follow_up_id_fkey"
            columns: ["follow_up_id"]
            isOneToOne: false
            referencedRelation: "follow_ups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string | null
          doctor_id: string | null
          id: string
          patient_id: string
          report_date: string
          storage_path: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          doctor_id?: string | null
          id?: string
          patient_id: string
          report_date?: string
          storage_path: string
          title: string
        }
        Update: {
          created_at?: string | null
          doctor_id?: string | null
          id?: string
          patient_id?: string
          report_date?: string
          storage_path?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      reschedule_requests: {
        Row: {
          appointment_id: string
          created_at: string | null
          decided_at: string | null
          decided_by: string | null
          decision_deadline_at: string | null
          doctor_id: string | null
          id: string
          new_scheduled_at: string | null
          patient_id: string
          preferred_slot_text: string | null
          reminder_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_deadline_at?: string | null
          doctor_id?: string | null
          id?: string
          new_scheduled_at?: string | null
          patient_id: string
          preferred_slot_text?: string | null
          reminder_id?: string | null
          status?: string
        }
        Update: {
          appointment_id?: string
          created_at?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_deadline_at?: string | null
          doctor_id?: string | null
          id?: string
          new_scheduled_at?: string | null
          patient_id?: string
          preferred_slot_text?: string | null
          reminder_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reschedule_requests_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_requests_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_requests_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_requests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reschedule_requests_reminder_id_fkey"
            columns: ["reminder_id"]
            isOneToOne: false
            referencedRelation: "reminders"
            referencedColumns: ["id"]
          },
        ]
      }
      scans: {
        Row: {
          approved_explanation: string
          created_at: string | null
          doctor_id: string | null
          id: string
          patient_id: string
          reason: string
          scan_name: string
          scheduled_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_explanation: string
          created_at?: string | null
          doctor_id?: string | null
          id?: string
          patient_id: string
          reason: string
          scan_name: string
          scheduled_at?: string | null
          status?: string
        }
        Update: {
          approved_explanation?: string
          created_at?: string | null
          doctor_id?: string | null
          id?: string
          patient_id?: string
          reason?: string
          scan_name?: string
          scheduled_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "scans_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scans_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scans_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          doctor_id: string
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          doctor_id: string
          full_name: string
          id: string
        }
        Update: {
          doctor_id?: string
          full_name?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          created_at: string | null
          doctor_id: string | null
          id: string
          patient_id: string | null
          priority: string
          related_entity_id: string
          related_entity_type: string
          resolution_notes: string | null
          resolved_at: string | null
          status: string
          summary: string
          task_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          doctor_id?: string | null
          id?: string
          patient_id?: string | null
          priority?: string
          related_entity_id: string
          related_entity_type: string
          resolution_notes?: string | null
          resolved_at?: string | null
          status?: string
          summary: string
          task_type: string
        }
        Update: {
          created_at?: string | null
          doctor_id?: string | null
          id?: string
          patient_id?: string | null
          priority?: string
          related_entity_id?: string
          related_entity_type?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          status?: string
          summary?: string
          task_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctor_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      doctor_overview: {
        Row: {
          clinic_name: string | null
          full_name: string | null
          id: string | null
          open_tasks: number | null
          patients: number | null
          pending_reschedules: number | null
          upcoming_appointments: number | null
        }
        ComputedFields: never
        Insert: {
          clinic_name?: string | null
          full_name?: string | null
          id?: string | null
          open_tasks?: never
          patients?: never
          pending_reschedules?: never
          upcoming_appointments?: never
        }
        Update: {
          clinic_name?: string | null
          full_name?: string | null
          id?: string | null
          open_tasks?: never
          patients?: never
          pending_reschedules?: never
          upcoming_appointments?: never
        }
        Relationships: []
      }
    }
    Functions: {
      decide_reschedule: {
        Args: { p_approve: boolean; p_id: string; p_new_time?: string }
        Returns: undefined
      }
      ensure_demo_patient_join_token: {
        Args: { p_demo_patient_id: string; p_force?: boolean }
        Returns: {
          id: string
          join_token: string
          join_token_expires_at: string
          telegram_status: string
        }[]
      }
      ensure_patient_join_token: {
        Args: { p_force?: boolean; p_patient_id: string }
        Returns: {
          id: string
          join_token: string
          join_token_expires_at: string
          telegram_status: string
        }[]
      }
      is_doctor: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_doctor_id: { Args: Record<PropertyKey, never>; Returns: string }
      refresh_med_reminders: { Args: { p_patient: string }; Returns: undefined }
      sync_appointment_reminder: { Args: { p_id: string }; Returns: undefined }
      sync_follow_up_reminder: { Args: { p_id: string }; Returns: undefined }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
