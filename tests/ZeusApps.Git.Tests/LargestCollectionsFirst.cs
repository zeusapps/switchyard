using System.Reflection;
using Xunit.Abstractions;

[assembly: TestCollectionOrderer("ZeusApps.Git.Tests.LargestCollectionsFirst", "ZeusApps.Git.Tests")]

namespace ZeusApps.Git.Tests;

/// <summary>
/// Starts the classes with the most test cases first. A class runs its tests one after the other and only as many classes run at a
/// time as there are processors, so a large class that starts late runs alone at the end while the other processors wait.
/// </summary>
public sealed class LargestCollectionsFirst : ITestCollectionOrderer
{
    public IEnumerable<ITestCollection> OrderTestCollections(IEnumerable<ITestCollection> testCollections) =>
        testCollections.OrderByDescending(Cases).ThenBy(collection => collection.DisplayName, StringComparer.Ordinal);

    /// <summary>The number of cases of the class behind a collection; each class is a collection of its own, named after it.</summary>
    private static int Cases(ITestCollection collection)
    {
        var name = collection.DisplayName[(collection.DisplayName.LastIndexOf(' ') + 1)..];
        var type = typeof(LargestCollectionsFirst).Assembly.GetType(name);
        return type?.GetMethods()
            .Where(method => method.IsDefined(typeof(FactAttribute)))
            .Sum(method => Math.Max(1, method.GetCustomAttributes<InlineDataAttribute>().Count())) ?? 0;
    }
}
