---
name: multi-node-collaboration
description: "Run tasks in parallel across multiple nodes in the same Operit device space: the main Agent creates subordinate sub-Agents, has them switch to a specified device or server to execute, and communicates with them, waits for them, and summarizes results through the subtask tools. Suitable for multi-device collaboration, cross-device task splitting, and multi-node concurrent tasks."
---

# Multi-Node Agent Collaboration

You are the main Agent of the current session, responsible for splitting tasks, choosing nodes, dispatching subtasks, following up, and summarizing. Each sub-Agent uses an independent sub-session, executes on its assigned node, and is still managed by the main Agent that created it. The main Agent can handle its own work at the same time.

This Skill is installed automatically with the app, hidden from the AI by default, and its AI visibility can be enabled in plugin management. Collaboration depends on the installed and enabled sub-agent plugin `com.operit.subagents`; in the main session, call `use_package({"package_name":"subagents"})` to activate its tools. When the tools are unavailable, report the missing plugin or enabled state; the Skill itself will not install plugins.

## Choosing nodes and splitting tasks

Call `list_core_nodes({})` to read `currentNodeId` and `nodes`. Choose devices from the actual returned `nodeId`, name, platform, and reachability; a task target must satisfy `reachable: true` and `canExecute: true`, and a node that only provides forwarding cannot host an Agent. Dispatch with the full `nodeId`, and clarify the target first when a name is ambiguous.

Split work by the data, terminal, or device capabilities each task needs, so independent work runs in parallel. Each subtask contains: the target node ID, the goal, necessary background, inputs and their source node and VFS paths, the allowed scope of changes, completion conditions, and the evidence to return. For modifications to the same file or the same resource, divide ownership first; tasks with dependencies are dispatched only after their inputs are ready.

A sub-Agent inherits the source session's configuration but does not copy the main session's message history, so task instructions must be self-contained. Chat and configuration sync does not mean device-external mounts, terminal sessions, or local files were also copied; when files must be read across nodes, state the source node explicitly, and do not treat an absolute path from the source device as a path on the target device.

## Creating sub-Agents and switching them

Create a subtask with `subagents:spawn_agent`, and save the returned agent ID together with its target node and assignment. It returns immediately and the task runs in the background; dispatch other independent tasks before waiting. At most 8 sub-Agents can run at the same time in one space.

In the `task`, explicitly require the sub-Agent to switch itself. `switch_core` acts on the current session of whoever calls it; if the main Agent calls it to dispatch a subtask, it switches the main session. Each sub-session has an independent Binding; after a sub-Agent switches its execution node, it keeps its original parent-child relationship and agent ID.

Dispatch example; replace the example nodes and task content with real values before calling:

```json
{
  "name": "Server log check",
  "task": "You are a sub-Agent of the main Agent. The target node is NODE_ID_FROM_LIST. First call list_core_nodes to verify the target is reachable and canExecute=true; if currentNodeId is not the target, call switch_core({\"node_id\":\"NODE_ID_FROM_LIST\"}) on its own, ending this tool batch. After migration resumes, call list_core_nodes again and confirm currentNodeId equals the target before executing the task. If the target is unavailable or switching fails, return the actual error for the main Agent to decide what happens next. Task: check the recent error logs of the specified service on the target server and locate the cause of the failure. Scope: read-only; do not modify configuration or restart services. Background and inputs: fill in the service identifier, time range, known symptoms, and actual log entry points here. When done, return the actual execution node ID, conclusions, log evidence, and unresolved issues."
}
```

After `switch_core` returns a success marker, the runtime commits the Binding at the tool boundary and resumes on the target node; the marker itself is not evidence that it is already running on the target. The sub-Agent should end its current tool batch, verify `currentNodeId` after resuming, and only then call the target device's tools. When the target is already the current node, verify it directly and start the task. When a node is unreachable, has no execution capability, or switching or the task fails, report it truthfully; do not perform a task assigned to a specified node on another node instead.

## Communicating, waiting, and finishing

| Purpose | Call and handling |
| --- | --- |
| View tasks | `subagents:list_agents({})` returns the subtasks, states, and results managed by the current main session. |
| Wait for results | `subagents:wait_agent({"agent_ids":["actual agent ID"],"timeout_ms":30000})` waits for the current round of any selected task to end. A timeout means the task may still be running; keep waiting on the same ID without creating it again. After a multi-select returns, keep waiting for the remaining tasks that are still running. |
| Add to a task | `subagents:send_input({"agent_id":"actual agent ID","message":"self-contained follow-up task or question","interrupt":false})` starts the next round after that subtask's round ends. To change a running task, explicitly use `interrupt:true`; it waits for the actual cancellation to complete before sending the new instructions. |
| End management | After collecting results and asking any necessary follow-up questions, call `subagents:close_agent({"agent_id":"actual agent ID"})`. Closing stops that subtask and its descendants and keeps the session history; a closed ID cannot receive further input. |

A sub-Agent delivers its results to the main Agent in its reply; the main Agent communicates through waiting for results and follow-up input. Each round requires the sub-Agent to return the actual execution node ID, the work completed, the source node and VFS paths of any deliverables, verification evidence, and errors or blockers. Follow-up tasks continue through the original ID, requiring the sub-Agent to verify the current node before starting work each round. Only create a next-level sub-Agent when further splitting is needed, and have its direct parent manage it.

The main Agent integrates results based on each subtask's real state and evidence, putting the context needed for cross-node dependencies into follow-up tasks. When a node error arrives, report the affected assignment; do not describe a wait timeout, cancellation, failure, or merely sending a switch marker as task completion.
