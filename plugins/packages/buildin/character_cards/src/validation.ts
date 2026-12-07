import type {
  ConversationGroupRecord, Group, GroupValues, Memory, MemoryGraph, MemorySearchConfig,
  MemorySearchOptions, MemorySettings, MemoryChatMessage, MemoryValues, Tag, TagValues,
} from "./model";

/** Requires an object before inspecting untrusted UI, import, or host data. */
export function assertObject(value: unknown, label: string): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
}

/** Requires a string without converting an unrelated value into domain text. */
export function assertString(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string") throw new Error(`${label} must be a string`);
}

/** Requires an explicit boolean rather than treating truthy values as configuration. */
export function assertBoolean(value: unknown, label: string): asserts value is boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be a boolean`);
}

/** Requires a finite number inside the explicitly supplied domain interval. */
export function assertNumber(value: unknown, label: string, min: number, max: number): asserts value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) throw new Error(`${label} must be between ${min} and ${max}`);
}

/** Requires an integer that can cross the JavaScript host boundary without losing precision. */
export function assertInteger(value: unknown, label: string, min: number): asserts value is number {
  assertNumber(value, label, min, Number.MAX_SAFE_INTEGER);
  if (!Number.isSafeInteger(value)) throw new Error(`${label} must be a safe integer`);
}

/** Requires an explicit nullable string matching Rust Option<String> serde. */
export function assertNullableString(value: unknown, label: string): asserts value is string | null {
  if (value !== null) assertString(value, label);
}

/** Requires an ordered array of strings. */
export function assertStrings(value: unknown, label: string): asserts value is string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be a string array`);
  for (const item of value) assertString(item, label);
}

/** Requires a nonempty stable identity without silently modifying it. */
export function requireId(value: unknown, label: string): string {
  assertString(value, label);
  if (value.trim() === "" || value !== value.trim()) throw new Error(`${label} is invalid`);
  return value;
}

/** Requires a nonempty editable name and returns its canonical trimmed value. */
export function requireName(value: unknown, label: string): string {
  assertString(value, label);
  const name = value.trim();
  if (name === "") throw new Error(`${label} cannot be empty`);
  return name;
}

/** Requires an explicit opaque section token or the explicitly requested global scope. */
export function assertConversationGroupScope(value: unknown): asserts value is string | null {
  if (value !== null) requireId(value, "conversation group scope");
}

/** Validates every full manual-group field without synthesizing absent records or metadata. */
export function assertConversationGroup(value: unknown): asserts value is ConversationGroupRecord {
  assertObject(value, "conversation group"); requireId(value.id, "conversation group id");
  assertConversationGroupScope(value.ownerSelection);
  const name = requireName(value.name, "conversation group name");
  if (name !== value.name) throw new Error("Conversation group names must be stored in their trimmed form");
  assertBoolean(value.pinned, "conversation group pinned"); assertStrings(value.chatIds, "conversation group chats");
  for (const field of ["displayOrder", "createdAt", "updatedAt"] as const) assertInteger(value[field], field, 0);
  const chats = new Set<string>();
  for (const chatId of value.chatIds) {
    requireId(chatId, "conversation group chat id");
    if (chats.has(chatId)) throw new Error("Duplicate chat within a conversation group: " + chatId);
    chats.add(chatId);
  }
}

/** Checks full manual groups for scoped names/order and one membership across all plugin scopes. */
export function assertConversationGroups(value: unknown): asserts value is ConversationGroupRecord[] {
  if (!Array.isArray(value)) throw new Error("conversationGroups must be an array");
  const ids = new Set<string>(), names = new Set<string>(), orders = new Set<string>(), chats = new Set<string>();
  const scopeCounts = new Map<string | null, number>();
  for (const group of value) {
    assertConversationGroup(group);
    if (ids.has(group.id)) throw new Error("Duplicate conversation group id: " + group.id); ids.add(group.id);
    const nameKey = JSON.stringify([group.ownerSelection, group.name]);
    if (names.has(nameKey)) throw new Error("Conversation group name already exists in this scope: " + group.name); names.add(nameKey);
    const orderKey = JSON.stringify([group.ownerSelection, group.displayOrder]);
    if (orders.has(orderKey)) throw new Error("Duplicate conversation group order in one scope"); orders.add(orderKey);
    const count = scopeCounts.get(group.ownerSelection); scopeCounts.set(group.ownerSelection, count === undefined ? 1 : count + 1);
    for (const chatId of group.chatIds) {
      if (chats.has(chatId)) throw new Error("Chat belongs to more than one conversation group: " + chatId); chats.add(chatId);
    }
  }
  for (const group of value) {
    assertConversationGroup(group);
    const count = scopeCounts.get(group.ownerSelection);
    if (count === undefined || group.displayOrder >= count) throw new Error("Conversation group order must be a complete zero-based scoped sequence");
  }
}

