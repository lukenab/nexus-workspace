/** True when this deployment has a database (the root layout says so with data-db="on"); without one everything stays in the browser. */
export const databaseOn = (): boolean => typeof document !== "undefined" && document.documentElement.dataset.db === "on";
