import type { IndependentConfigurationAccess, ThemeChoice } from "./selection-application";
import type { Theme } from "../../../../types/v201/theme";
import type { Tts } from "../../../../types/v201/tts";
import { assertObject, assertString, requireId } from "./validation";

let configured: IndependentConfigurationAccess | null = null;

/** Connects only actual independent owners; registration stores callbacks without reading preferences or applying configs. */
export function connectIndependentConfigurations(access: IndependentConfigurationAccess): void {
  if (configured !== null) throw new Error("Independent configuration access has already been connected");
  configured = access;
}

/** Rejects an absent dependency instead of declaring a referenced independent config valid or successfully applied. */
function requiredAccess(): IndependentConfigurationAccess {
  if (configured === null) throw new Error("Independent Theme/TTS configuration capabilities have not been connected");
  return configured;
}

/** Delegates to the one actually connected owner; explicit null plans never request these capabilities. */
export const independentConfigurations: IndependentConfigurationAccess = {
  /** Requires an actual theme directory reader; a missing source cannot become an empty successful chooser. */
  readThemeChoices: () => requiredAccess().readThemeChoices(),
  /** Requires a real theme existence validator before any selection write. */
  validateTheme: id => requiredAccess().validateTheme(id),
  /** Requires a real speech existence validator before any selection write. */
  validateTts: id => requiredAccess().validateTts(id),
  /** Awaits the actual theme owner's acknowledgement without synthesizing a receipt. */
  applyTheme: id => requiredAccess().applyTheme(id),
  /** Awaits the actual speech owner's acknowledgement without applying a different config on rejection. */
  applyTts: id => requiredAccess().applyTts(id),
};

/** Uses only the authoritative Theme and Tts methods; this plugin does not declare another wire schema. */
type ConfigurationSettings = { Theme: typeof Theme; Tts: typeof Tts };

/** Validates identity uniqueness in a real owner directory without inspecting or copying its preference snapshot. */
function configurationRecords<T extends { id: string }>(values: T[], label: string): T[] {
  if (!Array.isArray(values)) throw new Error(label + " catalog must be an array");
  const ids = new Set<string>();
  for (const value of values) {
    assertObject(value, label + " record"); const id = requireId(value.id, label + " ID");
    if (ids.has(id)) throw new Error(label + " ID already exists: " + id);
    ids.add(id);
  }
  return values;
}

/** Requires one exact independent reference; absence is an error, never a request to use another config. */
function requireConfiguration<T extends { id: string }>(values: T[], id: string, label: string): T {
  requireId(id, label + " reference ID"); const records = configurationRecords(values, label);
  const matches = records.filter(
    /** Resolves an exact ID, not a role-prefixed target, configured global or inferred participant. */
    config => config.id === id,
  );
  if (matches.length !== 1) throw new Error(label + " does not exist: " + id);
  return matches[0];
}

/** Reads and applies true independent configuration owners while keeping all role/domain meaning in this plugin. */
export function createSettingsConfigurationAccess(readSettings: () => ConfigurationSettings): IndependentConfigurationAccess {
  return {
    /** Projects actual named Theme configs into the plugin's one private picker row contract. */
    async readThemeChoices(): Promise<ThemeChoice[]> {
      const configs = configurationRecords<Theme.Config>((await readSettings().Theme.listConfigs()).configs, "Theme config");
      return configs.map(
        /** Preserves the actual independent ID and display name without storing or rewriting its snapshot. */
        config => {
          assertString(config.name, "Theme config name");
          if (config.name.trim() === "") throw new Error("Theme config name cannot be empty: " + config.id);
          return { id: config.id, label: config.name };
        },
      );
    },
    /** Verifies a genuine independent Theme ID before any active selection or chat namespace write. */
    async validateTheme(id: string): Promise<void> {
      requireConfiguration<Theme.Config>((await readSettings().Theme.listConfigs()).configs, id, "Theme config");
    },
    /** Verifies a genuine independent TTS ID before any active selection or chat namespace write. */
    async validateTts(id: string): Promise<void> {
      requireConfiguration<Tts.Config>((await readSettings().Tts.listConfigs()).configs, id, "TTS config");
    },
    /** Awaits the canonical Theme transaction and validates its acknowledgement of this exact independent config. */
    async applyTheme(id: string): Promise<void> {
      requireId(id, "Theme config reference ID");
      const applied = await readSettings().Theme.applyConfig(id); assertObject(applied, "Applied theme config");
      if (applied.id !== id) throw new Error("Theme config apply returned an ID that does not match the request: " + id);
    },
    /** Awaits the canonical speech write and actual current-ID read; failures remain visible partial application errors. */
    async applyTts(id: string): Promise<void> {
      requireId(id, "TTS config reference ID");
      const applied = await readSettings().Tts.setCurrentConfigId(id);
      if (applied.configId !== id) throw new Error("TTS config submission returned an ID that does not match the request: " + id);
      const current = await readSettings().Tts.getCurrentConfigId();
      if (current.configId !== id) throw new Error("TTS current config read did not confirm the requested ID: " + id);
    },
  };
}

/** Connects the real domain configuration adapter exactly once during bootstrap without reading directories, opening files or applying prefs. */
export function registerSelectionSettingsAccess(): void {
  connectIndependentConfigurations(createSettingsConfigurationAccess(
    /** Resolves the canonical Theme and Tts capabilities only when a real directory read or application is requested. */
    () => ({ Theme: Tools.Theme, Tts: Tools.Tts }),
  ));
}
