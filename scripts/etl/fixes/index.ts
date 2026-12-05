import type { Fix } from "../clean";
import { d5CurrencyText } from "./d5-currency-text";

/**
 * Every change to the data lives here, in order. Each fix has its own file
 * and its own commit, and logs what it changed to corrections.json.
 */
export const FIXES: Fix[] = [d5CurrencyText];
