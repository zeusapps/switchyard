import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal } from "@angular/core";
import { AGENT_PICTURES, agentClients, agentLook, clientName, isWaiting, isWorking, sessionLine } from "../../core/agent-sessions";
import type { AgentSession } from "../../core/repository-types";
import { PersonPicture } from "../person-picture/person-picture";

/**
 * The badge of a worktree with a live agent session, on its tab and in the sidebar: the built-in picture of each client that has a session
 * there. A moving border around a picture says that an agent of that client works there, a dot at its corner that one waits for the user;
 * alone and subdued, a session is only open.
 * Pointing at the badge, or reaching it with Tab, names the sessions.
 */
@Component({
  selector: "app-agent-mark",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PersonPicture],
  templateUrl: "./agent-mark.html",
  styleUrl: "./agent-mark.scss",
  host: {
    role: "img",
    tabindex: "0",
    // An empty title keeps the title of the row or tab around it from covering the names.
    title: "",
    "[attr.data-look]": "look()",
    "[attr.aria-label]": "label()",
    "(mouseenter)": "show()",
    "(mouseleave)": "hide()",
    "(focus)": "show()",
    "(blur)": "hide()",
    "(keydown)": "key($event)",
  },
})
export class AgentMark {
  readonly sessions = input.required<readonly AgentSession[]>();
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly look = computed(() => agentLook(this.sessions()));
  protected readonly clients = computed(() =>
    agentClients(this.sessions()).map((own) => {
      const src = AGENT_PICTURES[own.client] ?? null;
      // These pictures are built in, so the setting for author pictures does not apply and nothing is asked of the backend.
      return { ...own, name: clientName(own.client), pictureFor: src === null ? null : () => src };
    }),
  );
  protected readonly lines = computed(() => this.sessions().map(sessionLine));
  protected readonly label = computed(() => {
    const works = this.sessions().some((session) => isWorking(session) && !isWaiting(session));
    return `${works ? "An agent works here" : "An agent session is open here"}. ${this.lines().join("; ")}`;
  });
  protected readonly place = signal<{ left: number; top: number } | null>(null);

  protected show(): void {
    const box = this.element.nativeElement.getBoundingClientRect();
    this.place.set({ left: Math.max(4, Math.min(box.left, window.innerWidth - 300)), top: box.bottom + 4 });
  }

  protected hide(): void {
    this.place.set(null);
  }

  /**
   * Escape on an open text closes it and goes no further, so that an open diff stays. Every other key, and Escape without the text, goes
   * on to the app, so that a badge with the focus takes none of its shortcuts.
   */
  protected key(event: KeyboardEvent): void {
    if (event.key !== "Escape" || this.place() === null) return;
    event.preventDefault();
    event.stopPropagation();
    this.hide();
  }
}
