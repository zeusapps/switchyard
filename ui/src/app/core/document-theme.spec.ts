import { applyTheme } from "./document-theme";

describe("applyTheme", () => {
  it("sets the attribute for light and dark and removes it for system", () => {
    const root = document.createElement("html");

    applyTheme("dark", root);
    expect(root.getAttribute("data-theme")).toBe("dark");
    applyTheme("light", root);
    expect(root.getAttribute("data-theme")).toBe("light");
    applyTheme("system", root);
    expect(root.hasAttribute("data-theme")).toBe(false);
  });
});
