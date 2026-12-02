"use client";

import { createContext, useContext } from "react";

const GoContext = createContext<(href: string) => void>(() => {});

export const GoProvider = GoContext.Provider;

export function useGo() {
  return useContext(GoContext);
}