/** Validates all editable group fields without inventing canonical timestamps for UI drafts. */
export function assertGroupValues(value: unknown): asserts value is GroupValues {
  assertObject(value, "Character group");
  if (value.avatarUri !== undefined && value.avatarUri !== null) requireId(value.avatarUri, "Group avatar");
  for (const field of ["id", "name", "description"] as const) assertString(value[field], field);
  assertNullableString(value.themeConfigId, "group.themeConfigId");
  if (value.themeConfigId !== null) requireId(value.themeConfigId, "Group theme config");
  if (!Array.isArray(value.members)) throw new Error("Group members must be an array");
  for (const member of value.members) {
    assertObject(member, "Group member");
    requireId(member.characterCardId, "Group character ID");
    assertInteger(member.orderIndex, "Group member order", -2147483648);
    if (member.orderIndex > 2147483647) throw new Error("Group member order exceeds the i32 range");
  }
}

/** Validates a complete plugin role group, including its own required nullable independent theme reference. */
export function assertGroup(value: unknown): asserts value is Group {
  assertObject(value, "Character group");
  const record: Record<string, unknown> = value;
  assertGroupValues(value);
  assertInteger(record.createdAt, "Group created time", 0);
  assertInteger(record.updatedAt, "Group updated time", 0);
}

/** Validates the four editable prompt tag fields using the real Rust TagType enum. */
export function assertTagValues(value: unknown): asserts value is TagValues {
  assertObject(value, "Tag");
  for (const field of ["name", "description", "promptContent"] as const) assertString(value[field], field);
  if (value.tagType !== "TONE" && value.tagType !== "CHARACTER" && value.tagType !== "FUNCTION" && value.tagType !== "CUSTOM") throw new Error("Invalid tag type");
}

/** Validates a complete canonical Rust PromptTag serde record. */
export function assertTag(value: unknown): asserts value is Tag {
  assertObject(value, "Tag");
  const record: Record<string, unknown> = value;
  assertTagValues(value);
  requireId(record.id, "Tag ID");
  assertInteger(record.createdAt, "Tag created time", 0);
  assertInteger(record.updatedAt, "Tag updated time", 0);
}

/** Validates all editable memory fields, including scores on creation. */
export function assertMemoryValues(value: unknown): asserts value is MemoryValues {
  assertObject(value, "Memory");
  for (const field of ["title", "content", "contentType", "source"] as const) assertString(value[field], field);
  assertNumber(value.credibility, "Credibility", 0, 1);
  assertNumber(value.importance, "Importance", 0, 1);
  assertNullableString(value.folderPath, "Memory folder");
  assertStrings(value.tags, "Memory tags");
}

/** Validates full repository memories rather than accepting a lossy MemoryInfo projection. */
export function assertMemory(value: unknown): asserts value is Memory {
  assertObject(value, "Memory record");
  requireId(value.id, "Memory database ID");
  requireId(value.uuid, "Memory UUID");
  for (const field of ["title", "content", "contentType", "source"] as const) assertString(value[field], field);
  assertNumber(value.credibility, "Credibility", 0, 1);
  assertNumber(value.importance, "Importance", 0, 1);
  for (const field of ["documentPath", "chunkIndexFilePath", "folderPath"] as const) assertNullableString(value[field], field);
  assertBoolean(value.isDocumentNode, "Document node flag");
  for (const field of ["createdAt", "updatedAt", "lastAccessedAt"] as const) assertInteger(value[field], field, 0);
  if (!Array.isArray(value.tags) || !Array.isArray(value.properties)) throw new Error("Memory tags and properties must be arrays");
  for (const tag of value.tags) {
    assertObject(tag, "Memory tags");
    requireId(tag.id, "Memory tag ID");
    assertString(tag.name, "Memory tag name");
  }
  for (const property of value.properties) {
    assertObject(property, "Memory property");
    requireId(property.id, "Memory property ID");
    assertString(property.key, "Memory property key");
    assertString(property.value, "Memory property value");
  }
}

/** Requires the exact generic message summary and its selected persisted revision identity. */
export function assertMemoryChatMessage(value: unknown): asserts value is MemoryChatMessage {
  assertObject(value, "chat message"); assertInteger(value.timestamp, "message timestamp", 0);
  for (const key of ["sender", "content", "provider", "modelName"] as const) assertString(value[key], key);
  assertInteger(value.variantIndex, "message variant index", 0); assertInteger(value.variantCount, "message variant count", 1);
  if (value.variantIndex > 2147483647 || value.variantCount > 2147483647 || value.variantIndex >= value.variantCount) throw new Error("Invalid persisted message variant identity");
}

