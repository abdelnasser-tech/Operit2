import {
  readSingleActiveChatView,
  removeTrackedChatView,
  setGoal,
  setGoalStatus,
  markGoalMessageReviewed,
  isGoalRuntime,
  upsertTrackedChatView,
  type GoalRecord,
  type GoalRuntime,
  type GoalStatus,
  type GoalTrackedChatView,
} from "./goal_mode_state.js";
import {
  deletePersistedGoal, readPersistedGoal, writePersistedGoal,
  isGoalInputSlotEnabled, setGoalInputSlotEnabled, watchPersistedGoal,
  isGoalManuallyOff, setGoalManuallyOff, rearmGoalInputSlotIfAllowed,
} from "./goal_mode_persistence.js";

export const GOAL_MODE_ACTIVE_VIEW_CHANNEL = "goal_mode.active_view";
export const GOAL_MODE_TRACK_VIEW_CHANNEL = "goal_mode.track_view";
export const GOAL_MODE_REMOVE_VIEW_CHANNEL = "goal_mode.remove_view";
const GOAL_MODE_MAIN_CONTEXT_KEY = "toolpkg_main:com.operit.goal_mode_bundle";

/** Returns the main execution context used by Goal Mode state handlers. */
function goalModeIpcOptions(): ToolPkg.IpcCallOptions {
  return { targetContextKey: GOAL_MODE_MAIN_CONTEXT_KEY };
}

/** Registers the shared goal-state IPC endpoints in the owning plugin runtime. */
export function registerGoalModeIpc(): void {
  ToolPkg.ipc.on<void, GoalTrackedChatView | null>(
    GOAL_MODE_ACTIVE_VIEW_CHANNEL,
    readSingleActiveChatView
  );
  ToolPkg.ipc.on<GoalTrackedChatView, void>(GOAL_MODE_TRACK_VIEW_CHANNEL, upsertTrackedChatView);
  ToolPkg.ipc.on<{ runtime: GoalRuntime; viewId: string }, void>(
    GOAL_MODE_REMOVE_VIEW_CHANNEL,
    (request) => {
      if (!isGoalRuntime(request.runtime)) {
        throw new Error("Goal view runtime is invalid.");
      }
      removeTrackedChatView(request.runtime, request.viewId);
    }
  );

}

/** Reads the active chat view through the owning runtime. */
export async function readSingleActiveChatViewAsync(): Promise<GoalTrackedChatView | null> {
  return await ToolPkg.ipc.call<void, GoalTrackedChatView | null>(
    GOAL_MODE_ACTIVE_VIEW_CHANNEL,
    undefined,
    goalModeIpcOptions()
  );
}

/** Tracks a chat view through the owning runtime. */
export async function upsertTrackedChatViewAsync(view: GoalTrackedChatView): Promise<void> {
  await ToolPkg.ipc.call<GoalTrackedChatView, void>(
    GOAL_MODE_TRACK_VIEW_CHANNEL,
    view,
    goalModeIpcOptions()
  );
}

/** Removes a closed chat view through the owning runtime. */
export async function removeTrackedChatViewAsync(runtime: GoalRuntime, viewId: string): Promise<void> {
  await ToolPkg.ipc.call<{ runtime: GoalRuntime; viewId: string }, void>(
    GOAL_MODE_REMOVE_VIEW_CHANNEL,
    { runtime, viewId },
    goalModeIpcOptions()
  );
}

/** Implements routed goal operations using this package's own synchronized storage. */
export class GoalService {
  /** Reads the current durable goal. */
  @ToolPkg.route({ binding: 0 })
  static async read(chatId: string): Promise<GoalRecord | null> { return readPersistedGoal(chatId); }
  /** Stores a newly established goal. Setting a goal is an explicit
   * choice to have goal mode on, so it clears any manual-off flag. */
  @ToolPkg.route({ binding: 0 })
  static async set(chatId: string, objective: string): Promise<GoalRecord> {
    await setGoalManuallyOff(chatId, false);
    return writePersistedGoal(chatId, setGoal(chatId, objective));
  }
  /** Applies a status change to the current durable goal. */
  @ToolPkg.route({ binding: 0 })
  static async status(chatId: string, status: GoalStatus): Promise<GoalRecord | null> {
    await readPersistedGoal(chatId);
    const goal = setGoalStatus(chatId, status);
    if (!goal) return null;
    const saved = await writePersistedGoal(chatId, goal);
    // Resuming is an explicit choice to have goal mode on, so it clears
    // any manual-off flag. A completed goal re-arms only when the user
    // has not manually turned goal mode off: a manual off must win over
    // the automatic re-arm, including for a review that was already in
    // flight when the user turned the toggle off.
    if (status === "active") await setGoalManuallyOff(chatId, false);
    if (status === "completed") await rearmGoalInputSlotIfAllowed(chatId);
    return saved;
  }
  /** Saves the assistant message review checkpoint. */
  @ToolPkg.route({ binding: 0 })
  static async reviewed(chatId: string, timestamp: number): Promise<GoalRecord | null> {
    await readPersistedGoal(chatId);
    const goal = markGoalMessageReviewed(chatId, timestamp);
    return goal ? writePersistedGoal(chatId, goal) : null;
  }
  /** Deletes the durable goal and re-arms the input slot, so the toggle
   * stays on and the next message can become a new goal, unless the user
   * manually turned goal mode off. A manual off must win over the
   * automatic re-arm. Turning goal mode off is done with the toggle,
   * which pauses instead of clearing. */
  @ToolPkg.route({ binding: 0 })
  static async clear(chatId: string): Promise<void> {
    await deletePersistedGoal(chatId);
    await rearmGoalInputSlotIfAllowed(chatId);
  }
  /** Reads the synchronized input flag. */
  @ToolPkg.route({ binding: 0 })
  static async inputEnabled(chatId: string): Promise<boolean> { return isGoalInputSlotEnabled(chatId); }
  /** Updates the synchronized input flag. */
  @ToolPkg.route({ binding: 0 })
  static async setInput(chatId: string, enabled: boolean): Promise<void> { await setGoalInputSlotEnabled(chatId, enabled); }
  /** Reads whether the user manually turned goal mode off for a chat. */
  @ToolPkg.route({ binding: 0 })
  static async manualOff(chatId: string): Promise<boolean> { return isGoalManuallyOff(chatId); }
  /** Records or clears a manual turn-off of goal mode for a chat. */
  @ToolPkg.route({ binding: 0 })
  static async setManualOff(chatId: string, off: boolean): Promise<void> { await setGoalManuallyOff(chatId, off); }
  /** Streams the current goal and all subsequent synchronized changes. */
  @ToolPkg.route({ binding: 0 })
  static async *watch(chatId: string, signal?: AbortSignal): AsyncGenerator<GoalRecord | null> {
    if (!signal) throw new Error("Goal stream requires its collector cancellation signal");
    yield* watchPersistedGoal(chatId, signal);
  }
}
