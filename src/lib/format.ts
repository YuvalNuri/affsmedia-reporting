const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const money = (n: number | null | undefined) => (n === null || n === undefined ? "–" : usd.format(n));
export const money0 = (n: number | null | undefined) => (n === null || n === undefined ? "–" : usd0.format(n));
export const num = (n: number | null | undefined) => (n === null || n === undefined ? "–" : int.format(n));
export const pct = (n: number | null | undefined, digits = 0) =>
  n === null || n === undefined ? "–" : `${(n * 100).toFixed(digits)}%`;

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const shortDate = (iso: string) => `${Number(iso.slice(8, 10))} ${months[Number(iso.slice(5, 7)) - 1]}`;
export const longDate = (iso: string) => {
  const d = new Date(iso + "T00:00:00Z");
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()];
  return `${day} ${shortDate(iso)} ${iso.slice(0, 4)}`;
};
export const monthName = (iso: string) => ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][Number(iso.slice(5, 7)) - 1];
