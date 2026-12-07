import type { Card, ModelSummary } from "./model";
import type { ChatModelBinding } from "./api";

/** Resolves the exact stored model rule shared by execution and composer presentation. */
export function characterModelBinding(card: Card, global: ChatModelBinding): ChatModelBinding {
  switch (characterModelBindingMode(card.chatModelBindingMode)) {
    case "FOLLOW_GLOBAL": return { ...global };
    case "FIXED_MODEL":
      if (card.chatModelId === null || card.chatModelId.trim() === "") throw new Error("profile.fixedModelId must be nonblank");
      if (card.chatProviderId === null || card.chatProviderId.trim() === "") throw new Error("Fixed model provider must be explicitly selected");
      return { providerId: card.chatProviderId, modelId: card.chatModelId };
    default: throw new Error("Character card “" + card.name + "” has an invalid model binding mode, please rebind: " + card.chatModelBindingMode);
  }
}

/** Interprets the documented legacy fixed-mode name without changing unknown stored values. */
export function characterModelBindingMode(mode: string): string {
  return mode === "FIXED_CONFIG" ? "FIXED_MODEL" : mode;
}

/** Compares only the model selection so unrelated edits preserve a binding that needs user repair. */
export function sameCharacterModelBinding(left: Card, right: Card): boolean {
  return left.chatModelBindingMode === right.chatModelBindingMode
    && left.chatProviderId === right.chatProviderId && left.chatModelId === right.chatModelId;
}

/** Describes the stored binding without changing its mode or selecting a replacement model. */
export function characterModelBindingStatus(card: Card, models: readonly ModelSummary[]): { needsRebind: boolean; label: string } {
  switch (characterModelBindingMode(card.chatModelBindingMode)) {
    case "FOLLOW_GLOBAL": return { needsRebind: false, label: "Follow global model" };
    case "FIXED_MODEL": {
      const matches = models.filter(
        /** Matches the exact provider and model identities selected by the user. */
        model => model.providerId === card.chatProviderId && model.modelId === card.chatModelId,
      );
      if (matches.length !== 1) return { needsRebind: true, label: "Fixed model binding is invalid, please rebind" };
      return { needsRebind: false, label: matches[0].providerName + " · " + matches[0].modelId };
    }
    default: return { needsRebind: true, label: "Model binding mode is invalid, please rebind" };
  }
}
