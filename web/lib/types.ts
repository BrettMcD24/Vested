export type Role = "vested_admin" | "business_manager" | "pastor";

export interface DemoUser {
  id: number;
  name: string;
  role: Role;
  parish_id: number | null;
  parish_name: string | null;
}

export interface WeekTask {
  id: number;
  donor_id: number;
  household: string;
  reason: string;
  due_on: string;
  overdue: boolean;
  preferred_contact: string;
  phone: string;
  anonymous: boolean;
  letter_id: number | null;
  letter_status: "draft" | "approved" | "sent" | null;
  letter_delivery: "mail" | "email" | null;
  rule: string;
  occasion_on: string | null;
  done?: boolean;
  completed_on?: string | null;
}

export interface Occasion {
  date: string;
  kind: "birthday" | "anniversary";
  donor_id: number;
  household: string;
}

export interface RosterRow {
  donor_id: number;
  household: string;
  anonymous: boolean;
  fund: string | null;
  stage: string;
  documented_on: string | null;
}

// Parish view: counts and dates only, never dollar figures.
export interface ParishDashboard {
  parish: { id: number; name: string; slug: string; town: string; diocese: string; households: number; pastor_name: string };
  today: string;
  week_start: string;
  week_end: string;
  is_current_week: boolean;
  this_week: { rule: string; label: string; tasks: WeekTask[] }[];
  done_this_week: WeekTask[];
  summary: { done: number; total: number; attention: number; ready: number; with_pastor: number };
  occasions: Occasion[];
  this_week_count: number;
  overdue_count: number;
  stats: {
    legacy_households: number;
    legacy_members: number;
    took_language: number;
    acted: number;
    received_gifts: number;
    letters_to_sign: number;
    letters_to_mail: number;
  };
  stages: { stage: string; count: number }[];
  funds: { fund: string; gifts: number }[];
  legacy_roster: RosterRow[];
  member_timeline: { date: string; members: number }[];
  recent_activity: { date: string; household: string; kind: string; note: string }[];
  campaign: {
    legacy_sunday: string;
    will_crafting_sunday: string | null;
    households_reached: number;
    stopped_at_table: number;
    took_language: number;
    acted: number;
    told_parish: number;
  } | null;
}

export interface Letter {
  id: number;
  kind: string;
  kind_label: string;
  status: "draft" | "approved" | "sent";
  subject: string;
  body: string;
  delivery: "mail" | "email";
  drafted_on: string;
  approved_on: string | null;
  sent_on: string | null;
  due_on: string | null;
  automatic: boolean;
  batch_id: number | null;
  batch_title: string | null;
  donor_id: number;
  household: string;
  address: string;
  email: string;
  anonymous: boolean;
  parish_name: string;
  parish_town: string;
}

export interface LetterTemplate {
  key: string;
  label: string;
  subject: string;
  body: string;
}

export interface DonorRow {
  id: number;
  household: string;
  first_names: string;
  address: string;
  birthday: string | null;
  anniversary: string | null;
  member_since: string | null;
  last_contact: string | null;
  phone: string;
  email: string;
  preferred_contact: string;
  anonymous: boolean;
  stage: string | null;
  gift_type: string | null;
  percent: number | null;
  fund: string | null;
  est_amount?: number | null; // Vested team only
  received_amount?: number | null; // Vested team only
}

export interface Fund {
  id: number;
  name: string;
  preferred_use_text?: string;
}

export interface DonorDetail {
  id: number;
  parish_id: number;
  household_name: string;
  first_names: string;
  address: string;
  phone: string;
  email: string;
  birthday: string | null;
  anniversary: string | null;
  preferred_contact: string;
  anonymous: boolean;
  attorney: string;
  notes: string;
  can_edit: boolean;
  show_amounts: boolean;
  intentions: {
    id: number;
    type: string;
    percent: number | null;
    fund_id: number | null;
    fund: string | null;
    stage: string;
    documented_on: string | null;
    source: string;
    est_amount?: number | null;
    received_amount?: number | null;
    received_on?: string | null;
  }[];
  timeline: { id: number; date: string; kind: string; note: string; by: string | null }[];
  open_tasks: { id: number; reason: string; due_on: string; overdue: boolean }[];
  letters?: { id: number; kind: string; subject: string; status: "draft" | "approved" | "sent"; delivery: "mail" | "email";
    task_id: number | null; sent_on: string | null; drafted_on: string | null }[];
  life_events: { id: number; kind: string; date: string; note: string }[];
}

export interface AdminParishRow {
  id: number;
  name: string;
  slug: string;
  town: string;
  diocese: string;
  households: number;
  size_rank: number | null;
  pastor_name: string;
  stage: string;
  next_step: string;
  next_step_date: string | null;
  last_contact: string | null;
  fee_total: number;
  fee_paid: number;
  fee_installments_paid: number;
  fee_installments: number;
  subscription: string | null;
  overdue_tasks: number;
  legacy_members: number;
  estimated_gifts: number;
  received_gifts: number;
  received_count: number;
  legacy_sunday: string | null;
  lost_reason: string;
}

export interface AdminDashboard {
  today: string;
  stats: {
    parishes_in_pipeline: number;
    signed_this_year: number;
    active_subscriptions: number;
    mrr: number;
    fees_outstanding: number;
    parishes_with_overdue: number;
    legacy_members: number;
    estimated_gifts: number;
    received_gifts: number;
  };
  pipeline: { stage: string; count: number }[];
  parishes: AdminParishRow[];
}

export interface LegacyPageData {
  parish: { name: string; town: string; diocese: string; pastor_name: string };
  bequest_language: { key: string; label: string; text: string }[];
  flexibility_clause: string;
  beneficiary_designation: { name: string; tax_id: string; address: string };
  funds: Fund[];
}
