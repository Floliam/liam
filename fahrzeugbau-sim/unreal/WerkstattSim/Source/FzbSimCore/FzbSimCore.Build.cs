using UnrealBuildTool;

// Engine-unabhaengiger Simulationskern (reines C++17). Dieselben Quelldateien
// werden ausserhalb der Engine mit core/CMakeLists.txt gebaut und getestet.
public class FzbSimCore : ModuleRules
{
	public FzbSimCore(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.Add("Core");
		PublicIncludePaths.Add(System.IO.Path.Combine(ModuleDirectory, "Public"));
	}
}
