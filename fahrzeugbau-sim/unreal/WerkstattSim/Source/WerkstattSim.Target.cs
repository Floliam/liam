using UnrealBuildTool;

public class WerkstattSimTarget : TargetRules
{
	public WerkstattSimTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.AddRange(new string[] { "FzbSimCore", "WerkstattSim" });
	}
}
