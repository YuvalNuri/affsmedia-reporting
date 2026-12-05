import "server-only";
/**
 * The only module that reads the data files. It is server-only: importing it
 * from a client component fails the build, so the files never reach a browser.
 * The files live in /data (not /public), so they have no URL either.
 */
import brandsJson from "../../data/clean/brands.json";
import weeklyJson from "../../data/clean/weekly.json";
import dailyJson from "../../data/clean/daily.json";
import correctionsJson from "../../data/clean/corrections.json";
import metaJson from "../../data/clean/meta.json";
import type { Brand, Correction, DailyRow, Meta, WeeklyRow } from "./model";

const brands = brandsJson as Brand[];
const weekly = weeklyJson as WeeklyRow[];
const daily = dailyJson as DailyRow[];
const corrections = correctionsJson as Correction[];
export const meta = metaJson as Meta;

export const allBrands = (): Brand[] => brands;
export const findBrand = (id: string): Brand | undefined => brands.find((b) => b.id === id);
export const weeksFor = (id: string): WeeklyRow[] => weekly.filter((w) => w.brandId === id);
export const dailyFor = (id: string): DailyRow[] => daily.filter((d) => d.brandId === id);
export const correctionsFor = (id: string): Correction[] => corrections.filter((c) => c.brandId === id);
