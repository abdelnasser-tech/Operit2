/* METADATA
{
    "api_version": "2.0.0",
  "name": "daily_life",
  "display_name": {
    "zh": "Daily Life Toolkit",
    "en": "Daily Life Toolkit"
  },
  "description": {
    "zh": "In-plugin daily life tools: date and time, device status, web weather lookup, persistent notification reminders, reminder lookup and cancellation, and screenshots. Reminders are triggered by existing host scheduled events and do not use the system reminder app.",
    "en": "Plugin-owned daily utilities: date/time, device status, web-based weather lookup, persistent notification reminders, reminder listing/cancellation, and screenshots. Reminders use existing Host events, not the system reminder app."
  },
  "enabledByDefault": true,
  "category": "Life",
  "tools": [
    {
      "name": "get_current_date",
      "display": {"label": {"zh": "Get date and time", "en": "Get date and time"}, "icon": "time"},
      "description": {
        "zh": "Get the current date and time.",
        "en": "Get the current date and time."
      },
      "parameters": []
    },
    {
      "name": "device_status",
      "display": {"label": {"zh": "Read device status", "en": "Read device status"}},
      "description": {
        "zh": "Get device, battery, memory, storage, and network status.",
        "en": "Get device, battery, memory, storage, and network status."
      },
      "parameters": []
    },
    {
      "name": "search_weather",
      "display": {"label": {"zh": "Look up weather", "en": "Look up weather"}, "icon": "web", "targetParameter": "location"},
      "description": {
        "zh": "Look up the current weather for a specified location.",
        "en": "Look up current weather for a location."
      },
      "parameters": [
        {
          "name": "location",
          "description": {
            "zh": "City or place name.",
            "en": "City or place name."
          },
          "type": "string",
          "required": true
        }
      ]
    },
    {
      "name": "set_reminder",
      "display": {"label": {"zh": "Create reminder", "en": "Create reminder"}, "icon": "notification", "targetParameter": "title"},
      "description": {
        "zh": "Create a persistent in-app notification reminder. While the plugin is enabled and host scheduled events are running, due reminders are checked every minute; this is not a system alarm or an entry in the system reminder app.",
        "en": "Create a persistent in-app notification reminder, checked once per minute while the plugin and Host events are active. Does not create a system alarm or a system reminder-app entry."
      },
      "parameters": [
        {
          "name": "title",
          "description": {
            "zh": "Reminder title.",
            "en": "Reminder title."
          },
          "type": "string",
          "required": true
        },
        {
          "name": "description",
          "description": {
            "zh": "Reminder details.",
            "en": "Reminder details."
          },
          "type": "string",
          "required": true
        },
        {
          "name": "due_date",
          "description": {
            "zh": "A future due time, as an ISO 8601 date-time with Z or an explicit UTC offset.",
            "en": "Future due time in ISO 8601 format with Z or an explicit UTC offset."
          },
          "type": "string",
          "required": true
        }
      ]
    },
    {
      "name": "take_screenshot",
      "display": {"label": {"zh": "Take screenshot", "en": "Take screenshot"}},
      "description": {
        "zh": "Take a screenshot of the current screen.",
        "en": "Capture the current screen."
      },
      "parameters": []
    },
    {
      "name": "list_reminders",
      "display": {"label": {"zh": "List reminders", "en": "List reminders"}, "icon": "notification"},
      "description": {
        "zh": "List in-plugin reminders and their pending, sent, cancelled, or failed status.",
        "en": "List plugin reminders and their pending, delivered, cancelled, or failed states."
      },
      "parameters": []
    },
    {
      "name": "cancel_reminder",
      "display": {"label": {"zh": "Cancel reminder", "en": "Cancel reminder"}, "icon": "notification", "targetParameter": "id"},
      "description": {
        "zh": "Cancel a notification reminder that has not started delivery, by reminder ID.",
        "en": "Cancel a notification reminder by ID before delivery starts."
      },
      "parameters": [
        {
          "required": true,
          "description": {
            "zh": "The reminder ID returned by set_reminder.",
            "en": "Reminder ID returned by set_reminder."
          },
          "type": "string",
          "name": "id"
        }
      ]
    }
  ]
}
*/

import type { Reminder, ReminderParams } from "./reminders";

/** Returns the current local date and time in structured form. */
export async function get_current_date(): Promise<Record<string, unknown>> {
  const now = new Date();
  return {
    timestamp: now.getTime(),
    iso: now.toISOString(),
    local: now.toLocaleString(),
    date: {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      weekday: now.toLocaleDateString(undefined, { weekday: "long" }),
    },
    time: { hours: now.getHours(), minutes: now.getMinutes(), seconds: now.getSeconds() },
  };
}

/** Returns the current device status supplied by the system Host. */
export async function device_status(): Promise<DeviceInfoResultData> {
  return Tools.System.getDeviceInfo();
}

/** Looks up readable weather information through the existing web-visit Host. */
export async function search_weather(params: { location: string }): Promise<VisitWebResultData> {
  const query = encodeURIComponent(`${params.location} weather`);
  return Tools.Net.visit(`https://www.baidu.com/s?wd=${query}`);
}

/** Persists a notification reminder through the plugin's single main-runtime owner. */
export async function set_reminder(params: ReminderParams): Promise<Reminder> {
  return ToolPkg.ipc.call("daily_life.reminders", {
    action: "create", title: params.title, description: params.description, due_date: params.due_date,
  }, { targetRuntime: "main" });
}

/** Lists reminder records without treating accepted reminders as delivered notifications. */
export async function list_reminders(): Promise<Reminder[]> {
  return ToolPkg.ipc.call("daily_life.reminders", { action: "list" }, { targetRuntime: "main" });
}

/** Cancels a pending reminder through the same owner used by scheduled delivery. */
export async function cancel_reminder(params: { id: string }): Promise<Reminder> {
  return ToolPkg.ipc.call("daily_life.reminders", { action: "cancel", id: params.id }, { targetRuntime: "main" });
}

/** Captures the current screen through the existing system Host. */
export async function take_screenshot(): Promise<string> {
  return toolCall("capture_screenshot", {});
}
