import { Component, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { FileIcon } from "./file-icon";

@Component({ imports: [FileIcon], template: `<app-file-icon [name]="name()" />` })
class Host {
  readonly name = signal<string | null>(null);
}

describe("FileIcon", () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const image = () => fixture.nativeElement.querySelector("img") as HTMLImageElement | null;
    return { fixture, image, host: fixture.componentInstance };
  }

  it("draws an empty box until there is a name, then a decorative image of that icon", () => {
    const { fixture, image, host } = setup();
    expect(image()).toBeNull();
    host.name.set("csharp");
    fixture.detectChanges();
    expect(image()?.getAttribute("src")).toBe("file-icons/csharp.svg");
    expect(image()?.getAttribute("alt")).toBe("");
    expect(image()?.getAttribute("aria-hidden")).toBe("true");
    expect(image()?.getAttribute("width")).toBe("16");
    expect(image()?.draggable).toBe(false);
    expect(fixture.nativeElement.querySelector("app-file-icon").getAttribute("aria-hidden")).toBe("true");
    host.name.set("");
    fixture.detectChanges();
    expect(image()).toBeNull();
  });

  it("removes an image that fails to load, and draws other names", () => {
    const { fixture, image, host } = setup();
    host.name.set("missing");
    fixture.detectChanges();
    image()!.dispatchEvent(new Event("error"));
    fixture.detectChanges();
    expect(image()).toBeNull();
    host.name.set("json");
    fixture.detectChanges();
    expect(image()?.getAttribute("src")).toBe("file-icons/json.svg");
  });
});
