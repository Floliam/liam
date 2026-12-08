// Firmenstand: Kontostand, Ruf, erledigte Auftraege. Speichert in den Slot "Firma".
#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"

#include "FzbCompanySubsystem.generated.h"

class UFzbSaveGame;

UCLASS()
class WERKSTATTSIM_API UFzbCompanySubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	double GetMoney() const;
	int32 GetReputation() const;
	bool OwnsWelder(const FString& Id) const;
	bool BuyWelder(const FString& Id, double Price);

	/** Bucht Zahlung und Kosten eines Auftrags und speichert. */
	void BookJob(const FString& JobId, double Payment, double Costs, int32 ReputationDelta, double Score,
				 bool bCompleted, const FString& Summary);

	bool Save();

	/** Neues Spiel: Firmenstand auf den Anfang setzen (Steuerungseinstellungen bleiben). */
	void ResetCompany();

	/** Nach "Neues Spiel" startet die neu geladene Werkstatt ohne Hauptmenue. */
	bool bSkipMainMenuOnce = false;
	UFzbSaveGame* GetSave() const { return SaveGame; }

	static const FString SlotName;

private:
	UPROPERTY() TObjectPtr<UFzbSaveGame> SaveGame;
};
