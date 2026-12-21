export interface User {
  id: number;
  name: string;
  email: string;
}

export interface ResumeSection {
  id?: number;
  key: string;
  label: string;
  content: string;
  order_index: number;
}

export interface Resume {
  id: number;
  title: string;
  original_filename: string;
  file_type: string;
  raw_text: string;
  parsed_json: any;
  sections: ResumeSection[];
  created_at?: string;
  updated_at?: string;
  latest_score?: number | null;
}

export interface AnalysisReport {
  id: number;
  resume_id: number;
  overall_score: number;
  section_scores: Record<string, number>;
  strengths: string[];
  weaknesses: string[];
  recommendations: { section: string; priority: string; text: string; reason: string }[];
  ats_report: any;
  heatmap: HeatmapItem[];
  quality_issues: QualityIssue[];
  score_explanations: Record<string, any>;
  created_at: string;
}

export interface HeatmapItem {
  section_key: string;
  label: string;
  status: 'strong' | 'moderate' | 'weak' | 'missing';
  score: number;
  preview: string;
  issues: string[];
  suggestion: string;
}

export interface QualityIssue {
  type: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
  suggestion: string;
  evidence: string;
}
