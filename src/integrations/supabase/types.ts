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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      application_submissions: {
        Row: {
          created_at: string
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          mime_type: string | null
          project_id: string
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["application_status"]
          submitted_at: string | null
          updated_at: string
          uploaded_at: string | null
          uploader: string | null
        }
        Insert: {
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          project_id: string
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          updated_at?: string
          uploaded_at?: string | null
          uploader?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          project_id?: string
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          submitted_at?: string | null
          updated_at?: string
          uploaded_at?: string | null
          uploader?: string | null
        }
        Relationships: []
      }
      author_rosters: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          id: string
          members: Json
          project_id: string
          project_name: string
          status: Database["public"]["Enums"]["author_roster_status"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          id?: string
          members?: Json
          project_id: string
          project_name: string
          status?: Database["public"]["Enums"]["author_roster_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          id?: string
          members?: Json
          project_id?: string
          project_name?: string
          status?: Database["public"]["Enums"]["author_roster_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      batches: {
        Row: {
          created_at: string
          id: string
          is_current: boolean
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_current?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_current?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      method_document_comments: {
        Row: {
          author: string
          content: string
          created_at: string
          document_id: string
          id: string
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          role: Database["public"]["Enums"]["method_document_role"]
          version_id: string | null
        }
        Insert: {
          author: string
          content: string
          created_at?: string
          document_id: string
          id?: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          role: Database["public"]["Enums"]["method_document_role"]
          version_id?: string | null
        }
        Update: {
          author?: string
          content?: string
          created_at?: string
          document_id?: string
          id?: string
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          role?: Database["public"]["Enums"]["method_document_role"]
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "method_document_comments_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "method_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "method_document_comments_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "method_document_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      method_document_versions: {
        Row: {
          annotated_at: string | null
          annotated_by: string | null
          annotated_file_name: string | null
          annotated_file_path: string | null
          annotated_file_size: number | null
          annotated_mime_type: string | null
          created_at: string
          document_id: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          label: string
          mime_type: string | null
          uploaded_at: string
          uploader: string
          uploader_role: Database["public"]["Enums"]["method_document_role"]
          version_no: number
        }
        Insert: {
          annotated_at?: string | null
          annotated_by?: string | null
          annotated_file_name?: string | null
          annotated_file_path?: string | null
          annotated_file_size?: number | null
          annotated_mime_type?: string | null
          created_at?: string
          document_id: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          label: string
          mime_type?: string | null
          uploaded_at?: string
          uploader: string
          uploader_role: Database["public"]["Enums"]["method_document_role"]
          version_no: number
        }
        Update: {
          annotated_at?: string | null
          annotated_by?: string | null
          annotated_file_name?: string | null
          annotated_file_path?: string | null
          annotated_file_size?: number | null
          annotated_mime_type?: string | null
          created_at?: string
          document_id?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          label?: string
          mime_type?: string | null
          uploaded_at?: string
          uploader?: string
          uploader_role?: Database["public"]["Enums"]["method_document_role"]
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "method_document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "method_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      method_documents: {
        Row: {
          created_at: string
          current_version: number
          id: string
          project_id: string
          project_name: string
          status: Database["public"]["Enums"]["method_document_status"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          current_version?: number
          id?: string
          project_id: string
          project_name: string
          status?: Database["public"]["Enums"]["method_document_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          current_version?: number
          id?: string
          project_id?: string
          project_name?: string
          status?: Database["public"]["Enums"]["method_document_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      methods: {
        Row: {
          archived_at: string | null
          batch_id: string
          created_at: string
          created_by: string | null
          current_stage: number
          id: string
          lead_author: string
          name: string
          project_id: string
          project_name: string
          status: Database["public"]["Enums"]["method_status"]
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          batch_id: string
          created_at?: string
          created_by?: string | null
          current_stage?: number
          id?: string
          lead_author: string
          name: string
          project_id: string
          project_name: string
          status?: Database["public"]["Enums"]["method_status"]
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          batch_id?: string
          created_at?: string
          created_by?: string | null
          current_stage?: number
          id?: string
          lead_author?: string
          name?: string
          project_id?: string
          project_name?: string
          status?: Database["public"]["Enums"]["method_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "methods_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "batches"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_files: {
        Row: {
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          submission_id: string
          uploaded_at: string
        }
        Insert: {
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          submission_id: string
          uploaded_at?: string
        }
        Update: {
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          submission_id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "photo_files_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "photo_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_submissions: {
        Row: {
          created_at: string
          id: string
          project_id: string
          reject_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["photo_status"]
          submitted_at: string | null
          updated_at: string
          uploaded_at: string | null
          uploader: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["photo_status"]
          submitted_at?: string | null
          updated_at?: string
          uploaded_at?: string | null
          uploader?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          reject_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["photo_status"]
          submitted_at?: string | null
          updated_at?: string
          uploaded_at?: string | null
          uploader?: string | null
        }
        Relationships: []
      }
      review_comments: {
        Row: {
          commenter: string
          commenter_role: Database["public"]["Enums"]["review_comment_role"]
          content: string
          created_at: string
          id: string
          project_id: string
          project_name: string
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          stage: number
          status: Database["public"]["Enums"]["review_comment_status"]
          updated_at: string
          urged_at: string | null
          urged_by: string | null
        }
        Insert: {
          commenter: string
          commenter_role: Database["public"]["Enums"]["review_comment_role"]
          content: string
          created_at?: string
          id?: string
          project_id: string
          project_name: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          stage: number
          status?: Database["public"]["Enums"]["review_comment_status"]
          updated_at?: string
          urged_at?: string | null
          urged_by?: string | null
        }
        Update: {
          commenter?: string
          commenter_role?: Database["public"]["Enums"]["review_comment_role"]
          content?: string
          created_at?: string
          id?: string
          project_id?: string
          project_name?: string
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          stage?: number
          status?: Database["public"]["Enums"]["review_comment_status"]
          updated_at?: string
          urged_at?: string | null
          urged_by?: string | null
        }
        Relationships: []
      }
      review_opinion_document_versions: {
        Row: {
          created_at: string
          document_id: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          label: string
          mime_type: string | null
          uploaded_at: string
          uploader: string
          uploader_role: Database["public"]["Enums"]["review_opinion_uploader_role"]
          version_no: number
        }
        Insert: {
          created_at?: string
          document_id: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          label: string
          mime_type?: string | null
          uploaded_at?: string
          uploader: string
          uploader_role: Database["public"]["Enums"]["review_opinion_uploader_role"]
          version_no: number
        }
        Update: {
          created_at?: string
          document_id?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          label?: string
          mime_type?: string | null
          uploaded_at?: string
          uploader?: string
          uploader_role?: Database["public"]["Enums"]["review_opinion_uploader_role"]
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "review_opinion_document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "review_opinion_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      review_opinion_documents: {
        Row: {
          created_at: string
          current_version: number
          id: string
          project_id: string
          project_name: string
          stage: Database["public"]["Enums"]["review_opinion_stage"]
          status: Database["public"]["Enums"]["review_opinion_status"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          current_version?: number
          id?: string
          project_id: string
          project_name: string
          stage: Database["public"]["Enums"]["review_opinion_stage"]
          status?: Database["public"]["Enums"]["review_opinion_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          current_version?: number
          id?: string
          project_id?: string
          project_name?: string
          stage?: Database["public"]["Enums"]["review_opinion_stage"]
          status?: Database["public"]["Enums"]["review_opinion_status"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      review_results: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          project_id: string
          project_name: string
          recorded_at: string
          recorded_by: string | null
          result_type: Database["public"]["Enums"]["review_result_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          project_id: string
          project_name: string
          recorded_at?: string
          recorded_by?: string | null
          result_type: Database["public"]["Enums"]["review_result_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          project_id?: string
          project_name?: string
          recorded_at?: string
          recorded_by?: string | null
          result_type?: Database["public"]["Enums"]["review_result_type"]
          updated_at?: string
        }
        Relationships: []
      }
      revision_applications: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          mime_type: string | null
          need_resubmit: Database["public"]["Enums"]["revision_application_resubmit"]
          project_id: string
          project_name: string
          updated_at: string
          updated_by: string | null
          uploaded_at: string | null
          uploader: string | null
        }
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          need_resubmit?: Database["public"]["Enums"]["revision_application_resubmit"]
          project_id: string
          project_name: string
          updated_at?: string
          updated_by?: string | null
          uploaded_at?: string | null
          uploader?: string | null
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          need_resubmit?: Database["public"]["Enums"]["revision_application_resubmit"]
          project_id?: string
          project_name?: string
          updated_at?: string
          updated_by?: string | null
          uploaded_at?: string | null
          uploader?: string | null
        }
        Relationships: []
      }
      revision_methods: {
        Row: {
          created_at: string
          current_version: number
          id: string
          project_id: string
          project_name: string
          status: Database["public"]["Enums"]["revision_method_status"]
          updated_at: string
          updated_by: string | null
          versions: Json
        }
        Insert: {
          created_at?: string
          current_version?: number
          id?: string
          project_id: string
          project_name: string
          status?: Database["public"]["Enums"]["revision_method_status"]
          updated_at?: string
          updated_by?: string | null
          versions?: Json
        }
        Update: {
          created_at?: string
          current_version?: number
          id?: string
          project_id?: string
          project_name?: string
          status?: Database["public"]["Enums"]["revision_method_status"]
          updated_at?: string
          updated_by?: string | null
          versions?: Json
        }
        Relationships: []
      }
      revision_photos: {
        Row: {
          created_at: string
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          mime_type: string | null
          project_id: string
          project_name: string
          status: Database["public"]["Enums"]["revision_photo_status"]
          updated_at: string
          updated_by: string | null
          uploaded_at: string | null
          uploader: string | null
        }
        Insert: {
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          project_id: string
          project_name: string
          status?: Database["public"]["Enums"]["revision_photo_status"]
          updated_at?: string
          updated_by?: string | null
          uploaded_at?: string | null
          uploader?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          project_id?: string
          project_name?: string
          status?: Database["public"]["Enums"]["revision_photo_status"]
          updated_at?: string
          updated_by?: string | null
          uploaded_at?: string | null
          uploader?: string | null
        }
        Relationships: []
      }
      templates: {
        Row: {
          created_at: string
          description: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          kind: Database["public"]["Enums"]["template_kind"]
          mime_type: string | null
          module: Database["public"]["Enums"]["template_module"]
          showcase_images: Json | null
          showcase_notes: string | null
          title: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["template_kind"]
          mime_type?: string | null
          module: Database["public"]["Enums"]["template_module"]
          showcase_images?: Json | null
          showcase_notes?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["template_kind"]
          mime_type?: string | null
          module?: Database["public"]["Enums"]["template_module"]
          showcase_images?: Json | null
          showcase_notes?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      application_status: "empty" | "submitted" | "approved" | "rejected"
      author_roster_status: "draft" | "confirmed"
      method_document_role: "author" | "manager" | "tech_lead" | "expert"
      method_document_status: "pending" | "rejected" | "approved"
      method_status:
        | "in_progress"
        | "pending"
        | "not_started"
        | "completed"
        | "archived"
      photo_status: "empty" | "uploaded" | "pending" | "approved" | "rejected"
      review_comment_role: "expert" | "tech_lead"
      review_comment_status: "pending" | "urged" | "resolved"
      review_opinion_stage: "draft" | "final"
      review_opinion_status: "pending" | "approved"
      review_opinion_uploader_role:
        | "author"
        | "manager"
        | "tech-lead"
        | "expert"
      review_result_type: "company" | "group" | "rejected"
      revision_application_resubmit:
        | "unconfirmed"
        | "need_resubmit"
        | "reuse_original"
      revision_method_status: "empty" | "uploaded" | "editing" | "completed"
      revision_photo_status: "empty" | "reuse_stage2" | "updated"
      template_kind: "file" | "showcase"
      template_module: "method" | "photo" | "application" | "review"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      application_status: ["empty", "submitted", "approved", "rejected"],
      author_roster_status: ["draft", "confirmed"],
      method_document_role: ["author", "manager", "tech_lead", "expert"],
      method_document_status: ["pending", "rejected", "approved"],
      method_status: [
        "in_progress",
        "pending",
        "not_started",
        "completed",
        "archived",
      ],
      photo_status: ["empty", "uploaded", "pending", "approved", "rejected"],
      review_comment_role: ["expert", "tech_lead"],
      review_comment_status: ["pending", "urged", "resolved"],
      review_opinion_stage: ["draft", "final"],
      review_opinion_status: ["pending", "approved"],
      review_opinion_uploader_role: [
        "author",
        "manager",
        "tech-lead",
        "expert",
      ],
      review_result_type: ["company", "group", "rejected"],
      revision_application_resubmit: [
        "unconfirmed",
        "need_resubmit",
        "reuse_original",
      ],
      revision_method_status: ["empty", "uploaded", "editing", "completed"],
      revision_photo_status: ["empty", "reuse_stage2", "updated"],
      template_kind: ["file", "showcase"],
      template_module: ["method", "photo", "application", "review"],
    },
  },
} as const
