import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ModuleArtwork, moduleArtworkSources } from "../../src/components/ModuleArtwork";

describe("AI-generated module artwork", () => {
  it("provides a local asset for every application module", () => {
    const sources = Object.values(moduleArtworkSources);
    expect(sources).toHaveLength(10);
    for (const source of sources) expect(source).toMatch(/^\/assets\/module-icons\/.+-v1\.webp$/);
  });

  it("lets 学校工作 reuse the media artwork until a dedicated icon exists", () => {
    // PRD 5.3：独立教学图标后补，本期复用同一张本地资源，不引入远程资源。
    expect(moduleArtworkSources.school).toBe(moduleArtworkSources.media);
    expect(new Set(Object.values(moduleArtworkSources)).size).toBe(9);
  });

  it("is decorative beside visible text and can carry an accessible label when used alone", () => {
    const { container, rerender } = render(<ModuleArtwork module="fitness" />);
    const decorative = container.querySelector("img.module-artwork");
    expect(decorative).toHaveAttribute("alt", "");
    expect(decorative).toHaveAttribute("aria-hidden", "true");
    expect(decorative).toHaveAttribute("src", moduleArtworkSources.fitness);

    rerender(<ModuleArtwork module="settings" label="数据与设置" />);
    expect(screen.getByRole("img", { name: "数据与设置" })).toHaveAttribute("src", moduleArtworkSources.settings);
  });
});
