import type { Fix } from "../clean";
import { d5CurrencyText } from "./d5-currency-text";
import { d8TextDates } from "./d8-text-dates";
import { d1DuplicateWeeks } from "./d1-duplicate-weeks";
import { d4RebuildFromDaily } from "./d4-rebuild-from-daily";
import { d6TrackingGap } from "./d6-tracking-gap";
import { d9PartialWeek } from "./d9-partial-week";
import { d2RestatedWeeks } from "./d2-restated-weeks";

/**
 * Every change to the data lives here, in order. Each fix has its own file
 * and its own commit, and logs what it changed to corrections.json.
 */
export const FIXES: Fix[] = [d5CurrencyText, d8TextDates, d1DuplicateWeeks, d4RebuildFromDaily, d6TrackingGap, d9PartialWeek, d2RestatedWeeks];
