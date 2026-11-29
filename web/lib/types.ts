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
}

export interface ParishDashboard {
  parish: { id: number; name: string; town: string; diocese: string; households: number; pastor_name: string };
  today: string;
  this_week: { rule: string; label: string; tasks: WeekTask[] }[];
  this_week_count: number;
  overdue_count: number;
  stats: {
    legacy_households: number;
    legacy_members: number;
    documented_gifts: number;
    estimated_future_gifts: number;
    unestimated_gifts: number;
    received_gifts: number;
  };
  stages: { stage: string; count: number }[];
  funds: { fund: string; gifts: number; estimated: number }[];
  legacy_roster: RosterRow[];
  recent_activity: { date: string; household: string; kind: string; note: string }[];
  campaign: {
    first_weekend: string;
    second_weekend: string | null;
    households_reached: number;
    cards: number;
    meetings: number;
    documented_gifts: number;
  } | null;
}

export interface DonorRow {
  id: number;
  household: string;
  phone: string;
  email: string;
  preferred_contact: string;
  anonymous: boolean;
  stage: string | null;
  gift_type: string | null;
  est_amount: number | null;
  percent: number | null;
  fund: string | null;
}

export interface AdminParishRow {
  id: number;
  name: string;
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
  documented_gifts: number | null;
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
  };
  pipeline: { stage: string; count: number }[];
  parishes: AdminParishRow[];
}

export interface RosterRow {
  donor_id: number;
  household: string;
  anonymous: boolean;
  fund: string | null;
  stage: string;
  documented_on: string | null;
}

export interface Fund {
  id: number;
  name: string;
  preferred_use_text: string;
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
  intentions: {
    id: number;
    type: string;
    est_amount: number | null;
    percent: number | null;
    fund_id: number | null;
    fund: string | null;
    stage: string;
    documented_on: string | null;
  }[];
  timeline: { id: number; date: string; kind: string; note: string; by: string | null }[];
  open_tasks: { id: number; reason: string; due_on: string; overdue: boolean }[];
  life_events: { id: number; kind: string; date: string; note: string }[];
}
