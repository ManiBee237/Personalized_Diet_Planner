const ns = "dp_";

export const store = {
  get(key, fallback = null) {
    try {
      const v = localStorage.getItem(ns + key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, val) {
    localStorage.setItem(ns + key, JSON.stringify(val));
  },
  remove(key) {
    localStorage.removeItem(ns + key);
  },
  keys() {
    return Object.keys(localStorage).filter((k) => k.startsWith(ns));
  },
};
