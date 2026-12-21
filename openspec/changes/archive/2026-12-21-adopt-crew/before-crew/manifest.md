# Before Crew: manifest

This folder keeps the files that the change `adopt-crew` replaces or deletes. Each copy is the committed file at commit `715dfb2` (tag `pre-crew`), written as bytes, so line endings are kept and the SHA-256 of the copy equals the hash below.

Files marked `listed` are generated OpenSpec files. They are not copied: OpenSpec rewrites them and the tag holds them. This covers `.agents/skills/.openspec-target`, `.agents/skills/openspec-*/SKILL.md`, `.claude/skills/openspec-*/SKILL.md` and `.claude/commands/opsx/*.md`.

To restore a file: `git checkout pre-crew -- <path>`, or copy the file from this folder back to `<path>`.

| Path | SHA-256 | Status |
| --- | --- | --- |
| `.agents/roles/code-analyzer.md` | `d86bf39e6934375b67e1735ce5b7e8ad34aa3ec48a1cb107889509d7ff5a7be7` | copied |
| `.agents/roles/developer.md` | `4b12186017c32b609bc558f144c53ef4a171c3d6521253e954816b4da5527675` | copied |
| `.agents/roles/pm.md` | `481cf9d6d197e2c61d2560fa841900e2f20cb45888a032ee88cb52ed69a4afb0` | copied |
| `.agents/roles/project-facts.md` | `f78dbe0bb8053f05fd04384f796550f2fb0a483abe9681154e9208608a9cce8f` | copied |
| `.agents/roles/qa.md` | `cd6e46b896b622a7b766846432f5c66dda3b8d4d6b3a1050936fee4075437cbf` | copied |
| `.agents/skills/.openspec-target` | `243b0dc9b847e66c440dca985e10fe0ce9e29c379b018ddd5747ba8948f84cc8` | listed |
| `.agents/skills/openspec-apply-change/SKILL.md` | `27862569fe0094adf569d505598f48f78107e1c7efe4f8147a2913913c18e5e7` | listed |
| `.agents/skills/openspec-archive-change/SKILL.md` | `a6fdb8a1dee75270e8948228e70524de1a95f7c54acc7e3921f725b3ab696614` | listed |
| `.agents/skills/openspec-bulk-archive-change/SKILL.md` | `a7ca5de5fdd259c12e6e3a1f889182bc666be5c8e3d4b77c3baa3d88c6abddbb` | listed |
| `.agents/skills/openspec-continue-change/SKILL.md` | `26aef24de1fb98840176f8d7b22b6159ea2def662c1cee2f5478a3e4c78138c2` | listed |
| `.agents/skills/openspec-explore/SKILL.md` | `125d99cc4c4b4e78c5b1e7af689d41d01164b853d7372aa57e3697945e9a8011` | listed |
| `.agents/skills/openspec-ff-change/SKILL.md` | `f9ca54446185b2895eb4f5a0e4f7a889d1dd95e5cd925c0fc90deff9aa89a4be` | listed |
| `.agents/skills/openspec-new-change/SKILL.md` | `52382f0e22c21f718bec40bafa0896e8a92ae3cdf7a9740349c65c74e3f2da8f` | listed |
| `.agents/skills/openspec-onboard/SKILL.md` | `500b347a9d69db2b30f7a7fad2644ad8fa6a9d8b31eaf5b25391293b38f982d7` | listed |
| `.agents/skills/openspec-propose/SKILL.md` | `58d0180986389fc8a2b679a82eac2468ec9e0c67fd93e391e3f6fb15dd6c9cd7` | listed |
| `.agents/skills/openspec-sync-specs/SKILL.md` | `5e6e70f71768b0c87c1ec1f7413a4709a93bef4f4a3a72fab9775d955ed739e8` | listed |
| `.agents/skills/openspec-update-change/SKILL.md` | `06143c47129b92732f02f163d7554bbb45c3df65bda0ac922116fc434b70a1b5` | listed |
| `.agents/skills/openspec-verify-change/SKILL.md` | `604f6e155f3170a706f1fbc30aa53cbe430c09b7f8b5e84fcc582740cb93ed93` | listed |
| `.agents/templates/analysis-report.md` | `ded62cac12483a5cefc562f3d1e7aa18faee9d51694771c9cd6b9de8d0dc3d7f` | copied |
| `.agents/templates/findings.md` | `686dd7e401ae457f58ba26ae10f81ca2388bf17900918f6d407908e71a87cf08` | copied |
| `.agents/templates/qa-report.md` | `8eee90a65bc2801bd2deb8939eaf576fa106b20917f2fa885714d2cfb290da60` | copied |
| `.agents/workflows/openspec-delegation.md` | `9041b5888ca6b0b71bc875b752b149556a026e70233605952af516560289e6e9` | copied |
| `.claude/agents/code-analyzer.md` | `150679d7ea55b85132d56f839d3a0d19a5bba171a69dc279ba24384b8e039be0` | copied |
| `.claude/agents/developer.md` | `69b1b966b4d8d8d0b66e30d06af66387a0d8671cd2bba86a178c087d755fe196` | copied |
| `.claude/agents/qa.md` | `9dea9aa5cf20345f0339ba6941b629d2684491885eaa0df47014cd4284ffb633` | copied |
| `.claude/commands/opsx/apply.md` | `edbc3eb123db1de1421c72ca117378b9aaac9b866276b33cefba7af110f1fdd3` | listed |
| `.claude/commands/opsx/archive.md` | `7fc851f11ec9120889b34ec74ad3afe3af1da56a9a375957ffbc076e2b83c4b4` | listed |
| `.claude/commands/opsx/bulk-archive.md` | `4a71faec7173b915a5a6a07271c51fa365303a1957cebb8afb47afc9e1769048` | listed |
| `.claude/commands/opsx/continue.md` | `48e9b539c11ebf1eb01b9e170a18c78b95c9103d5282a0f158a4a86f08d47754` | listed |
| `.claude/commands/opsx/explore.md` | `00430ea52c82ba535ec111eef1e8e96bb442d75ea34b4e032e5f0cf467dc16c1` | listed |
| `.claude/commands/opsx/ff.md` | `e469bdf50846fa9c89cbf48f93980ae53ac2c2764a600db220ce34fca2dcd83b` | listed |
| `.claude/commands/opsx/new.md` | `c62afc397efe319eec0432dd8c3fd22502ce543d181e45c1baa8ab6f11cde6d7` | listed |
| `.claude/commands/opsx/onboard.md` | `e85c203168fe6b7ff2dd6b05dce376b7b51a4bb5ad341fd8d61619de052a8798` | listed |
| `.claude/commands/opsx/propose.md` | `6cb69de2ff28d549ca6a49b0783dcf8013fc33ee42b8962b89f61c65d01ff027` | listed |
| `.claude/commands/opsx/sync.md` | `a946e1a29b7421e1a6fd1fe1008f23c8b3739b8345f8487bbe1ffcf934fd0bec` | listed |
| `.claude/commands/opsx/update.md` | `ab2066155d0156d96d04563242a92896672b71e422d5935c1003043f821a6f2d` | listed |
| `.claude/commands/opsx/verify.md` | `9436ac3cab2ccfbe469d01d59215e715ef7f28d4187d8901a40c2ee01344223c` | listed |
| `.claude/output-styles/pm.md` | `057dad77fbe9402c6b82376017b85a6d1a30b660cd0d47ff400713673063ba91` | copied |
| `.claude/settings.json` | `8f7ac4fdb74d1bd01dddfaa320ea28bc29e1a33b3e59a614adc253edb6697085` | copied |
| `.claude/skills/openspec-apply-change/SKILL.md` | `f35768125764ed64c428cd7c2cf8b94a3137d7b951cc71141d17e43f2d231219` | listed |
| `.claude/skills/openspec-archive-change/SKILL.md` | `9bd2d9f51514cbc4dc92afeae0e6e42f4d9743a115914c7210d1ce237a1e6846` | listed |
| `.claude/skills/openspec-bulk-archive-change/SKILL.md` | `a7ca5de5fdd259c12e6e3a1f889182bc666be5c8e3d4b77c3baa3d88c6abddbb` | listed |
| `.claude/skills/openspec-continue-change/SKILL.md` | `7a87ea57e2d65998ebd8e618d7721a9e48a07de24db4abb793192657a63051c4` | listed |
| `.claude/skills/openspec-explore/SKILL.md` | `4ad21330349c035f13e665fc1debcece02282c869a54ea7f28bdc6b6e11a6319` | listed |
| `.claude/skills/openspec-ff-change/SKILL.md` | `a91e27ac52623c70500d6d810137922c4263233b3f2f329b0f4928d7dd816099` | listed |
| `.claude/skills/openspec-new-change/SKILL.md` | `52382f0e22c21f718bec40bafa0896e8a92ae3cdf7a9740349c65c74e3f2da8f` | listed |
| `.claude/skills/openspec-onboard/SKILL.md` | `1bd725a290ac36eb3cb4a8a5e9121314d09d13ed54967c621e42e5ef337a3cf1` | listed |
| `.claude/skills/openspec-propose/SKILL.md` | `73274cc31b0a1f39cf0a819d74cf05ef3fb76cf59b52582bde253db626d5996e` | listed |
| `.claude/skills/openspec-sync-specs/SKILL.md` | `f5d42f3103f06df44d214a207f88a1c550c6a98d47b45a063d10e4bda947e287` | listed |
| `.claude/skills/openspec-update-change/SKILL.md` | `778e1ab7dc1fb6660693d08a1ed731c09a61e7cb1584a8252d4f5a0ed6dfb55f` | listed |
| `.claude/skills/openspec-verify-change/SKILL.md` | `0344e5451150c57b1dca7f083e9dff0a2f035b64276ae28890c0684e36777616` | listed |
| `.codex/agents/code-analyzer.toml` | `f8411c02d14b83a18beb3d412640cc45314cc158fd1266305cb31bf0583296fc` | copied |
| `.codex/agents/developer.toml` | `8b8bd4ae4b4cd8b75f56f943cfab95a51c635a1de52f29a95aa78b5e64825a7f` | copied |
| `.codex/agents/qa.toml` | `37faf4f09f90b1089ca0e7289bc593f577e20d90a8dd58638f035fc7dadf7b69` | copied |
| `AGENTS.md` | `dd267b5ebbd0b92641ed56426b588fa81a395bd82f87cb179c5170fc303d561b` | copied |
| `docs/agent-workflow.md` | `ac81a9f56aa6d5ae5022d99c4fb1178f4ec1a346128b4f007990d6b680c7f017` | copied |
| `docs/development.md` | `f55c5c1b059ff42dbc3611ca09e525389c8807b9e5f31c522a7d88875819d219` | copied |
| `openspec/config.yaml` | `c826621d0b864c5b050151e0581bed93f5a3d9b8230432d3fc6eaa56c7127949` | copied |
