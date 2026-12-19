param([string]$Exe,[string]$Repo,[string]$Data,[string]$Out,[string]$Plan)
Add-Type -TypeDefinition @"
using System; using System.Collections.Concurrent; using System.Net.WebSockets; using System.Text; using System.Threading; using System.Threading.Tasks;
public class WsReader { public ConcurrentQueue<string> Events = new ConcurrentQueue<string>();
 public ClientWebSocket Ws;
 public void Start(){ Task.Run(async () => { var buf = new byte[65536]; var sb = new StringBuilder();
  while (Ws.State == WebSocketState.Open) { WebSocketReceiveResult r; try { r = await Ws.ReceiveAsync(new ArraySegment<byte>(buf), CancellationToken.None); } catch { break; }
   sb.Append(Encoding.UTF8.GetString(buf, 0, r.Count)); var s = sb.ToString(); int i;
   while ((i = s.IndexOf((char)0x1e)) >= 0) { Events.Enqueue(s.Substring(0, i)); s = s.Substring(i + 1); } sb.Clear(); sb.Append(s); } }); } }
"@
$ErrorActionPreference='Stop'
function Log($m){ $line="[$((Get-Date).ToString('HH:mm:ss.fff'))] $m"; Add-Content $Out $line; Write-Host $line }
Remove-Item $Out -ErrorAction SilentlyContinue
$psi=[Diagnostics.ProcessStartInfo]::new($Exe); $psi.ArgumentList.Add('--no-window'); $psi.ArgumentList.Add('--data-dir'); $psi.ArgumentList.Add($Data)
$psi.RedirectStandardOutput=$true;$psi.RedirectStandardInput=$true;$psi.RedirectStandardError=$true;$psi.UseShellExecute=$false;$psi.CreateNoWindow=$true
$srv=[Diagnostics.Process]::Start($psi)
try{
$url=$srv.StandardOutput.ReadLine(); $base=($url -split '/connect')[0]
Log "server pid $($srv.Id) started"
$jar=[Net.CookieContainer]::new()
$h=[Net.Http.HttpClientHandler]::new(); $h.CookieContainer=$jar; $h.AllowAutoRedirect=$false
$http=[Net.Http.HttpClient]::new($h)
function Call($method,$path,$body=$null,[switch]$NoCookie){
  $req=[Net.Http.HttpRequestMessage]::new([Net.Http.HttpMethod]::new($method),$base+$path)
  $req.Headers.Add('Origin',$base); $req.Headers.Add('Sec-Fetch-Site','same-origin')
  if($body -ne $null){$req.Content=[Net.Http.StringContent]::new(($body|ConvertTo-Json -Compress),[Text.Encoding]::UTF8,'application/json')}
  $c= if($NoCookie){ [Net.Http.HttpClient]::new([Net.Http.HttpClientHandler]@{AllowAutoRedirect=$false}) } else {$http}
  $r=$c.SendAsync($req).GetAwaiter().GetResult(); $t=$r.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  [pscustomobject]@{Status=[int]$r.StatusCode;Body=$t}
}
# no credential
$r=Call GET '/api/draft/clients' -NoCookie; Log "no cookie GET clients -> $($r.Status)"
$r=Call POST '/api/repositories/x/drafts' @{amend=$false} -NoCookie; Log "no cookie POST draft -> $($r.Status)"
# sign in
$r=$http.GetAsync($url).GetAwaiter().GetResult(); Log "connect -> $([int]$r.StatusCode)"
$r=Call GET '/api/draft/clients'; Log "GET clients -> $($r.Status) $($r.Body -replace '\s+',' ')"
# websocket
$cookie=$jar.GetCookieHeader([uri]$base)
$ws=[Net.WebSockets.ClientWebSocket]::new(); $ws.Options.SetRequestHeader('Cookie',$cookie); $ws.Options.SetRequestHeader('Origin',$base)
$ws.ConnectAsync([uri]($base.Replace('http','ws')+'/api/live'),[Threading.CancellationToken]::None).GetAwaiter().GetResult()
$send={param($t) $b=[Text.Encoding]::UTF8.GetBytes($t+[char]0x1e); $ws.SendAsync([ArraySegment[byte]]::new($b),'Text',$true,[Threading.CancellationToken]::None).GetAwaiter().GetResult()}
& $send '{"protocol":"json","version":1}'
$rd=[WsReader]::new(); $rd.Ws=$ws; $rd.Start(); $script:events=$rd.Events
function WaitEvent($target,$sec=150){
  $sw=[Diagnostics.Stopwatch]::StartNew()
  while($sw.Elapsed.TotalSeconds -lt $sec){ $x=$null
    while($script:events.TryDequeue([ref]$x)){ if($x -match "`"target`":`"$target`""){ return $x } }
    Start-Sleep -Milliseconds 100 }
  return $null }
$r=Call POST '/api/repositories' @{path=$Repo}; Log "open repo -> $($r.Status)"; $id=(($r.Body|ConvertFrom-Json).id)
$r=Call POST '/api/repositories/nope/drafts' @{amend=$false}; Log "POST draft unknown tab -> $($r.Status)"
$r=Call DELETE "/api/repositories/$id/drafts/nope"; Log "DELETE unknown draft -> $($r.Status)"
$r=Call PUT '/api/draft/client' @{client='bogus'}; Log "PUT client bogus -> $($r.Status)"
$r=Call PUT '/api/draft/instructions' @{text=('x'*4001)}; Log "PUT instructions 4001 chars -> $($r.Status)"
$r=Call PUT "/api/repositories/$id/draft-instructions" @{text='Start the summary with TICKET-1.'}; Log "PUT repo instructions -> $($r.Status)"
function Procs{ $d=@{};Get-CimInstance Win32_Process|%{$d[[int]$_.ProcessId]=$_}; $kids=@();$q=@($srv.Id);while($q.Count){$n=$q[0];$q=$q[1..($q.Count)]; foreach($p in $d.Values){ if($p.ParentProcessId -eq $n -and $p.ProcessId -ne $n){$kids+=$p;$q+=[int]$p.ProcessId}}}; $kids }
foreach($step in ($Plan -split ',')){ $mode,$client=$step -split ':'
  Log "=== $client ==="
  $r=Call PUT '/api/draft/client' @{client=$client}; Log "PUT client $client -> $($r.Status)"
  if($mode -eq 'ready'){
  $t0=Get-Date
  $r=Call POST "/api/repositories/$id/drafts" @{amend=$false}; Log "POST draft -> $($r.Status) $($r.Body)"
  $r2=Call POST "/api/repositories/$id/drafts" @{amend=$false}; Log "POST second draft same tab -> $($r2.Status) $($r2.Body)"
  $leak=$false; $names=@()
  $sw=[Diagnostics.Stopwatch]::StartNew(); $ev=$null
  while($sw.Elapsed.TotalSeconds -lt 150){ foreach($p in (Procs)){ $names+=$p.Name; if($p.CommandLine -match 'greet|Hello|stranger|staged|commit message'){$leak=$true} ; $script:cl=$p.CommandLine }
     $x=$null; while($script:events.TryDequeue([ref]$x)){ if($x -match 'DraftReady|DraftFailed'){$ev=$x} }; if($ev){break}; Start-Sleep -Milliseconds 300 }
  $dt=((Get-Date)-$t0).TotalSeconds
  $j=$ev|ConvertFrom-Json
  Log ("event {0} after {1:0.0}s; child processes seen: {2}; prompt text on any command line: {3}" -f $j.target,$dt,(($names|Sort-Object -Unique) -join ','),$leak)
  if($j.target -eq 'DraftReady'){ $a=$j.arguments[0]; Log ("summary length {0}; description length {1}; summary starts TICKET-1: {2}" -f $a.summary.Length,$a.description.Length,$a.summary.StartsWith('TICKET-1')) }
  } else {
  $r=Call POST "/api/repositories/$id/drafts" @{amend=$false}; $did=($r.Body|ConvertFrom-Json).draftId; Log "POST draft (to cancel) -> $($r.Status)"
  Start-Sleep -Milliseconds 1200
  $seen=@((Procs)|%{$_.Name}); Log "children before cancel: $(($seen|Sort-Object -Unique) -join ',')"
  $tc=Get-Date; $r=Call DELETE "/api/repositories/$id/drafts/$did"; Log ("DELETE draft -> {0} in {1:0}ms" -f $r.Status,((Get-Date)-$tc).TotalMilliseconds)
  $e=WaitEvent 'DraftCancelled' 10; Log "DraftCancelled event: $([bool]$e)"
  Start-Sleep -Milliseconds 1500
  $left=@((Procs)|?{$_.Name -match 'claude|codex|node|cmd|conhost'}|%{$_.Name}); Log "descendants of server named claude/codex/node/cmd after cancel: $($left.Count) $($left -join ',')"
  $tmp=@(Get-ChildItem $env:TEMP -Directory -Filter 'switchyard-draft-*' -ErrorAction SilentlyContinue).Count; Log "switchyard-draft-* temp folders: $tmp"
  $r=Call DELETE "/api/repositories/$id/drafts/$did"; Log "DELETE again -> $($r.Status)"
  }
}
# nothing staged / tab close
}finally{
  try{$srv.StandardInput.Close()}catch{}
  if(-not $srv.WaitForExit(8000)){ $srv.Kill($true) }
  Log "server exit $($srv.ExitCode)"
}