/** Validates graph records without fabricating nodes from query results. */
export function assertGraph(value: unknown): asserts value is MemoryGraph {
  assertObject(value, "Memory graph");
  if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) throw new Error("Memory graph nodes and links must be arrays");
  for (const node of value.nodes) {
    assertObject(node, "Memory graph node");
    requireId(node.id, "Graph node UUID");
    assertString(node.label, "Graph node title");
    assertInteger(node.color, "Graph node color", 0);
    assertMetadata(node.metadata);
  }
  for (const edge of value.edges) {
    assertObject(edge, "Memory graph link");
    requireId(edge.id, "Graph link ID");
    requireId(edge.sourceId, "Graph source node UUID");
    requireId(edge.targetId, "Graph target node UUID");
    assertNullableString(edge.label, "Graph link title");
    assertNumber(edge.weight, "Link strength", 0, 1);
    assertBoolean(edge.isCrossFolderLink, "Cross-folder link flag");
    assertMetadata(edge.metadata);
  }
}

/** Validates the exact string map used by Rust graph metadata. */
function assertMetadata(value: unknown): asserts value is Record<string, string> {
  assertObject(value, "Graph metadata");
  for (const item of Object.values(value)) assertString(item, "Graph metadata value");
}

/** Validates explicit search filters before passing them to the scoped repository. */
export function assertSearchOptions(value: unknown): asserts value is MemorySearchOptions {
  assertObject(value, "Memory search parameters");
  if (value.limit !== undefined) { assertInteger(value.limit, "search limit", 1); if (value.limit > 1000) throw new Error("Memory search limit exceeds 1000"); }
  if (value.excludeIds !== undefined) assertStrings(value.excludeIds, "excluded memory ids");
  assertString(value.ownerKey, "Memory library ID");
  assertString(value.query, "Search text");
  assertNullableString(value.folderPath, "Search folder");
  assertNumber(value.relevanceThreshold, "Search threshold", 0, Number.MAX_VALUE);
  for (const field of ["createdAtStartMs", "createdAtEndMs"] as const) if (value[field] !== null) assertInteger(value[field], field, 0);
  if (typeof value.createdAtStartMs === "number" && typeof value.createdAtEndMs === "number" && value.createdAtStartMs > value.createdAtEndMs) throw new Error("Search start time cannot be later than end time");
}

export const MEMORY_SETTINGS_DEFAULTS = { cloudEmbeddingBatchSize: 20, rebuildWindowMessageCount: 32 } as const;
export const MEMORY_REBUILD_WINDOW_RANGE = { min: 8, max: 48 } as const;

/** Supplies only fields absent from settings written before batching and window preferences. */
export function normalizeMemorySettings(value: unknown): MemorySettings {
  assertObject(value, "Memory settings");
  const settings = {
    ...value,
    cloudEmbeddingBatchSize: value.cloudEmbeddingBatchSize === undefined ? MEMORY_SETTINGS_DEFAULTS.cloudEmbeddingBatchSize : value.cloudEmbeddingBatchSize,
    rebuildWindowMessageCount: value.rebuildWindowMessageCount === undefined ? MEMORY_SETTINGS_DEFAULTS.rebuildWindowMessageCount : value.rebuildWindowMessageCount,
  };
  assertMemorySettings(settings);
  return settings;
}

/** Validates all owner-scoped settings without replacing scheduler or embedding values. */
export function assertMemorySettings(value: unknown): asserts value is MemorySettings {
  assertObject(value, "Memory settings");
  assertInteger(value.autoSaveIntervalMinutes, "Auto-save interval", 1);
  if (value.autoSaveIntervalMinutes > 30) throw new Error("Auto-save interval must be between 1 and 30 minutes");
  assertInteger(value.nextAutoSaveRunAtMs, "Next auto-save time", 0);
  assertInteger(value.cloudEmbeddingBatchSize, "Embedding items per batch", 1);
  assertInteger(value.rebuildWindowMessageCount, "Window message count", MEMORY_REBUILD_WINDOW_RANGE.min);
  if (value.rebuildWindowMessageCount > MEMORY_REBUILD_WINDOW_RANGE.max) throw new Error("Window message count must be between 8 and 48");
  for (const field of ["memoryExtractionCustomRules", "cloudEmbeddingEndpoint", "cloudEmbeddingApiKey", "cloudEmbeddingModel"] as const) assertString(value[field], field);
  for (const field of ["profileAutoUpdateEnabled", "profileAutoUpdateLocked", "cloudEmbeddingEnabled"] as const) assertBoolean(value[field], field);
}

/** Validates every canonical search weight and the actual Rust score-mode enum. */
export function assertSearchConfig(value: unknown): asserts value is MemorySearchConfig {
  assertObject(value, "Memory search settings");
  if (value.scoreMode !== "BALANCED" && value.scoreMode !== "KEYWORD_FIRST" && value.scoreMode !== "SEMANTIC_FIRST") throw new Error("Invalid memory score mode");
  for (const field of ["keywordWeight", "tagWeight", "vectorWeight", "edgeWeight"] as const) assertNumber(value[field], field, 0, Number.MAX_VALUE);
}

/** Normalizes an intentional editable allow-list and retains first-occurrence ordering. */
export function normalizeNames(values: string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const normalized = value.trim();
    if (normalized === "" || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }
  return result;
}
