// Automatisierungstests im Editor: Session Frontend > Automation > "Fzb".
// Sie pruefen den Simulationskern innerhalb der Engine und das Laden der Spieldaten.
#include "Misc/AutomationTest.h"

#if WITH_DEV_AUTOMATION_TESTS

#include "Core/FzbTypes.h"
#include "Fzb/Evaluation.h"
#include "Fzb/Scenario.h"
#include "JsonObjectConverter.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FFzbCoreWeldTest, "Fzb.Kern.Schweissmodell",
								 EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FFzbCoreWeldTest::RunTest(const FString& Parameters)
{
	fzb::Scenario Ideal;
	Ideal.name = "ideal";
	const fzb::ScenarioResult R = fzb::runScenario(Ideal);
	TestEqual(TEXT("Ideale Naht erreicht Gruppe B"), static_cast<int32>(R.assessment.level), static_cast<int32>(fzb::QualityLevel::B));
	TestTrue(TEXT("a-Mass um 3 mm"), R.assessment.meanThroatMm > 2.8 && R.assessment.meanThroatMm < 3.6);

	fzb::Scenario NoGas = Ideal;
	NoGas.gasFlow = 3.0;
	const fzb::ScenarioResult G = fzb::runScenario(NoGas);
	TestTrue(TEXT("Ohne Gas: Poren"), G.assessment.poreSegments > 0);
	TestEqual(TEXT("Ohne Gas: nicht zulaessig"), static_cast<int32>(G.assessment.level), static_cast<int32>(fzb::QualityLevel::NotAcceptable));
	return true;
}

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FFzbDataTest, "Fzb.Daten.JsonLaden",
								 EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FFzbDataTest::RunTest(const FString& Parameters)
{
	const FString Dir = FPaths::Combine(FPaths::ProjectContentDir(), TEXT("Data"));
	FString Json;
	TestTrue(TEXT("jobs.json vorhanden"), FFileHelper::LoadFileToString(Json, *FPaths::Combine(Dir, TEXT("jobs.json"))));
	TArray<FFzbJobData> Jobs;
	TestTrue(TEXT("jobs.json lesbar"), FJsonObjectConverter::JsonArrayStringToUStruct(Json, &Jobs, 0, 0));
	TestTrue(TEXT("Mindestens ein Auftrag"), Jobs.Num() > 0);
	if (Jobs.Num() > 0)
	{
		TestEqual(TEXT("Nahtlaenge AU-0001"), Jobs[0].SeamLengthMm, 200.0);
	}
	TestTrue(TEXT("welders.json vorhanden"), FFileHelper::LoadFileToString(Json, *FPaths::Combine(Dir, TEXT("welders.json"))));
	TArray<FFzbWelderData> Welders;
	TestTrue(TEXT("welders.json lesbar"), FJsonObjectConverter::JsonArrayStringToUStruct(Json, &Welders, 0, 0));
	TestTrue(TEXT("Drei Geraete"), Welders.Num() == 3);
	for (const FFzbWelderData& W : Welders)
	{
		TestFalse(TEXT("Spielgeraete sind nicht als echte Produkte markiert"), W.bRealProductVerified);
	}
	return true;
}

#endif
