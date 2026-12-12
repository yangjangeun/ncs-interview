export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  target_org: string | null;
  target_role: string | null;
  experience_summary: string | null;
  motivation: string | null;
  created_at: string;
  updated_at: string;
};

export type LlmUsageLogRow = {
  id: string;
  user_id: string;
  model: string;
  purpose: string;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_tokens: number | null;
  created_at: string;
};

export type PracticeSessionRow = {
  id: string;
  user_id: string;
  competency_id: string;
  competency_name: string;
  status: 'active' | 'completed';
  max_turns: number;
  created_at: string;
  updated_at: string;
  source_document_id: string | null;
};

export type InterviewScoreDetails = {
  structure: number;
  evidence: number;
  jobRelevance: number;
  publicService: number;
  clarity: number;
  total: number;
};

export type PracticeTurnRow = {
  id: string;
  user_id: string;
  competency_id: string;
  competency_name: string;
  question: string;
  answer: string;
  feedback_summary: string;
  feedback_strengths: string[];
  feedback_improvements: string[];
  follow_up_question: string;
  model: string;
  created_at: string;
  session_id: string | null;
  turn_index: number;
  score_total: number | null;
  score_details: InterviewScoreDetails | null;
  blind_risks: string[];
  revised_answer: string | null;
};

export type SourceDocumentKind =
  | 'resume'
  | 'cover_letter'
  | 'job_posting'
  | 'article'
  | 'bill'
  | 'other';

export type SourceDocumentRow = {
  id: string;
  user_id: string;
  kind: SourceDocumentKind;
  title: string;
  organization: string | null;
  target_role: string | null;
  original_name: string | null;
  storage_path: string | null;
  mime_type: string | null;
  extracted_text: string;
  summary: string | null;
  interview_question: string | null;
  debate_topic: string | null;
  pro_arguments: string[];
  con_arguments: string[];
  created_at: string;
};

export type DebateTurnRow = {
  id: string;
  user_id: string;
  source_document_id: string;
  topic: string;
  stance: 'pro' | 'con';
  argument: string;
  feedback_summary: string;
  strengths: string[];
  improvements: string[];
  counter_argument: string;
  created_at: string;
};

export type DiscussionSessionRow = {
  id: string;
  user_id: string;
  source_document_id: string | null;
  category: string;
  topic: string;
  status: 'active' | 'completed';
  max_user_turns: number;
  created_at: string;
  updated_at: string;
};

export type DiscussionTurnRow = {
  id: string;
  session_id: string;
  user_id: string;
  sequence: number;
  role: 'user' | 'assistant';
  content: string;
  analysis_summary: string | null;
  strengths: string[];
  improvements: string[];
  question_type: string | null;
  created_at: string;
};

export type InterviewPlanItem = {
  question: string;
  competency: string;
  intent: string;
  lookFor: string[];
};

