// Shared TypeScript shapes for Forge's Django REST API payloads.

export type UUID = string;
export type ResourceType = "skill" | "ruleset" | "tool";

export interface Organization {
  id: UUID;
  name: string;
  slug: string;
}

export interface Team {
  id: UUID;
  name: string;
  slug: string;
}

export interface Membership {
  id: UUID;
  organization: Organization;
  team: Team | null;
  role: "owner" | "admin" | "editor" | "viewer";
}

export interface TenancyContext {
  memberships: Membership[];
}

export interface CurrentUser {
  id: number;
  username: string;
  email: string;
}

export interface MeResponse {
  user: CurrentUser;
  memberships: Membership[];
}

export interface ResourceVersion {
  id: UUID;
  version_number: number;
  body: string;
  schema: Record<string, unknown>;
  change_summary: string;
  created_at: string;
}

export interface Resource {
  id: UUID;
  organization: UUID;
  team: UUID | null;
  resource_type: ResourceType;
  title: string;
  description: string;
  latest_version: ResourceVersion | null;
  created_at: string;
  updated_at: string;
}

export interface AgentPin {
  id: UUID;
  resourceId: UUID;
  resourceVersionId: UUID;
  resourceType: ResourceType;
  sortOrder: number;
}

export interface AgentCanvas {
  nodes: unknown[];
  edges: unknown[];
}

export interface Agent {
  id: UUID;
  organizationId: UUID;
  teamId: UUID | null;
  name: string;
  role: string;
  instructions: string;
  pins: AgentPin[];
  canvas: AgentCanvas;
  compilationSettings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CompileArtifact {
  target: string;
  label: string;
  filename: string;
  content: string;
}

export interface CompileResponse {
  agentId: UUID;
  compiledPrompt: string;
  sourceVersionIds: UUID[];
  artifacts: CompileArtifact[];
  compiledAt: string;
}

export interface ExportTargetInfo {
  key: string;
  label: string;
  filename: string;
  description: string;
  family: "markdown_memory" | "rules" | "system_prompt";
  supportsReference: boolean;
}

export interface ExportTargetsResponse {
  targets: ExportTargetInfo[];
  defaultTargets: string[];
}

export interface CompileRequest {
  targets?: string[];
  canonical?: string | null;
  referenceMode?: boolean;
}

export interface AgentPinInput {
  resourceVersionId: UUID;
  sortOrder?: number;
}

export interface AgentInput {
  organizationId?: UUID;
  teamId?: UUID | null;
  name: string;
  role: string;
  instructions: string;
  pins?: AgentPinInput[];
  canvas?: AgentCanvas;
  compilationSettings?: Record<string, unknown>;
}

export interface ResourceCreateInput {
  organization: UUID;
  team?: UUID | null;
  resource_type: ResourceType;
  title: string;
  description?: string;
  body?: string;
  schema?: Record<string, unknown>;
}

export interface ResourceVersionInput {
  body?: string;
  schema?: Record<string, unknown>;
  change_summary?: string;
}

export interface UpgradeDiff {
  fromVersion: number;
  toVersion: number;
  summary: string;
  unifiedDiff: string;
}

export interface UpgradeRow {
  pinId: UUID;
  resourceId: UUID;
  currentVersionId: UUID;
  latestVersionId: UUID;
  resourceName: string;
  resourceType: ResourceType;
  diff: UpgradeDiff;
}

export interface ApplyUpgradeSelection {
  pinId: UUID;
  targetVersionId: UUID;
}

export interface ApplyUpgradesRequest {
  upgrades: ApplyUpgradeSelection[];
}

export interface ApplyUpgradesResponse {
  pins: AgentPin[];
}

export interface GenerateAgentRequest {
  organization: UUID;
  intent: string;
}

export interface ExpandResourceRequest {
  resource: UUID;
  instruction: string;
}

export interface AiAuthoringJob {
  id: UUID;
  type: "generate_agent" | "expand_resource";
  status: "queued" | "running" | "succeeded" | "failed";
  input: Record<string, unknown>;
  result: unknown;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}
