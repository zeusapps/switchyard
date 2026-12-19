import { Sandbox, type Repo } from "./repository";

/** The icons that the spec's examples name, in one commit, with an unchanged file and a deleted one beside them. */
export function iconsRepo(sandbox: Sandbox, name: string): Repo {
  const repo = sandbox.create(name);
  repo.write("src/old.py", "print('old')\n");
  repo.write("src/keep.ts", "export const keep = 1;\n");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Start");
  const files = [
    "src/Program.cs", "ui/src/app/app.component.ts", "pom.xml", "package.json", "data.json", "ui/src/app/user.service.ts", "ui/src/app/user.service.spec.ts",
    "ui/src/app/user.ts", "NOTES.MD", "ReadMe.md", "a/Dockerfile", "b/DOCKERFILE", "Main.java", "app.py", "main.go", "lib.rs", "index.php", "Gemfile",
    "build.gradle", "notes.qqq", "LICENSE-OTHER", ".github/workflows/ci.yml", ".devcontainer/devcontainer.json", "misc-stuff/a.txt", "docs/guide.md", "config.toml",
  ];
  for (const file of files) repo.write(file, `${file}\n`);
  repo.git("rm", "--quiet", "src/old.py");
  repo.git("add", "--all");
  repo.git("commit", "--quiet", "--message", "Add the files");
  return repo;
}
