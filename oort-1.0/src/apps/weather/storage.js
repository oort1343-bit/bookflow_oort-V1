import { useSyncExternalStore } from "react";
import { PLACES, DEFAULT_IDS } from "./places.js";

// 💾 저장해 둔 도시 목록과 지금 보고 있는 도시
// 화면과 명령(AI·음성)이 같은 목록을 써요. localStorage 에 기억돼요.

const KEY = "oort.weather.cities";
const SEL = "oort.weather.selected";

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(list) && list.length) return list;
  } catch {
    // 처음 열었거나 저장된 값이 깨졌으면 기본 목록으로
  }
  return DEFAULT_IDS.map((id) => PLACES.find((p) => p.id === id));
}

let state = { cities: read(), selected: localStorage.getItem(SEL) };
if (!state.cities.some((c) => c.id === state.selected)) state.selected = state.cities[0]?.id ?? null;
const listeners = new Set();

function set(next) {
  state = { ...state, ...next };
  localStorage.setItem(KEY, JSON.stringify(state.cities));
  if (state.selected) localStorage.setItem(SEL, state.selected);
  listeners.forEach((fn) => fn());
}

export const getCities = () => state;

export function useCities() {
  return useSyncExternalStore(
    (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    () => state
  );
}

export function selectCity(id) {
  if (state.cities.some((c) => c.id === id)) set({ selected: id });
}

// 같은 도시가 이미 있으면 그 도시를 보여주기만 해요
export function addCity(city, { front = false } = {}) {
  const has = state.cities.find((c) => c.id === city.id);
  if (has) return set({ selected: has.id }), has;
  set({ cities: front ? [city, ...state.cities] : [...state.cities, city], selected: city.id });
  return city;
}

export function removeCity(id) {
  const cities = state.cities.filter((c) => c.id !== id);
  if (!cities.length) return;
  const i = state.cities.findIndex((c) => c.id === id);
  set({ cities, selected: state.selected === id ? cities[Math.min(i, cities.length - 1)].id : state.selected });
}

export function moveCity(id, to) {
  const cities = state.cities.filter((c) => c.id !== id);
  cities.splice(to, 0, state.cities.find((c) => c.id === id));
  set({ cities });
}
