import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { hashOf, layoutOf, row } from "../../state/fake-repository-service";
import { RowView } from "../../state/with-graph";
import { packLine } from "./graph-geometry";
import { GraphRow } from "./graph-row";

function setup(sources: Record<string, string>, view: Partial<RowView> & { row: ReturnType<typeof row> }) {
  const pictures = signal(sources);
  const wantPicture = vi.fn();
  const fixture = TestBed.createComponent(GraphRow);
  fixture.componentInstance.pictureWanted.subscribe(wantPicture);
  fixture.componentRef.setInput("pictureFor", (email: string) => pictures()[email] ?? null);
  fixture.componentRef.setInput("view", { layout: layoutOf(), above: [], nextColumn: 0, ...view });
  fixture.detectChanges();
  const element = fixture.nativeElement as HTMLElement;
  return { fixture, element, wantPicture, pictures };
}

describe("GraphRow node", () => {
  it("shows the author's picture clipped to a 20 px circle with a ring in the lane's color, and asks only for that author", () => {
    const { element, wantPicture } = setup({ "ada@example.test": "/api/avatars/k1" }, { row: row(1) });

    const image = element.querySelector("[data-testid=node-picture]")!;
    expect(image.getAttribute("href")).toBe("/api/avatars/k1");
    expect(image.getAttribute("width")).toBe("20");
    expect(image.getAttribute("clip-path")).toBe(`url(#picture-${hashOf(1)})`);
    expect(element.querySelector(`clipPath#picture-${hashOf(1)} circle`)!.getAttribute("r")).toBe("10");
    const ring = element.querySelector("[data-testid=node-ring]")!;
    expect(ring.getAttribute("stroke")).toBe("var(--lane-0)");
    expect(ring.getAttribute("stroke-width")).toBe("1.5");
    expect(element.querySelector("[data-testid=node] text")).toBeNull();
    expect(wantPicture).toHaveBeenCalledTimes(1);
    expect(wantPicture).toHaveBeenCalledWith("ada@example.test");
  });

  it("shows the initials in the lane's color without a picture, and when the picture goes away", () => {
    const { element, fixture, pictures } = setup({}, { row: row(1) });
    const node = element.querySelector("[data-testid=node]")!;
    expect(node.querySelector("text")!.textContent).toBe("AE");
    expect(node.querySelector("circle")!.getAttribute("r")).toBe("10");
    expect(node.querySelector("circle")!.getAttribute("fill")).toBe("var(--lane-0)");
    expect(node.querySelector("image")).toBeNull();

    pictures.set({ "ada@example.test": "/api/avatars/k1" });
    fixture.detectChanges();
    expect(element.querySelector("[data-testid=node-picture]")).not.toBeNull();
    pictures.set({});
    fixture.detectChanges();
    expect(element.querySelector("[data-testid=node-picture]")).toBeNull();
    expect(element.querySelector("[data-testid=node] text")!.textContent).toBe("AE");
  });

  it("draws a built-in agent picture on a light background", () => {
    const { element } = setup({ "ada@example.test": "agent-pictures/claude.svg" }, { row: row(1) });
    const image = element.querySelector("[data-testid=node-picture]")!;
    expect(image.getAttribute("width")).toBe("14");
    expect(element.querySelector("[data-testid=node] > circle")!.getAttribute("fill")).toBe("#f1f3f5");
  });

  it("leaves a merge node as it was, with no picture and no request", () => {
    const merge = { column: 0, color: 0, missingParent: false, lines: [packLine(0, 0, 0, false), packLine(0, 1, 1, false)] };
    const { element, wantPicture } = setup({ "ada@example.test": "/api/avatars/k1" }, { row: row(1), layout: merge });

    const node = element.querySelector("[data-testid=node]")!;
    expect(node.getAttribute("data-node")).toBe("merge");
    expect(node.querySelector("circle")!.getAttribute("r")).toBe("5");
    expect(node.querySelector("image, text")).toBeNull();
    expect(wantPicture).not.toHaveBeenCalled();
  });

  it("leaves a stash node as it was, with no picture and no request", () => {
    const { element, wantPicture } = setup({ "": "/api/avatars/k1" }, { row: row(1, { kind: "stash", stashName: "stash@{0}", authorEmail: "" }) });

    const node = element.querySelector("[data-testid=node]")!;
    expect(node.getAttribute("data-node")).toBe("stash");
    expect(node.querySelector("circle")!.getAttribute("r")).toBe("9");
    expect(node.querySelector("image, text")).toBeNull();
    expect(wantPicture).not.toHaveBeenCalled();
  });

  it("asks for nothing when a row has no author email", () => {
    const { wantPicture } = setup({}, { row: row(1, { authorEmail: "" }) });
    expect(wantPicture).not.toHaveBeenCalled();
  });
});
