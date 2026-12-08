// Marks a finished interface build. MSBuild compares the stamp with the sources to decide whether to rebuild.
import { writeFile } from "node:fs/promises";
await writeFile(new URL("../dist/ui/build.stamp", import.meta.url), new Date().toISOString());
