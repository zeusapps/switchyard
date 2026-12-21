import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { PersonPicture } from "./person-picture";

function setup(email: string, name: string, size = 20) {
  const sources = signal<Record<string, string>>({});
  const wantPicture = vi.fn();
  const fixture = TestBed.createComponent(PersonPicture);
  fixture.componentInstance.wanted.subscribe(wantPicture);
  fixture.componentRef.setInput("pictureFor", (key: string) => sources()[key] ?? null);
  fixture.componentRef.setInput("email", email);
  fixture.componentRef.setInput("name", name);
  fixture.componentRef.setInput("size", size);
  fixture.detectChanges();
  return { fixture, element: fixture.nativeElement as HTMLElement, sources, wantPicture };
}

describe("PersonPicture", () => {
  it("shows the initials in the circle until there is a picture, then the picture at its size", () => {
    const { fixture, element, sources, wantPicture } = setup("ann@example.test", "Ann Lee", 16);
    expect(element.querySelector(".initials")!.textContent).toBe("AL");
    expect(element.style.width).toBe("16px");
    expect(wantPicture).toHaveBeenCalledWith("ann@example.test");

    sources.set({ "ann@example.test": "/api/avatars/k" });
    fixture.detectChanges();
    expect(element.querySelector("img")!.getAttribute("src")).toBe("/api/avatars/k");
    expect(element.querySelector(".initials")).toBeNull();
  });

  it("falls back to the initials when the picture does not load", () => {
    const { fixture, element, sources } = setup("ann@example.test", "Ann Lee");
    sources.set({ "ann@example.test": "/api/avatars/k" });
    fixture.detectChanges();
    element.querySelector("img")!.dispatchEvent(new Event("error"));
    fixture.detectChanges();
    expect(element.querySelector(".initials")!.textContent).toBe("AL");
  });

  it("shows the built-in picture of an agent, and asks for nobody without an email", () => {
    const { fixture, element, sources, wantPicture } = setup("", "Claude");
    expect(wantPicture).not.toHaveBeenCalled();
    expect(element.querySelector(".initials")!.textContent).toBe("C");

    fixture.componentRef.setInput("email", "noreply@anthropic.com");
    sources.set({ "noreply@anthropic.com": "agent-pictures/claude.svg" });
    fixture.detectChanges();
    expect(element.querySelector("img")!.classList.contains("agent")).toBe(true);
  });
});
