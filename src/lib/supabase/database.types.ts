
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "analyses": {
                  Row: {
                    "created_at": string,"gaps": NonNullable<Json>,"id": string,"matches": NonNullable<Json>,"recommendation": string,"run_id": string,"uncertainties": NonNullable<Json>,"user_id": string,"vacancy_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"gaps"?: NonNullable<Json>,"id"?: string,"matches"?: NonNullable<Json>,"recommendation": string,"run_id": string,"uncertainties"?: NonNullable<Json>,"user_id": string,"vacancy_id": string
                  }
                  Update: {
                    "created_at"?: string,"gaps"?: NonNullable<Json>,"id"?: string,"matches"?: NonNullable<Json>,"recommendation"?: string,"run_id"?: string,"uncertainties"?: NonNullable<Json>,"user_id"?: string,"vacancy_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "analyses_run_id_user_id_fkey"
      columns: ["run_id","user_id"]
isOneToOne: false
      referencedRelation: "runs"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "analyses_vacancy_id_user_id_fkey"
      columns: ["vacancy_id","user_id"]
isOneToOne: false
      referencedRelation: "vacancies"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"profile_items": {
                  Row: {
                    "confirmed_at": string | null,"created_at": string,"details": string,"ended_on": string | null,"id": string,"kind": string,"started_on": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"created_at"?: string,"details"?: string,"ended_on"?: string | null,"id"?: string,"kind": string,"started_on"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "confirmed_at"?: string | null,"created_at"?: string,"details"?: string,"ended_on"?: string | null,"id"?: string,"kind"?: string,"started_on"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"runs": {
                  Row: {
                    "analyzed_count": number,"claimed_count": number,"failed_count": number,"finished_at": string | null,"id": string,"started_at": string,"status": string,"trigger": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "analyzed_count"?: number,"claimed_count"?: number,"failed_count"?: number,"finished_at"?: string | null,"id"?: string,"started_at"?: string,"status"?: string,"trigger": string,"user_id": string
                  }
                  Update: {
                    "analyzed_count"?: number,"claimed_count"?: number,"failed_count"?: number,"finished_at"?: string | null,"id"?: string,"started_at"?: string,"status"?: string,"trigger"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"search_criteria": {
                  Row: {
                    "avoid": string,"location": string,"pay": string,"roles": (string)[],"updated_at": string,"user_id": string,"work_formats": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "avoid"?: string,"location"?: string,"pay"?: string,"roles": (string)[],"updated_at"?: string,"user_id": string,"work_formats"?: (string)[]
                  }
                  Update: {
                    "avoid"?: string,"location"?: string,"pay"?: string,"roles"?: (string)[],"updated_at"?: string,"user_id"?: string,"work_formats"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                },"searches": {
                  Row: {
                    "added_count": number,"djinni_calls": number,"id": string,"started_at": string,"trigger": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_count"?: number,"djinni_calls"?: number,"id"?: string,"started_at"?: string,"trigger": string,"user_id": string
                  }
                  Update: {
                    "added_count"?: number,"djinni_calls"?: number,"id"?: string,"started_at"?: string,"trigger"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"vacancies": {
                  Row: {
                    "address_key": string | null,"attempts": number,"claim_expires_at": string | null,"claimed_by_run_id": string | null,"company": string | null,"created_at": string,"decided_at": string | null,"decision": string | null,"decision_reason": string | null,"description": string,"id": string,"location": string | null,"pay": string | null,"refused_saves": number,"search_id": string | null,"source": string,"status": string,"title": string,"url": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_key"?: never,"attempts"?: number,"claim_expires_at"?: string | null,"claimed_by_run_id"?: string | null,"company"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decision"?: string | null,"decision_reason"?: string | null,"description": string,"id"?: string,"location"?: string | null,"pay"?: string | null,"refused_saves"?: number,"search_id"?: string | null,"source"?: string,"status"?: string,"title": string,"url"?: string | null,"user_id": string
                  }
                  Update: {
                    "address_key"?: never,"attempts"?: number,"claim_expires_at"?: string | null,"claimed_by_run_id"?: string | null,"company"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decision"?: string | null,"decision_reason"?: string | null,"description"?: string,"id"?: string,"location"?: string | null,"pay"?: string | null,"refused_saves"?: number,"search_id"?: string | null,"source"?: string,"status"?: string,"title"?: string,"url"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vacancies_claimed_by_run_id_user_id_fkey"
      columns: ["claimed_by_run_id","user_id"]
isOneToOne: false
      referencedRelation: "runs"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "vacancies_search_id_user_id_fkey"
      columns: ["search_id","user_id"]
isOneToOne: false
      referencedRelation: "searches"
      referencedColumns: ["id","user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_own_vacancy":
{ Args: { "p_company"?: string,"p_description": string,"p_location"?: string,"p_pay"?: string,"p_title": string,"p_url"?: string }; Returns: Json
                           },
"add_vacancy":
{ Args: { "p_company"?: string,"p_description": string,"p_location"?: string,"p_pay"?: string,"p_search_id": string,"p_title": string,"p_url": string }; Returns: Json
                           },
"claim_vacancies":
{ Args: { "p_limit": number,"p_trigger": string }; Returns: Json
                           },
"count_djinni_call":
{ Args: { "p_search_id": string }; Returns: Json
                           },
"decide_vacancy":
{ Args: { "p_decision"?: string,"p_id": string,"p_reason"?: string }; Returns: Json
                           },
"delete_profile_item":
{ Args: { "p_id": string }; Returns: Json
                           },
"find_known_vacancy":
{ Args: { "p_company": string,"p_title": string,"p_url": string }; Returns: string
                           },
"refuse_analysis":
{ Args: { "p_run_id": string,"p_vacancy_id": string }; Returns: number
                           },
"request_analysis":
{ Args: { "p_id": string }; Returns: Json
                           },
"save_analysis":
{ Args: { "p_gaps": Json,"p_matches": Json,"p_recommendation": string,"p_run_id": string,"p_uncertainties": Json,"p_vacancy_id": string }; Returns: Json
                           },
"save_profile_item":
{ Args: { "p_details": string,"p_ended_on"?: string,"p_id"?: string,"p_kind": string,"p_started_on"?: string,"p_title": string }; Returns: Json
                           },
"save_search_criteria":
{ Args: { "p_avoid"?: string,"p_location"?: string,"p_pay"?: string,"p_roles": (string)[],"p_work_formats"?: (string)[] }; Returns: Json
                           },
"start_search":
{ Args: { "p_trigger": string }; Returns: Json
                           },
"vacancy_address_key":
{ Args: { "url": string }; Returns: string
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
