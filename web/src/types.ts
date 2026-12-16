export type OrbState = "idle" | "listening" | "thinking" | "speaking";

export interface RedactionTag {
  entity: string;
  tag: string;
}

export interface TraceEvent {
  node: string;
  status: "ok" | "blocked" | "warning";
  duration_ms: number;
  detail: string;
  redactions?: RedactionTag[];
}

export interface SourcePassage {
  document: string;
  section: string;
  content: string;
  citation: string;
  similarity: number;
}

export interface LeaveBalanceData {
  employee_id: string;
  full_name: string;
  annual_total: number;
  annual_used: number;
  annual_remaining: number;
  sick_total: number;
  sick_used: number;
  sick_remaining: number;
  wfh_weekly_limit: number;
}

export interface TicketData {
  ticket_id: string;
  employee_id: string;
  category: string;
  summary: string;
  status: string;
  created_at?: string;
}

export type ChatCard =
  | { type: "leave_balance"; data: LeaveBalanceData }
  | { type: "ticket"; data: TicketData };

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  redactedContent?: string;
  redactions?: RedactionTag[];
  blocked?: boolean;
  sources?: SourcePassage[];
  cards?: ChatCard[];
  channel?: "text" | "voice";
}

export interface PolicyDoc {
  document: string;
  sections: { section: string; content: string }[];
}

export interface EmployeeInfo {
  employee_id: string;
  full_name: string;
  role: string;
  department: string;
}
