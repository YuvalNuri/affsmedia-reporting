import type { Fix } from "../clean";

/**
 * Every change to the data lives here, in order. Each fix has its own file
 * and its own commit, and logs what it changed to corrections.json.
 */
export const FIXES: Fix[] = [];
