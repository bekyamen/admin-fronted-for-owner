/**
 * support.ts
 * Central configuration for support and contact details in admin web app.
 */

export interface SupportConfig {
  telegramUsername: string;
  telegramUrl: string;
  phoneNumber: string;
  phoneDisplay: string;
  timezone: string;
  workingDays: string;
  workingHours: string;
  startHour: number;
  endHour: number;
}

export const SUPPORT_CONFIG: SupportConfig = {
  telegramUsername: "YOUR_USERNAME",
  telegramUrl: "https://t.me/YOUR_USERNAME",
  phoneNumber: "+251XXXXXXXXX",
  phoneDisplay: "+251XXXXXXXXX",
  timezone: "Africa/Addis_Ababa",
  workingDays: "Mon - Sat",
  workingHours: "8:00 AM - 6:00 PM EAT",
  startHour: 8,
  endHour: 18,
};

export interface OfficeHoursStatus {
  isOpen: boolean;
  badgeLabel: string;
  detail: string;
  currentTimeString: string;
}

/**
 * Calculates whether the office is currently open based on Addis Ababa time (UTC+3).
 * Working hours: Mon-Sat 8:00 - 18:00 (Africa/Addis_Ababa).
 */
export function getAddisAbabaOfficeStatus(date: Date = new Date()): OfficeHoursStatus {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: SUPPORT_CONFIG.timezone,
      weekday: "short",
      hour: "numeric",
      minute: "numeric",
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;

    const weekday = map.weekday;
    const hour = parseInt(map.hour, 10);
    const minute = parseInt(map.minute, 10);
    const timeDec = hour + minute / 60;

    const timeFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: SUPPORT_CONFIG.timezone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    const currentTimeString = timeFormatter.format(date);

    const isWorkingDay = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].includes(weekday);
    const isWorkingHour = timeDec >= SUPPORT_CONFIG.startHour && timeDec < SUPPORT_CONFIG.endHour;
    const isOpen = isWorkingDay && isWorkingHour;

    if (isOpen) {
      return {
        isOpen: true,
        badgeLabel: "🟢 Open Now",
        detail: "Mon–Sat 8:00 AM – 6:00 PM EAT",
        currentTimeString,
      };
    }

    let detail = "Mon–Sat 8:00 AM – 6:00 PM EAT";
    if (isWorkingDay && timeDec < SUPPORT_CONFIG.startHour) {
      detail = "Opens today at 8:00 AM EAT";
    } else if (isWorkingDay && timeDec >= SUPPORT_CONFIG.endHour) {
      detail = weekday === "Sat" ? "Opens Monday at 8:00 AM EAT" : "Opens tomorrow at 8:00 AM EAT";
    } else {
      detail = "Opens Monday at 8:00 AM EAT";
    }

    return {
      isOpen: false,
      badgeLabel: "🔴 Currently Closed",
      detail,
      currentTimeString,
    };
  } catch {
    return {
      isOpen: true,
      badgeLabel: "🟢 Support Hours",
      detail: "Mon–Sat 8:00 AM – 6:00 PM EAT",
      currentTimeString: "",
    };
  }
}
