// Laedt die Spieldaten aus Content/Data/*.json beim Start der GameInstance.
#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "Core/FzbTypes.h"

#include "FzbDataSubsystem.generated.h"

UCLASS()
class WERKSTATTSIM_API UFzbDataSubsystem : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	const TArray<FFzbWelderData>& GetWelders() const { return Welders; }
	const TArray<FFzbMaterialData>& GetMaterials() const { return Materials; }
	const TArray<FFzbCompanyData>& GetCompanies() const { return Companies; }
	const TArray<FFzbJobData>& GetJobs() const { return Jobs; }

	const FFzbCompanyData* FindCompany(const FString& Id) const;
	const FFzbMaterialData* FindMaterial(const FString& Id) const;
	const FFzbJobData* FindJob(const FString& Id) const;

	/** Nachvollziehbar berechnete, spielinterne Bewertung eines Schweissgeraets. */
	static FFzbToolRating RateWelder(const FFzbWelderData& W);

	bool IsLoaded() const { return bLoaded; }

private:
	template <typename T>
	bool LoadArray(const FString& FileName, TArray<T>& Out);

	UPROPERTY() TArray<FFzbWelderData> Welders;
	UPROPERTY() TArray<FFzbMaterialData> Materials;
	UPROPERTY() TArray<FFzbCompanyData> Companies;
	UPROPERTY() TArray<FFzbJobData> Jobs;
	bool bLoaded = false;
};
