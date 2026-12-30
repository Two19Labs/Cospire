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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          event_type: string
          id: number
          ip: unknown
          meta: NonNullable<Json>
          occurred_at: string
          org_id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: never
          ip?: unknown
          meta?: NonNullable<Json>
          occurred_at?: string
          org_id: number
          user_id: string
        }
        Update: {
          event_type?: string
          id?: never
          ip?: unknown
          meta?: NonNullable<Json>
          occurred_at?: string
          org_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_user_org_fkey"
            columns: ["user_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      ars_attempt_grants: {
        Row: {
          created_at: string
          granted_by: string
          id: number
          org_id: number
          round_id: number
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by: string
          id?: never
          org_id: number
          round_id: number
          student_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string
          id?: never
          org_id?: number
          round_id?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ars_attempt_grants_granter_org_fkey"
            columns: ["granted_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_attempt_grants_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ars_attempt_grants_round_org_fkey"
            columns: ["round_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_rounds"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_attempt_grants_student_org_fkey"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      ars_process_runs: {
        Row: {
          completed_at: string | null
          course_id: number
          created_at: string
          id: number
          org_id: number
          report_released_at: string | null
          round_order: NonNullable<Json>
          started_at: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: number
          created_at?: string
          id?: never
          org_id: number
          report_released_at?: string | null
          round_order?: NonNullable<Json>
          started_at?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          course_id?: number
          created_at?: string
          id?: never
          org_id?: number
          report_released_at?: string | null
          round_order?: NonNullable<Json>
          started_at?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ars_process_runs_course_org_fkey"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_process_runs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ars_process_runs_student_org_fkey"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      ars_report_components: {
        Row: {
          action_plan: string | null
          created_at: string
          development_areas: string | null
          id: number
          metrics: NonNullable<Json>
          next_step: string | null
          org_id: number
          readiness_tag: string | null
          report_id: number
          score: number | null
          strengths: string | null
          template_component_id: number
          timeline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_plan?: string | null
          created_at?: string
          development_areas?: string | null
          id?: never
          metrics?: NonNullable<Json>
          next_step?: string | null
          org_id: number
          readiness_tag?: string | null
          report_id: number
          score?: number | null
          strengths?: string | null
          template_component_id: number
          timeline?: string | null
          updated_at?: string
        }
        Update: {
          action_plan?: string | null
          created_at?: string
          development_areas?: string | null
          id?: never
          metrics?: NonNullable<Json>
          next_step?: string | null
          org_id?: number
          readiness_tag?: string | null
          report_id?: number
          score?: number | null
          strengths?: string | null
          template_component_id?: number
          timeline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ars_report_components_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ars_report_components_report_fkey"
            columns: ["report_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_reports"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_report_components_template_component_fkey"
            columns: ["template_component_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_report_template_components"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      ars_report_template_components: {
        Row: {
          created_at: string
          id: number
          metric_has_notes: boolean
          metric_has_scores: boolean
          metric_label: string
          metric_names: NonNullable<Json>
          org_id: number
          round_id: number | null
          sort_order: number
          template_id: number
          title: string
          updated_at: string
          uses_action_plan: boolean
          uses_development_areas: boolean
          uses_strengths: boolean
          weightage_pct: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          metric_has_notes?: boolean
          metric_has_scores?: boolean
          metric_label?: string
          metric_names?: NonNullable<Json>
          org_id: number
          round_id?: number | null
          sort_order?: number
          template_id: number
          title: string
          updated_at?: string
          uses_action_plan?: boolean
          uses_development_areas?: boolean
          uses_strengths?: boolean
          weightage_pct: number
        }
        Update: {
          created_at?: string
          id?: never
          metric_has_notes?: boolean
          metric_has_scores?: boolean
          metric_label?: string
          metric_names?: NonNullable<Json>
          org_id?: number
          round_id?: number | null
          sort_order?: number
          template_id?: number
          title?: string
          updated_at?: string
          uses_action_plan?: boolean
          uses_development_areas?: boolean
          uses_strengths?: boolean
          weightage_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "ars_report_template_components_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ars_report_template_components_round_fkey"
            columns: ["round_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_rounds"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_report_template_components_template_fkey"
            columns: ["template_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_report_templates"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      ars_report_templates: {
        Row: {
          course_id: number | null
          created_at: string
          id: number
          is_active: boolean
          name: string
          org_id: number
          overall_levels: NonNullable<Json>
          readiness_tags: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id?: number | null
          created_at?: string
          id?: never
          is_active?: boolean
          name: string
          org_id: number
          overall_levels?: NonNullable<Json>
          readiness_tags?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          course_id?: number | null
          created_at?: string
          id?: never
          is_active?: boolean
          name?: string
          org_id?: number
          overall_levels?: NonNullable<Json>
          readiness_tags?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ars_report_templates_course_org_fkey"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_report_templates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      ars_reports: {
        Row: {
          closing_note: string | null
          created_at: string
          id: number
          org_id: number
          overall_level: string | null
          overall_score: number | null
          released_at: string | null
          run_id: number
          status: string
          student_id: string
          template_id: number
          updated_at: string
          written_by: string | null
        }
        ComputedFields: never
        Insert: {
          closing_note?: string | null
          created_at?: string
          id?: never
          org_id: number
          overall_level?: string | null
          overall_score?: number | null
          released_at?: string | null
          run_id: number
          status?: string
          student_id: string
          template_id: number
          updated_at?: string
          written_by?: string | null
        }
        Update: {
          closing_note?: string | null
          created_at?: string
          id?: never
          org_id?: number
          overall_level?: string | null
          overall_score?: number | null
          released_at?: string | null
          run_id?: number
          status?: string
          student_id?: string
          template_id?: number
          updated_at?: string
          written_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ars_reports_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ars_reports_run_fkey"
            columns: ["run_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_process_runs"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_reports_student_org_fkey"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_reports_template_fkey"
            columns: ["template_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_report_templates"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_reports_writer_org_fkey"
            columns: ["written_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      ars_rounds: {
        Row: {
          config: NonNullable<Json>
          course_id: number
          created_at: string
          due_at: string | null
          id: number
          name: string
          opens_at: string | null
          org_id: number
          requires_review: boolean
          sort_order: number
          submission_mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          course_id: number
          created_at?: string
          due_at?: string | null
          id?: never
          name: string
          opens_at?: string | null
          org_id: number
          requires_review?: boolean
          sort_order?: number
          submission_mode: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          course_id?: number
          created_at?: string
          due_at?: string | null
          id?: never
          name?: string
          opens_at?: string | null
          org_id?: number
          requires_review?: boolean
          sort_order?: number
          submission_mode?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ars_rounds_course_org_fkey"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_rounds_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      ars_submissions: {
        Row: {
          answer: NonNullable<Json>
          attempt_no: number
          created_at: string
          file_path: string | null
          id: number
          org_id: number
          reviewed_at: string | null
          reviewed_by: string | null
          round_id: number
          run_id: number
          status: string
          student_id: string
          submitted_at: string | null
          submitted_late: boolean | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: NonNullable<Json>
          attempt_no?: number
          created_at?: string
          file_path?: string | null
          id?: never
          org_id: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          round_id: number
          run_id: number
          status?: string
          student_id: string
          submitted_at?: string | null
          submitted_late?: boolean | null
          updated_at?: string
        }
        Update: {
          answer?: NonNullable<Json>
          attempt_no?: number
          created_at?: string
          file_path?: string | null
          id?: never
          org_id?: number
          reviewed_at?: string | null
          reviewed_by?: string | null
          round_id?: number
          run_id?: number
          status?: string
          student_id?: string
          submitted_at?: string | null
          submitted_late?: boolean | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ars_submissions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ars_submissions_reviewer_org_fkey"
            columns: ["reviewed_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_submissions_round_org_fkey"
            columns: ["round_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_rounds"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_submissions_run_org_fkey"
            columns: ["run_id", "org_id"]
            isOneToOne: false
            referencedRelation: "ars_process_runs"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "ars_submissions_student_org_fkey"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      attempt_requests: {
        Row: {
          course_id: number | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: number
          mock_id: number
          org_id: number
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: never
          mock_id: number
          org_id: number
          status?: string
          student_id: string
        }
        Update: {
          course_id?: number | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: never
          mock_id?: number
          org_id?: number
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attempt_requests_course_fk"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "attempt_requests_decided_by_fk"
            columns: ["decided_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "attempt_requests_mock_fk"
            columns: ["mock_id", "org_id"]
            isOneToOne: false
            referencedRelation: "mocks"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "attempt_requests_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attempt_requests_student_fk"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      attempt_responses: {
        Row: {
          answer: Json | null
          attempt_id: number
          created_at: string
          id: number
          is_correct: boolean | null
          marked_for_review: boolean
          marks_awarded: number | null
          question_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer?: Json | null
          attempt_id: number
          created_at?: string
          id?: never
          is_correct?: boolean | null
          marked_for_review?: boolean
          marks_awarded?: number | null
          question_id: number
          updated_at?: string
        }
        Update: {
          answer?: Json | null
          attempt_id?: number
          created_at?: string
          id?: never
          is_correct?: boolean | null
          marked_for_review?: boolean
          marks_awarded?: number | null
          question_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attempt_responses_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attempt_responses_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      attempt_sections: {
        Row: {
          attempt_id: number
          created_at: string
          id: number
          mock_section_id: number
          started_at: string
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_id: number
          created_at?: string
          id?: never
          mock_section_id: number
          started_at?: string
          submitted_at?: string | null
        }
        Update: {
          attempt_id?: number
          created_at?: string
          id?: never
          mock_section_id?: number
          started_at?: string
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attempt_sections_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attempt_sections_mock_section_id_fkey"
            columns: ["mock_section_id"]
            isOneToOne: false
            referencedRelation: "mock_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      attempts: {
        Row: {
          course_id: number | null
          created_at: string
          id: number
          mock_id: number
          org_id: number
          proctored: boolean
          score: number | null
          started_at: string
          status: string
          student_id: string
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id?: number | null
          created_at?: string
          id?: never
          mock_id: number
          org_id: number
          proctored?: boolean
          score?: number | null
          started_at?: string
          status?: string
          student_id: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Update: {
          course_id?: number | null
          created_at?: string
          id?: never
          mock_id?: number
          org_id?: number
          proctored?: boolean
          score?: number | null
          started_at?: string
          status?: string
          student_id?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attempts_course_fk"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "attempts_mock_fk"
            columns: ["mock_id", "org_id"]
            isOneToOne: false
            referencedRelation: "mocks"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "attempts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attempts_student_fk"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      class_ratings: {
        Row: {
          comment: string | null
          course_id: number
          created_at: string
          item_id: number
          org_id: number
          stars: number
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          course_id: number
          created_at?: string
          item_id: number
          org_id: number
          stars: number
          student_id: string
          updated_at?: string
        }
        Update: {
          comment?: string | null
          course_id?: number
          created_at?: string
          item_id?: number
          org_id?: number
          stars?: number
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_ratings_course_fk"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "class_ratings_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "curriculum_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_ratings_student_fk"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      content_access: {
        Row: {
          created_at: string
          granted_by: string
          id: number
          org_id: number
          resource_id: number
          resource_type: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by: string
          id?: never
          org_id: number
          resource_id: number
          resource_type: string
          student_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string
          id?: never
          org_id?: number
          resource_id?: number
          resource_type?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_access_granter_org_fkey"
            columns: ["granted_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "content_access_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_access_student_org_fkey"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      course_schedules: {
        Row: {
          course_id: number
          file_name: string | null
          file_path: string | null
          org_id: number
          table_text: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          course_id: number
          file_name?: string | null
          file_path?: string | null
          org_id: number
          table_text?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          course_id?: number
          file_name?: string | null
          file_path?: string | null
          org_id?: number
          table_text?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_schedules_course_fk"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "course_schedules_updated_by_fk"
            columns: ["updated_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      courses: {
        Row: {
          created_at: string
          id: number
          kind: string
          logo_path: string | null
          org_id: number
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          kind?: string
          logo_path?: string | null
          org_id: number
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          kind?: string
          logo_path?: string | null
          org_id?: number
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_items: {
        Row: {
          body: string | null
          created_at: string
          gating: string
          id: number
          module_id: number | null
          org_id: number
          ref_id: number | null
          section_id: number | null
          sort_order: number
          title: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          gating?: string
          id?: never
          module_id?: number | null
          org_id: number
          ref_id?: number | null
          section_id?: number | null
          sort_order?: number
          title?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          gating?: string
          id?: never
          module_id?: number | null
          org_id?: number
          ref_id?: number | null
          section_id?: number | null
          sort_order?: number
          title?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_items_module_fk"
            columns: ["module_id", "org_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "curriculum_items_section_fk"
            columns: ["section_id", "org_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      deletion_cleanups: {
        Row: {
          created_at: string
          id: number
          last_error: string | null
          org_id: number
          requested_by: string | null
          resource_label: string
          resource_type: string
          status: string
          target: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          last_error?: string | null
          org_id: number
          requested_by?: string | null
          resource_label: string
          resource_type: string
          status?: string
          target: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          last_error?: string | null
          org_id?: number
          requested_by?: string | null
          resource_label?: string
          resource_type?: string
          status?: string
          target?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deletion_cleanups_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deletion_cleanups_requested_by_fk"
            columns: ["requested_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      document_folders: {
        Row: {
          created_at: string
          name: string
          org_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          org_id: number
        }
        Update: {
          created_at?: string
          name?: string
          org_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_folders_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          folder: string
          id: number
          org_id: number
          storage_path: string
          title: string
          updated_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          folder?: string
          id?: never
          org_id: number
          storage_path: string
          title: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          folder?: string
          id?: never
          org_id?: number
          storage_path?: string
          title?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploader_org_fkey"
            columns: ["uploaded_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      essay_marks: {
        Row: {
          attempt_id: number
          created_at: string
          id: number
          marked_at: string
          marked_by: string
          marks: number
          org_id: number
          question_id: number
        }
        ComputedFields: never
        Insert: {
          attempt_id: number
          created_at?: string
          id?: never
          marked_at?: string
          marked_by: string
          marks: number
          org_id: number
          question_id: number
        }
        Update: {
          attempt_id?: number
          created_at?: string
          id?: never
          marked_at?: string
          marked_by?: string
          marks?: number
          org_id?: number
          question_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "essay_marks_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "essay_marks_marker_fk"
            columns: ["marked_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "essay_marks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "essay_marks_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_thoughts: {
        Row: {
          author_name: string | null
          body: string
          created_at: string
          id: number
          replied_at: string | null
          reply: string | null
          screenshots: string[]
          status: string
          title: string
          urgent: boolean
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          body: string
          created_at?: string
          id?: never
          replied_at?: string | null
          reply?: string | null
          screenshots?: string[]
          status?: string
          title: string
          urgent?: boolean
        }
        Update: {
          author_name?: string | null
          body?: string
          created_at?: string
          id?: never
          replied_at?: string | null
          reply?: string | null
          screenshots?: string[]
          status?: string
          title?: string
          urgent?: boolean
        }
        Relationships: []
      }
      item_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          course_id: number
          created_at: string
          item_id: number
          last_position: number | null
          org_id: number
          percent: number
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          course_id: number
          created_at?: string
          item_id: number
          last_position?: number | null
          org_id: number
          percent?: number
          student_id: string
          updated_at?: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          course_id?: number
          created_at?: string
          item_id?: number
          last_position?: number | null
          org_id?: number
          percent?: number
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_progress_course_fk"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "item_progress_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "curriculum_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_progress_student_fk"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      mentor_assignments: {
        Row: {
          assigned_by: string
          created_at: string
          id: number
          mentor_id: string
          org_id: number
          student_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          created_at?: string
          id?: never
          mentor_id: string
          org_id: number
          student_id: string
        }
        Update: {
          assigned_by?: string
          created_at?: string
          id?: never
          mentor_id?: string
          org_id?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_assignments_assigner_org_fkey"
            columns: ["assigned_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "mentor_assignments_mentor_org_fkey"
            columns: ["mentor_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "mentor_assignments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentor_assignments_student_org_fkey"
            columns: ["student_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      mock_messages: {
        Row: {
          body: string
          mock_id: number
          org_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          mock_id: number
          org_id: number
          updated_at?: string
        }
        Update: {
          body?: string
          mock_id?: number
          org_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mock_messages_mock_fk"
            columns: ["mock_id", "org_id"]
            isOneToOne: false
            referencedRelation: "mocks"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      mock_questions: {
        Row: {
          created_at: string
          mock_id: number
          mock_section_id: number
          org_id: number
          question_id: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          mock_id: number
          mock_section_id: number
          org_id: number
          question_id: number
          sort_order: number
        }
        Update: {
          created_at?: string
          mock_id?: number
          mock_section_id?: number
          org_id?: number
          question_id?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "mock_questions_question_fk"
            columns: ["question_id", "org_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "mock_questions_section_fk"
            columns: ["mock_section_id", "mock_id", "org_id"]
            isOneToOne: false
            referencedRelation: "mock_sections"
            referencedColumns: ["id", "mock_id", "org_id"]
          },
        ]
      }
      mock_sections: {
        Row: {
          created_at: string
          duration_minutes: number | null
          id: number
          marks: number | null
          mock_id: number
          org_id: number
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minutes?: number | null
          id?: never
          marks?: number | null
          mock_id: number
          org_id: number
          sort_order: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number | null
          id?: never
          marks?: number | null
          mock_id?: number
          org_id?: number
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mock_sections_mock_fk"
            columns: ["mock_id", "org_id"]
            isOneToOne: false
            referencedRelation: "mocks"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      mocks: {
        Row: {
          allow_mobile: boolean
          created_at: string
          created_by: string | null
          duration_minutes: number
          id: number
          import_batch_id: string | null
          instructions: string
          is_topic_test: boolean
          max_attempts: number
          negative_marking: number
          negative_marking_types: string[]
          opens_at: string | null
          org_id: number
          proctoring_enabled: boolean
          status: string
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          allow_mobile?: boolean
          created_at?: string
          created_by?: string | null
          duration_minutes: number
          id?: never
          import_batch_id?: string | null
          instructions?: string
          is_topic_test?: boolean
          max_attempts?: number
          negative_marking?: number
          negative_marking_types?: string[]
          opens_at?: string | null
          org_id: number
          proctoring_enabled?: boolean
          status?: string
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allow_mobile?: boolean
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          id?: never
          import_batch_id?: string | null
          instructions?: string
          is_topic_test?: boolean
          max_attempts?: number
          negative_marking?: number
          negative_marking_types?: string[]
          opens_at?: string | null
          org_id?: number
          proctoring_enabled?: boolean
          status?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mocks_created_by_fk"
            columns: ["created_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "mocks_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mocks_updated_by_fk"
            columns: ["updated_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      modules: {
        Row: {
          created_at: string
          id: number
          org_id: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          org_id: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          org_id?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modules_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      orgs: {
        Row: {
          created_at: string
          id: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      proctor_events: {
        Row: {
          attempt_id: number
          event_type: string
          id: number
          occurred_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_id: number
          event_type: string
          id?: never
          occurred_at?: string
        }
        Update: {
          attempt_id?: number
          event_type?: string
          id?: never
          occurred_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "proctor_events_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          org_id: number
          role: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id: string
          name: string
          org_id: number
          role: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          org_id?: number
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      question_import_sources: {
        Row: {
          batch_id: string
          created_at: string
          document_text: string
          org_id: number
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          document_text: string
          org_id: number
        }
        Update: {
          batch_id?: string
          created_at?: string
          document_text?: string
          org_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "question_import_sources_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      question_imports: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          id: number
          org_id: number
          parsed: Json | null
          position: number
          problems: string[]
          question_id: number | null
          raw: NonNullable<Json>
          reviewed_at: string | null
          reviewed_by: string | null
          source_ref: string | null
          source_type: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          id?: never
          org_id: number
          parsed?: Json | null
          position: number
          problems?: string[]
          question_id?: number | null
          raw: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_ref?: string | null
          source_type?: string
          status?: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          id?: never
          org_id?: number
          parsed?: Json | null
          position?: number
          problems?: string[]
          question_id?: number | null
          raw?: NonNullable<Json>
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_ref?: string | null
          source_type?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_imports_created_by_fk"
            columns: ["created_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "question_imports_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_imports_question_fk"
            columns: ["question_id", "org_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "question_imports_reviewed_by_fk"
            columns: ["reviewed_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      question_keys: {
        Row: {
          correct_answer: Json | null
          created_at: string
          org_id: number
          question_id: number
          solution: string | null
          solution_images: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          correct_answer?: Json | null
          created_at?: string
          org_id: number
          question_id: number
          solution?: string | null
          solution_images?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          correct_answer?: Json | null
          created_at?: string
          org_id?: number
          question_id?: number
          solution?: string | null
          solution_images?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "question_keys_question_fk"
            columns: ["question_id", "org_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "question_keys_updated_by_fk"
            columns: ["updated_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      question_sections: {
        Row: {
          created_at: string
          id: number
          name: string
          org_id: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          name: string
          org_id: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: never
          name?: string
          org_id?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_sections_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          archived_at: string | null
          body: string
          body_key: string | null
          created_at: string
          created_by: string | null
          difficulty: string
          id: number
          images: NonNullable<Json>
          marks: number
          options: NonNullable<Json>
          org_id: number
          parent_id: number | null
          section_id: number
          topic: string
          type: string
          updated_at: string
          updated_by: string | null
          word_limit: number | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          body: string
          body_key?: never
          created_at?: string
          created_by?: string | null
          difficulty: string
          id?: never
          images?: NonNullable<Json>
          marks: number
          options?: NonNullable<Json>
          org_id: number
          parent_id?: number | null
          section_id: number
          topic: string
          type: string
          updated_at?: string
          updated_by?: string | null
          word_limit?: number | null
        }
        Update: {
          archived_at?: string | null
          body?: string
          body_key?: never
          created_at?: string
          created_by?: string | null
          difficulty?: string
          id?: never
          images?: NonNullable<Json>
          marks?: number
          options?: NonNullable<Json>
          org_id?: number
          parent_id?: number | null
          section_id?: number
          topic?: string
          type?: string
          updated_at?: string
          updated_by?: string | null
          word_limit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "questions_created_by_fk"
            columns: ["created_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "questions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_parent_fk"
            columns: ["parent_id", "org_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "questions_section_fk"
            columns: ["section_id", "org_id"]
            isOneToOne: false
            referencedRelation: "question_sections"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "questions_updated_by_fk"
            columns: ["updated_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      rescore_events: {
        Row: {
          attempts_affected: number
          changed_by: string | null
          id: number
          occurred_at: string
          org_id: number
          question_id: number
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          attempts_affected?: number
          changed_by?: string | null
          id?: never
          occurred_at?: string
          org_id: number
          question_id: number
          reason?: string | null
        }
        Update: {
          attempts_affected?: number
          changed_by?: string | null
          id?: never
          occurred_at?: string
          org_id?: number
          question_id?: number
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rescore_events_changed_by_fk"
            columns: ["changed_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "rescore_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rescore_events_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      section_modules: {
        Row: {
          created_at: string
          module_id: number
          org_id: number
          section_id: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          module_id: number
          org_id: number
          section_id: number
          sort_order?: number
        }
        Update: {
          created_at?: string
          module_id?: number
          org_id?: number
          section_id?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "section_modules_module_fk"
            columns: ["module_id", "org_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "section_modules_section_fk"
            columns: ["section_id", "org_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      sections: {
        Row: {
          course_id: number
          created_at: string
          id: number
          kind: string
          org_id: number
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: number
          created_at?: string
          id?: never
          kind?: string
          org_id: number
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: number
          created_at?: string
          id?: never
          kind?: string
          org_id?: number
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sections_course_fk"
            columns: ["course_id", "org_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      support_reports: {
        Row: {
          comment: string
          created_at: string
          id: number
          kind: string
          org_id: number
          page: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment: string
          created_at?: string
          id?: never
          kind: string
          org_id: number
          page: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          comment?: string
          created_at?: string
          id?: never
          kind?: string
          org_id?: number
          page?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_reports_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_reports_reporter_org_fkey"
            columns: ["reporter_id", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "support_reports_resolver_org_fkey"
            columns: ["resolved_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      videos: {
        Row: {
          created_at: string
          created_by: string
          duration_seconds: number | null
          id: number
          org_id: number
          status: string
          title: string
          updated_at: string
          vdocipher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          duration_seconds?: number | null
          id?: never
          org_id: number
          status?: string
          title: string
          updated_at?: string
          vdocipher_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          duration_seconds?: number | null
          id?: never
          org_id?: number
          status?: string
          title?: string
          updated_at?: string
          vdocipher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_creator_org_fkey"
            columns: ["created_by", "org_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "videos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "orgs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_question_import: {
        Args: {
          p_body: string
          p_correct_answer: Json
          p_difficulty: string
          p_images: Json
          p_import_id: number
          p_marks: number
          p_options: Json
          p_parent_id: number
          p_section_id: number
          p_solution: string
          p_solution_images?: Json
          p_topic: string
          p_type: string
        }
        Returns: number
      }
      approve_question_import_into: {
        Args: {
          p_body: string
          p_correct_answer: Json
          p_difficulty: string
          p_images: Json
          p_import_id: number
          p_marks: number
          p_options: Json
          p_parent_id: number
          p_question_id: number
          p_section_id: number
          p_solution: string
          p_solution_images?: Json
          p_topic: string
          p_type: string
        }
        Returns: number
      }
      attempt_outline: {
        Args: { p_attempt_id: number }
        Returns: {
          mock_section_id: number
          parent_id: number
          question_id: number
          question_type: string
          sort_order: number
        }[]
      }
      content_delete_preview: {
        Args: { p_id: number; p_type: string }
        Returns: Json
      }
      delete_content: {
        Args: { p_confirm_name: string; p_id: number; p_type: string }
        Returns: Json
      }
      find_question_matches: {
        Args: { p_bodies: string[]; p_threshold?: number }
        Returns: {
          input_index: number
          match_kind: string
          match_ref: number
          same_text: boolean
          similarity: number
        }[]
      }
      list_class_ratings: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          class_title: string
          comment: string
          course_title: string
          rated_at: string
          stars: number
          student_email: string
          student_name: string
          total: number
        }[]
      }
      list_practice_progress: {
        Args: { p_limit: number; p_offset: number }
        Returns: {
          course_id: number
          course_title: string
          mock_id: number
          module_title: string
          students: Json
          title: string
          total: number
        }[]
      }
      list_schedule_courses: {
        Args: Record<PropertyKey, never>
        Returns: {
          course_id: number
          title: string
        }[]
      }
      merge_question_sections: {
        Args: { p_from: number; p_into: number }
        Returns: number
      }
      merge_question_topics: {
        Args: { p_from: string[]; p_into: string; p_section: number }
        Returns: number
      }
      mock_list_counts: {
        Args: { p_mock_ids: number[] }
        Returns: {
          attempt_count: number
          mock_id: number
          question_count: number
          section_count: number
        }[]
      }
      question_topic_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          listed: number
          questions: number
          section_id: number
          topic: string
        }[]
      }
      questions_nobody_right: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          last_answered: string
          question_id: number
          students: number
        }[]
      }
      record_activity: {
        Args: {
          p_event_type: string
          p_ip: unknown
          p_meta?: Json
          p_user_id: string
        }
        Returns: undefined
      }
      save_imported_mock: {
        Args: {
          p_allow_mobile: boolean
          p_batch_id: string
          p_duration_minutes: number
          p_instructions: string
          p_max_attempts: number
          p_negative_marking: number
          p_negative_marking_types: string[]
          p_proctoring_enabled: boolean
          p_sections: Json
          p_title: string
        }
        Returns: number
      }
      save_mock: {
        Args: {
          p_allow_mobile: boolean
          p_duration_minutes: number
          p_instructions: string
          p_max_attempts: number
          p_mock_id: number
          p_negative_marking: number
          p_negative_marking_types: string[]
          p_proctoring_enabled: boolean
          p_sections: Json
          p_title: string
        }
        Returns: number
      }
      save_question: {
        Args: {
          p_body: string
          p_correct_answer: Json
          p_difficulty: string
          p_images: Json
          p_marks: number
          p_options: Json
          p_parent_id: number
          p_question_id: number
          p_section_id: number
          p_solution: string
          p_solution_images?: Json
          p_topic: string
          p_type: string
          p_word_limit?: number
        }
        Returns: number
      }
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
