import { describe, expect, it } from "vitest";
import { basename, dirname, fromFileUrl, isAbsolute, isUrl, relative, resolve } from "../src/paths";

describe("paths", () => {
  it("splits paths", () => {
    expect(dirname("/home/a/doc.md")).toBe("/home/a");
    expect(dirname("/doc.md")).toBe("/");
    expect(basename("/home/a/doc.md")).toBe("doc.md");
  });
  it("resolves relative to a directory", () => {
    expect(resolve("/home/a", "img/x.png")).toBe("/home/a/img/x.png");
    expect(resolve("/home/a", "../b/x.png")).toBe("/home/b/x.png");
    expect(resolve("/home/a", "./x.png")).toBe("/home/a/x.png");
    expect(resolve("/home/a", "/etc/x.png")).toBe("/etc/x.png");
  });
  it("makes relative paths", () => {
    expect(relative("/home/a", "/home/a/img/x.png")).toBe("img/x.png");
    expect(relative("/home/a/notes", "/home/a/pics/x.png")).toBe("../pics/x.png");
    expect(relative("/home/a", "/home/a")).toBe(".");
  });
  it("recognises URLs", () => {
    expect(isUrl("https://x.org/a.png")).toBe(true);
    expect(isUrl("data:image/png;base64,AAA")).toBe(true);
    expect(isUrl("file:///home/a/x.png")).toBe(false);
    expect(isUrl("img/x.png")).toBe(false);
  });

  it("handles Windows paths", () => {
    expect(dirname("C:\\Users\\me\\doc.md")).toBe("C:\\Users\\me");
    expect(dirname("C:\\doc.md")).toBe("C:\\");
    expect(basename("C:\\Users\\me\\doc.md")).toBe("doc.md");
    expect(isAbsolute("C:\\x")).toBe(true);
    expect(isAbsolute("\\\\server\\share\\x")).toBe(true);
    expect(isAbsolute("img/x.png")).toBe(false);
    expect(resolve("C:\\Users\\me", "img/x.png")).toBe("C:\\Users\\me\\img\\x.png");
    expect(resolve("C:\\Users\\me\\notes", "../pics/x.png")).toBe("C:\\Users\\me\\pics\\x.png");
    expect(relative("C:\\Users\\me", "C:\\Users\\me\\img\\x.png")).toBe("img/x.png");
    expect(relative("C:\\Users\\Me\\notes", "c:\\users\\me\\pics\\x.png")).toBe("../pics/x.png");
    expect(relative("C:\\notes", "D:\\pics\\x.png")).toBe("D:/pics/x.png");
    expect(fromFileUrl("file:///C:/pics/x.png")).toBe("C:/pics/x.png");
    expect(fromFileUrl("file:///home/me/x.png")).toBe("/home/me/x.png");
    expect(isUrl("C:\\pics\\x.png")).toBe(false);
  });
});
