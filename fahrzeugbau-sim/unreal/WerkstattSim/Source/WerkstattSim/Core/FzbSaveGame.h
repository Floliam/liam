#pragma once

#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"

#include "FzbSaveGame.generated.h"

/** Dauerhafter Spielstand des Unternehmens. */
UCLASS()
class WERKSTATTSIM_API UFzbSaveGame : public USaveGame
{
	GENERATED_BODY()

public:
	UPROPERTY() int32 SaveVersion = 1;
	UPROPERTY() double Money = 4500.0;
	UPROPERTY() int32 Reputation = 0;
	UPROPERTY() TArray<FString> CompletedJobIds;
	UPROPERTY() TArray<FString> OwnedWelderIds;
	UPROPERTY() double BestScore = 0.0;
	UPROPERTY() int32 JobsAttempted = 0;
	UPROPERTY() FString LastReportSummary;
	// Steuerungseinstellungen (Grafik speichert die Engine in GameUserSettings.ini)
	UPROPERTY() float MouseSensitivity = 2.f;
	UPROPERTY() float TorchSensitivity = 1.f;
};
