import { describe, expect, it } from "vitest";
import { FONTS, currentFont, setFont } from "../src/fonts";

const prop = (name: string) => document.documentElement.style.getPropertyValue(name);

describe("document font", () => {
  it("starts with the system font", () => {
    expect(currentFont().id).toBe("system");
    expect(prop("--doc-font")).toBe("");
  });

  it("sets the document font and remembers it", () => {
    setFont("literata");
    expect(prop("--doc-font")).toContain("Literata Variable");
    expect(prop("--code-font")).toBe(""); // code keeps the default monospace
    expect(localStorage.getItem("jmd.font")).toBe("literata");
  });

  it("uses a monospace font for code too", () => {
    setFont("vt323");
    expect(prop("--doc-font")).toContain("VT323");
    expect(prop("--code-font")).toContain("VT323");
  });

  it("falls back to System for an unknown font and back to defaults", () => {
    setFont("comic-sans");
    expect(currentFont()).toBe(FONTS[0]);
    expect(prop("--doc-font")).toBe("");
    expect(prop("--code-font")).toBe("");
  });
});
