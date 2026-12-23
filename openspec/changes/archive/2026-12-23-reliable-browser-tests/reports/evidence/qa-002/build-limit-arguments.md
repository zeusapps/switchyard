# Add-BuildLimits cases (the function was read from scripts/quiet.ps1 and called; Windows, ea5ca62)

```text
build                              => build -low:true -m:2
test -c Release                    => test -low:true -m:2 -c Release
publish x                          => publish -low:true -m:2 x
pack                               => pack -low:true -m:2
msbuild                            => msbuild -low:true -m:2
restore                            => restore -low:true -m:2
run                                => run
format                             => format
--version                          => --version
build -low:false                   => build -m:2 -low:false
build /low:false                   => build -m:2 /low:false
build --lowPriority:false          => build -m:2 --lowPriority:false
build -lowpriority                 => build -m:2 -lowpriority
build -LOW:TRUE                    => build -m:2 -LOW:TRUE
build -m:1                         => build -low:true -m:1
build /maxcpucount:4               => build -low:true /maxcpucount:4
build -maxCpuCount                 => build -low:true -maxCpuCount
test a.dll                         => test a.dll
test -- -low:false                 => test -low:true -m:2 -- -low:false
test -c Release -- a.b=1           => test -low:true -m:2 -c Release -- a.b=1
build -p:LowX=1 -logger:foo        => build -low:true -m:2 -p:LowX=1 -logger:foo
build --low-x                      => build -low:true -m:2 --low-x
npm: test                          => test
```
