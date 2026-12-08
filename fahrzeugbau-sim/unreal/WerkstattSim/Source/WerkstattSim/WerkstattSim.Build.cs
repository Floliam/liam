using UnrealBuildTool;

public class WerkstattSim : ModuleRules
{
	public WerkstattSim(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;

		PublicDependencyModuleNames.AddRange(new string[]
		{
			"Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput",
			"Json", "JsonUtilities", "AudioMixer", "FzbSimCore"
		});

		PublicIncludePaths.Add(ModuleDirectory);
	}
}