export type InterviewSessionRow = {
  id: string;
  user_id: string;
  source_document_id: string | null;
  organization: string;
  target_role: string;
  interview_type: string;
  interviewer_style: string;
  mode: 'real' | 'practice';
  question_plan: InterviewPlanItem[];
  planned_count: number;
  max_follow_ups: number;
  prep_seconds: number;
  answer_seconds: number;
  status: 'active' | 'completed';
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type InterviewAnswerScores = {
  structure: number;
  evidence: number;
  jobRelevance: number;
  publicService: number;
  clarity: number;
};

export type InterviewAnswerRow = {
  id: string;
  session_id: string;
  user_id: string;
  sequence: number;
  question_index: number;
  kind: 'main' | 'follow_up' | 'retry';
  retry_of: string | null;
  question: string;
  answer: string;
  duration_seconds: number | null;
  metrics: {
    chars: number;
    durationSeconds: number | null;
    charsPerMinute: number | null;
    fillerCount: number;
    sentenceCount: number;
    hasNumbers: boolean;
  };
  score_total: number;
  scores: InterviewAnswerScores;
  rationales: Partial<Record<keyof InterviewAnswerScores, string>>;
  summary: string;
  strengths: string[];
  improvements: string[];
  blind_risks: string[];
  revised_answer: string;
  model_answer_points: string[];
  follow_up_question: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          email?: string | null;
          display_name?: string | null;
          target_org?: string | null;
          target_role?: string | null;
          experience_summary?: string | null;
          motivation?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          email?: string | null;
          display_name?: string | null;
          target_org?: string | null;
          target_role?: string | null;
          experience_summary?: string | null;
          motivation?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      llm_usage_logs: {
        Row: LlmUsageLogRow;
        Insert: {
          id?: string;
          user_id: string;
          model: string;
          purpose: string;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          total_tokens?: number | null;
          created_at?: string;
        };
        Update: {
          model?: string;
          purpose?: string;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          total_tokens?: number | null;
        };
        Relationships: [];
      };
      practice_sessions: {
        Row: PracticeSessionRow;
        Insert: {
          id?: string;
          user_id: string;
          competency_id: string;
          competency_name: string;
          status?: 'active' | 'completed';
          max_turns?: number;
          source_document_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: 'active' | 'completed';
          updated_at?: string;
        };
        Relationships: [];
      };
      practice_turns: {
        Row: PracticeTurnRow;
        Insert: {
          id?: string;
          user_id: string;
          competency_id: string;
          competency_name: string;
          question: string;
          answer: string;
          feedback_summary: string;
          feedback_strengths: string[];
          feedback_improvements: string[];
          follow_up_question: string;
          model: string;
          created_at?: string;
          session_id?: string | null;
          turn_index?: number;
          score_total?: number | null;
          score_details?: InterviewScoreDetails | null;
          blind_risks?: string[];
          revised_answer?: string | null;
        };
        Update: never;
        Relationships: [];
      };
      source_documents: {
        Row: SourceDocumentRow;
        Insert: {
          id?: string;
          user_id: string;
          kind: SourceDocumentKind;
          title: string;
          organization?: string | null;
          target_role?: string | null;
          original_name?: string | null;
          storage_path?: string | null;
          mime_type?: string | null;
          extracted_text: string;
          summary?: string | null;
          interview_question?: string | null;
          debate_topic?: string | null;
          pro_arguments?: string[];
          con_arguments?: string[];
          created_at?: string;
        };
        Update: {
          title?: string;
          organization?: string | null;
          target_role?: string | null;
          summary?: string | null;
          interview_question?: string | null;
          debate_topic?: string | null;
          pro_arguments?: string[];
          con_arguments?: string[];
        };
        Relationships: [];
      };
      debate_turns: {
        Row: DebateTurnRow;
        Insert: {
          id?: string;
          user_id: string;
          source_document_id: string;
          topic: string;
          stance: 'pro' | 'con';
          argument: string;
          feedback_summary: string;
          strengths: string[];
          improvements: string[];
          counter_argument: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      discussion_sessions: {
        Row: DiscussionSessionRow;
        Insert: {
          id?: string;
          user_id: string;
          source_document_id?: string | null;
          category: string;
          topic: string;
          status?: 'active' | 'completed';
          max_user_turns?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: 'active' | 'completed';
          updated_at?: string;
        };
        Relationships: [];
      };
      interview_sessions: {
        Row: InterviewSessionRow;
        Insert: {
          id?: string;
          user_id: string;
          source_document_id?: string | null;
          organization: string;
          target_role: string;
          interview_type: string;
          interviewer_style: string;
          mode: 'real' | 'practice';
          question_plan: InterviewPlanItem[];
          planned_count: number;
          max_follow_ups?: number;
          prep_seconds?: number;
          answer_seconds?: number;
          status?: 'active' | 'completed';
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
        };
        Update: {
          status?: 'active' | 'completed';
          updated_at?: string;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      interview_answers: {
        Row: InterviewAnswerRow;
        Insert: Omit<InterviewAnswerRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      discussion_turns: {
        Row: DiscussionTurnRow;
        Insert: {
          id?: string;
          session_id: string;
          user_id: string;
          sequence: number;
          role: 'user' | 'assistant';
          content: string;
          analysis_summary?: string | null;
          strengths?: string[];
          improvements?: string[];
          question_type?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
