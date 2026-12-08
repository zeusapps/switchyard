using Microsoft.AspNetCore.SignalR;

namespace ZeusApps.Git.Server;

/// <summary>The live connection. Step 1 only needs the interface to say that it has started; later steps add change notices.</summary>
public sealed class AppHub(ClientReadiness readiness) : Hub
{
    public void Ready() => readiness.Report();
}
