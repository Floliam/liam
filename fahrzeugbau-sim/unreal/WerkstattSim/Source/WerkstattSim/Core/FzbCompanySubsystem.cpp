#include "Core/FzbCompanySubsystem.h"

#include "Core/FzbSaveGame.h"
#include "Kismet/GameplayStatics.h"
#include "WerkstattSim.h"

const FString UFzbCompanySubsystem::SlotName = TEXT("Firma");

void UFzbCompanySubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	if (UGameplayStatics::DoesSaveGameExist(SlotName, 0))
	{
		SaveGame = Cast<UFzbSaveGame>(UGameplayStatics::LoadGameFromSlot(SlotName, 0));
	}
	if (!SaveGame)
	{
		ResetCompany();
	}
	UE_LOG(LogFzb, Log, TEXT("Firma geladen: %.2f EUR, Ruf %d"), SaveGame->Money, SaveGame->Reputation);
}

double UFzbCompanySubsystem::GetMoney() const { return SaveGame ? SaveGame->Money : 0.0; }
int32 UFzbCompanySubsystem::GetReputation() const { return SaveGame ? SaveGame->Reputation : 0; }

bool UFzbCompanySubsystem::OwnsWelder(const FString& Id) const
{
	return SaveGame && SaveGame->OwnedWelderIds.Contains(Id);
}

bool UFzbCompanySubsystem::BuyWelder(const FString& Id, double Price)
{
	if (!SaveGame || OwnsWelder(Id) || SaveGame->Money < Price) return false;
	SaveGame->Money -= Price;
	SaveGame->OwnedWelderIds.Add(Id);
	Save();
	return true;
}

void UFzbCompanySubsystem::BookJob(const FString& JobId, double Payment, double Costs, int32 ReputationDelta,
								   double Score, bool bCompleted, const FString& Summary)
{
	if (!SaveGame) return;
	SaveGame->Money += Payment - Costs;
	SaveGame->Reputation += ReputationDelta;
	SaveGame->JobsAttempted++;
	SaveGame->BestScore = FMath::Max(SaveGame->BestScore, Score);
	SaveGame->LastReportSummary = Summary;
	if (bCompleted) SaveGame->CompletedJobIds.AddUnique(JobId);
	Save();
}

void UFzbCompanySubsystem::ResetCompany()
{
	UFzbSaveGame* Old = SaveGame;
	SaveGame = Cast<UFzbSaveGame>(UGameplayStatics::CreateSaveGameObject(UFzbSaveGame::StaticClass()));
	if (Old)
	{
		SaveGame->MouseSensitivity = Old->MouseSensitivity;
		SaveGame->TorchSensitivity = Old->TorchSensitivity;
	}
	// Startausstattung: das Einsteigergeraet steht bereits in der Werkstatt.
	SaveGame->OwnedWelderIds.Add(TEXT("WLD_KOMPAKT160"));
	Save();
}

bool UFzbCompanySubsystem::Save()
{
	return SaveGame && UGameplayStatics::SaveGameToSlot(SaveGame, SlotName, 0);
}
