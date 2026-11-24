// Preparação comum dos testes do front (Vitest + Testing Library + jsdom)
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.tema;
});

// o jsdom não implementa matchMedia (usado para "movimento reduzido")
window.matchMedia ??= (consulta) => ({
  matches: false, media: consulta, addEventListener() {}, removeEventListener() {},
});
