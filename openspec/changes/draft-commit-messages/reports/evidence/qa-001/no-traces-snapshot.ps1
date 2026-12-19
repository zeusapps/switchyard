$h=$env:USERPROFILE
$o=@()
$o+="claude-projects-files=$((Get-ChildItem "$h\.claude\projects" -Recurse -File -ErrorAction SilentlyContinue|Measure-Object).Count)"
$o+="claude-projects-draft-folders=$((Get-ChildItem "$h\.claude\projects" -Directory -ErrorAction SilentlyContinue|?{$_.Name -like '*switchyard-draft*'}|Measure-Object).Count)"
$o+="codex-sessions-files=$((Get-ChildItem "$h\.codex\sessions" -Recurse -File -ErrorAction SilentlyContinue|Measure-Object).Count)"
foreach($f in "$h\.claude\history.jsonl","$h\.codex\history.jsonl"){$i=Get-Item $f;$o+="$($f.Contains('.claude')?'claude':'codex')-history len=$($i.Length) mtime=$($i.LastWriteTimeUtc.ToString('o'))"}
$o
