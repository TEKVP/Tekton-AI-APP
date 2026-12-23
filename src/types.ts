export type TektonLeadSource =
  | 'Walk-in'
  | 'Incoming Call'
  | 'Instagram'
  | 'Google Website'
  | 'Designer Page'
  | 'AI Chatbot';

export type TektonLeadStatus =
  | 'New'
  | 'Contacted'
  | 'Site Visit Scheduled'
  | 'Proposal / Quote'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export type TektonPriority = 'Low' | 'Medium' | 'High';

export type LiftType =
  | 'Home Lift'
  | 'Passenger Elevator'
  | 'Hospital / Stretcher Lift'
  | 'Goods / Freight Lift'
  | 'Glass Panoramic Lift'
  | 'Dumbwaiter'
  | 'Escalator'
  | 'Modernization / AMC';

export type DoorType =
  | 'Auto Center Opening'
  | 'Auto Telescopic'
  | 'Manual Swing'
  | 'Panoramic Glass'
  | 'Not Decided';

export interface TektonLead {
  id: string;
  rowNumber?: number; // 1-based row index inside Google Sheet Leads tab
  createdAt: string;
  updatedAt: string;
  customerName: string;
  companyOrProject: string;
  phone: string;
  email: string;
  city: string;
  source: TektonLeadSource;
  status: TektonLeadStatus;
  priority: TektonPriority;
  liftType: LiftType;
  floors: string;
  capacity: string;
  shaftDimensions: string;
  doorType: DoorType;
  estimatedValueInr: number;
  assignedTo: string;
  nextFollowUp: string;
  notes: string;
  lastAction: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  leadId: string;
  customerLabel: string;
  action: 'Created' | 'Updated' | 'Status Changed' | 'Note Added' | 'Deleted' | 'AI Intake';
  summary: string;
  changedBy: string;
  source: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  leadId?: string;
  kind: 'new_lead' | 'status_change' | 'updated' | 'follow_up' | 'sheet_sync';
}

export interface SheetConnection {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  leadsTabName: string;
  auditTabName: string;
  lastSyncedAt: string;
}

export interface BridgeConfig {
  configured: boolean;
  webAppUrl: string;
  hasSecret: boolean;
  updatedAt?: string;
}

export type TektonView =
  | 'dashboard'
  | 'leads'
  | 'new_lead'
  | 'lead_detail'
  | 'ai_intake'
  | 'audit'
  | 'notifications'
  | 'settings';
