import { Injectable } from "@angular/core";
import { IconRules } from "./file-icon-rules";
import { requestJson } from "../http";

/** Fetches the icon rules that the build writes next to the icons. It holds no state: the store feature `withFileIcons` keeps the rules. */
@Injectable({ providedIn: "root" })
export class FileIconService {
  load(): Promise<IconRules> {
    return requestJson<IconRules>("file-icons/rules.json");
  }
}
